-- ============================================================================
-- Set a service-area procedure's status (draft / staged / live).
-- ============================================================================
-- Procedure Studio shows the status but had no control to change it. This RPC
-- lets authorised users publish or retire a procedure in one atomic call,
-- avoiding the cross-request Clerk-GUC race that silent-fails plain updates.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_service_area_procedure_status(
  p_procedure_id UUID,
  p_status       TEXT,
  p_user_id      TEXT DEFAULT NULL
)
RETURNS public.service_area_procedures
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_row     public.service_area_procedures;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('draft', 'staged', 'live') THEN
    RAISE EXCEPTION 'Invalid status: %', p_status USING ERRCODE = '22023';
  END IF;

  -- Caller must belong to the organisation that owns this procedure.
  IF NOT EXISTS (
    SELECT 1
    FROM public.service_area_procedures sap
    JOIN public.service_areas sa ON sa.id = sap.service_area_id
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE sap.id = p_procedure_id
      AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the owning organisation' USING ERRCODE = '42501';
  END IF;

  UPDATE public.service_area_procedures
  SET status = p_status,
      updated_at = now()
  WHERE id = p_procedure_id
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Procedure not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_service_area_procedure_status(UUID, TEXT, TEXT)
  TO anon, authenticated, service_role;
