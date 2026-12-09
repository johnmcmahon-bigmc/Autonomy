-- Update ProductBoard table RLS policies to use get_current_clerk_user_id()

-- Drop existing policies for productboard_components
DROP POLICY IF EXISTS "Service role can manage productboard_components" ON productboard_components;
DROP POLICY IF EXISTS "Users can view productboard_components for their integrations" ON productboard_components;

-- Create new policies for productboard_components
CREATE POLICY "Service role can manage productboard_components" 
ON productboard_components FOR ALL 
USING (auth.role() = 'service_role'::text)
WITH CHECK (auth.role() = 'service_role'::text);

CREATE POLICY "Users can view productboard_components for their integrations" 
ON productboard_components FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = productboard_components.integration_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Drop existing policies for productboard_features
DROP POLICY IF EXISTS "Service role can manage productboard_features" ON productboard_features;
DROP POLICY IF EXISTS "Users can view productboard_features for their integrations" ON productboard_features;

-- Create new policies for productboard_features
CREATE POLICY "Service role can manage productboard_features" 
ON productboard_features FOR ALL 
USING (auth.role() = 'service_role'::text)
WITH CHECK (auth.role() = 'service_role'::text);

CREATE POLICY "Users can view productboard_features for their integrations" 
ON productboard_features FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = productboard_features.integration_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Drop existing policies for productboard_releases
DROP POLICY IF EXISTS "Service role can manage productboard_releases" ON productboard_releases;
DROP POLICY IF EXISTS "Users can view productboard_releases for their integrations" ON productboard_releases;

-- Create new policies for productboard_releases
CREATE POLICY "Service role can manage productboard_releases" 
ON productboard_releases FOR ALL 
USING (auth.role() = 'service_role'::text)
WITH CHECK (auth.role() = 'service_role'::text);

CREATE POLICY "Users can view productboard_releases for their integrations" 
ON productboard_releases FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = productboard_releases.integration_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Drop existing policies for productboard_sync_logs
DROP POLICY IF EXISTS "Service role can manage productboard_sync_logs" ON productboard_sync_logs;
DROP POLICY IF EXISTS "Users can view productboard_sync_logs for their integrations" ON productboard_sync_logs;

-- Create new policies for productboard_sync_logs
CREATE POLICY "Service role can manage productboard_sync_logs" 
ON productboard_sync_logs FOR ALL 
USING (auth.role() = 'service_role'::text)
WITH CHECK (auth.role() = 'service_role'::text);

CREATE POLICY "Users can view productboard_sync_logs for their integrations" 
ON productboard_sync_logs FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = productboard_sync_logs.integration_id 
  AND tm.user_id = get_current_clerk_user_id()
));