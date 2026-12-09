-- RPCs to read Productboard data, bypassing RLS (which silently fails on pooled connections).
-- Each verifies user access via team_members before returning rows.
-- Returns SETOF so PostgREST filter chaining (.eq, .ilike, .order, etc.) works on the result.

-- ── get_productboard_features_for_integration ──────────────────────────────

CREATE OR REPLACE FUNCTION public.get_productboard_features_for_integration(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS SETOF public.productboard_features
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN RETURN; END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    po ON po.id      = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = po.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = p_user_id
  ) THEN RETURN; END IF;

  RETURN QUERY
    SELECT * FROM public.productboard_features
    WHERE  integration_id = p_integration_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_productboard_features_for_integration(text, uuid) TO authenticated, anon;

-- ── get_productboard_releases_for_integration ──────────────────────────────

CREATE OR REPLACE FUNCTION public.get_productboard_releases_for_integration(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS SETOF public.productboard_releases
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN RETURN; END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    po ON po.id      = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = po.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = p_user_id
  ) THEN RETURN; END IF;

  RETURN QUERY
    SELECT * FROM public.productboard_releases
    WHERE  integration_id = p_integration_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_productboard_releases_for_integration(text, uuid) TO authenticated, anon;

-- ── get_productboard_components_for_integration ────────────────────────────

CREATE OR REPLACE FUNCTION public.get_productboard_components_for_integration(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS SETOF public.productboard_components
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN RETURN; END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM   integrations  i
    JOIN   products      pr ON pr.id      = i.product_id
    JOIN   portfolios    po ON po.id      = pr.portfolio_id
    JOIN   team_members  tm ON tm.team_id = po.team_id
    WHERE  i.id       = p_integration_id
      AND  tm.user_id = p_user_id
  ) THEN RETURN; END IF;

  RETURN QUERY
    SELECT * FROM public.productboard_components
    WHERE  integration_id = p_integration_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_productboard_components_for_integration(text, uuid) TO authenticated, anon;

-- Notify PostgREST to pick up schema changes
NOTIFY pgrst, 'reload schema';
