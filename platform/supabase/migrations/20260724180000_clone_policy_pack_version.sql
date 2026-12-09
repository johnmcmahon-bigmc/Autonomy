-- Clone an immutable published policy pack into a new editable draft version.
CREATE OR REPLACE FUNCTION public.clone_policy_pack_version(
  p_policy_pack_id uuid,
  p_user_id text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_source public.policy_packs;
  v_new_id uuid := gen_random_uuid();
  v_next_version integer;
BEGIN
  SELECT * INTO v_source
  FROM public.policy_packs
  WHERE id = p_policy_pack_id;

  IF v_source.id IS NULL THEN
    RAISE EXCEPTION 'Policy pack not found';
  END IF;

  IF NOT public.is_current_user_org_member(v_source.organization_id) THEN
    RAISE EXCEPTION 'Not authorised for organisation';
  END IF;

  IF v_source.status NOT IN ('published', 'retired') THEN
    RAISE EXCEPTION 'Only published or retired policy packs can be cloned';
  END IF;

  SELECT coalesce(max(version), 0) + 1
    INTO v_next_version
  FROM public.policy_packs
  WHERE service_area_id = v_source.service_area_id
    AND pack_key = v_source.pack_key;

  INSERT INTO public.policy_packs (
    id,
    organization_id,
    service_area_id,
    pack_key,
    name,
    description,
    status,
    version,
    is_active,
    created_by,
    created_at,
    updated_at
  ) VALUES (
    v_new_id,
    v_source.organization_id,
    v_source.service_area_id,
    v_source.pack_key,
    v_source.name,
    v_source.description,
    'draft',
    v_next_version,
    false,
    p_user_id,
    now(),
    now()
  );

  INSERT INTO public.policy_pack_documents (
    policy_pack_id,
    knowledge_document_id,
    purpose,
    precedence,
    created_by,
    created_at
  )
  SELECT
    v_new_id,
    knowledge_document_id,
    purpose,
    precedence,
    p_user_id,
    now()
  FROM public.policy_pack_documents
  WHERE policy_pack_id = p_policy_pack_id;

  INSERT INTO public.policy_pack_controls (
    policy_pack_id,
    statement_type,
    statement,
    target_decisions,
    severity,
    on_violation,
    source_refs,
    rationale,
    owner_role,
    status,
    origin,
    created_by,
    created_at,
    updated_at
  )
  SELECT
    v_new_id,
    statement_type,
    statement,
    target_decisions,
    severity,
    on_violation,
    source_refs,
    rationale,
    owner_role,
    CASE WHEN status = 'retired' THEN 'retired' ELSE 'draft' END,
    origin,
    p_user_id,
    now(),
    now()
  FROM public.policy_pack_controls
  WHERE policy_pack_id = p_policy_pack_id;

  RETURN v_new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.clone_policy_pack_version(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.clone_policy_pack_version(uuid,text) TO anon, authenticated, service_role;
