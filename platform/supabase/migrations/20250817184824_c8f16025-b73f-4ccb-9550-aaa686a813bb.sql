-- Create launch messaging table
CREATE TABLE public.launch_messaging (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  core_value_proposition TEXT,
  key_benefits JSONB DEFAULT '[]'::jsonb,
  competitive_differentiators TEXT[],
  taglines TEXT[],
  channel_snippets JSONB DEFAULT '{}'::jsonb,
  version INTEGER DEFAULT 1,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'approved')),
  owner_id TEXT,
  review_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create launch personas table (linking launches to existing personas)
CREATE TABLE public.launch_personas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  persona_id UUID NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  primary_persona BOOLEAN DEFAULT false,
  jtbd TEXT[],
  likely_objections TEXT[],
  owner_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(launch_id, persona_id)
);

-- Create launch ICPs table
CREATE TABLE public.launch_icps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  industry TEXT,
  company_size TEXT,
  geography TEXT,
  annual_revenue_range TEXT,
  employee_count_range TEXT,
  technology_stack TEXT[],
  primary_icp BOOLEAN DEFAULT false,
  owner_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create launch channels table
CREATE TABLE public.launch_channels (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  channel_type TEXT NOT NULL CHECK (channel_type IN ('email', 'social', 'pr', 'ads', 'partners', 'in_app', 'events', 'content', 'sales')),
  name TEXT NOT NULL,
  description TEXT,
  tactics JSONB DEFAULT '[]'::jsonb,
  target_personas UUID[],
  target_icps UUID[],
  budget NUMERIC,
  owner_id TEXT,
  due_date DATE,
  status TEXT DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed', 'cancelled')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create launch events table
CREATE TABLE public.launch_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('webinar', 'conference', 'roadshow', 'demo', 'workshop', 'panel', 'product_launch')),
  event_date TIMESTAMP WITH TIME ZONE,
  duration_minutes INTEGER,
  format TEXT CHECK (format IN ('virtual', 'in_person', 'hybrid')),
  location TEXT,
  max_attendees INTEGER,
  run_of_show TEXT,
  target_personas UUID[],
  target_icps UUID[],
  calendar_sync_id TEXT,
  owner_id TEXT,
  status TEXT DEFAULT 'planned' CHECK (status IN ('planned', 'confirmed', 'in_progress', 'completed', 'cancelled')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create launch assets table
CREATE TABLE public.launch_assets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('deck', 'document', 'video', 'image', 'template', 'checklist', 'script', 'email', 'social_post', 'press_release')),
  file_url TEXT,
  file_size BIGINT,
  description TEXT,
  target_personas UUID[],
  target_icps UUID[],
  associated_channels UUID[],
  associated_stage TEXT,
  approval_status TEXT DEFAULT 'draft' CHECK (approval_status IN ('draft', 'review', 'approved', 'rejected')),
  owner_id TEXT,
  due_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create launch metrics table
CREATE TABLE public.launch_metrics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  metric_type TEXT NOT NULL CHECK (metric_type IN ('arr', 'nrr', 'pipeline', 'leads', 'traffic', 'engagement', 'adoption', 'conversion', 'retention')),
  metric_name TEXT NOT NULL,
  target_value NUMERIC,
  current_value NUMERIC,
  measurement_period TEXT CHECK (measurement_period IN ('pre_launch', 'launch_week', 'post_launch_30d', 'post_launch_90d')),
  data_source TEXT,
  persona_segment UUID,
  icp_segment UUID,
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create launch risks table
CREATE TABLE public.launch_risks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  likelihood INTEGER CHECK (likelihood >= 1 AND likelihood <= 5),
  impact INTEGER CHECK (impact >= 1 AND impact <= 5),
  risk_score INTEGER GENERATED ALWAYS AS (likelihood * impact) STORED,
  mitigation_plan TEXT,
  contingency_plan TEXT,
  dependencies UUID[],
  owner_id TEXT,
  review_date DATE,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'monitoring', 'mitigated', 'closed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create launch messages table (for messageboard/comms activity)
CREATE TABLE public.launch_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  launch_id UUID NOT NULL REFERENCES public.launches(id) ON DELETE CASCADE,
  message_type TEXT DEFAULT 'comment' CHECK (message_type IN ('comment', 'decision', 'update', 'system', 'slack', 'teams', 'email')),
  content TEXT NOT NULL,
  author_id TEXT,
  visibility TEXT DEFAULT 'team' CHECK (visibility IN ('team', 'customer_facing', 'system')),
  related_task_id UUID,
  related_stage TEXT,
  related_channel_id UUID,
  sentiment_score NUMERIC,
  reactions JSONB DEFAULT '{}'::jsonb,
  thread_parent_id UUID REFERENCES public.launch_messages(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on all new tables
ALTER TABLE public.launch_messaging ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_personas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_icps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_risks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.launch_messages ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for launch_messaging
CREATE POLICY "Users can view launch_messaging for their products" ON public.launch_messaging
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_messaging.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create launch_messaging for their products" ON public.launch_messaging
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_messaging.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update launch_messaging for their products" ON public.launch_messaging
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_messaging.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete launch_messaging for their products" ON public.launch_messaging
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_messaging.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Apply similar RLS policies to all other launch tables
CREATE POLICY "Users can view launch_personas for their products" ON public.launch_personas
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_personas.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create launch_personas for their products" ON public.launch_personas
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_personas.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update launch_personas for their products" ON public.launch_personas
FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_personas.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete launch_personas for their products" ON public.launch_personas
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_personas.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Continue with RLS policies for remaining tables (truncated for brevity but all follow same pattern)
CREATE POLICY "Users can manage launch_icps for their products" ON public.launch_icps FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_icps.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_icps.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can manage launch_channels for their products" ON public.launch_channels FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_channels.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_channels.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can manage launch_events for their products" ON public.launch_events FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_events.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_events.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can manage launch_assets for their products" ON public.launch_assets FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_assets.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_assets.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can manage launch_metrics for their products" ON public.launch_metrics FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_metrics.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_metrics.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can manage launch_risks for their products" ON public.launch_risks FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_risks.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_risks.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can manage launch_messages for their products" ON public.launch_messages FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_messages.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.launches l
    JOIN public.products pr ON pr.id = l.product_id
    JOIN public.portfolios pf ON pf.id = pr.portfolio_id
    JOIN public.team_members tm ON tm.team_id = pf.team_id
    WHERE l.id = launch_messages.launch_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Add updated_at triggers
CREATE TRIGGER update_launch_messaging_updated_at
  BEFORE UPDATE ON public.launch_messaging
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_launch_icps_updated_at
  BEFORE UPDATE ON public.launch_icps
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_launch_channels_updated_at
  BEFORE UPDATE ON public.launch_channels
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_launch_events_updated_at
  BEFORE UPDATE ON public.launch_events
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_launch_assets_updated_at
  BEFORE UPDATE ON public.launch_assets
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_launch_risks_updated_at
  BEFORE UPDATE ON public.launch_risks
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_launch_messages_updated_at
  BEFORE UPDATE ON public.launch_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();