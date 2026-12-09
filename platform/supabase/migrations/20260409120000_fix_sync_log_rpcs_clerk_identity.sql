-- Fix every get_*_sync_logs RPC so the Sync Activity timeline renders again.
--
-- Background
-- ──────────
-- 20260407200002_unified_sync_log_rpcs.sql (Linear/Productboard/Canny/ProdPad/
-- Jira) and 20260408000001_rebuild_get_hubspot_sync_logs.sql (HubSpot) plus
-- 20260408000002_pipedrive_integration.sql (Pipedrive) all moved the
-- get_*_sync_logs RPCs to an identity-resolution pattern that only works when
-- either:
--   * auth.uid() is populated (requires a native Supabase Auth JWT), or
--   * current_setting('app.current_user_id', true) is set on the session.
--
-- Under this project's Clerk + publishable-key setup neither ever holds a
-- value, so every RPC short-circuits at the team-membership check and returns
-- zero rows. The Integrations page shows "Last synced …" from the integration
-- row but the Sync Activity timeline appears empty.
--
-- Fix
-- ───
-- Mirror the working pattern already used by get_integrations_for_product
-- (20260315140000_add_integration_rpcs.sql): accept p_user_id as an explicit
-- parameter, verify team membership against that directly, and return the
-- rows. The React layer already has the Clerk user.id via useAuth() and
-- passes it the same way it does for get_integrations_for_product.
--
-- Scope: every integration whose page uses an IntegrationSyncCard.
--   hubspot, pipedrive, linear, productboard, canny, prodpad, jira
--
-- Safety: each CREATE is preceded by a DROP for BOTH possible prior
-- signatures (single-arg and any stale 2-arg variant), so re-running the
-- migration is idempotent regardless of which earlier variant is currently
-- installed.

-- ── Drop every prior signature ─────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.get_hubspot_sync_logs(uuid);
DROP FUNCTION IF EXISTS public.get_hubspot_sync_logs(text, uuid);
DROP FUNCTION IF EXISTS public.get_pipedrive_sync_logs(uuid);
DROP FUNCTION IF EXISTS public.get_pipedrive_sync_logs(text, uuid);
DROP FUNCTION IF EXISTS public.get_linear_sync_logs(uuid);
DROP FUNCTION IF EXISTS public.get_linear_sync_logs(text, uuid);
DROP FUNCTION IF EXISTS public.get_productboard_sync_logs(uuid);
DROP FUNCTION IF EXISTS public.get_productboard_sync_logs(text, uuid);
DROP FUNCTION IF EXISTS public.get_canny_sync_logs(uuid);
DROP FUNCTION IF EXISTS public.get_canny_sync_logs(text, uuid);
DROP FUNCTION IF EXISTS public.get_prodpad_sync_logs(uuid);
DROP FUNCTION IF EXISTS public.get_prodpad_sync_logs(text, uuid);
DROP FUNCTION IF EXISTS public.get_jira_sync_logs(uuid);
DROP FUNCTION IF EXISTS public.get_jira_sync_logs(text, uuid);

-- ── hubspot ────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_hubspot_sync_logs(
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
  FROM   public.hubspot_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  50;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_hubspot_sync_logs(text, uuid) TO authenticated, anon;

-- ── pipedrive ──────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_pipedrive_sync_logs(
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
  FROM   public.pipedrive_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  50;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_pipedrive_sync_logs(text, uuid) TO authenticated, anon;

-- ── linear ─────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_linear_sync_logs(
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
  FROM   public.linear_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  50;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_linear_sync_logs(text, uuid) TO authenticated, anon;

-- ── productboard ───────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_productboard_sync_logs(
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
  FROM   public.productboard_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  50;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_productboard_sync_logs(text, uuid) TO authenticated, anon;

-- ── canny ──────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_canny_sync_logs(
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
  FROM   public.canny_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  50;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_canny_sync_logs(text, uuid) TO authenticated, anon;

-- ── prodpad ────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_prodpad_sync_logs(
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
  FROM   public.prodpad_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  50;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_prodpad_sync_logs(text, uuid) TO authenticated, anon;

-- ── jira ───────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_jira_sync_logs(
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
  FROM   public.jira_sync_logs l
  WHERE  l.integration_id = p_integration_id
  ORDER  BY l.started_at DESC
  LIMIT  50;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_jira_sync_logs(text, uuid) TO authenticated, anon;
