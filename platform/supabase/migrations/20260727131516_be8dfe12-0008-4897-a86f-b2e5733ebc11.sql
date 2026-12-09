CREATE OR REPLACE FUNCTION public.list_service_cases(p_service_area_id uuid, p_user_id text DEFAULT NULL::text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_actor text;
  v_org uuid;
  v_result jsonb;
BEGIN
  BEGIN
    v_actor := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), NULLIF(p_user_id, ''));
  EXCEPTION WHEN OTHERS THEN
    v_actor := NULLIF(p_user_id, '');
  END;

  IF v_actor IS NULL OR p_service_area_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT sa.organization_id INTO v_org FROM public.service_areas sa WHERE sa.id = p_service_area_id;
  IF v_org IS NULL THEN RETURN '[]'::jsonb; END IF;
  IF NOT public.autonomy_user_is_org_member(v_actor, v_org) THEN RETURN '[]'::jsonb; END IF;

  SELECT COALESCE(jsonb_agg(row_json ORDER BY updated_at DESC), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT
      sc.updated_at,
      to_jsonb(sc)
        || jsonb_build_object(
             'case_types',
             CASE WHEN ct.id IS NULL THEN NULL
                  ELSE jsonb_build_object('name', ct.name, 'case_type_key', ct.case_type_key)
             END,
             'case_tasks',
             COALESCE((
               SELECT jsonb_agg(to_jsonb(t))
               FROM public.case_tasks t
               WHERE t.case_id = sc.id
             ), '[]'::jsonb)
           ) AS row_json
    FROM public.service_cases sc
    LEFT JOIN public.case_types ct ON ct.id = sc.case_type_id
    WHERE sc.service_area_id = p_service_area_id
      AND sc.organization_id = v_org
  ) s;

  RETURN v_result;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.list_service_cases(uuid, text) TO authenticated, anon, service_role;