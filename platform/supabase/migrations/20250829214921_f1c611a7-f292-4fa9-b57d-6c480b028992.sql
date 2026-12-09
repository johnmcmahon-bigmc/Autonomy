
-- 1) Extensions and enum types
CREATE EXTENSION IF NOT EXISTS vector;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'support_level') THEN
    CREATE TYPE public.support_level AS ENUM ('native','partial','integration','none','roadmap');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'competitor_change_type') THEN
    CREATE TYPE public.competitor_change_type AS ENUM ('pricing','product','announcement','doc_update','review_trend','other');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'review_status') THEN
    CREATE TYPE public.review_status AS ENUM ('pending','reviewed','dismissed');
  END IF;
END$$;

-- 2) Core competitors (org-scoped)
CREATE TABLE IF NOT EXISTS public.comp_competitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  name text NOT NULL,
  website text,
  blurb text,
  logo_url text,
  tags text[] DEFAULT '{}',
  category text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comp_competitor_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  competitor_id uuid NOT NULL REFERENCES public.comp_competitors(id) ON DELETE CASCADE,
  date date NOT NULL DEFAULT CURRENT_DATE,
  market_penetration numeric,
  functional_breadth numeric,
  csat numeric,
  ability_to_execute numeric,
  innovation_pace numeric,
  brand numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comp_competitor_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  competitor_id uuid NOT NULL REFERENCES public.comp_competitors(id) ON DELETE CASCADE,
  detected_at timestamptz NOT NULL DEFAULT now(),
  source text,
  change_type public.competitor_change_type NOT NULL,
  summary text,
  diff jsonb DEFAULT '{}'::jsonb,
  confidence numeric,
  reviewed_by text,
  status public.review_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3) Feature catalog and scoring
CREATE TABLE IF NOT EXISTS public.comp_feature_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  category text,
  feature_key text NOT NULL,
  display_name text NOT NULL,
  description text,
  importance_weight numeric,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_feature_key_per_org UNIQUE (organization_id, feature_key)
);

CREATE TABLE IF NOT EXISTS public.comp_competitor_feature_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  competitor_id uuid NOT NULL REFERENCES public.comp_competitors(id) ON DELETE CASCADE,
  feature_id uuid NOT NULL REFERENCES public.comp_feature_catalog(id) ON DELETE CASCADE,
  support public.support_level NOT NULL,
  quality numeric,
  notes text,
  source text,
  confidence numeric,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_comp_feature_score UNIQUE (organization_id, competitor_id, feature_id)
);

CREATE TABLE IF NOT EXISTS public.comp_vee_feature_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  feature_id uuid NOT NULL REFERENCES public.comp_feature_catalog(id) ON DELETE CASCADE,
  support public.support_level NOT NULL,
  quality numeric,
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_vee_feature_score UNIQUE (organization_id, feature_id)
);

-- 4) Battlecards
CREATE TABLE IF NOT EXISTS public.comp_battlecards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  competitor_id uuid NOT NULL REFERENCES public.comp_competitors(id) ON DELETE CASCADE,
  last_refreshed_at timestamptz,
  summary text,
  win_strategy text,
  lose_traps text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_battlecard_per_competitor UNIQUE (organization_id, competitor_id)
);

CREATE TABLE IF NOT EXISTS public.comp_battlecard_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  battlecard_id uuid NOT NULL REFERENCES public.comp_battlecards(id) ON DELETE CASCADE,
  section_key text NOT NULL,
  content_md text,
  sources jsonb DEFAULT '[]'::jsonb,
  confidence numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_section_per_battlecard UNIQUE (organization_id, battlecard_id, section_key)
);

-- 5) Objections & rebuttals
CREATE TABLE IF NOT EXISTS public.comp_objections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  text text NOT NULL,
  category text,
  persona_tags text[] DEFAULT '{}',
  stage_tags text[] DEFAULT '{}',
  competitor_tags text[] DEFAULT '{}',
  canonical_hash text NOT NULL,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_objection_canonical UNIQUE (organization_id, canonical_hash)
);

CREATE TABLE IF NOT EXISTS public.comp_rebuttals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  objection_id uuid NOT NULL REFERENCES public.comp_objections(id) ON DELETE CASCADE,
  rebuttal_text text NOT NULL,
  proof_points text[] DEFAULT '{}',
  linked_asset_ids uuid[] DEFAULT '{}',
  demo_script_md text,
  confidence numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comp_objection_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  provider text,
  meeting_id text,
  deal_id text,
  competitor_id uuid REFERENCES public.comp_competitors(id) ON DELETE SET NULL,
  objection_id uuid REFERENCES public.comp_objections(id) ON DELETE SET NULL,
  raw_text text,
  extracted_labels jsonb DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL,
  source_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6) Assets & embeddings
