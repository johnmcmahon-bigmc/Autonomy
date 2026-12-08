-- Migration: Lightfield integration — full read/write schema.
--
-- Mirrors the architectural patterns established by HubSpot and Pipedrive:
--   * One row per integration in public.integrations (encrypted secret in
--     integration_secrets — Lightfield uses Bearer API keys, not OAuth, so
--     the refresh_token column is null and the API key lives in
--     encrypted_access_token).
--   * Per-object tables keyed by (integration_id, lightfield_id) so the same
--     workspace can be synced multiple times without dup rows.
--   * Sync logs table + SECURITY DEFINER RPC for the React layer with the
--     Clerk-identity fallback we use elsewhere.
--   * Nightly pg_cron entry at 04:00 UTC (staggered ~30 min off Pipedrive's
--     03:30 UTC run).
--
-- Field shape matches src/lib/integrationSchemaRegistry.ts so the Data
-- Formatter "Extract Specific Data" UI can resolve every column without an
-- adapter.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- ── lightfield_accounts ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lightfield_accounts (
  id                      uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id          uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  lightfield_id           text        NOT NULL,
  name                    text,
  domain                  text,
  industry                text,
  employees               integer,
  arr                     numeric,
  lifecycle_stage         text,
  health                  text,
  risk_score              numeric,
  owner_email             text,
  owner_name              text,
  tags                    text[]      DEFAULT '{}',
  properties              jsonb       DEFAULT '{}'::jsonb,
  raw                     jsonb,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, lightfield_id)
);
CREATE INDEX IF NOT EXISTS lightfield_accounts_integration_idx
  ON public.lightfield_accounts (integration_id);
CREATE INDEX IF NOT EXISTS lightfield_accounts_health_idx
  ON public.lightfield_accounts (integration_id, health);

-- ── lightfield_contacts ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lightfield_contacts (
  id                          uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id              uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  lightfield_id               text        NOT NULL,
  email                       text,
  first_name                  text,
  last_name                   text,
  role                        text,
  seniority                   text,
  buying_committee_role       text,
  account_lightfield_id       text,
  last_meeting_at             timestamptz,
  last_transcript_mention_at  timestamptz,
  engagement_score            numeric,
  persona_classification      text,
  properties                  jsonb       DEFAULT '{}'::jsonb,
  raw                         jsonb,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, lightfield_id)
);
CREATE INDEX IF NOT EXISTS lightfield_contacts_integration_idx
  ON public.lightfield_contacts (integration_id);
CREATE INDEX IF NOT EXISTS lightfield_contacts_account_idx
  ON public.lightfield_contacts (integration_id, account_lightfield_id);

-- ── lightfield_opportunities ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lightfield_opportunities (
  id                        uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id            uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  lightfield_id             text        NOT NULL,
  name                      text,
  stage                     text,
  forecast_category         text,
  value                     numeric,
  win_probability           numeric,
  risk_flags                text[]      DEFAULT '{}',
  account_lightfield_id     text,
  owner_email               text,
  owner_name                text,
  close_date                date,
  competitors_mentioned     text[]      DEFAULT '{}',
  last_meeting_at           timestamptz,
  sentiment_trajectory      numeric,
  days_in_stage             integer,
  properties                jsonb       DEFAULT '{}'::jsonb,
  raw                       jsonb,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, lightfield_id)
);
CREATE INDEX IF NOT EXISTS lightfield_opportunities_integration_idx
  ON public.lightfield_opportunities (integration_id);
CREATE INDEX IF NOT EXISTS lightfield_opportunities_account_idx
  ON public.lightfield_opportunities (integration_id, account_lightfield_id);
CREATE INDEX IF NOT EXISTS lightfield_opportunities_stage_idx
  ON public.lightfield_opportunities (integration_id, stage);

-- ── lightfield_meetings ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lightfield_meetings (
  id                          uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id              uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  lightfield_id               text        NOT NULL,
  title                       text,
  participants                jsonb       DEFAULT '[]'::jsonb,
  start_time                  timestamptz,
  end_time                    timestamptz,
  recording_url               text,
  summary                     text,
  topics                      text[]      DEFAULT '{}',
  sentiment_score             numeric,
  account_lightfield_id       text,
  opportunity_lightfield_id   text,
  raw                         jsonb,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, lightfield_id)
);
CREATE INDEX IF NOT EXISTS lightfield_meetings_integration_idx
  ON public.lightfield_meetings (integration_id);
CREATE INDEX IF NOT EXISTS lightfield_meetings_account_idx
  ON public.lightfield_meetings (integration_id, account_lightfield_id);
CREATE INDEX IF NOT EXISTS lightfield_meetings_opportunity_idx
  ON public.lightfield_meetings (integration_id, opportunity_lightfield_id);
CREATE INDEX IF NOT EXISTS lightfield_meetings_start_idx
  ON public.lightfield_meetings (integration_id, start_time DESC);

-- ── lightfield_transcripts ────────────────────────────────────────────────
-- Stored separately from meetings because transcripts are large blobs that
-- we don't always need to hydrate. Foreign key by lightfield_id, not uuid,
-- so the records can be ingested in any order during a sync.
CREATE TABLE IF NOT EXISTS public.lightfield_transcripts (
  id                        uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id            uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  lightfield_id             text        NOT NULL,
  meeting_lightfield_id     text,
  transcript                text,
  summary                   text,
  topics                    text[]      DEFAULT '{}',
  objections                text[]      DEFAULT '{}',
  competitors_mentioned     text[]      DEFAULT '{}',
  next_actions              text[]      DEFAULT '{}',
  feature_requests          text[]      DEFAULT '{}',
  churn_signals             text[]      DEFAULT '{}',
  expansion_signals         text[]      DEFAULT '{}',
  sentiment_score           numeric,
  sentiment_trajectory      jsonb       DEFAULT '[]'::jsonb,
  raw                       jsonb,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, lightfield_id)
);
CREATE INDEX IF NOT EXISTS lightfield_transcripts_integration_idx
  ON public.lightfield_transcripts (integration_id);
