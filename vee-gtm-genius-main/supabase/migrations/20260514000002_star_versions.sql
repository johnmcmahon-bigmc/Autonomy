-- Versioning for agent flows (star_definitions).
-- Mirrors the routine_versions pattern: each save snapshots canvas_data with
-- a monotonically-increasing version number; users can view and restore prior
-- versions. Autosave snapshots are deduped by content_hash and capped at 50
-- per star (manual snapshots and locked snapshots are kept indefinitely).

-- ── star_definitions: version metadata ──────────────────────────────────────
ALTER TABLE public.star_definitions
  ADD COLUMN IF NOT EXISTS latest_version INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_locked BOOLEAN NOT NULL DEFAULT false;

-- ── star_versions table ─────────────────────────────────────────────────────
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
  published_by          UUID,
  UNIQUE(star_definition_id, version)
);

CREATE INDEX IF NOT EXISTS idx_star_versions_star
  ON public.star_versions(star_definition_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_star_versions_hash
  ON public.star_versions(star_definition_id, content_hash);

-- ── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE public.star_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY star_versions_service_bypass ON public.star_versions
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- Read: any user with access to the parent star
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

-- Insert via the RPC only (service_role bypass) — but allow anon insert via
-- org membership check for direct mutations from the client when offline path
-- is used.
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

-- Lock toggle / changelog edits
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

-- Delete: never delete a locked version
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

-- ── publish_star_version RPC ────────────────────────────────────────────────
-- Atomic: dedups by content_hash, allocates next version number, stamps the
-- parent star's latest_version. Returns the inserted version row (or NULL if
-- skipped due to dedup).
CREATE OR REPLACE FUNCTION public.publish_star_version(
  p_star_id            UUID,
  p_canvas_data        JSONB,
  p_name               TEXT,
  p_description        TEXT,
  p_action_chain       JSONB,
  p_changelog          TEXT,
  p_is_autosave        BOOLEAN,
  p_content_hash       TEXT,
  p_published_by       UUID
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
  -- Dedup by content_hash on autosave only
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

  -- Allocate next version (atomic SELECT + UPDATE)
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

  -- Retention: cap autosaves at 50 per star (keep all manual + locked)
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

GRANT EXECUTE ON FUNCTION public.publish_star_version(UUID, JSONB, TEXT, TEXT, JSONB, TEXT, BOOLEAN, TEXT, UUID)
  TO anon, authenticated, service_role;
