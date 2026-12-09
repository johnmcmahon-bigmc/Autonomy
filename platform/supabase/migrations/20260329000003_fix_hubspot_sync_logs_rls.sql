-- Fix: hubspot_sync_logs SELECT policy used auth.uid() which is always NULL
-- with Clerk auth, causing the client to silently receive 0 rows even when
-- logs exist. Replace with get_current_clerk_user_id() — the same pattern
-- used by all other tables in this project (e.g. integrations).

DROP POLICY IF EXISTS "Users can view hubspot_sync_logs for their integrations" ON public.hubspot_sync_logs;

CREATE POLICY "Users can view hubspot_sync_logs for their integrations"
  ON public.hubspot_sync_logs
  FOR SELECT
  TO public
  USING (
    EXISTS (
      SELECT 1
      FROM integrations i
      JOIN products pr ON pr.id = i.product_id
      JOIN portfolios p  ON p.id  = pr.portfolio_id
      JOIN team_members tm ON tm.team_id = p.team_id
      WHERE i.id = hubspot_sync_logs.integration_id
        AND tm.user_id = get_current_clerk_user_id()
    )
  );
