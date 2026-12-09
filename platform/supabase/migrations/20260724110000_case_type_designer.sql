-- PRD 02: versioned case-type configuration and publication lifecycle.
-- Depends on 20260724100000_autonomy_case_management_core.sql.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.create_case_type_draft(
  p_organization_id uuid,
  p_service_area_id uuid,
  p_case_type_key text,
  p_name text,
  p_description text DEFAULT '',
  p_actor_id text DEFAULT NULL
)
RETURNS public.case_type_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type public.case_types;
  v_version public.case_type_versions;
BEGIN
  IF NOT public.is_current_user_org_member(p_organization_id) THEN
    RAISE EXCEPTION 'Not authorised for organisation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.service_areas
    WHERE id = p_service_area_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Service area not found in organisation';
  END IF;
  IF trim(coalesce(p_case_type_key, '')) = '' OR trim(coalesce(p_name, '')) = '' THEN
    RAISE EXCEPTION 'Case type key and name are required';
  END IF;

  INSERT INTO public.case_types(
    organization_id, service_area_id, case_type_key, name, description, created_by
  ) VALUES (
    p_organization_id,
    p_service_area_id,
    lower(regexp_replace(trim(p_case_type_key), '[^a-zA-Z0-9]+', '-', 'g')),
    trim(p_name),
    coalesce(p_description, ''),
    p_actor_id
  )
  RETURNING * INTO v_type;

  INSERT INTO public.case_type_versions(
    case_type_id, version, status, schema, layout, status_model, sla_model, permissions
  ) VALUES (
    v_type.id,
    1,
    'draft',
    '{"properties":[]}'::jsonb,
    '{"sections":[]}'::jsonb,
    '{"initialStatus":"new","statuses":[{"key":"new","label":"New","category":"open"},{"key":"closed","label":"Closed","category":"closed","closed":true}],"transitions":[{"key":"close","label":"Close case","from":"new","to":"closed"}]}'::jsonb,
    '{"deadlines":[]}'::jsonb,
    '{}'::jsonb
  ) RETURNING * INTO v_version;

  RETURN v_version;
END;
$$;

CREATE OR REPLACE FUNCTION public.clone_case_type_draft(
  p_case_type_id uuid,
  p_actor_id text DEFAULT NULL
)
RETURNS public.case_type_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type public.case_types;
  v_source public.case_type_versions;
  v_version public.case_type_versions;
  v_next integer;
