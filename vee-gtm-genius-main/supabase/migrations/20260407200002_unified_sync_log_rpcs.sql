-- Unified sync log RPCs for every integration with a *_sync_logs table.
--
-- Why: HubSpot already has a SECURITY DEFINER RPC (get_hubspot_sync_logs) that
-- bypasses RLS to work around Clerk sessions where auth.uid() is NULL. The peer
-- integration tables hit the exact same edge case but fetch sync logs via direct
-- table reads, which silently return 0 rows. These peer RPCs fix that and let the
-- frontend use the same RPC-with-fallback pattern HubSpot uses.
--
-- Access chain (matches get_hubspot_sync_logs):
--   integrations → products → portfolios → team_members
--   Identity resolved via auth.uid() + app.current_user_id (Clerk JWT or edge context).

-- ── linear ───────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_linear_sync_logs(p_integration_id uuid)
RETURNS TABLE (
  id                 uuid,
  integration_id     uuid,
  sync_type          text,
  status             text,
  records_processed  integer,
  records_created    integer,
  records_updated    integer,
  error_message      text,
  started_at         timestamptz,
  completed_at       timestamptz,
  sync_source        text
)
LANGUAGE plpgsql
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

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id  = i.product_id
    JOIN   portfolios    p  ON p.id   = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = v_user_id
  ) THEN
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
    COALESCE((l::jsonb ->> 'sync_source'), 'manual') AS sync_source
  FROM   linear_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  20;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_linear_sync_logs(uuid) TO authenticated, anon;

-- ── productboard ─────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_productboard_sync_logs(p_integration_id uuid)
RETURNS TABLE (
  id                 uuid,
  integration_id     uuid,
  sync_type          text,
  status             text,
  records_processed  integer,
  records_created    integer,
  records_updated    integer,
  error_message      text,
  started_at         timestamptz,
  completed_at       timestamptz,
  sync_source        text
)
LANGUAGE plpgsql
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

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id  = i.product_id
    JOIN   portfolios    p  ON p.id   = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = v_user_id
  ) THEN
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
    COALESCE((l::jsonb ->> 'sync_source'), 'manual') AS sync_source
  FROM   productboard_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  20;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_productboard_sync_logs(uuid) TO authenticated, anon;

-- ── canny ────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_canny_sync_logs(p_integration_id uuid)
RETURNS TABLE (
  id                 uuid,
  integration_id     uuid,
  sync_type          text,
  status             text,
  records_processed  integer,
  records_created    integer,
  records_updated    integer,
  error_message      text,
  started_at         timestamptz,
  completed_at       timestamptz,
  sync_source        text
)
LANGUAGE plpgsql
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

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id  = i.product_id
    JOIN   portfolios    p  ON p.id   = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = v_user_id
  ) THEN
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
    COALESCE((l::jsonb ->> 'sync_source'), 'manual') AS sync_source
  FROM   canny_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  20;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_canny_sync_logs(uuid) TO authenticated, anon;

-- ── prodpad ──────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_prodpad_sync_logs(p_integration_id uuid)
RETURNS TABLE (
  id                 uuid,
  integration_id     uuid,
  sync_type          text,
  status             text,
  records_processed  integer,
  records_created    integer,
  records_updated    integer,
  error_message      text,
  started_at         timestamptz,
  completed_at       timestamptz,
  sync_source        text
)
LANGUAGE plpgsql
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

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id  = i.product_id
    JOIN   portfolios    p  ON p.id   = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = v_user_id
  ) THEN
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
    COALESCE((l::jsonb ->> 'sync_source'), 'manual') AS sync_source
  FROM   prodpad_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  20;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_prodpad_sync_logs(uuid) TO authenticated, anon;

-- ── jira ─────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_jira_sync_logs(p_integration_id uuid)
RETURNS TABLE (
  id                 uuid,
  integration_id     uuid,
  sync_type          text,
  status             text,
  records_processed  integer,
  records_created    integer,
  records_updated    integer,
  error_message      text,
  started_at         timestamptz,
  completed_at       timestamptz,
  sync_source        text
)
LANGUAGE plpgsql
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

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id  = i.product_id
    JOIN   portfolios    p  ON p.id   = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = p.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = v_user_id
  ) THEN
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
    l.sync_source
  FROM   jira_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  20;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_jira_sync_logs(uuid) TO authenticated, anon;