CREATE INDEX IF NOT EXISTS lightfield_transcripts_meeting_idx
  ON public.lightfield_transcripts (integration_id, meeting_lightfield_id);

-- ── lightfield_notes ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lightfield_notes (
  id                      uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id          uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  lightfield_id           text        NOT NULL,
  body                    text,
  note_type               text,
  timestamp               timestamptz,
  author_email            text,
  author_name             text,
  record_lightfield_id    text,
  record_type             text,
  raw                     jsonb,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, lightfield_id)
);
CREATE INDEX IF NOT EXISTS lightfield_notes_integration_idx
  ON public.lightfield_notes (integration_id);
CREATE INDEX IF NOT EXISTS lightfield_notes_record_idx
  ON public.lightfield_notes (integration_id, record_type, record_lightfield_id);

-- ── lightfield_tasks ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lightfield_tasks (
  id                      uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id          uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  lightfield_id           text        NOT NULL,
  title                   text,
  description             text,
  task_type               text,
  status                  text,
  due_date                date,
  owner_email             text,
  owner_name              text,
  record_lightfield_id    text,
  record_type             text,
  raw                     jsonb,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, lightfield_id)
);
CREATE INDEX IF NOT EXISTS lightfield_tasks_integration_idx
  ON public.lightfield_tasks (integration_id);
CREATE INDEX IF NOT EXISTS lightfield_tasks_status_idx
  ON public.lightfield_tasks (integration_id, status);

-- ── lightfield_field_definitions ──────────────────────────────────────────
-- Caches the response from /v1/{object}/definitions so the React query
-- builder can render custom fields without a round-trip on every render.
CREATE TABLE IF NOT EXISTS public.lightfield_field_definitions (
  id              uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id  uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  object_type     text        NOT NULL,   -- 'accounts' | 'contacts' | 'opportunities' | 'tasks'
  field_key       text        NOT NULL,
  field_label     text,
  field_type      text,
  is_custom       boolean     DEFAULT false,
  raw             jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, object_type, field_key)
);
CREATE INDEX IF NOT EXISTS lightfield_field_definitions_object_idx
  ON public.lightfield_field_definitions (integration_id, object_type);

-- ── lightfield_sync_logs ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.lightfield_sync_logs (
  id                uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id    uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  sync_type         text        NOT NULL,
  status            text        NOT NULL DEFAULT 'running',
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
CREATE INDEX IF NOT EXISTS lightfield_sync_logs_integration_started_idx
  ON public.lightfield_sync_logs (integration_id, started_at DESC);

-- ── RLS + policies (mirror pipedrive pattern) ─────────────────────────────
ALTER TABLE public.lightfield_accounts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lightfield_contacts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lightfield_opportunities     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lightfield_meetings          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lightfield_transcripts       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lightfield_notes             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lightfield_tasks             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lightfield_field_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lightfield_sync_logs         ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'lightfield_accounts',
    'lightfield_contacts',
    'lightfield_opportunities',
    'lightfield_meetings',
    'lightfield_transcripts',
    'lightfield_notes',
    'lightfield_tasks',
    'lightfield_field_definitions',
    'lightfield_sync_logs'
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

-- ── RPC: get_lightfield_sync_logs (mirror get_pipedrive_sync_logs) ────────
DROP FUNCTION IF EXISTS public.get_lightfield_sync_logs(text, uuid);

CREATE OR REPLACE FUNCTION public.get_lightfield_sync_logs(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS SETOF public.lightfield_sync_logs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Authorise via team membership on the integration's product
  IF NOT EXISTS (
    SELECT 1
    FROM public.integrations i
    JOIN public.products p     ON p.id = i.product_id
    JOIN public.portfolios pf  ON pf.id = p.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE i.id = p_integration_id
      AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Not authorised to read sync logs for this integration';
  END IF;

  RETURN QUERY
  SELECT *
  FROM public.lightfield_sync_logs
  WHERE integration_id = p_integration_id
  ORDER BY started_at DESC
  LIMIT 20;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_lightfield_sync_logs(text, uuid) TO authenticated, anon;

-- ── Nightly cron trigger function ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trigger_lightfield_nightly_sync()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  i_id   uuid;
  fn_url text;
BEGIN
  fn_url := current_setting('app.lightfield_sync_url', true);
  IF fn_url IS NULL OR fn_url = '' THEN
    -- Without the URL set (e.g. local dev) the nightly trigger is a no-op.
    RAISE NOTICE 'app.lightfield_sync_url not set — skipping Lightfield nightly sync';
    RETURN;
  END IF;

  FOR i_id IN
    SELECT id FROM public.integrations WHERE integration_type = 'lightfield'
  LOOP
    PERFORM net.http_post(
      url := fn_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.service_role_key', true)
      ),
      body := jsonb_build_object(
        'integration_id', i_id,
        'sync_types', ARRAY[
          'accounts', 'contacts', 'opportunities',
          'meetings', 'transcripts', 'notes', 'tasks'
        ],
        'sync_source', 'automated_nightly'
      )
    );
  END LOOP;
END;
$$;

-- Stagger ~30 min off Pipedrive's 03:30 UTC run.
SELECT cron.schedule(
  'lightfield-nightly-sync',
  '0 4 * * *',
  $$ SELECT public.trigger_lightfield_nightly_sync(); $$
);