CREATE TABLE IF NOT EXISTS public.comp_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  title text NOT NULL,
  type text NOT NULL,
  storage_path text,
  persona_tags text[] DEFAULT '{}',
  stage_tags text[] DEFAULT '{}',
  competitor_tags text[] DEFAULT '{}',
  feature_ids uuid[] DEFAULT '{}',
  url text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comp_asset_embeddings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  asset_id uuid NOT NULL REFERENCES public.comp_assets(id) ON DELETE CASCADE,
  chunk_id uuid NOT NULL,
  embedding vector(1536) NOT NULL,
  model text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- HNSW index for vector search
CREATE INDEX IF NOT EXISTS comp_asset_embeddings_hnsw_cosine
  ON public.comp_asset_embeddings
  USING hnsw (embedding vector_cosine_ops) WITH (m=16, ef_construction=200);

-- 7) Digests & agent logs
CREATE TABLE IF NOT EXISTS public.comp_max_digests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  user_id text NOT NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  summary_text text,
  audio_path text,
  delivered_to text[] DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comp_agent_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  worker text NOT NULL,
  routine text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'ok',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8) RLS enablement
ALTER TABLE public.comp_competitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_competitor_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_competitor_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_feature_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_competitor_feature_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_vee_feature_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_battlecards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_battlecard_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_objections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_rebuttals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_objection_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_asset_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_max_digests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comp_agent_logs ENABLE ROW LEVEL SECURITY;

-- 8a) RLS policy helper: org membership check pattern applied to all
-- Note: get_current_clerk_user_id() is already defined in your DB.

-- comp_competitors
CREATE POLICY "Org members can SELECT comp_competitors"
  ON public.comp_competitors FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE t.organization_id = comp_competitors.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE POLICY "Org members can INSERT comp_competitors"
  ON public.comp_competitors FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE t.organization_id = comp_competitors.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE POLICY "Org members can UPDATE comp_competitors"
  ON public.comp_competitors FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE t.organization_id = comp_competitors.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE POLICY "Org members can DELETE comp_competitors"
  ON public.comp_competitors FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM team_members tm
    JOIN teams t ON t.id = tm.team_id
    WHERE t.organization_id = comp_competitors.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

-- Apply same policy pattern to all comp_* tables:
-- comp_competitor_metrics
CREATE POLICY "Org members can SELECT comp_competitor_metrics"
  ON public.comp_competitor_metrics FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_competitor_metrics.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_competitor_metrics"
  ON public.comp_competitor_metrics FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_competitor_metrics.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_competitor_metrics"
  ON public.comp_competitor_metrics FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_competitor_metrics.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_competitor_metrics"
  ON public.comp_competitor_metrics FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_competitor_metrics.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_competitor_changes
CREATE POLICY "Org members can SELECT comp_competitor_changes"
  ON public.comp_competitor_changes FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_competitor_changes.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_competitor_changes"
  ON public.comp_competitor_changes FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_competitor_changes.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_competitor_changes"
  ON public.comp_competitor_changes FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_competitor_changes.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_competitor_changes"
  ON public.comp_competitor_changes FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_competitor_changes.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_feature_catalog
CREATE POLICY "Org members can SELECT comp_feature_catalog"
  ON public.comp_feature_catalog FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_feature_catalog.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_feature_catalog"
  ON public.comp_feature_catalog FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_feature_catalog.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_feature_catalog"
  ON public.comp_feature_catalog FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_feature_catalog.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_feature_catalog"
  ON public.comp_feature_catalog FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_feature_catalog.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_competitor_feature_scores
CREATE POLICY "Org members can SELECT comp_competitor_feature_scores"
  ON public.comp_competitor_feature_scores FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_competitor_feature_scores.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_competitor_feature_scores"
  ON public.comp_competitor_feature_scores FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_competitor_feature_scores.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_competitor_feature_scores"
  ON public.comp_competitor_feature_scores FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_competitor_feature_scores.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_competitor_feature_scores"
  ON public.comp_competitor_feature_scores FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_competitor_feature_scores.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_vee_feature_scores
CREATE POLICY "Org members can SELECT comp_vee_feature_scores"
  ON public.comp_vee_feature_scores FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_vee_feature_scores.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_vee_feature_scores"
  ON public.comp_vee_feature_scores FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_vee_feature_scores.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_vee_feature_scores"
  ON public.comp_vee_feature_scores FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_vee_feature_scores.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_vee_feature_scores"
  ON public.comp_vee_feature_scores FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_vee_feature_scores.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_battlecards
CREATE POLICY "Org members can SELECT comp_battlecards"
  ON public.comp_battlecards FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_battlecards.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_battlecards"
  ON public.comp_battlecards FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_battlecards.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_battlecards"
  ON public.comp_battlecards FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_battlecards.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_battlecards"
  ON public.comp_battlecards FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_battlecards.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_battlecard_sections
CREATE POLICY "Org members can SELECT comp_battlecard_sections"
  ON public.comp_battlecard_sections FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_battlecard_sections.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_battlecard_sections"
  ON public.comp_battlecard_sections FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_battlecard_sections.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_battlecard_sections"
  ON public.comp_battlecard_sections FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_battlecard_sections.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_battlecard_sections"
  ON public.comp_battlecard_sections FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_battlecard_sections.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_objections
