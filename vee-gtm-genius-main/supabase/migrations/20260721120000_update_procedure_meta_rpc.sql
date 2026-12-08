-- ============================================================================
-- Update a procedure's metadata (name / description / canvas) via one
-- SECURITY DEFINER call.
-- ============================================================================
-- Renaming a procedure from Procedure Studio or the canvas did a plain
-- `UPDATE public.star_definitions ...` from the anon client. That is subject to
-- the cross-request Clerk-GUC pooling race: if app.current_user_id is not set
-- on the exact pooled connection that runs the UPDATE, the anon RLS USING clause
-- matches zero rows and the UPDATE "succeeds" with 0 rows affected and NO error
-- — so the UI looked like it saved but the name reverted.
--
-- This RPC does the membership check and the UPDATE in a single SECURITY DEFINER
-- call (same proven pattern as create_service_area_procedure / 20260720120000),
-- so both the Procedure Studio rename and the canvas Save persist reliably and
-- identically. It returns the updated row (RETURNING) so a 0-row no-op surfaces
-- as an error instead of a silent success.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_procedure_meta(
  p_star_definition_id uuid,
  p_name               text  DEFAULT NULL,
  p_description        text  DEFAULT NULL,
  p_canvas_data        jsonb DEFAULT NULL,
  p_user_id            text  DEFAULT NULL
)
RETURNS public.star_definitions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_row     public.star_definitions;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  -- Caller must belong to the organisation that owns this star_definition.
  IF NOT EXISTS (
    SELECT 1
    FROM public.star_definitions sd
    JOIN public.teams t ON t.organization_id = sd.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE sd.id = p_star_definition_id
      AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the owning organisation' USING ERRCODE = '42501';
  END IF;

  UPDATE public.star_definitions
  SET name        = COALESCE(NULLIF(p_name, ''), name),
      description  = COALESCE(p_description, description),
      canvas_data  = COALESCE(p_canvas_data, canvas_data),
      updated_at   = now()
  WHERE id = p_star_definition_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Procedure not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_procedure_meta(uuid, text, text, jsonb, text)
  TO anon, authenticated, service_role;
