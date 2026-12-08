-- Knowledge Graph Foundation Tables

-- Core entities table - stores all business entities with their properties
CREATE TABLE public.knowledge_entities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  entity_type TEXT NOT NULL, -- e.g., 'Organisation', 'Product', 'Feature', 'Persona', 'Competitor'
  entity_id TEXT NOT NULL, -- unique identifier within entity type
  name TEXT NOT NULL,
  description TEXT,
  properties JSONB NOT NULL DEFAULT '{}', -- flexible properties based on entity type
  source_type TEXT NOT NULL DEFAULT 'manual', -- 'manual', 'integration', 'ai_generated'
  source_id TEXT, -- reference to original source (e.g., hubspot_id, linear_id)
  product_id UUID, -- optional product association for scoping
  confidence_score NUMERIC DEFAULT 1.0, -- AI confidence for generated entities
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by TEXT, -- user who created/updated
  UNIQUE(entity_type, entity_id, product_id)
);

-- Relationships between entities
CREATE TABLE public.knowledge_relationships (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  relationship_type TEXT NOT NULL, -- e.g., 'ORG_HAS_CONTACT', 'PRODUCT_HAS_FEATURE'
  source_entity_id UUID NOT NULL REFERENCES public.knowledge_entities(id) ON DELETE CASCADE,
  target_entity_id UUID NOT NULL REFERENCES public.knowledge_entities(id) ON DELETE CASCADE,
  properties JSONB DEFAULT '{}', -- relationship-specific properties
  strength NUMERIC DEFAULT 1.0, -- relationship strength/confidence
  source_type TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(relationship_type, source_entity_id, target_entity_id)
);

-- Events that trigger automated workflows
CREATE TABLE public.knowledge_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT NOT NULL, -- e.g., 'RELEASE_SHIPPED', 'RELEASE_SCHEDULED', 'ENTITY_CREATED'
  entity_id UUID REFERENCES public.knowledge_entities(id),
  product_id UUID, -- for scoping
  event_data JSONB NOT NULL DEFAULT '{}', -- event-specific data
  processing_status TEXT DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  metadata JSONB DEFAULT '{}'
);

-- Performance indexes for rapid queries
CREATE INDEX idx_knowledge_entities_type_product ON public.knowledge_entities(entity_type, product_id);
CREATE INDEX idx_knowledge_entities_search ON public.knowledge_entities USING GIN(to_tsvector('english', name || ' ' || COALESCE(description, '')));
CREATE INDEX idx_knowledge_entities_properties ON public.knowledge_entities USING GIN(properties);
CREATE INDEX idx_knowledge_relationships_source ON public.knowledge_relationships(source_entity_id);
CREATE INDEX idx_knowledge_relationships_target ON public.knowledge_relationships(target_entity_id);
CREATE INDEX idx_knowledge_relationships_type ON public.knowledge_relationships(relationship_type);
CREATE INDEX idx_knowledge_events_type_status ON public.knowledge_events(event_type, processing_status);
CREATE INDEX idx_knowledge_events_product ON public.knowledge_events(product_id);

-- Materialized view for fast copilot queries
CREATE MATERIALIZED VIEW public.product_context_view AS
SELECT 
  ke.product_id,
  ke.entity_type,
  ke.name,
  ke.description,
  ke.properties,
  array_agg(DISTINCT kr_out.relationship_type || ':' || ke_target.name) as outgoing_relationships,
  array_agg(DISTINCT kr_in.relationship_type || ':' || ke_source.name) as incoming_relationships,
  to_tsvector('english', ke.name || ' ' || COALESCE(ke.description, '') || ' ' || ke.properties::text) as search_vector
FROM public.knowledge_entities ke
LEFT JOIN public.knowledge_relationships kr_out ON ke.id = kr_out.source_entity_id
LEFT JOIN public.knowledge_entities ke_target ON kr_out.target_entity_id = ke_target.id
LEFT JOIN public.knowledge_relationships kr_in ON ke.id = kr_in.target_entity_id  
LEFT JOIN public.knowledge_entities ke_source ON kr_in.source_entity_id = ke_source.id
WHERE ke.product_id IS NOT NULL
GROUP BY ke.id, ke.product_id, ke.entity_type, ke.name, ke.description, ke.properties;

CREATE INDEX idx_product_context_search ON public.product_context_view USING GIN(search_vector);
CREATE INDEX idx_product_context_product ON public.product_context_view(product_id);

-- Triggers for updated_at
CREATE TRIGGER update_knowledge_entities_updated_at
  BEFORE UPDATE ON public.knowledge_entities
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_knowledge_relationships_updated_at
  BEFORE UPDATE ON public.knowledge_relationships
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- RLS Policies
ALTER TABLE public.knowledge_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_events ENABLE ROW LEVEL SECURITY;

-- Users can access knowledge entities for their products
CREATE POLICY "Users can view knowledge entities for their products" 
ON public.knowledge_entities FOR SELECT 
USING (
  product_id IS NULL OR 
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = knowledge_entities.product_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create knowledge entities for their products" 
ON public.knowledge_entities FOR INSERT 
WITH CHECK (
  product_id IS NULL OR 
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = knowledge_entities.product_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update knowledge entities for their products" 
ON public.knowledge_entities FOR UPDATE 
USING (
  product_id IS NULL OR 
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = knowledge_entities.product_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete knowledge entities for their products" 
ON public.knowledge_entities FOR DELETE 
USING (
  product_id IS NULL OR 
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = knowledge_entities.product_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Similar policies for relationships (checking both source and target entities)
CREATE POLICY "Users can view knowledge relationships for their products" 
ON public.knowledge_relationships FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM knowledge_entities ke
    JOIN products pr ON pr.id = ke.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE (ke.id = knowledge_relationships.source_entity_id OR ke.id = knowledge_relationships.target_entity_id)
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can create knowledge relationships for their products" 
ON public.knowledge_relationships FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM knowledge_entities ke
    JOIN products pr ON pr.id = ke.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE ke.id = knowledge_relationships.source_entity_id
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update knowledge relationships for their products" 
ON public.knowledge_relationships FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM knowledge_entities ke
    JOIN products pr ON pr.id = ke.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE ke.id = knowledge_relationships.source_entity_id
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can delete knowledge relationships for their products" 
ON public.knowledge_relationships FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM knowledge_entities ke
    JOIN products pr ON pr.id = ke.product_id
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE ke.id = knowledge_relationships.source_entity_id
    AND tm.user_id = get_current_clerk_user_id()
  )
);

-- Events policies
CREATE POLICY "Users can view knowledge events for their products" 
ON public.knowledge_events FOR SELECT 
USING (
  product_id IS NULL OR 
  EXISTS (
    SELECT 1 FROM products pr
    JOIN portfolios p ON p.id = pr.portfolio_id
    JOIN team_members tm ON tm.team_id = p.team_id
    WHERE pr.id = knowledge_events.product_id 
    AND tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Service role can manage knowledge events" 
ON public.knowledge_events FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Function to refresh materialized view
CREATE OR REPLACE FUNCTION public.refresh_product_context_view()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.product_context_view;
$$;