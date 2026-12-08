-- RPCs to read Linear data, bypassing RLS (which silently fails on pooled connections).
-- Each verifies user access via team_members before returning rows.
-- Returns SETOF so PostgREST filter chaining (.eq, .gte, .order, etc.) works on the result.

CREATE OR REPLACE FUNCTION public.get_linear_projects_for_integration(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS SETOF public.linear_projects
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   integrations i
    JOIN   products     pr ON pr.id = i.product_id
    JOIN   portfolios   po ON po.id = pr.portfolio_id
    JOIN   team_members tm ON tm.team_id = po.team_id
    WHERE  i.id        = p_integration_id
      AND  tm.user_id  = p_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT * FROM public.linear_projects
    WHERE  integration_id = p_integration_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_linear_issues_for_integration(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS SETOF public.linear_issues
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   integrations i
    JOIN   products     pr ON pr.id = i.product_id
    JOIN   portfolios   po ON po.id = pr.portfolio_id
    JOIN   team_members tm ON tm.team_id = po.team_id
    WHERE  i.id        = p_integration_id
      AND  tm.user_id  = p_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT * FROM public.linear_issues
    WHERE  integration_id = p_integration_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_linear_releases_for_integration(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS SETOF public.linear_releases
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   integrations i
    JOIN   products     pr ON pr.id = i.product_id
    JOIN   portfolios   po ON po.id = pr.portfolio_id
    JOIN   team_members tm ON tm.team_id = po.team_id
    WHERE  i.id        = p_integration_id
      AND  tm.user_id  = p_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT * FROM public.linear_releases
    WHERE  integration_id = p_integration_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_linear_teams_for_integration(
  p_user_id        text,
  p_integration_id uuid
)
RETURNS SETOF public.linear_teams
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   integrations i
    JOIN   products     pr ON pr.id = i.product_id
    JOIN   portfolios   po ON po.id = pr.portfolio_id
    JOIN   team_members tm ON tm.team_id = po.team_id
    WHERE  i.id        = p_integration_id
      AND  tm.user_id  = p_user_id
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
    SELECT * FROM public.linear_teams
    WHERE  integration_id = p_integration_id;
END;
$$;
