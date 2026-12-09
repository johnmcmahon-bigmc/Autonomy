-- Pipedrive CRM integration — second core CRM after HubSpot.
--
-- Creates the full pipedrive_* schema (pipelines, stages, deals, persons,
-- organizations, activities, notes, files metadata, field mappings, sync logs),
-- a SECURITY DEFINER RPC for the React layer to read sync logs with a Clerk
-- identity fallback, a nightly cron trigger, and a pg_cron entry at 03:30 UTC
-- (staggered ~90 min off HubSpot's 02:00 UTC run).
--
-- Architectural notes:
--   * Every API call must go to the per-company api_domain captured during
--     OAuth (not a fixed host like HubSpot). The api_domain is stored in
--     integrations.connection_data.api_domain.
--   * Custom field hashes (40-char keys) are cached in pipedrive_field_mappings
--     so the React layer can resolve them to human-readable labels without
--     re-hitting /dealFields every render.
--   * Files are stored as METADATA ONLY for v1.0 — no binary streaming.

-- ── Extensions (idempotent) ───────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- ── pipedrive_pipelines ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_pipelines (
  id                    uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id        uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_pipeline_id text        NOT NULL,
  name                  text,
  active                boolean     DEFAULT true,
  order_nr              integer,
  raw                   jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_pipeline_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_pipelines_integration_idx
  ON public.pipedrive_pipelines (integration_id);

-- ── pipedrive_stages ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_stages (
  id                    uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id        uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_stage_id    text        NOT NULL,
  pipedrive_pipeline_id text,
  name                  text,
  order_nr              integer,
  deal_probability      integer,
  raw                   jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_stage_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_stages_integration_idx
  ON public.pipedrive_stages (integration_id);
CREATE INDEX IF NOT EXISTS pipedrive_stages_pipeline_idx
  ON public.pipedrive_stages (integration_id, pipedrive_pipeline_id);

-- ── pipedrive_organizations ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_organizations (
  id                 uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id     uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_org_id   text        NOT NULL,
  name               text,
  address            text,
  owner_id           text,
  owner_name         text,
  add_time           timestamptz,
  update_time        timestamptz,
  custom_fields      jsonb,
  raw                jsonb,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_org_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_organizations_integration_idx
  ON public.pipedrive_organizations (integration_id);

-- ── pipedrive_persons ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_persons (
  id                  uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id      uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_person_id text        NOT NULL,
  name                text,
  email               jsonb,
  phone               jsonb,
  org_id              text,
  owner_id            text,
  owner_name          text,
  add_time            timestamptz,
  update_time         timestamptz,
  custom_fields       jsonb,
  raw                 jsonb,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_person_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_persons_integration_idx
  ON public.pipedrive_persons (integration_id);
CREATE INDEX IF NOT EXISTS pipedrive_persons_org_idx
  ON public.pipedrive_persons (integration_id, org_id);

-- ── pipedrive_deals ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_deals (
  id                uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id    uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_deal_id text        NOT NULL,
  title             text,
  value             numeric,
  currency          text,
  status            text,        -- 'open' | 'won' | 'lost' | 'deleted'
  pipeline_id       text,
  stage_id          text,
  pipeline_label    text,
  stage_label       text,
  person_id         text,
  org_id            text,
  owner_id          text,
  owner_name        text,
  add_time          timestamptz,
  update_time       timestamptz,
  close_time        timestamptz,
  won_time          timestamptz,
  lost_time         timestamptz,
  lost_reason       text,
  expected_close_date date,
  custom_fields     jsonb,
  raw               jsonb,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_deal_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_deals_integration_idx
  ON public.pipedrive_deals (integration_id);
CREATE INDEX IF NOT EXISTS pipedrive_deals_pipeline_idx
  ON public.pipedrive_deals (integration_id, pipeline_id);
CREATE INDEX IF NOT EXISTS pipedrive_deals_status_idx
  ON public.pipedrive_deals (integration_id, status);
CREATE INDEX IF NOT EXISTS pipedrive_deals_close_idx
  ON public.pipedrive_deals (integration_id, close_time);

-- ── pipedrive_activities ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_activities (
  id                    uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id        uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_activity_id text        NOT NULL,
  type                  text,
  subject               text,
  note                  text,
  due_date              date,
  due_time              text,
  done                  boolean,
  deal_id               text,
  person_id             text,
  org_id                text,
  owner_id              text,
  add_time              timestamptz,
  update_time           timestamptz,
  marked_as_done_time   timestamptz,
  raw                   jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_activity_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_activities_integration_idx
  ON public.pipedrive_activities (integration_id);
CREATE INDEX IF NOT EXISTS pipedrive_activities_deal_idx
  ON public.pipedrive_activities (integration_id, deal_id);

-- ── pipedrive_notes ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_notes (
  id                 uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id     uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_note_id  text        NOT NULL,
  content            text,
  deal_id            text,
  person_id          text,
  org_id             text,
  user_id            text,
  add_time           timestamptz,
  update_time        timestamptz,
  raw                jsonb,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_note_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_notes_integration_idx
  ON public.pipedrive_notes (integration_id);
CREATE INDEX IF NOT EXISTS pipedrive_notes_deal_idx
  ON public.pipedrive_notes (integration_id, deal_id);

-- ── pipedrive_files (metadata only — NO binary storage) ───────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_files (
  id                 uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id     uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipedrive_file_id  text        NOT NULL,
  file_name          text,
  file_size          bigint,
  file_type          text,
  url                text,
  deal_id            text,
  person_id          text,
  org_id             text,
  add_time           timestamptz,
  update_time        timestamptz,
  raw                jsonb,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, pipedrive_file_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_files_integration_idx
  ON public.pipedrive_files (integration_id);
CREATE INDEX IF NOT EXISTS pipedrive_files_deal_idx
  ON public.pipedrive_files (integration_id, deal_id);

-- ── pipedrive_field_mappings (hash → label cache) ────────────────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_field_mappings (
  id                uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id    uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  object_type       text        NOT NULL,  -- 'deal' | 'person' | 'organization'
  field_key         text        NOT NULL,  -- 40-char Pipedrive hash
  field_label       text,
  field_type        text,
  options           jsonb,
  last_refreshed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, object_type, field_key)
);
CREATE INDEX IF NOT EXISTS pipedrive_field_mappings_integration_idx
  ON public.pipedrive_field_mappings (integration_id);

-- ── pipedrive_deal_attributions (mirror of hubspot_deal_attributions) ────
CREATE TABLE IF NOT EXISTS public.pipedrive_deal_attributions (
  id                     uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deal_id                uuid        NOT NULL REFERENCES public.pipedrive_deals(id) ON DELETE CASCADE,
  tactic_id              uuid        NOT NULL,
  attribution_confidence numeric,
  attribution_reason     text,
  utm_match_data         jsonb,
  created_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE(deal_id, tactic_id)
);
CREATE INDEX IF NOT EXISTS pipedrive_deal_attributions_deal_idx
  ON public.pipedrive_deal_attributions (deal_id);
CREATE INDEX IF NOT EXISTS pipedrive_deal_attributions_tactic_idx
  ON public.pipedrive_deal_attributions (tactic_id);

ALTER TABLE public.pipedrive_deal_attributions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role bypass for pipedrive_deal_attributions" ON public.pipedrive_deal_attributions;
CREATE POLICY "Service role bypass for pipedrive_deal_attributions"
  ON public.pipedrive_deal_attributions FOR ALL
  TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Team members can view pipedrive_deal_attributions" ON public.pipedrive_deal_attributions;
CREATE POLICY "Team members can view pipedrive_deal_attributions"
  ON public.pipedrive_deal_attributions FOR SELECT
  TO authenticated
  USING (
    deal_id IN (
      SELECT d.id FROM public.pipedrive_deals d
      JOIN public.integrations i ON i.id = d.integration_id
      JOIN public.products p ON p.id = i.product_id
      JOIN public.portfolios pf ON pf.id = p.portfolio_id
      JOIN public.team_members tm ON tm.team_id = pf.team_id
      WHERE tm.user_id = auth.uid()::text
    )
  );

-- ── pipedrive_sync_logs (mirror of hubspot_sync_logs shape) ───────────────
CREATE TABLE IF NOT EXISTS public.pipedrive_sync_logs (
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
    CHECK (sync_source IN ('manual', 'automated_nightly', 'initial')),
  pipeline_snapshot jsonb
);
CREATE INDEX IF NOT EXISTS pipedrive_sync_logs_integration_started_idx
  ON public.pipedrive_sync_logs (integration_id, started_at DESC);

-- ── RLS: enable + team-member policies for every pipedrive_* table ───────
ALTER TABLE public.pipedrive_pipelines     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_stages        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_persons       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_deals         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_activities    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_notes         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_files         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_field_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipedrive_sync_logs     ENABLE ROW LEVEL SECURITY;

-- Helper to emit the standard two policies (service_role bypass + team-member SELECT)
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'pipedrive_pipelines',
    'pipedrive_stages',
    'pipedrive_organizations',
    'pipedrive_persons',
    'pipedrive_deals',
    'pipedrive_activities',
    'pipedrive_notes',
    'pipedrive_files',
    'pipedrive_field_mappings',
    'pipedrive_sync_logs'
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

-- ── RPC: get_pipedrive_sync_logs (SECURITY DEFINER + Clerk fallback) ─────
-- Mirrors the rebuilt get_hubspot_sync_logs (20260408000001). Returns SETOF
-- so the React layer always gets the full row shape.
DROP FUNCTION IF EXISTS public.get_pipedrive_sync_logs(uuid);

CREATE OR REPLACE FUNCTION public.get_pipedrive_sync_logs(p_integration_id uuid)
RETURNS SETOF public.pipedrive_sync_logs
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text;
BEGIN
  -- Resolve caller identity: auth.uid() first, then app.current_user_id GUC
  -- (set by the Supabase client when the React app is authed via Clerk).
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
    FROM   public.pipedrive_sync_logs
    WHERE  integration_id = p_integration_id
    ORDER  BY started_at DESC
    LIMIT  50;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_pipedrive_sync_logs(uuid) TO authenticated, anon;

-- ── Nightly trigger: 03:30 UTC ───────────────────────────────────────────
-- Staggered ~90 min off HubSpot's 02:00 UTC slot.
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
        'sync_types',     '["field_mappings","pipelines","persons","organizations","deals","activities","notes","files_metadata"]'::jsonb,
        'sync_source',    'automated_nightly'
      )
    );
  END LOOP;
END;
$$;

-- Schedule: every day at 03:30 UTC
DO $$
BEGIN
  -- Unschedule any prior entry so re-running this migration is idempotent
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'pipedrive-nightly-sync') THEN
    PERFORM cron.unschedule('pipedrive-nightly-sync');
  END IF;
  PERFORM cron.schedule(
    'pipedrive-nightly-sync',
    '30 3 * * *',
    'SELECT public.trigger_pipedrive_nightly_sync()'
  );
END $$;

-- ── updated_at triggers (reuse existing update_updated_at_column) ────────
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'pipedrive_pipelines',
    'pipedrive_stages',
    'pipedrive_organizations',
    'pipedrive_persons',
    'pipedrive_deals',
    'pipedrive_activities',
    'pipedrive_notes',
    'pipedrive_files'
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
