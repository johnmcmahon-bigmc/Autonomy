-- RBAC Phase K — SIEM audit-log export
--
-- Enterprise customers need audit logs streamed to their own SIEM
-- (Splunk, Datadog, custom HTTP endpoint) for SOC 2 / HIPAA evidence
-- collection. This migration lays down:
--
--   1. `siem_export_configs` — one or more endpoints per org, each with
--      a shared-secret HMAC signing key and optional event-type filter.
--   2. `siem_export_outbox` — the persistent per-delivery queue. Rows
--      are enqueued by trigger when an audit_logs row is inserted, and
--      drained by the `siem-dispatcher` edge function (cron-invoked).
--      Keeping the queue on-DB means the dispatcher can be redeployed
--      or paused without losing events.
--   3. `enqueue_audit_log_to_siem` AFTER INSERT trigger on audit_logs.
--   4. RPCs for the edge functions to claim + mark-delivered/failed
--      without race conditions (SKIP LOCKED dequeue pattern).
--
-- Failure model: each outbox row carries (attempts, last_error,
-- delivered_at). Dispatcher retries with exponential backoff up to 10
-- attempts, then marks the row poisoned and increments the config's
-- failure_count. Owners see failure counts + last error in the UI and
-- can toggle the config off while they investigate.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. siem_export_configs
-- ─────────────────────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.siem_format AS ENUM ('splunk_hec', 'generic_json', 'datadog');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.siem_export_configs (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  label              TEXT NOT NULL,
  endpoint_url       TEXT NOT NULL,
  format             public.siem_format NOT NULL DEFAULT 'generic_json',
  signing_secret     TEXT NOT NULL,                -- HMAC-SHA256 key
  event_filter       TEXT[],                       -- NULL = all actions; else filter by prefix
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  last_success_at    TIMESTAMPTZ,
  last_failure_at    TIMESTAMPTZ,
  last_error         TEXT,
  failure_count      INT NOT NULL DEFAULT 0,
  created_by         TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (char_length(label) BETWEEN 1 AND 100),
  CHECK (endpoint_url ~* '^https?://')
);

CREATE INDEX IF NOT EXISTS idx_siem_configs_org_active
  ON public.siem_export_configs (organization_id)
  WHERE is_active = TRUE;

ALTER TABLE public.siem_export_configs ENABLE ROW LEVEL SECURITY;

-- Workspace admins can see/manage their own org's configs. Secrets are
-- never returned by the list RPC (see below).
CREATE POLICY "workspace_admins_see_own_org_siem_configs"
  ON public.siem_export_configs
  FOR SELECT
  USING (
    public.has_permission(
      public.get_current_clerk_user_id(),
      'workspace:admin:manage',
      organization_id,
      NULL
    )
  );

