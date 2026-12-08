-- Fix "Case types" showing empty despite case types existing. useCaseTypes()
-- read case_types/case_type_versions directly via two sequential
-- `.from().select()` calls gated by RLS (`is_current_user_org_member`, which
-- resolves identity from the session-local `app.current_user_id` GUC set by
-- a separate `set_clerk_user_context` RPC call moments earlier). Each of
-- those is an independent HTTP request through the Supabase connection
-- pooler; nothing guarantees the GUC-setting request and the subsequent
-- SELECT land on the same pooled Postgres connection, so the SELECT can
-- intermittently run with no identity in scope and silently return zero
-- rows — exactly the "RLS race to load the UI" pattern already documented
-- once before in 20260516000009_set_clerk_user_context_session_local.sql,
-- whose own comment calls out the real fix: move the read behind a
-- SECURITY DEFINER RPC that takes the caller's id as an explicit parameter
-- instead of depending on session state. Every newer read in this codebase
-- (list_policy_packs, list_policy_pack_documents, etc.) already does this;
-- case types were the one list still on the old pattern.

CREATE OR REPLACE FUNCTION public.list_case_types(
  p_service_area_id uuid,
  p_user_id text
) RETURNS TABLE(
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
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_org uuid;
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;

  SELECT sa.organization_id INTO v_org FROM public.service_areas sa WHERE sa.id = p_service_area_id;
  IF v_org IS NULL THEN RAISE EXCEPTION 'Service area not found' USING ERRCODE = '42704'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.teams t
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE t.organization_id = v_org AND tm.user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    ct.id, ct.organization_id, ct.service_area_id, ct.case_type_key, ct.name,
    ct.description, ct.is_enabled, ct.created_at, ct.updated_at,
    COALESCE(
      (SELECT jsonb_agg(to_jsonb(ctv) ORDER BY ctv.version DESC)
       FROM public.case_type_versions ctv WHERE ctv.case_type_id = ct.id),
      '[]'::jsonb
    ) AS versions
  FROM public.case_types ct
  WHERE ct.service_area_id = p_service_area_id
  ORDER BY ct.name;
END;
$$;
GRANT EXECUTE ON FUNCTION public.list_case_types(uuid, text) TO anon, authenticated, service_role;
