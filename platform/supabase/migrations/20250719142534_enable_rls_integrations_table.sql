-- Enable RLS on integrations table
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;

-- Allow service role to bypass RLS for integrations (needed for OAuth edge functions)
CREATE POLICY "Service role can manage integrations" 
ON integrations FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Allow users to view their product integrations
CREATE POLICY "Users can view integrations for their products" 
ON integrations FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id 
    WHERE pr.id = integrations.product_id 
    AND tm.user_id = auth.uid()::text
  )
);

-- Also ensure hubspot tables allow service role access
ALTER TABLE hubspot_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE hubspot_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE hubspot_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE hubspot_sync_logs ENABLE ROW LEVEL SECURITY;

-- Service role policies for hubspot tables
CREATE POLICY "Service role can manage hubspot_contacts" 
ON hubspot_contacts FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can manage hubspot_deals" 
ON hubspot_deals FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can manage hubspot_companies" 
ON hubspot_companies FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can manage hubspot_sync_logs" 
ON hubspot_sync_logs FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Allow users to view hubspot data for their integrations
CREATE POLICY "Users can view hubspot_contacts for their integrations" 
ON hubspot_contacts FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id 
    WHERE i.id = hubspot_contacts.integration_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can view hubspot_deals for their integrations" 
ON hubspot_deals FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id 
    WHERE i.id = hubspot_deals.integration_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can view hubspot_companies for their integrations" 
ON hubspot_companies FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id 
    WHERE i.id = hubspot_companies.integration_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can view hubspot_sync_logs for their integrations" 
ON hubspot_sync_logs FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products pr ON pr.id = i.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id 
    WHERE i.id = hubspot_sync_logs.integration_id 
    AND tm.user_id = auth.uid()::text
  )
);