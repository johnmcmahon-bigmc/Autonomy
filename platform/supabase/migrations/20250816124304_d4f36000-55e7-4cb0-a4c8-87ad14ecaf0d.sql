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

-- Fix RLS policies for productboard_releases to use get_current_clerk_user_id()
DROP POLICY IF EXISTS "Users can view productboard_releases for their integrations" ON productboard_releases;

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