-- HubSpot Integration Expansion
-- Adds: owner_name, churn columns, company_hubspot_id to deals/companies
--       New tables: hubspot_pipelines, hubspot_stages, hubspot_tickets,
--                   hubspot_notes, hubspot_meetings
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Extend hubspot_deals ──────────────────────────────────────────────────
ALTER TABLE public.hubspot_deals
  ADD COLUMN IF NOT EXISTS owner_name          text,
  ADD COLUMN IF NOT EXISTS company_hubspot_id  text,
  ADD COLUMN IF NOT EXISTS is_closed_lost      boolean,
  ADD COLUMN IF NOT EXISTS is_closed_won       boolean,
  ADD COLUMN IF NOT EXISTS closed_lost_reason  text;

-- ── 2. Extend hubspot_companies ──────────────────────────────────────────────
ALTER TABLE public.hubspot_companies
  ADD COLUMN IF NOT EXISTS owner_name text;

-- ── 3. hubspot_pipelines ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hubspot_pipelines (
  id              uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id  uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  hubspot_id      text        NOT NULL,
  label           text,
  object_type     text,          -- 'deals' | 'tickets'
  display_order   integer,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, hubspot_id, object_type)
);

ALTER TABLE public.hubspot_pipelines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role bypass for hubspot_pipelines"
  ON public.hubspot_pipelines FOR ALL
  TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Team members can view hubspot_pipelines"
  ON public.hubspot_pipelines FOR SELECT
  TO authenticated
  USING (
    integration_id IN (
      SELECT i.id FROM public.integrations i
      JOIN public.products p ON p.id = i.product_id
      JOIN public.portfolios pf ON pf.id = p.portfolio_id
      JOIN public.team_members tm ON tm.team_id = pf.team_id
      WHERE tm.user_id = auth.uid()
    )
  );

-- ── 4. hubspot_stages ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hubspot_stages (
  id                   uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id       uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  pipeline_hubspot_id  text        NOT NULL,
  hubspot_id           text        NOT NULL,
  label                text,
  object_type          text,
  display_order        integer,
  metadata             jsonb,
  created_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, hubspot_id, object_type)
);

ALTER TABLE public.hubspot_stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role bypass for hubspot_stages"
  ON public.hubspot_stages FOR ALL
  TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Team members can view hubspot_stages"
  ON public.hubspot_stages FOR SELECT
  TO authenticated
  USING (
    integration_id IN (
      SELECT i.id FROM public.integrations i
      JOIN public.products p ON p.id = i.product_id
      JOIN public.portfolios pf ON pf.id = p.portfolio_id
      JOIN public.team_members tm ON tm.team_id = pf.team_id
      WHERE tm.user_id = auth.uid()
    )
  );

-- ── 5. hubspot_tickets ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hubspot_tickets (
  id                    uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id        uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  hubspot_id            text        NOT NULL,
  subject               text,
  content               text,
  pipeline              text,
  pipeline_stage        text,
  pipeline_label        text,
  pipeline_stage_label  text,
  priority              text,
  category              text,
  ticket_owner          text,
  owner_name            text,
  company_hubspot_id    text,
  company_name          text,
  create_date           timestamptz,
  closed_date           timestamptz,
  last_modified_date    timestamptz,
  properties            jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, hubspot_id)
);

ALTER TABLE public.hubspot_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role bypass for hubspot_tickets"
  ON public.hubspot_tickets FOR ALL
  TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Team members can view hubspot_tickets"
  ON public.hubspot_tickets FOR SELECT
  TO authenticated
  USING (
    integration_id IN (
      SELECT i.id FROM public.integrations i
      JOIN public.products p ON p.id = i.product_id
      JOIN public.portfolios pf ON pf.id = p.portfolio_id
      JOIN public.team_members tm ON tm.team_id = pf.team_id
      WHERE tm.user_id = auth.uid()
    )
  );

-- ── 6. hubspot_notes ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hubspot_notes (
  id              uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id  uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  hubspot_id      text        NOT NULL,
  body            text,
  timestamp       timestamptz,
  owner_id        text,
  owner_name      text,
  deal_hubspot_id text,
  properties      jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, hubspot_id)
);

ALTER TABLE public.hubspot_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role bypass for hubspot_notes"
  ON public.hubspot_notes FOR ALL
  TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Team members can view hubspot_notes"
  ON public.hubspot_notes FOR SELECT
  TO authenticated
  USING (
    integration_id IN (
      SELECT i.id FROM public.integrations i
      JOIN public.products p ON p.id = i.product_id
      JOIN public.portfolios pf ON pf.id = p.portfolio_id
      JOIN public.team_members tm ON tm.team_id = pf.team_id
      WHERE tm.user_id = auth.uid()
    )
  );

-- ── 7. hubspot_meetings ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.hubspot_meetings (
  id              uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id  uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  hubspot_id      text        NOT NULL,
  title           text,
  body            text,
  internal_notes  text,
  start_time      timestamptz,
  end_time        timestamptz,
  deal_hubspot_id text,
  properties      jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE(integration_id, hubspot_id)
);

ALTER TABLE public.hubspot_meetings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role bypass for hubspot_meetings"
  ON public.hubspot_meetings FOR ALL
  TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "Team members can view hubspot_meetings"
  ON public.hubspot_meetings FOR SELECT
  TO authenticated
  USING (
    integration_id IN (
      SELECT i.id FROM public.integrations i
      JOIN public.products p ON p.id = i.product_id
      JOIN public.portfolios pf ON pf.id = p.portfolio_id
      JOIN public.team_members tm ON tm.team_id = pf.team_id
      WHERE tm.user_id = auth.uid()
    )
  );

-- ── 8. Performance indexes ────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_hubspot_tickets_integration ON public.hubspot_tickets(integration_id);
CREATE INDEX IF NOT EXISTS idx_hubspot_tickets_company     ON public.hubspot_tickets(company_hubspot_id);
CREATE INDEX IF NOT EXISTS idx_hubspot_notes_integration   ON public.hubspot_notes(integration_id);
CREATE INDEX IF NOT EXISTS idx_hubspot_notes_deal          ON public.hubspot_notes(deal_hubspot_id);
CREATE INDEX IF NOT EXISTS idx_hubspot_meetings_integration ON public.hubspot_meetings(integration_id);
CREATE INDEX IF NOT EXISTS idx_hubspot_meetings_deal       ON public.hubspot_meetings(deal_hubspot_id);
CREATE INDEX IF NOT EXISTS idx_hubspot_deals_company       ON public.hubspot_deals(company_hubspot_id);
CREATE INDEX IF NOT EXISTS idx_hubspot_stages_pipeline     ON public.hubspot_stages(pipeline_hubspot_id);
