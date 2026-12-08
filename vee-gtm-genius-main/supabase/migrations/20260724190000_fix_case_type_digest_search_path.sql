-- Fix "function digest(bytea, unknown) does not exist" on Save draft / Send
-- for review / Publish in the Case Type Designer.
--
-- pgcrypto's digest() lives in the `extensions` schema on Supabase (its
-- standard install location), not `public`. Both functions below are
-- SECURITY DEFINER with `SET search_path = public`, which replaces the
-- caller's search_path entirely for the duration of the call — `extensions`
-- drops out of scope and the unqualified digest() call fails. Widening the
-- search_path to include `extensions` resolves it regardless of which
-- schema pgcrypto actually landed in on this project.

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
SET search_path = public, extensions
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

CREATE OR REPLACE FUNCTION public.publish_case_type_version(
  p_version_id uuid,
  p_actor_id text
)
RETURNS public.case_type_versions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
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
