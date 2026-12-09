
-- Phase 1: Data model updates for Competitor Intelligence Hub

-- 1) Extend comp_competitors with fields needed by the PRD/UI
ALTER TABLE public.comp_competitors
  ADD COLUMN IF NOT EXISTS threat_score numeric,
  ADD COLUMN IF NOT EXISTS relevance_rank integer,
  ADD COLUMN IF NOT EXISTS relevance_rationale text,
  ADD COLUMN IF NOT EXISTS quadrant_execution numeric,
  ADD COLUMN IF NOT EXISTS quadrant_vision numeric,
  ADD COLUMN IF NOT EXISTS quadrant_placement text,
  ADD COLUMN IF NOT EXISTS swot jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS differentiators text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS recent_developments jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pricing jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS functionality_matrix jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS source text DEFAULT 'AI';

-- Helpful indexes for reads in dashboards
CREATE INDEX IF NOT EXISTS comp_competitors_org_rank_idx
  ON public.comp_competitors (organization_id, relevance_rank);

CREATE INDEX IF NOT EXISTS comp_competitors_org_threat_idx
  ON public.comp_competitors (organization_id, threat_score DESC);

-- 2) Reuse comp_competitor_changes for nightly updates; add impacts blob
ALTER TABLE public.comp_competitor_changes
  ADD COLUMN IF NOT EXISTS impacts jsonb DEFAULT '{}'::jsonb;

-- (Optional) comment for clarity
COMMENT ON COLUMN public.comp_competitors.threat_score IS 'Overall threat score (0-10) used for ranking and UI';
COMMENT ON COLUMN public.comp_competitors.relevance_rank IS '1..6 rank by relevance for the top competitors set';
COMMENT ON COLUMN public.comp_competitors.quadrant_execution IS 'X-axis score (execution) for quadrant plot';
COMMENT ON COLUMN public.comp_competitors.quadrant_vision IS 'Y-axis score (vision) for quadrant plot';
COMMENT ON COLUMN public.comp_competitors.quadrant_placement IS 'Leader|Visionary|Challenger|Niche (label only)';
COMMENT ON COLUMN public.comp_competitor_changes.impacts IS 'Structured delta payload for monitoring (threat up/down, quadrant changes, etc)';
