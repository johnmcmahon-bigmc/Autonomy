CREATE OR REPLACE FUNCTION public.resolve_autonomy_service_decision(
  p_decision_id uuid,
  p_resolution jsonb,
  p_status text DEFAULT 'confirmed',
  p_user_id text DEFAULT NULL
)
RETURNS public.autonomy_service_decisions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
  v_row public.autonomy_service_decisions;
BEGIN
  IF p_status NOT IN ('confirmed', 'needs_governance') THEN
    RAISE EXCEPTION 'Unsupported decision status';
  END IF;

  SELECT s.* INTO v_service
  FROM public.autonomy_services s
  JOIN public.autonomy_service_decisions d ON d.service_id = s.id
  WHERE d.id = p_decision_id;

  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to resolve this decision' USING ERRCODE = '42501';
  END IF;

  UPDATE public.autonomy_service_decisions
  SET resolution = COALESCE(p_resolution, '{}'::jsonb),
      status = p_status,
      updated_at = now()
  WHERE id = p_decision_id
  RETURNING * INTO v_row;

  UPDATE public.autonomy_services
  SET updated_by = v_user_id, updated_at = now()
  WHERE id = v_service.id;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_autonomy_service_decision(uuid, jsonb, text, text)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
