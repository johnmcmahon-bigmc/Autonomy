
-- Recreate with SECURITY DEFINER so bootstrap writes are allowed under RLS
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
  new_portfolio_id uuid;
  new_product_id uuid;
  new_team_id uuid;
BEGIN
  -- Create a new organization
  INSERT INTO public.organizations (name)
  VALUES (org_name)
  RETURNING id INTO new_org_id;

  -- Create a portfolio under the new organization
  INSERT INTO public.portfolios (organization_id, name)
  VALUES (new_org_id, CONCAT(org_name, ' Portfolio'))
  RETURNING id INTO new_portfolio_id;

  -- Create a default product under the new portfolio
  INSERT INTO public.products (portfolio_id, name)
  VALUES (new_portfolio_id, product_name)
  RETURNING id INTO new_product_id;

  -- Create a default team for the organization
  INSERT INTO public.teams (organization_id, name)
  VALUES (new_org_id, 'Default Team')
  RETURNING id INTO new_team_id;

  -- Add the user as the owner of the new team (user_id is text for Clerk)
  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (new_team_id, user_id, 'Owner');

  RETURN QUERY SELECT new_org_id AS organization_id, new_team_id AS team_id;
END;
$function$;

-- Lock down and grant explicit execution rights
REVOKE ALL ON FUNCTION public.create_org_with_team_and_member_clerk(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_org_with_team_and_member_clerk(text, text, text) TO anon, authenticated;
