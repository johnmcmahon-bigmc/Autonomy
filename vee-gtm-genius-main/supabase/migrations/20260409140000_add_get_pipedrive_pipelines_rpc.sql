-- Add SECURITY DEFINER RPCs so the React client can read pipedrive_pipelines
-- and pipedrive_stages under this project's Clerk + publishable-key setup.
--
-- Background
-- ──────────
-- PipedrivePipelineSettings.tsx currently does direct `.from('pipedrive_pipelines')`
-- and `.from('pipedrive_stages')` queries. Those queries hit the team-member
-- RLS policies defined in 20260408000002_pipedrive_integration.sql, which
-- match on bare `auth.uid()::text`. Under Clerk auth (publishable-key client)
-- `auth.uid()` is always null, so the SELECT silently returns zero rows — and
-- the Pipeline Settings card renders "No pipelines found yet" even when the
-- sync has written rows to the tables.
--
-- 20260409120000_fix_sync_log_rpcs_clerk_identity.sql already acknowledged
-- this and rebuilt every get_*_sync_logs RPC to accept `p_user_id text` as
-- an explicit parameter (mirroring get_integrations_for_product). This
-- migration extends the same pattern to pipelines + stages so
-- PipedrivePipelineSettings can render without relying on browser-side RLS.
--
-- Scope: Pipedrive pipelines + stages only. All other Pipedrive tables
-- continue to be written by the service-role sync runner; the React layer
-- only needs direct read access to these two.

-- ── Drop any prior signatures so re-running is idempotent ─────────────────
DROP FUNCTION IF EXISTS public.get_pipedrive_pipelines(uuid);
DROP FUNCTION IF EXISTS public.get_pipedrive_pipelines(text, uuid);
DROP FUNCTION IF EXISTS public.get_pipedrive_stages(uuid);
DROP FUNCTION IF EXISTS public.get_pipedrive_stages(text, uuid);

-- ── get_pipedrive_pipelines ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_pipedrive_pipelines(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE (
  pipedrive_pipeline_id text,
  name                  text,
  active                boolean,
  order_nr              integer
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

  -- Team-membership gate: only return pipelines for integrations the caller
  -- actually belongs to via the integrations → products → portfolios →
  -- team_members chain.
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
    SELECT
      pp.pipedrive_pipeline_id,
      pp.name,
      pp.active,
      pp.order_nr
    FROM public.pipedrive_pipelines pp
    WHERE pp.integration_id = p_integration_id
    ORDER BY pp.order_nr NULLS LAST, pp.name NULLS LAST;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_pipedrive_pipelines(text, uuid)
  TO authenticated, anon;

-- ── get_pipedrive_stages ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_pipedrive_stages(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS TABLE (
  pipedrive_stage_id    text,
  pipedrive_pipeline_id text,
  name                  text,
  order_nr              integer,
  deal_probability      integer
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
    SELECT
      ps.pipedrive_stage_id,
      ps.pipedrive_pipeline_id,
      ps.name,
      ps.order_nr,
      ps.deal_probability
    FROM public.pipedrive_stages ps
    WHERE ps.integration_id = p_integration_id
    ORDER BY ps.order_nr NULLS LAST, ps.name NULLS LAST;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_pipedrive_stages(text, uuid)
  TO authenticated, anon;
