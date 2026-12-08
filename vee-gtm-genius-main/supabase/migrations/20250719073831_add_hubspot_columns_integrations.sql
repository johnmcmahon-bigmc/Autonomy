-- Add HubSpot specific columns to integrations table
ALTER TABLE integrations 
ADD COLUMN IF NOT EXISTS portal_id text,
ADD COLUMN IF NOT EXISTS account_name text,
ADD COLUMN IF NOT EXISTS token_expires_at timestamp with time zone;

-- Create hubspot_sync_logs table for tracking sync operations
CREATE TABLE IF NOT EXISTS hubspot_sync_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  sync_type text NOT NULL, -- 'contacts', 'deals', 'companies', etc.
  status text NOT NULL DEFAULT 'running', -- 'running', 'completed', 'failed'
  records_processed integer DEFAULT 0,
  records_created integer DEFAULT 0,
  records_updated integer DEFAULT 0,
  error_message text,
  started_at timestamp with time zone DEFAULT now(),
  completed_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on sync logs
ALTER TABLE hubspot_sync_logs ENABLE ROW LEVEL SECURITY;

-- Create policy for sync logs
CREATE POLICY "Team members can view sync logs" 
ON hubspot_sync_logs 
FOR SELECT 
USING (EXISTS (
  SELECT 1 
  FROM integrations i
  JOIN products p ON i.product_id = p.id
  JOIN portfolios port ON p.portfolio_id = port.id
  JOIN team_members tm ON port.team_id = tm.team_id
  WHERE i.id = hubspot_sync_logs.integration_id 
  AND tm.user_id = auth.uid()
));

-- Add hubspot_contacts table for storing synced contact data
CREATE TABLE IF NOT EXISTS hubspot_contacts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  hubspot_id text NOT NULL,
  email text,
  first_name text,
  last_name text,
  company text,
  job_title text,
  phone text,
  lifecycle_stage text,
  lead_status text,
  contact_owner text,
  create_date timestamp with time zone,
  last_modified_date timestamp with time zone,
  properties jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  UNIQUE(integration_id, hubspot_id)
);

-- Enable RLS on contacts
ALTER TABLE hubspot_contacts ENABLE ROW LEVEL SECURITY;

-- Create policy for contacts
CREATE POLICY "Team members can view hubspot contacts" 
ON hubspot_contacts 
FOR ALL
USING (EXISTS (
  SELECT 1 
  FROM integrations i
  JOIN products p ON i.product_id = p.id
  JOIN portfolios port ON p.portfolio_id = port.id
  JOIN team_members tm ON port.team_id = tm.team_id
  WHERE i.id = hubspot_contacts.integration_id 
  AND tm.user_id = auth.uid()
));

-- Add hubspot_deals table for storing synced deal data
CREATE TABLE IF NOT EXISTS hubspot_deals (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  hubspot_id text NOT NULL,
  deal_name text,
  deal_stage text,
  pipeline text,
  amount numeric,
  close_date date,
  deal_owner text,
  company_name text,
  deal_type text,
  lead_source text,
  create_date timestamp with time zone,
  last_modified_date timestamp with time zone,
  properties jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  UNIQUE(integration_id, hubspot_id)
);

-- Enable RLS on deals
ALTER TABLE hubspot_deals ENABLE ROW LEVEL SECURITY;

-- Create policy for deals
CREATE POLICY "Team members can view hubspot deals" 
ON hubspot_deals 
FOR ALL
USING (EXISTS (
  SELECT 1 
  FROM integrations i
  JOIN products p ON i.product_id = p.id
  JOIN portfolios port ON p.portfolio_id = port.id
  JOIN team_members tm ON port.team_id = tm.team_id
  WHERE i.id = hubspot_deals.integration_id 
  AND tm.user_id = auth.uid()
));

-- Add trigger for updating updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_hubspot_contacts_updated_at
    BEFORE UPDATE ON hubspot_contacts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_hubspot_deals_updated_at
    BEFORE UPDATE ON hubspot_deals
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();