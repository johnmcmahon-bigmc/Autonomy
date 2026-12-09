-- ProductBoard integration database schema
-- Create table for ProductBoard features
CREATE TABLE public.productboard_features (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  productboard_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT,
  priority INTEGER,
  release_id TEXT,
  component_id TEXT,
  owner_email TEXT,
  owner_name TEXT,
  url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  productboard_created_at TIMESTAMP WITH TIME ZONE,
  productboard_updated_at TIMESTAMP WITH TIME ZONE
);

-- Create table for ProductBoard releases
CREATE TABLE public.productboard_releases (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  productboard_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT,
  start_date DATE,
  release_date DATE,
  shipped_at TIMESTAMP WITH TIME ZONE,
  url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  productboard_created_at TIMESTAMP WITH TIME ZONE,
  productboard_updated_at TIMESTAMP WITH TIME ZONE
);

-- Create table for ProductBoard components
CREATE TABLE public.productboard_components (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  productboard_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  parent_id TEXT,
  hierarchy_level INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create table for ProductBoard sync logs
CREATE TABLE public.productboard_sync_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  sync_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  started_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  records_processed INTEGER DEFAULT 0,
  records_created INTEGER DEFAULT 0,
  records_updated INTEGER DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS for all tables
ALTER TABLE public.productboard_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productboard_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productboard_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productboard_sync_logs ENABLE ROW LEVEL SECURITY;

-- RLS policies for productboard_features
CREATE POLICY "Service role can manage productboard_features" 
ON public.productboard_features FOR ALL 
USING (auth.role() = 'service_role') 
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_features for their integrations" 
ON public.productboard_features FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = productboard_features.integration_id 
  AND tm.user_id = (auth.uid())::text
));

-- RLS policies for productboard_releases
CREATE POLICY "Service role can manage productboard_releases" 
ON public.productboard_releases FOR ALL 
USING (auth.role() = 'service_role') 
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_releases for their integrations" 
ON public.productboard_releases FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = productboard_releases.integration_id 
  AND tm.user_id = (auth.uid())::text
));

-- RLS policies for productboard_components
CREATE POLICY "Service role can manage productboard_components" 
ON public.productboard_components FOR ALL 
USING (auth.role() = 'service_role') 
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_components for their integrations" 
ON public.productboard_components FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = productboard_components.integration_id 
  AND tm.user_id = (auth.uid())::text
));

-- RLS policies for productboard_sync_logs
CREATE POLICY "Service role can manage productboard_sync_logs" 
ON public.productboard_sync_logs FOR ALL 
USING (auth.role() = 'service_role') 
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_sync_logs for their integrations" 
ON public.productboard_sync_logs FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = productboard_sync_logs.integration_id 
  AND tm.user_id = (auth.uid())::text
));

-- Add triggers for updated_at timestamps
CREATE TRIGGER update_productboard_features_updated_at
  BEFORE UPDATE ON public.productboard_features
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_productboard_releases_updated_at
  BEFORE UPDATE ON public.productboard_releases
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_productboard_components_updated_at
  BEFORE UPDATE ON public.productboard_components
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();