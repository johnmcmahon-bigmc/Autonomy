-- SendGrid integration — transactional email, dynamic templates, sender sync.
--
-- V1 scope (per approved plan):
--   * API-key auth (stored encrypted in integration_secrets — no OAuth flow)
--   * Two sub-entity tables: sendgrid_templates, sendgrid_senders
--   * sendgrid_sync_logs (shape-compatible with the unified IntegrationSyncCard)
--   * Three SECURITY DEFINER RPCs: templates, senders, sync_logs
--     — all accept explicit p_user_id text (Clerk identity) like
--       20260409120000_fix_sync_log_rpcs_clerk_identity.sql
--   * Nightly cron at 04:30 UTC (staggered 60 min off Pipedrive's 03:30)
--
-- Out of scope: event webhooks, unsubscribe groups, categories autocomplete,
-- template editing, attachments. These all land in v1.1+.

-- ── Extensions (idempotent) ───────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- ── sendgrid_templates ────────────────────────────────────────────────────
-- Mirrors the variables list from the active version's subject + html_content,
-- so the Delivery node can render a per-variable mapping UI without refetching
-- SendGrid on every render.
CREATE TABLE IF NOT EXISTS public.sendgrid_templates (
  id                      uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id          uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  sendgrid_template_id    text        NOT NULL,
  name                    text,
  generation              text,        -- 'dynamic' | 'legacy'
  active_version_id       text,
  active_version_subject  text,
  variables               text[]      DEFAULT '{}'::text[],
  updated_at_remote       timestamptz,
  raw                     jsonb,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, sendgrid_template_id)
);
CREATE INDEX IF NOT EXISTS sendgrid_templates_integration_idx
  ON public.sendgrid_templates (integration_id);

-- ── sendgrid_senders ──────────────────────────────────────────────────────
-- Merges both verified senders (/v3/verified_senders) and legacy single-sender
-- verification (/v3/senders). sender_type distinguishes the two.
CREATE TABLE IF NOT EXISTS public.sendgrid_senders (
  id                 uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id     uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  sender_type        text        NOT NULL,  -- 'verified' | 'single'
  sendgrid_sender_id text,
  from_email         text        NOT NULL,
  from_name          text,
  verified           boolean     DEFAULT false,
  raw                jsonb,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, from_email)
);
CREATE INDEX IF NOT EXISTS sendgrid_senders_integration_idx
  ON public.sendgrid_senders (integration_id);

-- ── sendgrid_sync_logs (mirror of pipedrive_sync_logs shape) ──────────────
CREATE TABLE IF NOT EXISTS public.sendgrid_sync_logs (
  id                uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id    uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  sync_type         text        NOT NULL,
  status            text        NOT NULL DEFAULT 'running',  -- 'running' | 'completed' | 'failed'
  records_processed integer     DEFAULT 0,
  records_created   integer     DEFAULT 0,
  records_updated   integer     DEFAULT 0,
  error_message     text,
  started_at        timestamptz NOT NULL DEFAULT now(),
  completed_at      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  sync_source       text        NOT NULL DEFAULT 'manual'
    CHECK (sync_source IN ('manual', 'automated_nightly', 'initial'))
);
CREATE INDEX IF NOT EXISTS sendgrid_sync_logs_integration_started_idx
  ON public.sendgrid_sync_logs (integration_id, started_at DESC);

-- ── RLS: enable + team-member policies for every sendgrid_* table ────────
ALTER TABLE public.sendgrid_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sendgrid_senders   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sendgrid_sync_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'sendgrid_templates',
    'sendgrid_senders',
    'sendgrid_sync_logs'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Service role bypass for %I" ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY "Service role bypass for %I" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
      t, t
    );

    EXECUTE format('DROP POLICY IF EXISTS "Team members can view %I" ON public.%I', t, t);
    EXECUTE format(
      $p$
      CREATE POLICY "Team members can view %I"
        ON public.%I FOR SELECT
        TO authenticated
        USING (
          integration_id IN (
            SELECT i.id FROM public.integrations i
            JOIN public.products p ON p.id = i.product_id
            JOIN public.portfolios pf ON pf.id = p.portfolio_id
            JOIN public.team_members tm ON tm.team_id = pf.team_id
            WHERE tm.user_id = auth.uid()::text
          )
        )
      $p$,
      t, t
    );
  END LOOP;
