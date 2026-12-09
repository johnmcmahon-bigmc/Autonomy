-- Add caching metadata to comp_competitors
ALTER TABLE comp_competitors
ADD COLUMN IF NOT EXISTS cache_last_updated_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS cache_ttl_hours INTEGER DEFAULT 24,
ADD COLUMN IF NOT EXISTS analysis_notes JSONB,
ADD COLUMN IF NOT EXISTS context_hash TEXT;

-- Create comp_orchestrator_cache table for full payload caching
CREATE TABLE IF NOT EXISTS comp_orchestrator_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  cached_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id)
);

-- Enable RLS on comp_orchestrator_cache
ALTER TABLE comp_orchestrator_cache ENABLE ROW LEVEL SECURITY;

-- RLS policy: users can only access cache for their organization
CREATE POLICY "Users can view their org's orchestrator cache"
ON comp_orchestrator_cache
FOR SELECT
USING (
  organization_id IN (
    SELECT t.organization_id
    FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE tm.user_id = get_current_clerk_user_id()
  )
);

-- Index for fast cache lookups
CREATE INDEX IF NOT EXISTS idx_comp_orchestrator_cache_org_cached 
ON comp_orchestrator_cache(organization_id, cached_at DESC);

-- Create comp_battlecards table if it doesn't exist
CREATE TABLE IF NOT EXISTS comp_battlecards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  competitor_id UUID NOT NULL REFERENCES comp_competitors(id) ON DELETE CASCADE,
  narrative JSONB DEFAULT '{}'::jsonb,
  feature_map JSONB DEFAULT '[]'::jsonb,
  buyer_room_assets JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(competitor_id)
);

-- Enable RLS on comp_battlecards
ALTER TABLE comp_battlecards ENABLE ROW LEVEL SECURITY;

-- RLS policy for battlecards
CREATE POLICY "Users can view their org's battlecards"
ON comp_battlecards
FOR SELECT
USING (
  organization_id IN (
    SELECT t.organization_id
    FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can insert battlecards for their org"
ON comp_battlecards
FOR INSERT
WITH CHECK (
  organization_id IN (
    SELECT t.organization_id
    FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE tm.user_id = get_current_clerk_user_id()
  )
);

CREATE POLICY "Users can update their org's battlecards"
ON comp_battlecards
FOR UPDATE
USING (
  organization_id IN (
    SELECT t.organization_id
    FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE tm.user_id = get_current_clerk_user_id()
  )
);

-- Trigger to update updated_at on comp_orchestrator_cache
CREATE OR REPLACE FUNCTION update_comp_orchestrator_cache_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_comp_orchestrator_cache_timestamp
BEFORE UPDATE ON comp_orchestrator_cache
FOR EACH ROW
EXECUTE FUNCTION update_comp_orchestrator_cache_timestamp();

-- Trigger to update updated_at on comp_battlecards
CREATE TRIGGER trigger_update_comp_battlecards_timestamp
BEFORE UPDATE ON comp_battlecards
FOR EACH ROW
EXECUTE FUNCTION update_comp_orchestrator_cache_timestamp();