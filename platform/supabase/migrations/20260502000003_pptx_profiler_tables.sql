-- ────────���───────────────────────────────────���────────────────────────────────
-- PPTX Profiler: template profiles + layout classification overrides
--
-- Adds the two tables that power the v2 deck generation pipeline:
--
--   pptx_template_profiles       Rich template analysis (archetypes,
--                                character limits, gap detection) produced
--                                by the Python profiler service.
--
--   pptx_layout_classifications  Human override layer. Admins can edit the
--                                AI-assigned archetype, friendly label,
--                                fit scores, or exclude a layout entirely.
--                                The v2 pipeline reads overrides first,
--                                falls back to the profiler's values.
--
-- Both tables scope through `pptx_template_versions → pptx_templates →
-- organization_id` so org membership is the single authority gate.
--
-- SECURITY DEFINER RPCs follow the same pattern as
-- `20260428000001_pptx_list_rpcs_security_definer.sql`: explicit
-- `p_user_id`, ownership gate via team_members join, `row_security = off`.
-- ──────────────��───────────────────────────────��─────────────────���────────────

-- ── 1. pptx_template_profiles ────────────────────────────────────────────────
CREATE TABLE public.pptx_template_profiles (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_version_id   UUID NOT NULL REFERENCES public.pptx_template_versions(id) ON DELETE CASCADE,
  profile_json          JSONB NOT NULL DEFAULT '{}'::jsonb,
  status                TEXT NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending','profiling','ready','needs_review','failed')),
  error                 TEXT,
  profiler_version      TEXT NOT NULL DEFAULT '1.0',
  profiled_at           TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (template_version_id)
);

CREATE INDEX idx_pptx_template_profiles_version
  ON public.pptx_template_profiles (template_version_id);

CREATE INDEX idx_pptx_template_profiles_status
  ON public.pptx_template_profiles (status)
  WHERE status IN ('pending', 'profiling');

ALTER TABLE public.pptx_template_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members view pptx template profiles"
  ON public.pptx_template_profiles FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.pptx_template_versions ptv
    JOIN public.pptx_templates pt ON pt.id = ptv.template_id
    JOIN public.team_members tm ON TRUE
    JOIN public.teams t ON t.id = tm.team_id
    WHERE ptv.id = pptx_template_profiles.template_version_id
      AND t.organization_id = pt.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE TRIGGER update_pptx_template_profiles_updated_at
  BEFORE UPDATE ON public.pptx_template_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── 2. pptx_layout_classifications (human override layer) ───────────────────
CREATE TABLE public.pptx_layout_classifications (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_version_id   UUID NOT NULL REFERENCES public.pptx_template_versions(id) ON DELETE CASCADE,
  layout_id             TEXT NOT NULL,
  archetype             TEXT,
  friendly_label        TEXT,
  use_when              TEXT[],
  avoid_when            TEXT[],
  fit_scores            JSONB,
  excluded              BOOLEAN NOT NULL DEFAULT false,
  exclude_reason        TEXT,
  reviewed_by           TEXT,
  reviewed_at           TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (template_version_id, layout_id)
);

ALTER TABLE public.pptx_layout_classifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members view pptx layout classifications"
  ON public.pptx_layout_classifications FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.pptx_template_versions ptv
    JOIN public.pptx_templates pt ON pt.id = ptv.template_id
    JOIN public.team_members tm ON TRUE
    JOIN public.teams t ON t.id = tm.team_id
    WHERE ptv.id = pptx_layout_classifications.template_version_id
      AND t.organization_id = pt.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE POLICY "org members manage pptx layout classifications"
  ON public.pptx_layout_classifications FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.pptx_template_versions ptv
    JOIN public.pptx_templates pt ON pt.id = ptv.template_id
    JOIN public.team_members tm ON TRUE
    JOIN public.teams t ON t.id = tm.team_id
    WHERE ptv.id = pptx_layout_classifications.template_version_id
      AND t.organization_id = pt.organization_id
      AND tm.user_id = get_current_clerk_user_id()
  ));

CREATE TRIGGER update_pptx_layout_classifications_updated_at
  BEFORE UPDATE ON public.pptx_layout_classifications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── 3. Extend pptx_generations for v2 pipeline metadata ────────────��────────
ALTER TABLE public.pptx_generations
  ADD COLUMN IF NOT EXISTS pipeline_version   TEXT DEFAULT 'v1',
  ADD COLUMN IF NOT EXISTS narrative_plan     JSONB,
  ADD COLUMN IF NOT EXISTS slide_manifest     JSONB,
  ADD COLUMN IF NOT EXISTS plan_tokens_in     INT,
  ADD COLUMN IF NOT EXISTS plan_tokens_out    INT,
  ADD COLUMN IF NOT EXISTS map_tokens_in      INT,
  ADD COLUMN IF NOT EXISTS map_tokens_out     INT,
  ADD COLUMN IF NOT EXISTS deck_type          TEXT,
  ADD COLUMN IF NOT EXISTS content_brief      JSONB,
  ADD COLUMN IF NOT EXISTS source_node_ids    TEXT[],
  ADD COLUMN IF NOT EXISTS qa_iterations      INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS qa_defect_report   JSONB,
  ADD COLUMN IF NOT EXISTS qa_status          TEXT CHECK (qa_status IS NULL OR qa_status IN ('skipped','passed','failed_after_retries'));

-- ── 4. SECURITY DEFINER RPCs ─────────────��──────────────────────────────────

