-- Migration to add stored procedure for creating an organization, portfolio, product, team and team member in a single transaction

-- This function wraps multiple inserts into a single call. It creates an organization, a portfolio linked to that organization,
-- a product under that portfolio, a default team for the organization, and then adds a user as an owner in that team.
-- It returns the IDs of the newly created organization and team so that the application can reference them afterwards.

CREATE OR REPLACE FUNCTION public.create_org_with_team_and_member(
  org_name text,
  product_name text,
  user_id uuid
) RETURNS TABLE (organization_id uuid, team_id uuid) LANGUAGE plpgsql AS $$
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

  -- Add the user as the owner of the new team
  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (new_team_id, user_id, 'Owner');

  RETURN QUERY SELECT new_org_id AS organization_id, new_team_id AS team_id;
END;
$$;
