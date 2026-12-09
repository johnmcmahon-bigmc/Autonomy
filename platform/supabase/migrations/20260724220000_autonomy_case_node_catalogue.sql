-- Dynamic, service-scoped case-type catalogue for Autonomy procedure nodes.
-- The Canvas never receives organisation-wide case types and never hardcodes
-- domain-specific case types. It receives only enabled types in the procedure's
-- service area that have a published version.

CREATE OR REPLACE FUNCTION public.list_published_case_types_for_service(
  p_service_area_id uuid,
  p_user_id text
)
RETURNS TABLE(
  case_type_id uuid,
  case_type_key text,
  name text,
  description text,
  case_type_version_id uuid,
  version integer,
  schema jsonb,
  status_model jsonb,
  schema_hash text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_organization_id uuid;
BEGIN
  IF p_user_id IS NULL OR trim(p_user_id) = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT sa.organization_id
  INTO v_organization_id
  FROM public.service_areas sa
  WHERE sa.id = p_service_area_id;

  IF v_organization_id IS NULL THEN
    RAISE EXCEPTION 'Service area not found' USING ERRCODE = '42704';
  END IF;

  IF NOT public.autonomy_user_is_org_member(p_user_id, v_organization_id) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    ct.id,
    ct.case_type_key,
    ct.name,
    COALESCE(ct.description, ''),
    published.id,
    published.version,
    COALESCE(published.schema, '{"properties":[]}'::jsonb),
    COALESCE(published.status_model, '{}'::jsonb),
    published.schema_hash
  FROM public.case_types ct
  JOIN LATERAL (
    SELECT ctv.id, ctv.version, ctv.schema, ctv.status_model, ctv.schema_hash
    FROM public.case_type_versions ctv
    WHERE ctv.case_type_id = ct.id
      AND ctv.status = 'published'
    ORDER BY ctv.version DESC
    LIMIT 1
  ) published ON true
  WHERE ct.organization_id = v_organization_id
    AND ct.service_area_id = p_service_area_id
    AND ct.is_enabled = true
  ORDER BY ct.name, published.version DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_published_case_types_for_service(uuid, text)
  TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.list_published_case_types_for_service(uuid, text) IS
  'Returns only enabled case types with their latest published schema for one service area, for real-time Procedure Canvas configuration.';
