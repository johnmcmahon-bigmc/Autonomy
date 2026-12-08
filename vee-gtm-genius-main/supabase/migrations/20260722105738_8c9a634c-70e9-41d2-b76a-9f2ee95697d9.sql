-- ============================================================================
-- Autonomy reliable read RPCs
-- ============================================================================
-- The Autonomy screens previously did:
--   1) set_clerk_user_context(user_id)
--   2) direct table select
-- across two PostgREST requests. With pooled connections, request #2 is not
-- guaranteed to use the same connection/session context, so RLS can evaluate as
-- "no user" and return an empty list. These RPCs validate the same org/team
-- membership inside a single SECURITY DEFINER call and return only rows scoped
-- to that membership.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.autonomy_user_is_org_member(
  p_user_id text,
  p_organization_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = p_organization_id
      AND tm.user_id = p_user_id
  );
$$;

GRANT EXECUTE ON FUNCTION public.autonomy_user_is_org_member(text, uuid)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_service_areas(
  p_organization_id uuid,
  p_user_id text
)
RETURNS SETOF public.service_areas
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  IF NOT public.autonomy_user_is_org_member(p_user_id, p_organization_id) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT sa.*
    FROM public.service_areas sa
    WHERE sa.organization_id = p_organization_id
    ORDER BY sa.name;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_service_areas(uuid, text)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_service_area_procedure_counts(
  p_organization_id uuid,
  p_user_id text
)
RETURNS TABLE(service_area_id uuid, status text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  IF NOT public.autonomy_user_is_org_member(p_user_id, p_organization_id) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT sap.service_area_id, sap.status
    FROM public.service_area_procedures sap
    JOIN public.service_areas sa ON sa.id = sap.service_area_id
    WHERE sa.organization_id = p_organization_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_service_area_procedure_counts(uuid, text)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_knowledge_sources(
  p_organization_id uuid,
  p_service_area_id uuid,
  p_user_id text
)
RETURNS SETOF public.knowledge_documents
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  IF NOT public.autonomy_user_is_org_member(p_user_id, p_organization_id) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  IF p_service_area_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.service_areas sa
    WHERE sa.id = p_service_area_id
      AND sa.organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Service area does not belong to the target organisation' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT kd.*
    FROM public.knowledge_documents kd
    WHERE kd.organization_id = p_organization_id
      AND (p_service_area_id IS NULL OR kd.service_area_id = p_service_area_id)
    ORDER BY kd.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_knowledge_sources(uuid, uuid, text)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_service_area_procedures(
  p_service_area_id uuid,
  p_user_id text
)
RETURNS TABLE(
  id uuid,
  service_area_id uuid,
  star_definition_id uuid,
  procedure_key text,
  intent text,
  status text,
  owner_role text,
  sla_hours integer,
  policy_bindings jsonb,
  signals jsonb,
  evidence_kinds text[],
  created_at timestamptz,
  updated_at timestamptz,
  star_definitions jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_organization_id uuid;
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT sa.organization_id INTO v_organization_id
  FROM public.service_areas sa
  WHERE sa.id = p_service_area_id;

  IF v_organization_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.autonomy_user_is_org_member(p_user_id, v_organization_id) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT
      sap.id,
      sap.service_area_id,
      sap.star_definition_id,
      sap.procedure_key,
      sap.intent,
      sap.status,
      sap.owner_role,
      sap.sla_hours,
      sap.policy_bindings,
      sap.signals,
      sap.evidence_kinds,
      sap.created_at,
      sap.updated_at,
      CASE WHEN sd.id IS NULL THEN NULL ELSE jsonb_build_object(
        'id', sd.id,
        'name', sd.name,
        'description', sd.description,
        'canvas_data', sd.canvas_data,
        'latest_version', sd.latest_version,
        'enabled', sd.enabled
      ) END AS star_definitions
    FROM public.service_area_procedures sap
    LEFT JOIN public.star_definitions sd ON sd.id = sap.star_definition_id
    WHERE sap.service_area_id = p_service_area_id
    ORDER BY sap.procedure_key;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_service_area_procedures(uuid, text)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';