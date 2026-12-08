-- Create mission_elements table to store all element types
CREATE TABLE public.mission_elements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL,
  element_type TEXT NOT NULL CHECK (element_type IN ('vision', 'mission', 'strategic_pillar', 'objective', 'key_result', 'initiative', 'gtm_motion', 'activity', 'epic', 'event')),
  title TEXT NOT NULL,
  description TEXT,
  owner_id TEXT, -- Clerk user ID
  team_id UUID,
  due_date DATE,
  status TEXT DEFAULT 'on_track' CHECK (status IN ('on_track', 'at_risk', 'off_track', 'completed', 'planned', 'in_progress', 'cancelled')),
  progress_percentage INTEGER DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  target_value NUMERIC,
  current_value NUMERIC,
  target_metric TEXT,
  date_established DATE,
  event_date TIMESTAMP WITH TIME ZONE,
  event_type TEXT CHECK (event_type IN ('in_person', 'webinar', 'virtual_conference', 'internal_workshop', 'customer_event', 'other')),
  activity_type TEXT CHECK (activity_type IN ('checklist', 'campaign', 'brief', 'content', 'customer_call', 'email', 'internal_alignment', 'other')),
  cost NUMERIC,
  target_audience TEXT,
  prep_sessions JSONB, -- Array of date/time objects
  dependencies TEXT[],
  blockers TEXT[],
  linear_project_id TEXT, -- For Epic elements linked to Linear
  linear_synced_at TIMESTAMP WITH TIME ZONE,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create element_links table for linking between elements
CREATE TABLE public.element_links (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  parent_element_id UUID NOT NULL REFERENCES public.mission_elements(id) ON DELETE CASCADE,
  child_element_id UUID NOT NULL REFERENCES public.mission_elements(id) ON DELETE CASCADE,
  link_type TEXT DEFAULT 'related' CHECK (link_type IN ('parent_child', 'related', 'dependency', 'blocks')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(parent_element_id, child_element_id, link_type)
);

-- Create narrative_updates table for tracking updates/comments
CREATE TABLE public.narrative_updates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  element_id UUID NOT NULL REFERENCES public.mission_elements(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL, -- Clerk user ID
  content TEXT NOT NULL,
  update_type TEXT DEFAULT 'update' CHECK (update_type IN ('update', 'milestone', 'blocker', 'completion', 'status_change')),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX idx_mission_elements_product_id ON public.mission_elements(product_id);
CREATE INDEX idx_mission_elements_element_type ON public.mission_elements(element_type);
CREATE INDEX idx_mission_elements_owner_id ON public.mission_elements(owner_id);
CREATE INDEX idx_mission_elements_linear_project_id ON public.mission_elements(linear_project_id);
CREATE INDEX idx_element_links_parent ON public.element_links(parent_element_id);
CREATE INDEX idx_element_links_child ON public.element_links(child_element_id);
CREATE INDEX idx_narrative_updates_element_id ON public.narrative_updates(element_id);

-- Enable Row Level Security
ALTER TABLE public.mission_elements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.element_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.narrative_updates ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for mission_elements
CREATE POLICY "Users can view mission elements for their products" 
ON public.mission_elements 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = mission_elements.product_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can create mission elements for their products" 
ON public.mission_elements 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = mission_elements.product_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can update mission elements for their products" 
ON public.mission_elements 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = mission_elements.product_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can delete mission elements for their products" 
ON public.mission_elements 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = mission_elements.product_id 
    AND tm.user_id = auth.uid()::text
  )
);

-- Create RLS policies for element_links
CREATE POLICY "Users can view element links for their products" 
ON public.element_links 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM mission_elements me
    JOIN products pr ON pr.id = me.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE me.id = element_links.parent_element_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can create element links for their products" 
ON public.element_links 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM mission_elements me
    JOIN products pr ON pr.id = me.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE me.id = element_links.parent_element_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can update element links for their products" 
ON public.element_links 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM mission_elements me
    JOIN products pr ON pr.id = me.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE me.id = element_links.parent_element_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can delete element links for their products" 
ON public.element_links 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM mission_elements me
    JOIN products pr ON pr.id = me.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE me.id = element_links.parent_element_id 
    AND tm.user_id = auth.uid()::text
  )
);

-- Create RLS policies for narrative_updates
CREATE POLICY "Users can view narrative updates for their products" 
ON public.narrative_updates 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM mission_elements me
    JOIN products pr ON pr.id = me.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE me.id = narrative_updates.element_id 
    AND tm.user_id = auth.uid()::text
  )
);

CREATE POLICY "Users can create narrative updates for their products" 
ON public.narrative_updates 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM mission_elements me
    JOIN products pr ON pr.id = me.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE me.id = narrative_updates.element_id 
    AND tm.user_id = auth.uid()::text
  )
);

-- Create trigger to update updated_at column
CREATE TRIGGER update_mission_elements_updated_at
  BEFORE UPDATE ON public.mission_elements
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to sync Linear project data
CREATE OR REPLACE FUNCTION public.sync_linear_project_data()
RETURNS TRIGGER AS $$
BEGIN
  -- Mark the element as synced from Linear
  NEW.linear_synced_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for Linear sync tracking
CREATE TRIGGER track_linear_sync
  BEFORE UPDATE ON public.mission_elements
  FOR EACH ROW
  WHEN (NEW.linear_project_id IS NOT NULL AND OLD.linear_project_id IS DISTINCT FROM NEW.linear_project_id)
  EXECUTE FUNCTION public.sync_linear_project_data();