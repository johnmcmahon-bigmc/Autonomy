CREATE OR REPLACE FUNCTION public.list_case_types(
  p_service_area_id uuid,
  p_user_id text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  organization_id uuid,
  service_area_id uuid,
  case_type_key text,
  name text,
  description text,
  is_enabled boolean,
  created_at timestamptz,
  updated_at timestamptz,
  versions jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor text;
  v_org uuid;
BEGIN
  BEGIN
    v_actor := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), NULLIF(p_user_id, ''));
  EXCEPTION WHEN OTHERS THEN
    v_actor := NULLIF(p_user_id, '');
  END;

  IF v_actor IS NULL OR p_service_area_id IS NULL THEN
    RETURN;
  END IF;

  SELECT sa.organization_id INTO v_org
  FROM public.service_areas sa
  WHERE sa.id = p_service_area_id;

  IF v_org IS NULL THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = v_actor AND p.organization_id = v_org
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    ct.id,
    ct.organization_id,
    ct.service_area_id,
    ct.case_type_key,
    ct.name,
    COALESCE(ct.description, '') AS description,
    ct.is_enabled,
    ct.created_at,
    ct.updated_at,
    COALESCE((
      SELECT jsonb_agg(v ORDER BY (v->>'version')::int DESC)
      FROM (
        SELECT to_jsonb(ctv) AS v
        FROM public.case_type_versions ctv
        WHERE ctv.case_type_id = ct.id
      ) s
    ), '[]'::jsonb) AS versions
  FROM public.case_types ct
  WHERE ct.service_area_id = p_service_area_id
    AND ct.organization_id = v_org
  ORDER BY ct.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_case_types(uuid, text) TO authenticated, anon, service_role;