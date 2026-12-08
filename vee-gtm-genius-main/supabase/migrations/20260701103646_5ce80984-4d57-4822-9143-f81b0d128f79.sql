
-- ============================================================================
-- routine_library
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.routine_library (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  description     TEXT DEFAULT '',
  category        TEXT DEFAULT 'general',
  tags            TEXT[] DEFAULT '{}',
  routine_data    JSONB NOT NULL DEFAULT '{}',
  visibility      TEXT NOT NULL DEFAULT 'team' CHECK (visibility IN ('private','team','public')),
  created_by      TEXT NOT NULL,
  latest_version  INTEGER NOT NULL DEFAULT 1,
  is_locked       BOOLEAN NOT NULL DEFAULT false,
  published_at    TIMESTAMPTZ DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.routine_library TO anon, authenticated;
GRANT ALL ON public.routine_library TO service_role;

CREATE INDEX IF NOT EXISTS idx_routine_library_org ON public.routine_library(organization_id);
CREATE INDEX IF NOT EXISTS idx_routine_library_created_by ON public.routine_library(created_by);
CREATE INDEX IF NOT EXISTS idx_routine_library_visibility ON public.routine_library(visibility);

CREATE OR REPLACE FUNCTION public.update_routine_library_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS trg_routine_library_updated_at ON public.routine_library;
CREATE TRIGGER trg_routine_library_updated_at
  BEFORE UPDATE ON public.routine_library
  FOR EACH ROW EXECUTE FUNCTION public.update_routine_library_updated_at();

ALTER TABLE public.routine_library ENABLE ROW LEVEL SECURITY;

CREATE POLICY routine_library_service_bypass ON public.routine_library
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY routine_library_select ON public.routine_library
  FOR SELECT TO anon, authenticated
  USING (
    visibility = 'public'
    OR (
      visibility IN ('team','private')
      AND organization_id IN (
        SELECT t.organization_id FROM public.team_members tm
        JOIN public.teams t ON t.id = tm.team_id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
      AND (visibility = 'team' OR created_by = public.get_current_clerk_user_id())
    )
  );

CREATE POLICY routine_library_insert ON public.routine_library
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    created_by = public.get_current_clerk_user_id()
    AND organization_id IN (
      SELECT t.organization_id FROM public.team_members tm
      JOIN public.teams t ON t.id = tm.team_id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

CREATE POLICY routine_library_update ON public.routine_library
  FOR UPDATE TO anon, authenticated
  USING (created_by = public.get_current_clerk_user_id())
  WITH CHECK (created_by = public.get_current_clerk_user_id());

CREATE POLICY routine_library_delete ON public.routine_library
  FOR DELETE TO anon, authenticated
  USING (created_by = public.get_current_clerk_user_id());

-- ============================================================================
-- routine_versions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.routine_versions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  routine_id   UUID NOT NULL REFERENCES public.routine_library(id) ON DELETE CASCADE,
  version      INTEGER NOT NULL,
  routine_data JSONB NOT NULL DEFAULT '{}',
  changelog    TEXT DEFAULT '',
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_by TEXT NOT NULL,
  UNIQUE(routine_id, version)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.routine_versions TO anon, authenticated;
GRANT ALL ON public.routine_versions TO service_role;

CREATE INDEX IF NOT EXISTS idx_routine_versions_routine ON public.routine_versions(routine_id);

ALTER TABLE public.routine_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY routine_versions_service_bypass ON public.routine_versions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY routine_versions_select ON public.routine_versions
  FOR SELECT TO anon, authenticated
  USING (routine_id IN (SELECT id FROM public.routine_library));

CREATE POLICY routine_versions_insert ON public.routine_versions
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    routine_id IN (
      SELECT id FROM public.routine_library
      WHERE created_by = public.get_current_clerk_user_id()
    )
  );

-- ============================================================================
-- star_definitions: version metadata
-- ============================================================================
ALTER TABLE public.star_definitions
  ADD COLUMN IF NOT EXISTS latest_version INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_locked BOOLEAN NOT NULL DEFAULT false;

-- ============================================================================
-- star_versions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.star_versions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  star_definition_id    UUID NOT NULL REFERENCES public.star_definitions(id) ON DELETE CASCADE,
  version               INTEGER NOT NULL,
  canvas_data           JSONB NOT NULL DEFAULT '{}',
  name_snapshot         TEXT,
  description_snapshot  TEXT,
  action_chain_snapshot JSONB,
  changelog             TEXT DEFAULT '',
  is_autosave           BOOLEAN NOT NULL DEFAULT false,
  is_locked             BOOLEAN NOT NULL DEFAULT false,
  content_hash          TEXT,
  published_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_by          TEXT,
  UNIQUE(star_definition_id, version)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.star_versions TO anon, authenticated;
GRANT ALL ON public.star_versions TO service_role;

CREATE INDEX IF NOT EXISTS idx_star_versions_star ON public.star_versions(star_definition_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_star_versions_hash ON public.star_versions(star_definition_id, content_hash);

ALTER TABLE public.star_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY star_versions_service_bypass ON public.star_versions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY star_versions_select ON public.star_versions
  FOR SELECT TO authenticated, anon
  USING (
    star_definition_id IN (
      SELECT id FROM public.star_definitions sd
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

CREATE POLICY star_versions_insert ON public.star_versions
  FOR INSERT TO authenticated, anon
  WITH CHECK (
    star_definition_id IN (
      SELECT id FROM public.star_definitions sd
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

CREATE POLICY star_versions_update ON public.star_versions
  FOR UPDATE TO authenticated, anon
  USING (
    star_definition_id IN (
      SELECT id FROM public.star_definitions sd
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

CREATE POLICY star_versions_delete ON public.star_versions
  FOR DELETE TO authenticated, anon
  USING (
    is_locked = false AND
    star_definition_id IN (
      SELECT id FROM public.star_definitions sd
      WHERE sd.organization_id IN (
        SELECT t.organization_id FROM public.teams t
        JOIN public.team_members tm ON tm.team_id = t.id
        WHERE tm.user_id = public.get_current_clerk_user_id()
      )
    )
  );

-- ============================================================================
-- publish_star_version RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.publish_star_version(
  p_star_id            UUID,
  p_canvas_data        JSONB,
  p_name               TEXT,
  p_description        TEXT,
  p_action_chain       JSONB,
  p_changelog          TEXT,
  p_is_autosave        BOOLEAN,
  p_content_hash       TEXT,
  p_published_by       TEXT
)
RETURNS public.star_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_id UUID;
  v_next_version INTEGER;
  v_row public.star_versions;
BEGIN
  IF p_is_autosave AND p_content_hash IS NOT NULL THEN
    SELECT id INTO v_existing_id
    FROM public.star_versions
    WHERE star_definition_id = p_star_id
      AND content_hash = p_content_hash
    ORDER BY version DESC
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      SELECT * INTO v_row FROM public.star_versions WHERE id = v_existing_id;
      RETURN v_row;
    END IF;
  END IF;

  UPDATE public.star_definitions
  SET latest_version = latest_version + 1
  WHERE id = p_star_id
  RETURNING latest_version INTO v_next_version;

  IF v_next_version IS NULL THEN
    RAISE EXCEPTION 'Star definition % not found', p_star_id;
  END IF;

  INSERT INTO public.star_versions (
    star_definition_id, version, canvas_data, name_snapshot,
    description_snapshot, action_chain_snapshot, changelog,
    is_autosave, content_hash, published_by
  ) VALUES (
    p_star_id, v_next_version, p_canvas_data, p_name,
    p_description, p_action_chain, COALESCE(p_changelog, ''),
    p_is_autosave, p_content_hash, p_published_by
  )
  RETURNING * INTO v_row;

  DELETE FROM public.star_versions
  WHERE star_definition_id = p_star_id
    AND is_autosave = true
    AND is_locked = false
    AND version <= (
      SELECT version FROM public.star_versions
      WHERE star_definition_id = p_star_id
        AND is_autosave = true
        AND is_locked = false
      ORDER BY version DESC
      OFFSET 50 LIMIT 1
    );

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.publish_star_version(UUID, JSONB, TEXT, TEXT, JSONB, TEXT, BOOLEAN, TEXT, TEXT)
  TO anon, authenticated, service_role;