COMMENT ON TABLE public.siem_export_configs IS
  'RBAC Phase K — SIEM endpoints that audit_logs are streamed to.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. siem_export_outbox
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.siem_export_outbox (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  config_id          UUID NOT NULL REFERENCES public.siem_export_configs(id) ON DELETE CASCADE,
  organization_id    UUID NOT NULL,
  audit_log_id       UUID NOT NULL,                -- NOT a FK: audit_logs is append-only and we don't want CASCADE here
  payload            JSONB NOT NULL,               -- frozen snapshot of the audit row at enqueue time
  attempts           INT NOT NULL DEFAULT 0,
  next_attempt_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_error         TEXT,
  claimed_at         TIMESTAMPTZ,                  -- set by claim RPC; cleared on ack
  claim_token        UUID,                         -- tied to the worker claiming the row
  delivered_at       TIMESTAMPTZ,
  poisoned_at        TIMESTAMPTZ,                  -- set after 10 failed attempts
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_siem_outbox_queue
  ON public.siem_export_outbox (next_attempt_at)
  WHERE delivered_at IS NULL AND poisoned_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_siem_outbox_config
  ON public.siem_export_outbox (config_id);

-- Outbox is worker-only. No RLS policy → only service-role bypasses RLS.
ALTER TABLE public.siem_export_outbox ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.siem_export_outbox IS
  'RBAC Phase K — per-delivery queue drained by siem-dispatcher edge function.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Trigger — enqueue every audit row into the outbox for every active config
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.enqueue_audit_log_to_siem()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id UUID;
  v_payload JSONB;
  cfg RECORD;
BEGIN
  -- Resolve the organization_id for the audit row. audit_logs doesn't
  -- carry it directly; we infer from the actor's workspace_role_assignments.
  -- Cheap single-row lookup; for users with multiple orgs this picks the
  -- row most recently granted, which is a safe heuristic because Vee
  -- today scopes one active org per user at a time.
  SELECT organization_id INTO v_org_id
    FROM public.workspace_role_assignments
   WHERE user_id = NEW.actor_user_id
   ORDER BY granted_at DESC
   LIMIT 1;
  IF v_org_id IS NULL THEN
    RETURN NEW;  -- actor not in any org; nothing to stream
  END IF;

  v_payload := jsonb_build_object(
    'id', NEW.id,
    'actor_user_id', NEW.actor_user_id,
    'impersonated_user_id', NEW.impersonated_user_id,
    'action', NEW.action,
    'resource_type', NEW.resource_type,
    'resource_id', NEW.resource_id,
    'metadata', NEW.metadata,
    'created_at', NEW.created_at,
    'organization_id', v_org_id
  );

  FOR cfg IN
    SELECT id, event_filter
      FROM public.siem_export_configs
     WHERE organization_id = v_org_id
       AND is_active = TRUE
  LOOP
    -- event_filter is an array of action prefixes. NULL or empty → all.
    IF cfg.event_filter IS NULL
       OR array_length(cfg.event_filter, 1) IS NULL
       OR EXISTS (
         SELECT 1 FROM unnest(cfg.event_filter) AS prefix
          WHERE NEW.action LIKE prefix || '%'
       )
    THEN
      INSERT INTO public.siem_export_outbox (config_id, organization_id, audit_log_id, payload)
      VALUES (cfg.id, v_org_id, NEW.id, v_payload);
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enqueue_audit_log_to_siem ON public.audit_logs;
CREATE TRIGGER trg_enqueue_audit_log_to_siem
AFTER INSERT ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.enqueue_audit_log_to_siem();

COMMENT ON FUNCTION public.enqueue_audit_log_to_siem IS
  'RBAC Phase K — fans out every audit_logs insert to siem_export_outbox, one row per active config that matches the action prefix filter.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Dispatcher RPCs — claim / ack / nack
-- ─────────────────────────────────────────────────────────────────────────────

-- claim_siem_outbox_batch: dequeues up to p_limit rows that are ready
-- to ship (next_attempt_at <= now(), undelivered, unpoisoned). Uses
-- SKIP LOCKED so multiple dispatchers can run concurrently without
-- double-delivering. Returns the claim_token the caller must pass back
-- to ack/nack — prevents a slow worker from overwriting a row that was
-- reclaimed by a newer worker.
CREATE OR REPLACE FUNCTION public.claim_siem_outbox_batch(p_limit INT DEFAULT 50)
RETURNS TABLE (
  id              UUID,
  config_id       UUID,
  organization_id UUID,
  audit_log_id    UUID,
  payload         JSONB,
  attempts        INT,
  claim_token     UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token UUID := gen_random_uuid();
BEGIN
  RETURN QUERY
  WITH picked AS (
    SELECT o.id
      FROM public.siem_export_outbox o
     WHERE o.delivered_at IS NULL
       AND o.poisoned_at IS NULL
       AND o.next_attempt_at <= now()
     ORDER BY o.next_attempt_at ASC
     LIMIT p_limit
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.siem_export_outbox o
     SET claimed_at = now(),
         claim_token = v_token
    FROM picked
   WHERE o.id = picked.id
  RETURNING o.id, o.config_id, o.organization_id, o.audit_log_id, o.payload, o.attempts, o.claim_token;
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_siem_outbox_batch(INT) TO service_role;

-- ack_siem_outbox: successful delivery. Idempotent; silently ignores
-- rows the caller no longer owns (token mismatch).
CREATE OR REPLACE FUNCTION public.ack_siem_outbox(p_id UUID, p_token UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_config UUID;
BEGIN
  UPDATE public.siem_export_outbox
     SET delivered_at = now(),
         last_error = NULL,
         claimed_at = NULL,
         claim_token = NULL
   WHERE id = p_id
     AND claim_token = p_token
     AND delivered_at IS NULL
  RETURNING config_id INTO v_config;

  IF v_config IS NOT NULL THEN
    UPDATE public.siem_export_configs
       SET last_success_at = now(),
           failure_count = 0,
           last_error = NULL,
           updated_at = now()
     WHERE id = v_config;
  END IF;

  RETURN v_config IS NOT NULL;
END;
$$;

GRANT EXECUTE ON FUNCTION public.ack_siem_outbox(UUID, UUID) TO service_role;

-- nack_siem_outbox: delivery failed. Increment attempts, schedule
-- retry with exponential backoff (30s * 2^attempts, capped at 1h).
-- After 10 attempts, mark poisoned and bump the config's failure_count.
CREATE OR REPLACE FUNCTION public.nack_siem_outbox(p_id UUID, p_token UUID, p_error TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempts INT;
  v_config UUID;
  v_delay INTERVAL;
BEGIN
  SELECT attempts, config_id INTO v_attempts, v_config
    FROM public.siem_export_outbox
   WHERE id = p_id AND claim_token = p_token AND delivered_at IS NULL
   FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;

  v_attempts := v_attempts + 1;
  IF v_attempts >= 10 THEN
    UPDATE public.siem_export_outbox
       SET attempts = v_attempts,
           last_error = p_error,
           poisoned_at = now(),
           claimed_at = NULL,
           claim_token = NULL
     WHERE id = p_id;
  ELSE
    v_delay := LEAST(INTERVAL '1 hour', (30 * power(2, v_attempts))::text || ' seconds')::INTERVAL;
    UPDATE public.siem_export_outbox
       SET attempts = v_attempts,
           last_error = p_error,
           next_attempt_at = now() + v_delay,
           claimed_at = NULL,
           claim_token = NULL
     WHERE id = p_id;
  END IF;

  UPDATE public.siem_export_configs
     SET last_failure_at = now(),
         last_error = p_error,
         failure_count = failure_count + 1,
         updated_at = now()
   WHERE id = v_config;

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.nack_siem_outbox(UUID, UUID, TEXT) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Admin-facing RPCs (called from manage-siem-exports edge fn)
-- ─────────────────────────────────────────────────────────────────────────────

-- list_siem_configs: workspace:admin:manage. Returns rows WITHOUT
-- signing_secret — secrets are write-only from the UI's perspective.
CREATE OR REPLACE FUNCTION public.list_siem_configs(
  p_user_id TEXT,
  p_organization_id UUID
) RETURNS TABLE (
  id               UUID,
  label            TEXT,
  endpoint_url     TEXT,
  format           public.siem_format,
  event_filter     TEXT[],
  is_active        BOOLEAN,
  last_success_at  TIMESTAMPTZ,
  last_failure_at  TIMESTAMPTZ,
  last_error       TEXT,
  failure_count    INT,
  created_by       TEXT,
  created_at       TIMESTAMPTZ,
  updated_at       TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:admin:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:admin:manage required';
  END IF;

  RETURN QUERY
    SELECT c.id, c.label, c.endpoint_url, c.format, c.event_filter, c.is_active,
           c.last_success_at, c.last_failure_at, c.last_error, c.failure_count,
           c.created_by, c.created_at, c.updated_at
      FROM public.siem_export_configs c
     WHERE c.organization_id = p_organization_id
     ORDER BY c.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_siem_configs(TEXT, UUID) TO authenticated, service_role;

-- upsert_siem_config: workspace:admin:manage. Creates or updates a
-- config. If p_id is NULL, creates a new row. signing_secret is
-- REQUIRED on create and optional on update (NULL = keep existing).
CREATE OR REPLACE FUNCTION public.upsert_siem_config(
  p_user_id         TEXT,
  p_id              UUID,
  p_organization_id UUID,
  p_label           TEXT,
  p_endpoint_url    TEXT,
  p_format          public.siem_format,
  p_signing_secret  TEXT,
  p_event_filter    TEXT[],
  p_is_active       BOOLEAN
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_id UUID;
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:admin:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:admin:manage required';
  END IF;

  IF p_id IS NULL THEN
    IF p_signing_secret IS NULL OR char_length(p_signing_secret) < 16 THEN
      RAISE EXCEPTION 'signing_secret must be >= 16 characters on create';
    END IF;
    INSERT INTO public.siem_export_configs
      (organization_id, label, endpoint_url, format, signing_secret, event_filter, is_active, created_by)
    VALUES
      (p_organization_id, p_label, p_endpoint_url, p_format, p_signing_secret, p_event_filter, p_is_active, p_user_id)
    RETURNING id INTO v_new_id;

    PERFORM public.log_audit_event(
      'siem_export.config_created', 'siem_export_config', v_new_id::text,
      jsonb_build_object('organization_id', p_organization_id, 'label', p_label, 'endpoint_url', p_endpoint_url, 'format', p_format)
    );
    RETURN v_new_id;
  ELSE
    UPDATE public.siem_export_configs
       SET label         = p_label,
           endpoint_url  = p_endpoint_url,
           format        = p_format,
           signing_secret = COALESCE(p_signing_secret, signing_secret),
           event_filter  = p_event_filter,
           is_active     = p_is_active,
           updated_at    = now()
     WHERE id = p_id AND organization_id = p_organization_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'config not found'; END IF;

    PERFORM public.log_audit_event(
      'siem_export.config_updated', 'siem_export_config', p_id::text,
      jsonb_build_object('organization_id', p_organization_id, 'label', p_label, 'endpoint_url', p_endpoint_url, 'is_active', p_is_active)
    );
    RETURN p_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.upsert_siem_config(TEXT, UUID, UUID, TEXT, TEXT, public.siem_format, TEXT, TEXT[], BOOLEAN)
  TO authenticated, service_role;

-- delete_siem_config: workspace:admin:manage. Cascades to outbox rows.
CREATE OR REPLACE FUNCTION public.delete_siem_config(
  p_user_id TEXT,
  p_id      UUID
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org UUID;
BEGIN
  SELECT organization_id INTO v_org FROM public.siem_export_configs WHERE id = p_id;
  IF v_org IS NULL THEN RETURN FALSE; END IF;

  IF NOT public.has_permission(p_user_id, 'workspace:admin:manage', v_org, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:admin:manage required';
  END IF;

  DELETE FROM public.siem_export_configs WHERE id = p_id;

  PERFORM public.log_audit_event(
    'siem_export.config_deleted', 'siem_export_config', p_id::text,
    jsonb_build_object('organization_id', v_org)
  );
  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_siem_config(TEXT, UUID) TO authenticated, service_role;

-- get_siem_config_secret: edge-fn-only helper (service_role) to fetch
-- the signing_secret for dispatch. NOT exposed to authenticated users —
-- the signing_secret is write-only from the UI.
CREATE OR REPLACE FUNCTION public.get_siem_config_secret(p_id UUID)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT signing_secret FROM public.siem_export_configs WHERE id = p_id;
$$;

GRANT EXECUTE ON FUNCTION public.get_siem_config_secret(UUID) TO service_role;
