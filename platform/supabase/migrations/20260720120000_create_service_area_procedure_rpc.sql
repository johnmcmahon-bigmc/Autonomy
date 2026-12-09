-- ============================================================================
-- Create a Service Area Procedure (blank draft) via one SECURITY DEFINER call.
-- ============================================================================
-- Procedure Studio had no way to add a procedure. A procedure is a 1:1 overlay
-- on star_definitions (see 20260718120000_service_areas_and_procedures.sql), so
-- creating one means inserting a blank star_definitions canvas + a
-- service_area_procedures row that links it. Doing both in one SECURITY DEFINER
-- call avoids the cross-request Clerk-GUC race (same pattern as
-- create_service_area / 20260719210000).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_service_area_procedure(
  p_service_area_id  uuid,
  p_organization_id  uuid,
  p_name             text,
  p_intent           text DEFAULT '',
  p_user_id          text DEFAULT NULL
)
RETURNS public.service_area_procedures
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_star_id uuid;
  v_row     public.service_area_procedures;
  v_key     text := 'proc-' || substr(md5(random()::text || clock_timestamp()::text), 1, 10);
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  -- Caller must belong to the target organisation, and the service area must
  -- be theirs.
  IF NOT EXISTS (
    SELECT 1
    FROM public.service_areas sa
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE sa.id = p_service_area_id
      AND sa.organization_id = p_organization_id
      AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.star_definitions (
    organization_id, name, description, direction, trigger_type, trigger_config,
    context_scope, action_chain, autonomy_level, delivery_channels, enabled,
    canvas_data, created_by
  ) VALUES (
    p_organization_id, p_name, '', 'cross_functional', 'event', '{}'::jsonb,
    '[]'::jsonb, '[]'::jsonb, 'approve', '{}', false,
    '{"nodes": [], "edges": []}'::jsonb, v_user_id
  )
  RETURNING id INTO v_star_id;

  INSERT INTO public.service_area_procedures (
    service_area_id, star_definition_id, procedure_key, intent, status
  ) VALUES (
    p_service_area_id, v_star_id, v_key, COALESCE(p_intent, ''), 'draft'
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_service_area_procedure(uuid, uuid, text, text, text)
  TO anon, authenticated, service_role;
