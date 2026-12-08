-- Create Enablement Hub tables

-- Enablement assets table for centralized asset management
CREATE TABLE public.enablement_assets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  file_url TEXT,
  file_type TEXT NOT NULL, -- 'document', 'video', 'image', 'link'
  file_size BIGINT,
  storage_path TEXT,
  tags TEXT[] DEFAULT '{}',
  persona_tags TEXT[] DEFAULT '{}',
  stage_tags TEXT[] DEFAULT '{}', -- 'awareness', 'consideration', 'decision', 'retention'
  launch_ids UUID[] DEFAULT '{}',
  version INTEGER DEFAULT 1,
  is_active BOOLEAN DEFAULT true,
  expires_at TIMESTAMP WITH TIME ZONE,
  view_count INTEGER DEFAULT 0,
  download_count INTEGER DEFAULT 0,
  performance_score NUMERIC DEFAULT 0,
  created_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Buyer rooms for deal microsites
CREATE TABLE public.buyer_rooms (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL,
  deal_id TEXT, -- HubSpot/CRM deal ID
  room_name TEXT NOT NULL,
  buyer_company TEXT,
  buyer_contacts JSONB DEFAULT '[]', -- Array of contact info
  launch_id UUID,
  template_data JSONB DEFAULT '{}',
  custom_branding JSONB DEFAULT '{}',
  mutual_action_plan JSONB DEFAULT '{}',
  status TEXT DEFAULT 'active', -- 'active', 'closed', 'archived'
  access_token TEXT UNIQUE, -- For secure buyer access
  expires_at TIMESTAMP WITH TIME ZONE,
  created_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- AI-generated enablement packs
CREATE TABLE public.ai_enablement_packs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL,
  pack_type TEXT NOT NULL, -- 'battlecard', 'objection_handling', 'sales_script', 'competitive_intel'
  title TEXT NOT NULL,
  content_markdown TEXT,
  context_data JSONB DEFAULT '{}', -- Source data used for generation
  persona_tags TEXT[] DEFAULT '{}',
  competitor_tags TEXT[] DEFAULT '{}',
  launch_ids UUID[] DEFAULT '{}',
  performance_metrics JSONB DEFAULT '{}',
  last_refreshed_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  is_auto_refresh BOOLEAN DEFAULT true,
  created_by TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Buyer room asset assignments
CREATE TABLE public.buyer_room_assets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  buyer_room_id UUID NOT NULL REFERENCES public.buyer_rooms(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES public.enablement_assets(id) ON DELETE CASCADE,
  asset_order INTEGER DEFAULT 0,
  is_featured BOOLEAN DEFAULT false,
  added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(buyer_room_id, asset_id)
);

-- Buyer engagement tracking
CREATE TABLE public.buyer_engagement (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  buyer_room_id UUID NOT NULL REFERENCES public.buyer_rooms(id) ON DELETE CASCADE,
  asset_id UUID REFERENCES public.enablement_assets(id) ON DELETE CASCADE,
  engagement_type TEXT NOT NULL, -- 'view', 'download', 'comment', 'task_complete'
  buyer_contact TEXT, -- Buyer email/identifier
  metadata JSONB DEFAULT '{}',
  engaged_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enablement analytics aggregated data
CREATE TABLE public.enablement_analytics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL,
  asset_id UUID REFERENCES public.enablement_assets(id) ON DELETE CASCADE,
  pack_id UUID REFERENCES public.ai_enablement_packs(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.buyer_rooms(id) ON DELETE CASCADE,
  metric_type TEXT NOT NULL, -- 'usage', 'conversion', 'engagement'
  metric_value NUMERIC NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  metadata JSONB DEFAULT '{}',
  calculated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.enablement_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_enablement_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_room_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_engagement ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enablement_analytics ENABLE ROW LEVEL SECURITY;

-- RLS Policies for enablement_assets
CREATE POLICY "Org members can manage enablement assets" 
ON public.enablement_assets 
FOR ALL 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = enablement_assets.organization_id
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for buyer_rooms
CREATE POLICY "Org members can manage buyer rooms" 
ON public.buyer_rooms 
FOR ALL 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = buyer_rooms.organization_id
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for ai_enablement_packs
CREATE POLICY "Org members can manage AI packs" 
ON public.ai_enablement_packs 
FOR ALL 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = ai_enablement_packs.organization_id
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for buyer_room_assets
CREATE POLICY "Org members can manage buyer room assets" 
ON public.buyer_room_assets 
FOR ALL 
USING (EXISTS (
  SELECT 1 FROM buyer_rooms br
  JOIN team_members tm ON EXISTS (
    SELECT 1 FROM teams t 
    WHERE t.id = tm.team_id 
    AND t.organization_id = br.organization_id
  )
  WHERE br.id = buyer_room_assets.buyer_room_id
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS Policies for buyer_engagement
CREATE POLICY "Org members can view buyer engagement" 
ON public.buyer_engagement 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM buyer_rooms br
  JOIN team_members tm ON EXISTS (
    SELECT 1 FROM teams t 
    WHERE t.id = tm.team_id 
    AND t.organization_id = br.organization_id
  )
  WHERE br.id = buyer_engagement.buyer_room_id
  AND tm.user_id = get_current_clerk_user_id()
));

-- Allow public insert for buyer engagement (buyers accessing rooms)
CREATE POLICY "Public can record engagement" 
ON public.buyer_engagement 
FOR INSERT 
WITH CHECK (true);

-- RLS Policies for enablement_analytics
CREATE POLICY "Org members can view analytics" 
ON public.enablement_analytics 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = enablement_analytics.organization_id
  AND tm.user_id = get_current_clerk_user_id()
));

-- Create indexes for better performance
CREATE INDEX idx_enablement_assets_org_id ON public.enablement_assets(organization_id);
CREATE INDEX idx_enablement_assets_tags ON public.enablement_assets USING GIN(tags);
CREATE INDEX idx_enablement_assets_persona_tags ON public.enablement_assets USING GIN(persona_tags);
CREATE INDEX idx_buyer_rooms_org_id ON public.buyer_rooms(organization_id);
CREATE INDEX idx_buyer_rooms_access_token ON public.buyer_rooms(access_token);
CREATE INDEX idx_ai_packs_org_id ON public.ai_enablement_packs(organization_id);
CREATE INDEX idx_buyer_engagement_room_id ON public.buyer_engagement(buyer_room_id);
CREATE INDEX idx_analytics_org_id ON public.enablement_analytics(organization_id);

-- Create trigger for updated_at timestamps
CREATE TRIGGER update_enablement_assets_updated_at
  BEFORE UPDATE ON public.enablement_assets
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER update_buyer_rooms_updated_at
  BEFORE UPDATE ON public.buyer_rooms
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER update_ai_packs_updated_at
  BEFORE UPDATE ON public.ai_enablement_packs
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();