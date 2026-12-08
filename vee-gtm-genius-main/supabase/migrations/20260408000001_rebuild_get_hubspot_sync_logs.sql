-- Rebuild get_hubspot_sync_logs with SECURITY DEFINER + Clerk identity fallback.
--
-- Supersedes:
--   * 20260330000020_get_hubspot_sync_logs_rpc.sql  (RETURNS TABLE with fixed
--     column list — drifted from the table shape and omitted pipeline_snapshot)
--   * 20260331112147_f9ce1cf3-b6f3-4d9b-89e1-5c65bb44074c.sql  (RETURNS SETOF
--     but removed the identity check entirely — any caller could read any rows)
--
-- Goals:
--   1. RETURNS SETOF hubspot_sync_logs so the React layer always gets the full
--      row shape (sync_source, pipeline_snapshot, started_at, etc.) without a
--      hand-rolled column list that silently drops new columns.
--   2. Clerk identity fallback: resolve caller via auth.uid() first, then the
--      edge-function-supplied app.current_user_id GUC. Under Clerk sessions
--      auth.uid() is NULL; the GUC path is the real identity.
--   3. Return empty rather than raising when identity is missing — graceful
--      degradation for unauthenticated edge contexts.
--   4. Raise the row limit to 50 so a single multi-phase HubSpot run
--      (pipelines + contacts + companies + deals + tickets + notes + meetings
--      + optional custom objects) fits comfortably on the timeline without
--      truncation.

-- Drop the older RETURNS TABLE variant first so CREATE OR REPLACE can swap to
-- RETURNS SETOF without a type mismatch error.
DROP FUNCTION IF EXISTS public.get_hubspot_sync_logs(uuid);

CREATE OR REPLACE FUNCTION public.get_hubspot_sync_logs(p_integration_id uuid)
RETURNS SETOF public.hubspot_sync_logs
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text;
BEGIN
  -- Resolve caller identity: Clerk JWT → auth.uid() first, then edge-function
  -- GUC (app.current_user_id) which is set by the supabase client when the
  -- React app is authed via Clerk rather than Supabase auth.
  v_user_id := COALESCE(
    NULLIF(auth.uid()::text, ''),
    NULLIF(current_setting('app.current_user_id', true), '')
  );

  IF v_user_id IS NULL OR v_user_id = '' THEN
    RETURN;
  END IF;

  -- Verify the caller belongs to a team that owns this integration.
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
    FROM   public.hubspot_sync_logs
    WHERE  integration_id = p_integration_id
    ORDER  BY started_at DESC
    LIMIT  50;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_hubspot_sync_logs(uuid) TO authenticated, anon;