END $$;

-- ── RPC: get_sendgrid_sync_logs (SECURITY DEFINER + explicit p_user_id) ──
-- Matches the pattern rebuilt in 20260409120000_fix_sync_log_rpcs_clerk_identity.
-- Accepts p_user_id text because Clerk + publishable-key setups leave
-- auth.uid() null, so we can't use it as the identity source.
DROP FUNCTION IF EXISTS public.get_sendgrid_sync_logs(uuid);
DROP FUNCTION IF EXISTS public.get_sendgrid_sync_logs(text, uuid);

CREATE OR REPLACE FUNCTION public.get_sendgrid_sync_logs(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE (
  id                uuid,
  integration_id    uuid,
  sync_type         text,
  status            text,
  records_processed integer,
  records_created   integer,
  records_updated   integer,
  error_message     text,
  started_at        timestamptz,
  completed_at      timestamptz,
  sync_source       text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    p  ON p.id       = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = p_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT l.id, l.integration_id, l.sync_type, l.status, l.records_processed,
         l.records_created, l.records_updated, l.error_message, l.started_at,
         l.completed_at, l.sync_source
  FROM   public.sendgrid_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  50;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_sendgrid_sync_logs(text, uuid) TO authenticated, anon;

-- ── RPC: get_sendgrid_templates ──────────────────────────────────────────
DROP FUNCTION IF EXISTS public.get_sendgrid_templates(text, uuid);

CREATE OR REPLACE FUNCTION public.get_sendgrid_templates(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE (
  id                     uuid,
  integration_id         uuid,
  sendgrid_template_id   text,
  name                   text,
  generation             text,
  active_version_id      text,
  active_version_subject text,
  variables              text[],
  updated_at_remote      timestamptz,
  updated_at             timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    p  ON p.id       = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = p_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT t.id, t.integration_id, t.sendgrid_template_id, t.name, t.generation,
         t.active_version_id, t.active_version_subject, t.variables,
         t.updated_at_remote, t.updated_at
  FROM   public.sendgrid_templates t
  WHERE  t.integration_id = p_integration_id
  ORDER  BY t.name NULLS LAST;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_sendgrid_templates(text, uuid) TO authenticated, anon;

-- ── RPC: get_sendgrid_senders ────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.get_sendgrid_senders(text, uuid);

CREATE OR REPLACE FUNCTION public.get_sendgrid_senders(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE (
  id                 uuid,
  integration_id     uuid,
  sender_type        text,
  sendgrid_sender_id text,
  from_email         text,
  from_name          text,
  verified           boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    p  ON p.id       = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = p_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT s.id, s.integration_id, s.sender_type, s.sendgrid_sender_id,
         s.from_email, s.from_name, s.verified
  FROM   public.sendgrid_senders s
  WHERE  s.integration_id = p_integration_id
  ORDER  BY s.verified DESC, s.from_email;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_sendgrid_senders(text, uuid) TO authenticated, anon;

-- ── Nightly trigger: 04:30 UTC ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trigger_sendgrid_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_integration_id uuid;
  v_url text := current_setting('app.settings.supabase_url', true);
  v_key text := current_setting('app.settings.service_role_key', true);
BEGIN
  FOR v_integration_id IN
    SELECT id FROM integrations WHERE integration_type = 'sendgrid'
  LOOP
    PERFORM net.http_post(
      url     := v_url || '/functions/v1/sendgrid-sync',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || v_key
      ),
      body    := jsonb_build_object(
        'integration_id', v_integration_id::text,
        'sync_types',     '["templates","senders"]'::jsonb,
        'sync_source',    'automated_nightly'
      )
    );
  END LOOP;
END;
$$;

-- Schedule: every day at 04:30 UTC
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sendgrid-nightly-sync') THEN
    PERFORM cron.unschedule('sendgrid-nightly-sync');
  END IF;
  PERFORM cron.schedule(
    'sendgrid-nightly-sync',
    '30 4 * * *',
    'SELECT public.trigger_sendgrid_nightly_sync()'
  );
END $$;

-- ── updated_at triggers (reuse existing update_updated_at_column) ────────
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'sendgrid_templates',
    'sendgrid_senders'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON public.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()',
      t, t
    );
  END LOOP;
END $$;
