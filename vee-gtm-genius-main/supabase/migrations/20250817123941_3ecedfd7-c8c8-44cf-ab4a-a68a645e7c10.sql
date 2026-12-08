-- Create table for executive summaries
CREATE TABLE public.executive_summaries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL,
  productboard_release_id TEXT,
  features_hash TEXT NOT NULL,
  data JSONB NOT NULL,
  generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.executive_summaries ENABLE ROW LEVEL SECURITY;

-- Create policies for executive summaries
CREATE POLICY "Users can view executive summaries for their launches" 
ON public.executive_summaries 
FOR SELECT 
USING (EXISTS (
  SELECT 1
  FROM ((launches l
    JOIN products pr ON (pr.id = l.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id)
  WHERE l.id = executive_summaries.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can create executive summaries for their launches" 
ON public.executive_summaries 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1
  FROM ((launches l
    JOIN products pr ON (pr.id = l.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id)
  WHERE l.id = executive_summaries.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can update executive summaries for their launches" 
ON public.executive_summaries 
FOR UPDATE 
USING (EXISTS (
  SELECT 1
  FROM ((launches l
    JOIN products pr ON (pr.id = l.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id)
  WHERE l.id = executive_summaries.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Users can delete executive summaries for their launches" 
ON public.executive_summaries 
FOR DELETE 
USING (EXISTS (
  SELECT 1
  FROM ((launches l
    JOIN products pr ON (pr.id = l.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id)
  WHERE l.id = executive_summaries.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
));

-- Add missing tables if they don't exist
CREATE TABLE IF NOT EXISTS public.productboard_releases (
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
  productboard_created_at TIMESTAMP WITH TIME ZONE,
  productboard_updated_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.productboard_features (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  productboard_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT,
  priority TEXT,
  release_id TEXT,
  component_id TEXT,
  owner_email TEXT,
  owner_name TEXT,
  url TEXT,
  productboard_created_at TIMESTAMP WITH TIME ZONE,
  productboard_updated_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.productboard_sync_logs (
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
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on productboard tables and create policies
ALTER TABLE public.productboard_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productboard_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productboard_sync_logs ENABLE ROW LEVEL SECURITY;

-- Policies for productboard_releases
CREATE POLICY "Service role can manage productboard_releases" 
ON public.productboard_releases 
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_releases for their integrations" 
ON public.productboard_releases 
FOR SELECT 
USING (EXISTS (
  SELECT 1
  FROM (((integrations i
    JOIN products pr ON (pr.id = i.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id))
  WHERE i.id = productboard_releases.integration_id 
    AND tm.user_id = get_current_clerk_user_id()
));

-- Policies for productboard_features
CREATE POLICY "Service role can manage productboard_features" 
ON public.productboard_features 
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_features for their integrations" 
ON public.productboard_features 
FOR SELECT 
USING (EXISTS (
  SELECT 1
  FROM (((integrations i
    JOIN products pr ON (pr.id = i.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id))
  WHERE i.id = productboard_features.integration_id 
    AND tm.user_id = get_current_clerk_user_id()
));

-- Policies for productboard_sync_logs  
CREATE POLICY "Service role can manage productboard_sync_logs" 
ON public.productboard_sync_logs 
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Users can view productboard_sync_logs for their integrations" 
ON public.productboard_sync_logs 
FOR SELECT 
USING (EXISTS (
  SELECT 1
  FROM (((integrations i
    JOIN products pr ON (pr.id = i.product_id))
    JOIN portfolios p ON (p.id = pr.portfolio_id))
    JOIN team_members tm ON (tm.team_id = p.team_id))
  WHERE i.id = productboard_sync_logs.integration_id 
    AND tm.user_id = get_current_clerk_user_id()
));

-- Add trigger for updated_at
CREATE TRIGGER update_executive_summaries_updated_at
  BEFORE UPDATE ON public.executive_summaries
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_productboard_releases_updated_at
  BEFORE UPDATE ON public.productboard_releases
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_productboard_features_updated_at
  BEFORE UPDATE ON public.productboard_features
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();