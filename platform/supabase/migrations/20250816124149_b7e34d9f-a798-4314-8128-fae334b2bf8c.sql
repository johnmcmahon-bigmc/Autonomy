-- Fix RLS policies for linear_projects to use get_current_clerk_user_id()
DROP POLICY IF EXISTS "Users can view linear_projects for their integrations" ON linear_projects;

CREATE POLICY "Users can view linear_projects for their integrations" 
ON linear_projects 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 
    FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = linear_projects.integration_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Create productboard_releases table if it doesn't exist
CREATE TABLE IF NOT EXISTS productboard_releases (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id uuid NOT NULL,
  productboard_id text NOT NULL,
  name text NOT NULL,
  description text,
  state text,
  start_date date,
  end_date date,
  archived boolean DEFAULT false,
  release_group_id text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on productboard_releases
ALTER TABLE productboard_releases ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for productboard_releases
CREATE POLICY "Service role can manage productboard_releases"
ON productboard_releases
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_releases for their integrations"
ON productboard_releases
FOR SELECT
USING (
  EXISTS (
    SELECT 1 
    FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE i.id = productboard_releases.integration_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);