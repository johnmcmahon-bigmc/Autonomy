-- Fix star_versions.published_by type mismatch.
--
-- The original migration declared published_by as UUID, but Clerk user ids
-- (e.g. "user_2abc...") are stored as TEXT throughout the schema (matches
-- team_members.user_id, get_current_clerk_user_id() RETURNS TEXT, etc.).
-- The publish_star_version RPC accepted the same UUID type for p_published_by.
--
-- Effect of the bug: every save from StarCanvasBuilder triggered an autosave
-- snapshot via publish_star_version, the RPC rejected the Clerk id with
-- "invalid input syntax for type uuid", the call threw, and the error was
-- swallowed by the non-fatal catch in handleSave — no version was ever
-- recorded, so the Version History dialog stayed at "No versions yet".
--
-- Fix:
--   1. Widen the column to TEXT (cast existing rows just in case).
--   2. Recreate publish_star_version with p_published_by TEXT.
--
-- routine_versions has the same shape and likely the same latent bug, but is
-- out of scope for this change — fix scoped to the user-reported regression.

ALTER TABLE public.star_versions
  ALTER COLUMN published_by TYPE TEXT USING published_by::text;

DROP FUNCTION IF EXISTS public.publish_star_version(
  UUID, JSONB, TEXT, TEXT, JSONB, TEXT, BOOLEAN, TEXT, UUID
);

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
