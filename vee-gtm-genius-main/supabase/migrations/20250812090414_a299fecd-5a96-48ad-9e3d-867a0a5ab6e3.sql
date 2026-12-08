
CREATE OR REPLACE FUNCTION public.ensure_workspace_for_user_clerk(
  user_id text,
  org_name text,
  product_name text
)
RETURNS TABLE(
  organization_id uuid,
  team_id uuid,
  portfolio_id uuid,
  product_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  -- Use a local variable to avoid ambiguity with columns named user_id
  uid text := user_id;

  existing_team uuid;
  existing_org uuid;
  port_id uuid;
  prod_id uuid;
BEGIN
  -- If the user already belongs to a team, reuse that org/team
  SELECT tm.team_id INTO existing_team
  FROM public.team_members tm
  WHERE tm.user_id = uid
  LIMIT 1;

  IF existing_team IS NOT NULL THEN
    SELECT t.organization_id INTO existing_org
    FROM public.teams t
    WHERE t.id = existing_team;

    -- Ensure there is a portfolio on this team
    SELECT p.id INTO port_id
    FROM public.portfolios p
    WHERE p.team_id = existing_team
    ORDER BY p.created_at
    LIMIT 1;

    IF port_id IS NULL THEN
      INSERT INTO public.portfolios (team_id, name)
      VALUES (existing_team, COALESCE(product_name, 'Primary Product'))
      RETURNING id INTO port_id;
    END IF;

    -- Ensure there is at least one product under the portfolio
    SELECT pr.id INTO prod_id
    FROM public.products pr
    WHERE pr.portfolio_id = port_id
    ORDER BY pr.created_at
    LIMIT 1;

    IF prod_id IS NULL THEN
      INSERT INTO public.products (portfolio_id, name)
      VALUES (port_id, COALESCE(product_name, 'Primary Product'))
      RETURNING id INTO prod_id;
    END IF;

    RETURN QUERY SELECT existing_org, existing_team, port_id, prod_id;
    RETURN;
  END IF;

  -- Otherwise, create a new org/team/member/portfolio/product
  INSERT INTO public.organizations (name)
  VALUES (COALESCE(org_name, 'My Organization'))
  RETURNING id INTO existing_org;

  INSERT INTO public.teams (organization_id, name)
  VALUES (existing_org, 'Default Team')
  RETURNING id INTO existing_team;

  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (existing_team, uid, 'Owner');

  INSERT INTO public.portfolios (team_id, name)
  VALUES (existing_team, COALESCE(product_name, 'Primary Product'))
  RETURNING id INTO port_id;

  INSERT INTO public.products (portfolio_id, name)
  VALUES (port_id, COALESCE(product_name, 'Primary Product'))
  RETURNING id INTO prod_id;

  RETURN QUERY SELECT existing_org, existing_team, port_id, prod_id;
END;
$function$;
