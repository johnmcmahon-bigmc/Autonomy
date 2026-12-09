-- Add data source enum and extend competitor schema
CREATE TYPE comp_data_source AS ENUM ('ai', 'user', 'mixed');

-- Add data_source column to comp_competitors
ALTER TABLE comp_competitors 
ADD COLUMN data_source comp_data_source DEFAULT 'ai',
ADD COLUMN last_refreshed_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Create competitor pricing table
CREATE TABLE comp_competitor_pricing (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL,
  competitor_id UUID NOT NULL,
  model TEXT,
  tiers JSONB DEFAULT '[]'::jsonb,
  notes TEXT,
  source TEXT,
  confidence NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create competitor links table
CREATE TABLE comp_competitor_links (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL,
  competitor_id UUID NOT NULL,
  link_type TEXT NOT NULL, -- 'positioning', 'value_prop', 'documentation', 'external'
  target_id UUID, -- for internal links to positioning/value props
  url TEXT, -- for external links
  title TEXT,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS policies for pricing table
ALTER TABLE comp_competitor_pricing ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org members can SELECT comp_competitor_pricing" 
ON comp_competitor_pricing FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = comp_competitor_pricing.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Org members can INSERT comp_competitor_pricing" 
ON comp_competitor_pricing FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = comp_competitor_pricing.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Org members can UPDATE comp_competitor_pricing" 
ON comp_competitor_pricing FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = comp_competitor_pricing.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Org members can DELETE comp_competitor_pricing" 
ON comp_competitor_pricing FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = comp_competitor_pricing.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- RLS policies for links table
ALTER TABLE comp_competitor_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org members can SELECT comp_competitor_links" 
ON comp_competitor_links FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = comp_competitor_links.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Org members can INSERT comp_competitor_links" 
ON comp_competitor_links FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = comp_competitor_links.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Org members can UPDATE comp_competitor_links" 
ON comp_competitor_links FOR UPDATE 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = comp_competitor_links.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

CREATE POLICY "Org members can DELETE comp_competitor_links" 
ON comp_competitor_links FOR DELETE 
USING (EXISTS (
  SELECT 1 FROM team_members tm
  JOIN teams t ON t.id = tm.team_id
  WHERE t.organization_id = comp_competitor_links.organization_id 
  AND tm.user_id = get_current_clerk_user_id()
));

-- Add updated_at triggers
CREATE TRIGGER update_comp_competitor_pricing_updated_at
  BEFORE UPDATE ON comp_competitor_pricing
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_comp_competitor_links_updated_at
  BEFORE UPDATE ON comp_competitor_links
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Performance indexes
CREATE INDEX idx_comp_competitor_feature_scores_org_comp_feature 
ON comp_competitor_feature_scores (organization_id, competitor_id, feature_id);

CREATE INDEX idx_comp_objections_org_hash 
ON comp_objections (organization_id, canonical_hash);

CREATE INDEX idx_comp_objection_events_org_occurred 
ON comp_objection_events (organization_id, occurred_at DESC);

CREATE INDEX idx_comp_competitor_changes_org_detected 
ON comp_competitor_changes (organization_id, detected_at DESC);

-- HNSW index for vector embeddings (requires pgvector extension)
CREATE INDEX ON comp_asset_embeddings USING hnsw (embedding vector_cosine_ops);