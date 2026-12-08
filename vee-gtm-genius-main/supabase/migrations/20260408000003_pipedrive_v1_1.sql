-- Pipedrive v1.1 — webhooks, writes-back, leads, products, dedicated audit card.
--
-- Adds:
--   * pipedrive_leads        — Pipedrive's pre-deal funnel stage
--   * pipedrive_products     — catalog items used by deals
--   * pipedrive_webhooks     — registered webhook subscriptions (1 row per Pipedrive webhook ID)
--   * pipedrive_webhook_events — audit log of every webhook delivery this instance receives
--
-- RPCs:
--   * get_pipedrive_object_counts     — total rows per object type (for the new audit card)
--   * get_pipedrive_webhook_subscriptions — list active webhook subscriptions
--   * get_pipedrive_webhook_events    — recent webhook delivery feed (for the audit card)
--
-- All new tables follow the same RLS pattern as v1.0 tables: service_role bypass
-- + team-members SELECT via the integrations → products → portfolios → team_members
-- join chain.

-- ── pipedrive_leads ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_leads (
  id                   uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id       uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_lead_id    text        NOT NULL,
  title                text,
  value_amount         numeric,
  value_currency       text,
  label_ids            jsonb,
  person_id            text,
  org_id               text,
  owner_id             text,
  owner_name           text,
  source_name          text,
  was_seen             boolean,
  add_time             timestamptz,
  update_time          timestamptz,
  expected_close_date  date,
  custom_fields        jsonb,
  raw                  jsonb,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_lead_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_leads_integration_idx
  ON public.pipedrive_leads (integration_id);

-- ── pipedrive_products ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_products (
  id                    uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id        uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_product_id  text        NOT NULL,
  name                  text,
  code                  text,
  description           text,
  unit                  text,
  tax                   numeric,
  active_flag           boolean,
  selectable            boolean,
  owner_id              text,
  prices                jsonb,
  add_time              timestamptz,
  update_time           timestamptz,
  custom_fields         jsonb,
  raw                   jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_product_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_products_integration_idx
  ON public.pipedrive_products (integration_id);

-- ── pipedrive_webhooks ────────────────────────────────────────────────────
-- One row per Pipedrive webhook subscription we own. Created on connect,
-- destroyed on disconnect.
CREATE TABLE IF NOT EXISTS public.pipedrive_webhooks (
  id                       uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id           uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_webhook_id     text        NOT NULL,
  event_action             text        NOT NULL,   -- 'create' | 'change' | 'delete' | '*'
  event_object             text        NOT NULL,   -- 'deal' | 'person' | 'organization' | 'activity' | 'note' | 'lead' | 'product' | '*'
  subscription_url         text        NOT NULL,
  http_auth_user           text,
  is_active                boolean     NOT NULL DEFAULT true,
  last_delivery_at         timestamptz,
  last_delivery_status     text,
  last_error_message       text,
  raw                      jsonb,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_webhook_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_webhooks_integration_idx
  ON public.pipedrive_webhooks (integration_id);

-- ── pipedrive_webhook_events ──────────────────────────────────────────────
-- Audit log of webhook deliveries. Every POST to /pipedrive-webhook
-- appends one row here so the PipedriveAuditCard can render the feed.
CREATE TABLE IF NOT EXISTS public.pipedrive_webhook_events (
  id                  uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id      uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_webhook_id text,
  event_action        text,            -- 'create' | 'change' | 'delete'
  event_object        text,            -- 'deal' | 'person' | ...
  object_id           text,
  event_payload       jsonb,
  processed           boolean     NOT NULL DEFAULT false,
  processing_error    text,
  received_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pipedrive_webhook_events_integration_received_idx
  ON public.pipedrive_webhook_events (integration_id, received_at DESC);

-- ── RLS ───────────────────────────────────────────────────────────────────
ALTER TABLE public.pipedrive_leads           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_products        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_webhooks        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_webhook_events  ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'pipedrive_leads',
    'pipedrive_products',
    'pipedrive_webhooks',
    'pipedrive_webhook_events'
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

-- ── updated_at triggers for the new mutable tables ───────────────────────
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'pipedrive_leads',
    'pipedrive_products',
    'pipedrive_webhooks'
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

-- ── RPC: get_pipedrive_object_counts ─────────────────────────────────────
-- One row of counts for the PipedriveAuditCard.
DROP FUNCTION IF EXISTS public.get_pipedrive_object_counts(uuid);

CREATE OR REPLACE FUNCTION public.get_pipedrive_object_counts(p_integration_id uuid)
RETURNS TABLE (
  deals         bigint,
  persons       bigint,
  organizations bigint,
  activities    bigint,
  notes         bigint,
  files         bigint,
  leads         bigint,
  products      bigint,
  pipelines     bigint,
  stages        bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text;
BEGIN
  v_user_id := COALESCE(
    NULLIF(auth.uid()::text, ''),
    NULLIF(current_setting('app.current_user_id', true), '')
  );

  IF v_user_id IS NULL OR v_user_id = '' THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    p  ON p.id       = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = v_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    (SELECT count(*) FROM public.pipedrive_deals         WHERE integration_id = p_integration_id),
    (SELECT count(*) FROM public.pipedrive_persons       WHERE integration_id = p_integration_id),
    (SELECT count(*) FROM public.pipedrive_organizations WHERE integration_id = p_integration_id),
    (SELECT count(*) FROM public.pipedrive_activities    WHERE integration_id = p_integration_id),
    (SELECT count(*) FROM public.pipedrive_notes         WHERE integration_id = p_integration_id),
    (SELECT count(*) FROM public.pipedrive_files         WHERE integration_id = p_integration_id),
    (SELECT count(*) FROM public.pipedrive_leads         WHERE integration_id = p_integration_id),
    (SELECT count(*) FROM public.pipedrive_products      WHERE integration_id = p_integration_id),
    (SELECT count(*) FROM public.pipedrive_pipelines     WHERE integration_id = p_integration_id),
    (SELECT count(*) FROM public.pipedrive_stages        WHERE integration_id = p_integration_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_pipedrive_object_counts(uuid) TO authenticated, anon;

-- ── RPC: get_pipedrive_webhook_subscriptions ─────────────────────────────
DROP FUNCTION IF EXISTS public.get_pipedrive_webhook_subscriptions(uuid);

CREATE OR REPLACE FUNCTION public.get_pipedrive_webhook_subscriptions(p_integration_id uuid)
RETURNS SETOF public.pipedrive_webhooks
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text;
BEGIN
  v_user_id := COALESCE(
    NULLIF(auth.uid()::text, ''),
    NULLIF(current_setting('app.current_user_id', true), '')
  );

  IF v_user_id IS NULL OR v_user_id = '' THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    p  ON p.id       = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = v_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT *
    FROM   public.pipedrive_webhooks
    WHERE  integration_id = p_integration_id
    ORDER  BY event_object, event_action;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_pipedrive_webhook_subscriptions(uuid) TO authenticated, anon;

-- ── RPC: get_pipedrive_webhook_events ────────────────────────────────────
DROP FUNCTION IF EXISTS public.get_pipedrive_webhook_events(uuid, integer);

CREATE OR REPLACE FUNCTION public.get_pipedrive_webhook_events(
  p_integration_id uuid,
  p_limit          integer DEFAULT 25
)
RETURNS SETOF public.pipedrive_webhook_events
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text;
BEGIN
  v_user_id := COALESCE(
    NULLIF(auth.uid()::text, ''),
    NULLIF(current_setting('app.current_user_id', true), '')
  );

  IF v_user_id IS NULL OR v_user_id = '' THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    p  ON p.id       = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = v_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT *
    FROM   public.pipedrive_webhook_events
    WHERE  integration_id = p_integration_id
    ORDER  BY received_at DESC
    LIMIT  GREATEST(COALESCE(p_limit, 25), 1);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_pipedrive_webhook_events(uuid, integer) TO authenticated, anon;

-- ── Update nightly trigger to include leads + products ──────────────────
CREATE OR REPLACE FUNCTION public.trigger_pipedrive_nightly_sync()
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
    SELECT id FROM integrations WHERE integration_type = 'pipedrive'
  LOOP
    PERFORM net.http_post(
      url     := v_url || '/functions/v1/pipedrive-sync',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || v_key
      ),
      body    := jsonb_build_object(
        'integration_id', v_integration_id::text,
        'sync_types',     '["field_mappings","pipelines","persons","organizations","deals","activities","notes","files_metadata","leads","products"]'::jsonb,
        'sync_source',    'automated_nightly'
      )
    );
  END LOOP;
END;
$$;
