-- 1. list_case_types: add case_count
DROP FUNCTION IF EXISTS public.list_case_types(uuid, text);

CREATE OR REPLACE FUNCTION public.list_case_types(p_service_area_id uuid, p_user_id text DEFAULT NULL::text)
RETURNS TABLE(
  id uuid, organization_id uuid, service_area_id uuid, case_type_key text, name text,
  description text, is_enabled boolean, created_at timestamptz, updated_at timestamptz,
  versions jsonb, case_count bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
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

  SELECT sa.organization_id INTO v_org FROM public.service_areas sa WHERE sa.id = p_service_area_id;
  IF v_org IS NULL THEN RETURN; END IF;
  IF NOT public.autonomy_user_is_org_member(v_actor, v_org) THEN RETURN; END IF;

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
      SELECT jsonb_agg(s.v ORDER BY (s.v->>'version')::int DESC)
      FROM (
        SELECT to_jsonb(ctv) AS v
        FROM public.case_type_versions ctv
        WHERE ctv.case_type_id = ct.id
      ) s
    ), '[]'::jsonb) AS versions,
    COALESCE((
      SELECT count(*) FROM public.service_cases sc WHERE sc.case_type_id = ct.id
    ), 0) AS case_count
  FROM public.case_types ct
  WHERE ct.service_area_id = p_service_area_id
    AND ct.organization_id = v_org
  ORDER BY ct.created_at DESC;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.list_case_types(uuid, text) TO authenticated, anon, service_role;

-- 2. Manual case creation
CREATE OR REPLACE FUNCTION public.create_service_case_manual(
  p_service_area_id uuid,
  p_case_type_id uuid,
  p_title text,
  p_summary text,
  p_priority text,
  p_properties jsonb,
  p_user_id text,
  p_initial_status text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS public.service_cases
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_actor text;
  v_org uuid;
  v_version public.case_type_versions;
  v_property jsonb;
  v_key text;
  v_label text;
  v_value jsonb;
  v_case public.service_cases;
BEGIN
  v_actor := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), NULLIF(p_user_id, ''));
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT sa.organization_id INTO v_org FROM public.service_areas sa WHERE sa.id = p_service_area_id;
  IF v_org IS NULL THEN
    RAISE EXCEPTION 'Service area not found' USING ERRCODE = '42704';
  END IF;
  IF NOT public.autonomy_user_is_org_member(v_actor, v_org) THEN
    RAISE EXCEPTION 'You do not have access to this service' USING ERRCODE = '42501';
  END IF;

  IF coalesce(trim(p_title), '') = '' THEN
    RAISE EXCEPTION 'A case title is required';
  END IF;

  SELECT ctv.* INTO v_version
  FROM public.case_type_versions ctv
  JOIN public.case_types ct ON ct.id = ctv.case_type_id
  WHERE ctv.case_type_id = p_case_type_id
    AND ct.service_area_id = p_service_area_id
    AND ct.organization_id = v_org
    AND ct.is_enabled
    AND ctv.status = 'published'
  ORDER BY ctv.version DESC
  LIMIT 1;

  IF v_version.id IS NULL THEN
    RAISE EXCEPTION 'This case type has no published version yet';
  END IF;

  FOR v_property IN SELECT value FROM jsonb_array_elements(COALESCE(v_version.schema->'properties', '[]'::jsonb)) LOOP
    IF COALESCE((v_property->>'required')::boolean, false) THEN
      v_key := v_property->>'key';
      v_label := COALESCE(NULLIF(v_property->>'label', ''), v_key);
      v_value := COALESCE(p_properties, '{}'::jsonb) -> v_key;
      IF v_value IS NULL
         OR jsonb_typeof(v_value) = 'null'
         OR (jsonb_typeof(v_value) = 'string' AND trim(v_value #>> '{}') = '')
         OR (jsonb_typeof(v_value) = 'array' AND jsonb_array_length(v_value) = 0) THEN
        RAISE EXCEPTION '% is required for this case type', v_label;
      END IF;
    END IF;
  END LOOP;

  PERFORM set_config('app.current_user_id', v_actor, true);

  SELECT * INTO v_case FROM public.create_service_case(
    p_organization_id => v_org,
    p_service_area_id => p_service_area_id,
    p_case_type_id => p_case_type_id,
    p_title => trim(p_title),
    p_summary => COALESCE(p_summary, ''),
    p_properties => COALESCE(p_properties, '{}'::jsonb),
    p_source_channel => 'manual',
    p_actor_type => 'user',
    p_actor_id => v_actor,
    p_idempotency_key => COALESCE(NULLIF(p_idempotency_key, ''), 'manual:' || gen_random_uuid()::text),
    p_initial_status => NULLIF(p_initial_status, ''),
    p_priority => COALESCE(NULLIF(p_priority, ''), 'normal')
  );

  RETURN v_case;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.create_service_case_manual(uuid, uuid, text, text, text, jsonb, text, text, text) TO authenticated, anon, service_role;

-- 3. Archive / restore a case type
CREATE OR REPLACE FUNCTION public.set_case_type_archived(
  p_case_type_id uuid,
  p_archived boolean,
  p_user_id text DEFAULT NULL
)
RETURNS public.case_types
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_actor text;
  v_type public.case_types;
BEGIN
  v_actor := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), NULLIF(p_user_id, ''));
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_type FROM public.case_types WHERE id = p_case_type_id;
  IF v_type.id IS NULL THEN
    RAISE EXCEPTION 'Case type not found' USING ERRCODE = '42704';
  END IF;
  IF NOT public.autonomy_user_is_org_member(v_actor, v_type.organization_id) THEN
    RAISE EXCEPTION 'You do not have access to this case type' USING ERRCODE = '42501';
  END IF;

  UPDATE public.case_types
  SET is_enabled = NOT p_archived, updated_at = now()
  WHERE id = p_case_type_id
  RETURNING * INTO v_type;

  RETURN v_type;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.set_case_type_archived(uuid, boolean, text) TO authenticated, anon, service_role;

-- 4. Delete an unused case type
CREATE OR REPLACE FUNCTION public.delete_case_type(
  p_case_type_id uuid,
  p_user_id text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_actor text;
  v_type public.case_types;
  v_cases bigint;
BEGIN
  v_actor := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), NULLIF(p_user_id, ''));
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_type FROM public.case_types WHERE id = p_case_type_id;
  IF v_type.id IS NULL THEN
    RETURN true;
  END IF;
  IF NOT public.autonomy_user_is_org_member(v_actor, v_type.organization_id) THEN
    RAISE EXCEPTION 'You do not have access to this case type' USING ERRCODE = '42501';
  END IF;

  SELECT count(*) INTO v_cases FROM public.service_cases sc WHERE sc.case_type_id = p_case_type_id;
  IF v_cases > 0 THEN
    RAISE EXCEPTION 'This case type is used by % case(s) and cannot be deleted. Archive it instead.', v_cases;
  END IF;

  DELETE FROM public.case_type_versions WHERE case_type_id = p_case_type_id;
  DELETE FROM public.case_types WHERE id = p_case_type_id;

  RETURN true;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.delete_case_type(uuid, text) TO authenticated, anon, service_role;