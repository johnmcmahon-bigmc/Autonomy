CREATE OR REPLACE FUNCTION public.update_service_area(
  p_id                 uuid,
  p_name               text DEFAULT NULL,
  p_domain             text DEFAULT NULL,
  p_description        text DEFAULT NULL,
  p_organisation_label text DEFAULT NULL,
  p_channels           text[] DEFAULT NULL,
  p_set_organisation_label boolean DEFAULT false,
  p_user_id            text DEFAULT NULL
)
RETURNS public.service_areas
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_org_id  uuid;
  v_row     public.service_areas;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT organization_id INTO v_org_id FROM public.service_areas WHERE id = p_id;
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Service area not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = v_org_id
      AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.service_areas
     SET name        = COALESCE(p_name, name),
         domain      = COALESCE(p_domain, domain),
         description = COALESCE(p_description, description),
         organisation_label = CASE WHEN p_set_organisation_label THEN p_organisation_label ELSE organisation_label END,
         channels    = COALESCE(p_channels, channels),
         updated_at  = now()
   WHERE id = p_id
   RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_service_area(uuid, text, text, text, text, text[], boolean, text)
  TO anon, authenticated, service_role;