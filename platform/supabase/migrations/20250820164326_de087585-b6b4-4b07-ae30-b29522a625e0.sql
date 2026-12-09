-- Create ProdPad integration tables
CREATE TABLE public.prodpad_sync_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  sync_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  records_processed INTEGER DEFAULT 0,
  records_created INTEGER DEFAULT 0,
  records_updated INTEGER DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create ProdPad ideas table
CREATE TABLE public.prodpad_ideas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  prodpad_id TEXT NOT NULL,
  title TEXT,
  description TEXT,
  status TEXT,
  priority TEXT,
  initiative_id TEXT,
  created_date TIMESTAMP WITH TIME ZONE,
  last_modified_date TIMESTAMP WITH TIME ZONE,
  properties JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(integration_id, prodpad_id)
);

-- Create ProdPad initiatives table  
CREATE TABLE public.prodpad_initiatives (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  prodpad_id TEXT NOT NULL,
  name TEXT,
  description TEXT,
  status TEXT,
  start_date DATE,
  end_date DATE,
  properties JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(integration_id, prodpad_id)
);

-- Create ProdPad roadmaps table
CREATE TABLE public.prodpad_roadmaps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL,
  prodpad_id TEXT NOT NULL,
  name TEXT,
  description TEXT,
  properties JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(integration_id, prodpad_id)
);

-- Enable RLS on all tables
ALTER TABLE public.prodpad_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prodpad_ideas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prodpad_initiatives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prodpad_roadmaps ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for prodpad_sync_logs
CREATE POLICY "Service role can manage prodpad_sync_logs" 
ON public.prodpad_sync_logs 
FOR ALL 
TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "Users can view prodpad_sync_logs for their integrations" 
ON public.prodpad_sync_logs 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = prodpad_sync_logs.integration_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Create RLS policies for prodpad_ideas
CREATE POLICY "Service role can manage prodpad_ideas" 
ON public.prodpad_ideas 
FOR ALL 
TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "Users can view prodpad_ideas for their integrations" 
ON public.prodpad_ideas 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = prodpad_ideas.integration_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Create RLS policies for prodpad_initiatives
CREATE POLICY "Service role can manage prodpad_initiatives" 
ON public.prodpad_initiatives 
FOR ALL 
TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "Users can view prodpad_initiatives for their integrations" 
ON public.prodpad_initiatives 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = prodpad_initiatives.integration_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Create RLS policies for prodpad_roadmaps
CREATE POLICY "Service role can manage prodpad_roadmaps" 
ON public.prodpad_roadmaps 
FOR ALL 
TO service_role
USING (true)
WITH CHECK (true);

CREATE POLICY "Users can view prodpad_roadmaps for their integrations" 
ON public.prodpad_roadmaps 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM integrations i
  JOIN products pr ON pr.id = i.product_id
  JOIN portfolios p ON p.id = pr.portfolio_id
  JOIN team_members tm ON tm.team_id = p.team_id
  WHERE i.id = prodpad_roadmaps.integration_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Create triggers for updated_at
CREATE TRIGGER update_prodpad_ideas_updated_at
  BEFORE UPDATE ON public.prodpad_ideas
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_prodpad_initiatives_updated_at
  BEFORE UPDATE ON public.prodpad_initiatives
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();