-- 4a. pptx_get_template_profile — fetch profile for a template version
CREATE OR REPLACE FUNCTION public.pptx_get_template_profile(
  p_user_id             text,
  p_template_version_id uuid
)
RETURNS SETOF public.pptx_template_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;
  IF p_template_version_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT p.*
  FROM public.pptx_template_profiles p
  WHERE p.template_version_id = p_template_version_id
    AND EXISTS (
      SELECT 1
      FROM public.pptx_template_versions v
      JOIN public.pptx_templates t ON t.id = v.template_id
      JOIN public.team_members tm ON TRUE
      JOIN public.teams te ON te.id = tm.team_id
      WHERE v.id = p_template_version_id
        AND te.organization_id = t.organization_id
        AND tm.user_id = p_user_id
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.pptx_get_template_profile(text, uuid)
  TO anon, authenticated, service_role;

-- 4b. pptx_list_layout_classifications — fetch human overrides for a version
CREATE OR REPLACE FUNCTION public.pptx_list_layout_classifications(
  p_user_id             text,
  p_template_version_id uuid
)
RETURNS SETOF public.pptx_layout_classifications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;
  IF p_template_version_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT c.*
  FROM public.pptx_layout_classifications c
  WHERE c.template_version_id = p_template_version_id
    AND EXISTS (
      SELECT 1
      FROM public.pptx_template_versions v
      JOIN public.pptx_templates t ON t.id = v.template_id
      JOIN public.team_members tm ON TRUE
      JOIN public.teams te ON te.id = tm.team_id
      WHERE v.id = p_template_version_id
        AND te.organization_id = t.organization_id
        AND tm.user_id = p_user_id
    )
  ORDER BY c.layout_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pptx_list_layout_classifications(text, uuid)
  TO anon, authenticated, service_role;

-- 4c. pptx_upsert_layout_classification — create/update a human override
CREATE OR REPLACE FUNCTION public.pptx_upsert_layout_classification(
  p_user_id             text,
  p_template_version_id uuid,
  p_layout_id           text,
  p_archetype           text DEFAULT NULL,
  p_friendly_label      text DEFAULT NULL,
  p_use_when            text[] DEFAULT NULL,
  p_avoid_when          text[] DEFAULT NULL,
  p_fit_scores          jsonb DEFAULT NULL,
  p_excluded            boolean DEFAULT false,
  p_exclude_reason      text DEFAULT NULL
)
RETURNS public.pptx_layout_classifications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_member boolean;
  v_row    public.pptx_layout_classifications;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;
  IF p_template_version_id IS NULL THEN
    RAISE EXCEPTION 'p_template_version_id is required';
  END IF;
  IF p_layout_id IS NULL OR length(trim(p_layout_id)) = 0 THEN
    RAISE EXCEPTION 'p_layout_id is required';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.pptx_template_versions v
    JOIN public.pptx_templates t ON t.id = v.template_id
    JOIN public.team_members tm ON TRUE
    JOIN public.teams te ON te.id = tm.team_id
    WHERE v.id = p_template_version_id
      AND te.organization_id = t.organization_id
      AND tm.user_id = p_user_id
  ) INTO v_member;

  IF NOT v_member THEN
    RAISE EXCEPTION 'Not authorised — template version not in caller''s organisation';
  END IF;

  INSERT INTO public.pptx_layout_classifications (
    template_version_id, layout_id, archetype, friendly_label,
    use_when, avoid_when, fit_scores,
    excluded, exclude_reason,
    reviewed_by, reviewed_at
  ) VALUES (
    p_template_version_id, p_layout_id,
    NULLIF(btrim(COALESCE(p_archetype, '')), ''),
    NULLIF(btrim(COALESCE(p_friendly_label, '')), ''),
    p_use_when, p_avoid_when, p_fit_scores,
    p_excluded, NULLIF(btrim(COALESCE(p_exclude_reason, '')), ''),
    p_user_id, now()
  )
  ON CONFLICT (template_version_id, layout_id) DO UPDATE
    SET archetype      = EXCLUDED.archetype,
        friendly_label = EXCLUDED.friendly_label,
        use_when       = EXCLUDED.use_when,
        avoid_when     = EXCLUDED.avoid_when,
        fit_scores     = EXCLUDED.fit_scores,
        excluded       = EXCLUDED.excluded,
        exclude_reason = EXCLUDED.exclude_reason,
        reviewed_by    = EXCLUDED.reviewed_by,
        reviewed_at    = EXCLUDED.reviewed_at,
        updated_at     = now()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pptx_upsert_layout_classification(text, uuid, text, text, text, text[], text[], jsonb, boolean, text)
  TO anon, authenticated, service_role;

-- 4d. pptx_list_generations — fetch generation history for an org
CREATE OR REPLACE FUNCTION public.pptx_list_generations(
  p_user_id           text,
  p_organization_id   uuid,
  p_limit             int DEFAULT 50,
  p_offset            int DEFAULT 0
)
RETURNS SETOF public.pptx_generations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_member boolean;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RETURN;
  END IF;
  IF p_organization_id IS NULL THEN
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.team_members tm
    JOIN public.teams t ON t.id = tm.team_id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = p_user_id
  ) INTO v_member;

  IF NOT v_member THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT g.*
  FROM public.pptx_generations g
  WHERE g.organization_id = p_organization_id
  ORDER BY g.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pptx_list_generations(text, uuid, int, int)
  TO anon, authenticated, service_role;