BEGIN
  SELECT * INTO v_type FROM public.case_types WHERE id = p_case_type_id;
  IF v_type.id IS NULL OR NOT public.is_current_user_org_member(v_type.organization_id) THEN
    RAISE EXCEPTION 'Case type not found or not authorised';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.case_type_versions
    WHERE case_type_id = p_case_type_id AND status IN ('draft','review')
  ) THEN
    RAISE EXCEPTION 'A draft or review version already exists';
  END IF;

  SELECT * INTO v_source
  FROM public.case_type_versions
  WHERE case_type_id = p_case_type_id
  ORDER BY version DESC
  LIMIT 1;
  IF v_source.id IS NULL THEN RAISE EXCEPTION 'No source version found'; END IF;

  SELECT coalesce(max(version), 0) + 1 INTO v_next
  FROM public.case_type_versions WHERE case_type_id = p_case_type_id;

  INSERT INTO public.case_type_versions(
    case_type_id, version, status, schema, layout, status_model, sla_model, permissions
  ) VALUES (
    p_case_type_id, v_next, 'draft', v_source.schema, v_source.layout,
    v_source.status_model, v_source.sla_model, v_source.permissions
  ) RETURNING * INTO v_version;

  RETURN v_version;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_case_type_definition(
  p_schema jsonb,
  p_status_model jsonb,
  p_sla_model jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_errors text[] := '{}';
  v_keys text[];
  v_status_keys text[];
  v_transition jsonb;
BEGIN
  IF jsonb_typeof(coalesce(p_schema->'properties', '[]'::jsonb)) <> 'array' THEN
    v_errors := array_append(v_errors, 'schema.properties must be an array');
  END IF;

  SELECT array_agg(value->>'key') INTO v_keys
  FROM jsonb_array_elements(coalesce(p_schema->'properties', '[]'::jsonb));
  IF EXISTS (
    SELECT 1 FROM unnest(coalesce(v_keys, '{}')) k
    WHERE trim(coalesce(k, '')) = ''
  ) THEN
    v_errors := array_append(v_errors, 'Every property requires an immutable key');
  END IF;
  IF cardinality(coalesce(v_keys, '{}')) <> cardinality(ARRAY(SELECT DISTINCT unnest(coalesce(v_keys, '{}')))) THEN
    v_errors := array_append(v_errors, 'Property keys must be unique');
  END IF;

  SELECT array_agg(value->>'key') INTO v_status_keys
  FROM jsonb_array_elements(coalesce(p_status_model->'statuses', '[]'::jsonb));
  IF cardinality(coalesce(v_status_keys, '{}')) = 0 THEN
    v_errors := array_append(v_errors, 'At least one case status is required');
  END IF;
  IF NOT coalesce(p_status_model->>'initialStatus', '') = ANY(coalesce(v_status_keys, '{}')) THEN
    v_errors := array_append(v_errors, 'initialStatus must match a configured status');
  END IF;

  FOR v_transition IN
    SELECT value FROM jsonb_array_elements(coalesce(p_status_model->'transitions', '[]'::jsonb))
  LOOP
    IF NOT coalesce(v_transition->>'from', '') = ANY(coalesce(v_status_keys, '{}'))
       OR NOT coalesce(v_transition->>'to', '') = ANY(coalesce(v_status_keys, '{}')) THEN
      v_errors := array_append(v_errors, 'Every transition must reference configured from/to statuses');
    END IF;
  END LOOP;

  IF jsonb_typeof(coalesce(p_sla_model->'deadlines', '[]'::jsonb)) <> 'array' THEN
    v_errors := array_append(v_errors, 'sla_model.deadlines must be an array');
  END IF;

  RETURN jsonb_build_object(
    'valid', cardinality(v_errors) = 0,
    'errors', to_jsonb(v_errors)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.save_case_type_draft(
  p_version_id uuid,
  p_schema jsonb,
  p_layout jsonb,
  p_status_model jsonb,
  p_sla_model jsonb,
  p_permissions jsonb,
  p_mark_for_review boolean DEFAULT false
)
RETURNS public.case_type_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_version public.case_type_versions;
  v_org uuid;
BEGIN
  SELECT * INTO v_version
  FROM public.case_type_versions
  WHERE id = p_version_id;

  SELECT organization_id INTO v_org
  FROM public.case_types
  WHERE id = v_version.case_type_id;

  IF v_version.id IS NULL OR v_org IS NULL OR NOT public.is_current_user_org_member(v_org) THEN
    RAISE EXCEPTION 'Case type version not found or not authorised';
  END IF;
  IF v_version.status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Published or retired case type versions are immutable';
  END IF;

  UPDATE public.case_type_versions
  SET schema = coalesce(p_schema, '{"properties":[]}'::jsonb),
      layout = coalesce(p_layout, '{}'::jsonb),
      status_model = coalesce(p_status_model, '{}'::jsonb),
      sla_model = coalesce(p_sla_model, '{}'::jsonb),
      permissions = coalesce(p_permissions, '{}'::jsonb),
      status = CASE WHEN p_mark_for_review THEN 'review' ELSE 'draft' END,
      schema_hash = encode(digest(
        convert_to(
          jsonb_build_object(
            'schema', p_schema,
            'layout', p_layout,
            'statusModel', p_status_model,
            'slaModel', p_sla_model,
            'permissions', p_permissions
          )::text,
          'UTF8'
        ),
        'sha256'
      ), 'hex')
  WHERE id = p_version_id
  RETURNING * INTO v_version;

  RETURN v_version;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_case_type_change_impact(p_version_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type public.case_types;
  v_version public.case_type_versions;
  v_property_keys text[];
  v_open_cases bigint;
  v_older_cases bigint;
  v_live_procedures bigint;
BEGIN
  SELECT ctv.* INTO v_version FROM public.case_type_versions ctv WHERE ctv.id = p_version_id;
  SELECT * INTO v_type FROM public.case_types WHERE id = v_version.case_type_id;
  IF v_type.id IS NULL OR NOT public.is_current_user_org_member(v_type.organization_id) THEN
    RAISE EXCEPTION 'Case type version not found or not authorised';
  END IF;

  SELECT array_agg(value->>'key') INTO v_property_keys
  FROM jsonb_array_elements(coalesce(v_version.schema->'properties', '[]'::jsonb));
  SELECT count(*) INTO v_open_cases
  FROM public.service_cases WHERE case_type_id = v_type.id AND closed_at IS NULL;
  SELECT count(*) INTO v_older_cases
  FROM public.service_cases WHERE case_type_id = v_type.id AND case_type_version_id <> v_version.id;
  SELECT count(*) INTO v_live_procedures
  FROM public.service_area_procedures sap
  JOIN public.star_definitions sd ON sd.id = sap.star_definition_id
  WHERE sap.service_area_id = v_type.service_area_id
    AND sap.status = 'live'
    AND EXISTS (
      SELECT 1 FROM unnest(coalesce(v_property_keys, '{}')) k
      WHERE sd.canvas_data::text ILIKE '%' || k || '%'
    );

  RETURN jsonb_build_object(
    'openCases', v_open_cases,
    'casesOnOlderVersions', v_older_cases,
    'liveProceduresReferencingProperties', v_live_procedures,
    'breakingReviewRequired', v_live_procedures > 0 OR v_older_cases > 0
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_case_type_version(
  p_version_id uuid,
  p_actor_id text
)
RETURNS public.case_type_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_version public.case_type_versions;
  v_type public.case_types;
  v_validation jsonb;
BEGIN
  SELECT * INTO v_version FROM public.case_type_versions WHERE id = p_version_id FOR UPDATE;
  SELECT * INTO v_type FROM public.case_types WHERE id = v_version.case_type_id;
  IF v_type.id IS NULL OR NOT public.is_current_user_org_member(v_type.organization_id) THEN
    RAISE EXCEPTION 'Case type version not found or not authorised';
  END IF;
  IF v_version.status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Only a draft or review version can be published';
  END IF;

  v_validation := public.validate_case_type_definition(v_version.schema, v_version.status_model, v_version.sla_model);
  IF NOT coalesce((v_validation->>'valid')::boolean, false) THEN
    RAISE EXCEPTION 'Case type validation failed: %', v_validation->'errors';
  END IF;

  UPDATE public.case_type_versions
  SET status = 'retired'
  WHERE case_type_id = v_type.id AND status = 'published';

  UPDATE public.case_type_versions
  SET status = 'published',
      published_at = now(),
      published_by = p_actor_id,
      schema_hash = coalesce(schema_hash, encode(digest(convert_to(
        jsonb_build_object(
          'schema', schema,
          'layout', layout,
          'statusModel', status_model,
          'slaModel', sla_model,
          'permissions', permissions
        )::text,
        'UTF8'
      ), 'sha256'), 'hex'))
  WHERE id = p_version_id
  RETURNING * INTO v_version;

  RETURN v_version;
END;
$$;

REVOKE ALL ON FUNCTION public.create_case_type_draft(uuid,uuid,text,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.clone_case_type_draft(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_case_type_draft(uuid,jsonb,jsonb,jsonb,jsonb,jsonb,boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_case_type_change_impact(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_case_type_version(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_case_type_draft(uuid,uuid,text,text,text,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.clone_case_type_draft(uuid,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.save_case_type_draft(uuid,jsonb,jsonb,jsonb,jsonb,jsonb,boolean) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_case_type_change_impact(uuid) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.publish_case_type_version(uuid,text) TO anon, service_role;
