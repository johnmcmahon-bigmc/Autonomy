
-- Fix the bootstrap RPC to match schema (portfolios.team_id) and name portfolio after product
CREATE OR REPLACE FUNCTION public.create_org_with_team_and_member_clerk(
  org_name text,
  product_name text,
  user_id text
)
RETURNS TABLE(organization_id uuid, team_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  new_org_id uuid;
  new_team_id uuid;
  new_portfolio_id uuid;
  new_product_id uuid;
BEGIN
  -- 1) Organization
  INSERT INTO public.organizations (name)
  VALUES (org_name)
  RETURNING id INTO new_org_id;

  -- 2) Default team in org
  INSERT INTO public.teams (organization_id, name)
  VALUES (new_org_id, 'Default Team')
  RETURNING id INTO new_team_id;

  -- 3) Add user as Owner
  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (new_team_id, user_id, 'Owner');

  -- 4) Portfolio named after flagship product, belongs to team
  INSERT INTO public.portfolios (team_id, name)
  VALUES (new_team_id, product_name)
  RETURNING id INTO new_portfolio_id;

  -- 5) Product under that portfolio
  INSERT INTO public.products (portfolio_id, name)
  VALUES (new_portfolio_id, product_name)
  RETURNING id INTO new_product_id;

  -- Keep return shape the same to minimize frontend changes
  RETURN QUERY SELECT new_org_id AS organization_id, new_team_id AS team_id;
END;
$function$;

-- Harden permissions
REVOKE ALL ON FUNCTION public.create_org_with_team_and_member_clerk(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_org_with_team_and_member_clerk(text, text, text) TO anon, authenticated;
