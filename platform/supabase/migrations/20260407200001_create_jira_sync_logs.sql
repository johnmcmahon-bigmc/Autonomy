-- Jira sync log table — brings Jira onto the same unified Sync Activity pattern as
-- HubSpot, Linear, Productboard, Canny and ProdPad. Mirrors hubspot_sync_logs minus
-- the HubSpot-specific pipeline_snapshot column.

CREATE TABLE IF NOT EXISTS public.jira_sync_logs (
  id                uuid        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id    uuid        NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
  sync_type         text        NOT NULL,  -- 'boards' | 'epics' | 'stories' | 'releases'
  status            text        NOT NULL DEFAULT 'running',  -- 'running' | 'completed' | 'failed'
  records_processed integer     DEFAULT 0,
  records_created   integer     DEFAULT 0,
  records_updated   integer     DEFAULT 0,
  error_message     text,
  started_at        timestamptz NOT NULL DEFAULT now(),
  completed_at      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  sync_source       text        NOT NULL DEFAULT 'manual'
    CHECK (sync_source IN ('manual', 'automated_nightly'))
);

CREATE INDEX IF NOT EXISTS jira_sync_logs_integration_started_idx
  ON public.jira_sync_logs (integration_id, started_at DESC);

ALTER TABLE public.jira_sync_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role bypass for jira_sync_logs" ON public.jira_sync_logs;
CREATE POLICY "Service role bypass for jira_sync_logs"
  ON public.jira_sync_logs FOR ALL
  TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Team members can view jira_sync_logs" ON public.jira_sync_logs;
CREATE POLICY "Team members can view jira_sync_logs"
  ON public.jira_sync_logs FOR SELECT
  TO authenticated
  USING (
    integration_id IN (
      SELECT i.id FROM public.integrations i
      JOIN public.products p ON p.id = i.product_id
      JOIN public.portfolios pf ON pf.id = p.portfolio_id
      JOIN public.team_members tm ON tm.team_id = pf.team_id
      WHERE tm.user_id = auth.uid()::text
    )
  );
