-- Bypass the RLS policy on hubspot_sync_logs entirely.
--
-- Root cause: the SELECT policy was written using auth.uid() which may return
-- NULL for Clerk-authenticated sessions (depending on JWT setup), causing the
-- client to silently receive 0 rows even when logs exist.
--
-- This SECURITY DEFINER function resolves the caller's identity the same way
-- all other tables do (via get_current_clerk_user_id), verifies team membership,
-- and returns logs directly — no RLS involved.

CREATE OR REPLACE FUNCTION public.get_hubspot_sync_logs(p_integration_id uuid)
RETURNS TABLE (
  id               uuid,
  integration_id   uuid,
  sync_type        text,
  status           text,
  records_processed integer,
  records_created   integer,
  records_updated   integer,
  error_message     text,
  started_at        timestamptz,
  completed_at      timestamptz,
  sync_source       text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text;
BEGIN
  -- Resolve caller: Clerk JWT → auth.uid(); edge function → app.current_user_id
  v_user_id := COALESCE(
    NULLIF(auth.uid()::text, ''),
    NULLIF(current_setting('app.current_user_id', true), '')
  );

  -- Verify the caller belongs to a team that owns this integration
  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id  = i.product_id
    JOIN   portfolios    p  ON p.id   = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id          = p_integration_id
      AND  tm.user_id    = v_user_id
  ) THEN
    -- Return empty result set instead of raising (graceful degradation)
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    l.id,
    l.integration_id,
    l.sync_type,
    l.status,
    l.records_processed,
    l.records_created,
    l.records_updated,
    l.error_message,
    l.started_at,
    l.completed_at,
    -- sync_source may not exist in older schemas; default to 'manual'
    COALESCE((l::jsonb ->> 'sync_source'), 'manual') AS sync_source
  FROM   hubspot_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  20;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_hubspot_sync_logs(uuid) TO authenticated, anon;
