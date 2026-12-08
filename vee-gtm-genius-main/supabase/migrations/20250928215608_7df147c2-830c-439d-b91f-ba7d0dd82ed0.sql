-- Sprint 1: HubSpot-Driven Room Creation & MAP System Database Schema

-- MAP Templates for different room types
CREATE TABLE public.buyer_room_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  name TEXT NOT NULL,
  template_type TEXT NOT NULL, -- 'new_product', 'feature', 'renewal', 'expansion'
  description TEXT,
  map_template JSONB NOT NULL DEFAULT '[]'::JSONB, -- Array of template MAP items
  content_tags JSONB DEFAULT '[]'::JSONB, -- Tags to auto-match content
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by TEXT
);

-- Enable RLS
ALTER TABLE public.buyer_room_templates ENABLE ROW LEVEL SECURITY;

-- Create policies for buyer_room_templates
CREATE POLICY "Org members can view buyer room templates" 
ON public.buyer_room_templates FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM team_members tm 
  JOIN teams t ON t.id = tm.team_id 
  WHERE t.organization_id = buyer_room_templates.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Org members can manage buyer room templates" 
ON public.buyer_room_templates FOR ALL 
USING (EXISTS (
  SELECT 1 FROM team_members tm 
  JOIN teams t ON t.id = tm.team_id 
  WHERE t.organization_id = buyer_room_templates.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- MAP Items for tracking individual action plan tasks
CREATE TABLE public.map_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_room_id UUID NOT NULL REFERENCES public.buyer_rooms(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('seller', 'buyer', 'both')),
  owner_name TEXT, -- Specific person assigned
  due_date DATE,
  completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMP WITH TIME ZONE,
  completed_by TEXT,
  order_index INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.map_items ENABLE ROW LEVEL SECURITY;

-- Create policies for map_items
CREATE POLICY "Org members can view MAP items for their rooms" 
ON public.map_items FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM buyer_rooms br
  JOIN team_members tm ON EXISTS (
    SELECT 1 FROM teams t 
    WHERE t.id = tm.team_id 
    AND t.organization_id = br.organization_id
  )
  WHERE br.id = map_items.buyer_room_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Org members can manage MAP items for their rooms" 
ON public.map_items FOR ALL 
USING (EXISTS (
  SELECT 1 FROM buyer_rooms br
  JOIN team_members tm ON EXISTS (
    SELECT 1 FROM teams t 
    WHERE t.id = tm.team_id 
    AND t.organization_id = br.organization_id
  )
  WHERE br.id = map_items.buyer_room_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- HubSpot automation triggers and events
CREATE TABLE public.hubspot_room_triggers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  trigger_type TEXT NOT NULL, -- 'new_deal', 'deal_stage_change', 'contact_import', 'list_sync'
  hubspot_object_type TEXT NOT NULL, -- 'deal', 'contact', 'company', 'list'
  hubspot_object_id TEXT NOT NULL,
  room_template_id UUID REFERENCES public.buyer_room_templates(id),
  status TEXT DEFAULT 'pending', -- 'pending', 'processed', 'failed'
  trigger_data JSONB NOT NULL DEFAULT '{}'::JSONB, -- HubSpot object data
  created_room_id UUID REFERENCES public.buyer_rooms(id),
  processed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.hubspot_room_triggers ENABLE ROW LEVEL SECURITY;

-- Create policies for hubspot_room_triggers
CREATE POLICY "Org members can view HubSpot triggers" 
ON public.hubspot_room_triggers FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM team_members tm 
  JOIN teams t ON t.id = tm.team_id 
  WHERE t.organization_id = hubspot_room_triggers.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Org members can manage HubSpot triggers" 
ON public.hubspot_room_triggers FOR ALL 
USING (EXISTS (
  SELECT 1 FROM team_members tm 
  JOIN teams t ON t.id = tm.team_id 
  WHERE t.organization_id = hubspot_room_triggers.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Create indexes for performance
CREATE INDEX idx_buyer_room_templates_org_type ON public.buyer_room_templates(organization_id, template_type);
CREATE INDEX idx_map_items_room_order ON public.map_items(buyer_room_id, order_index);
CREATE INDEX idx_hubspot_triggers_status ON public.hubspot_room_triggers(status, created_at);
CREATE INDEX idx_hubspot_triggers_org_type ON public.hubspot_room_triggers(organization_id, trigger_type);

-- Insert default MAP templates
INSERT INTO public.buyer_room_templates (organization_id, name, template_type, description, map_template, is_default) 
SELECT 
  o.id as organization_id,
  'New Product Launch',
  'new_product',
  'Standard template for new product introductions',
  '[
    {"title": "Initial Discovery Call", "owner_type": "seller", "description": "Understand buyer requirements and use cases"},
    {"title": "Technical Requirements Document", "owner_type": "buyer", "description": "Provide detailed technical specifications"},
    {"title": "Product Demo", "owner_type": "seller", "description": "Customized demo based on requirements"},
    {"title": "Security Review", "owner_type": "buyer", "description": "Complete security and compliance evaluation"},
    {"title": "Pilot Program Setup", "owner_type": "both", "description": "Configure pilot environment"},
    {"title": "Business Case Approval", "owner_type": "buyer", "description": "Present business case to stakeholders"},
    {"title": "Contract Negotiation", "owner_type": "both", "description": "Agree on terms and conditions"}
  ]'::JSONB,
  true
FROM organizations o;

INSERT INTO public.buyer_room_templates (organization_id, name, template_type, description, map_template, is_default) 
SELECT 
  o.id as organization_id,
  'Feature Evaluation',
  'feature',
  'Template for evaluating specific features or capabilities',
  '[
    {"title": "Feature Requirements Discussion", "owner_type": "both", "description": "Define specific feature needs and success criteria"},
    {"title": "Technical Deep Dive", "owner_type": "seller", "description": "Detailed technical presentation of feature capabilities"},
    {"title": "Use Case Validation", "owner_type": "buyer", "description": "Test feature against real-world scenarios"},
    {"title": "Integration Planning", "owner_type": "both", "description": "Plan integration with existing systems"},
    {"title": "ROI Analysis", "owner_type": "buyer", "description": "Calculate expected return on investment"}
  ]'::JSONB,
  true
FROM organizations o;

-- Create trigger for updating timestamps
CREATE OR REPLACE FUNCTION update_buyer_room_templates_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_buyer_room_templates_timestamp
  BEFORE UPDATE ON public.buyer_room_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_buyer_room_templates_timestamp();

CREATE OR REPLACE FUNCTION update_map_items_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_map_items_timestamp
  BEFORE UPDATE ON public.map_items
  FOR EACH ROW
  EXECUTE FUNCTION update_map_items_timestamp();