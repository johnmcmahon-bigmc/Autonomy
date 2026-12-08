-- Clean up duplicate organizations and ensure portfolio/product creation
-- First, let's clean up the duplicate IEG4 organizations (keep the latest one)
DELETE FROM organizations 
WHERE name = 'IEG4' 
AND id NOT IN (
  SELECT id FROM organizations 
  WHERE name = 'IEG4' 
  ORDER BY created_at DESC 
  LIMIT 1
);

-- Create a function to ensure users have a default portfolio after onboarding
CREATE OR REPLACE FUNCTION public.ensure_default_portfolio_for_team(
  team_id_param uuid,
  team_name_param text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  portfolio_id uuid;
  product_id uuid;
BEGIN
  -- Check if team already has a portfolio
  SELECT id INTO portfolio_id
  FROM portfolios
  WHERE team_id = team_id_param
  LIMIT 1;
  
  -- If no portfolio exists, create one
  IF portfolio_id IS NULL THEN
    INSERT INTO portfolios (name, description, team_id)
    VALUES (
      team_name_param || ' Portfolio',
      'Default portfolio for ' || team_name_param || ' team',
      team_id_param
    )
    RETURNING id INTO portfolio_id;
    
    -- Create a default product in the portfolio
    INSERT INTO products (name, description, portfolio_id)
    VALUES (
      'Core Product',
      'Primary product for the ' || team_name_param || ' team',
      portfolio_id
    )
    RETURNING id INTO product_id;
  END IF;
  
  RETURN portfolio_id;
END;
$function$;