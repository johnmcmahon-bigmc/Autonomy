-- Correct the draft-save organisation lookup and ensure hashing is available.
-- Kept as an additive migration so environments that have already applied the
-- initial case-type designer migration converge safely.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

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
