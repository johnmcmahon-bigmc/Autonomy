-- Create hubspot_companies table
CREATE TABLE public.hubspot_companies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  hubspot_id TEXT NOT NULL,
  name TEXT,
  domain TEXT,
  industry TEXT,
  city TEXT,
  state TEXT,
  country TEXT,
  number_of_employees INTEGER,
  annual_revenue NUMERIC,
  website TEXT,
  phone TEXT,
  company_owner TEXT,
  create_date TIMESTAMP WITH TIME ZONE,
  last_modified_date TIMESTAMP WITH TIME ZONE,
  properties JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(integration_id, hubspot_id)
);

-- Enable RLS
ALTER TABLE public.hubspot_companies ENABLE ROW LEVEL SECURITY;

-- Create policy for team members to view hubspot companies
CREATE POLICY "Team members can view hubspot companies" 
ON public.hubspot_companies 
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM integrations i
    JOIN products p ON i.product_id = p.id
    JOIN portfolios port ON p.portfolio_id = port.id  
    JOIN team_members tm ON port.team_id = tm.team_id
    WHERE i.id = hubspot_companies.integration_id 
    AND tm.user_id = auth.uid()
  )
);

-- Add trigger for updating updated_at timestamp
CREATE TRIGGER update_hubspot_companies_updated_at
BEFORE UPDATE ON public.hubspot_companies
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();