CREATE POLICY "Org members can SELECT comp_objections"
  ON public.comp_objections FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_objections.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_objections"
  ON public.comp_objections FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_objections.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_objections"
  ON public.comp_objections FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_objections.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_objections"
  ON public.comp_objections FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_objections.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_rebuttals
CREATE POLICY "Org members can SELECT comp_rebuttals"
  ON public.comp_rebuttals FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_rebuttals.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_rebuttals"
  ON public.comp_rebuttals FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_rebuttals.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_rebuttals"
  ON public.comp_rebuttals FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_rebuttals.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_rebuttals"
  ON public.comp_rebuttals FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_rebuttals.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_objection_events
CREATE POLICY "Org members can SELECT comp_objection_events"
  ON public.comp_objection_events FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_objection_events.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_objection_events"
  ON public.comp_objection_events FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_objection_events.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_objection_events"
  ON public.comp_objection_events FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_objection_events.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_objection_events"
  ON public.comp_objection_events FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_objection_events.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_assets
CREATE POLICY "Org members can SELECT comp_assets"
  ON public.comp_assets FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_assets.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_assets"
  ON public.comp_assets FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_assets.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can UPDATE comp_assets"
  ON public.comp_assets FOR UPDATE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_assets.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_assets"
  ON public.comp_assets FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_assets.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_asset_embeddings
CREATE POLICY "Org members can SELECT comp_asset_embeddings"
  ON public.comp_asset_embeddings FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_asset_embeddings.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_asset_embeddings"
  ON public.comp_asset_embeddings FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_asset_embeddings.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can DELETE comp_asset_embeddings"
  ON public.comp_asset_embeddings FOR DELETE
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_asset_embeddings.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));

-- comp_max_digests
CREATE POLICY "Org members can SELECT comp_max_digests"
  ON public.comp_max_digests FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_max_digests.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_max_digests"
  ON public.comp_max_digests FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_max_digests.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));

-- comp_agent_logs
CREATE POLICY "Org members can SELECT comp_agent_logs"
  ON public.comp_agent_logs FOR SELECT
  USING (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                 WHERE t.organization_id = comp_agent_logs.organization_id
                   AND tm.user_id = get_current_clerk_user_id()));
CREATE POLICY "Org members can INSERT comp_agent_logs"
  ON public.comp_agent_logs FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM team_members tm JOIN teams t ON t.id = tm.team_id
                      WHERE t.organization_id = comp_agent_logs.organization_id
                        AND tm.user_id = get_current_clerk_user_id()));

-- 9) Indexes requested
CREATE INDEX IF NOT EXISTS idx_competitor_feature_scores_org_comp_feat
  ON public.comp_competitor_feature_scores (organization_id, competitor_id, feature_id);

CREATE INDEX IF NOT EXISTS idx_comp_objections_org_canonical
  ON public.comp_objections (organization_id, canonical_hash);

CREATE INDEX IF NOT EXISTS idx_comp_objection_events_org_occurred
  ON public.comp_objection_events (organization_id, occurred_at DESC);

-- Helpful FK/lookup indexes
CREATE INDEX IF NOT EXISTS idx_comp_competitors_org ON public.comp_competitors (organization_id);
CREATE INDEX IF NOT EXISTS idx_comp_feature_catalog_org ON public.comp_feature_catalog (organization_id);
CREATE INDEX IF NOT EXISTS idx_comp_assets_org ON public.comp_assets (organization_id);

-- 10) Updated-at triggers (reuse existing function public.set_updated_at)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_set_updated_at_comp_competitors'
  ) THEN
    CREATE TRIGGER trg_set_updated_at_comp_competitors
    BEFORE UPDATE ON public.comp_competitors
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_set_updated_at_comp_feature_catalog'
  ) THEN
    CREATE TRIGGER trg_set_updated_at_comp_feature_catalog
    BEFORE UPDATE ON public.comp_feature_catalog
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_set_updated_at_comp_competitor_feature_scores'
  ) THEN
    CREATE TRIGGER trg_set_updated_at_comp_competitor_feature_scores
    BEFORE UPDATE ON public.comp_competitor_feature_scores
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_set_updated_at_comp_vee_feature_scores'
  ) THEN
    CREATE TRIGGER trg_set_updated_at_comp_vee_feature_scores
    BEFORE UPDATE ON public.comp_vee_feature_scores
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_set_updated_at_comp_battlecards'
  ) THEN
    CREATE TRIGGER trg_set_updated_at_comp_battlecards
    BEFORE UPDATE ON public.comp_battlecards
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trg_set_updated_at_comp_battlecard_sections'
  ) THEN
    CREATE TRIGGER trg_set_updated_at_comp_battlecard_sections
    BEFORE UPDATE ON public.comp_battlecard_sections
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END$$;
