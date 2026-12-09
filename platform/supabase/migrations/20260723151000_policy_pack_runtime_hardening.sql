-- Follow-up hardening for the unified policy-pack runtime.

-- Approved controls must be executable and accountable even when written by a
-- service-role migration or future backend that bypasses the management RPC.
ALTER TABLE public.policy_pack_controls
  DROP CONSTRAINT IF EXISTS policy_pack_controls_approved_target_decisions,
  DROP CONSTRAINT IF EXISTS policy_pack_controls_approved_owner,
  DROP CONSTRAINT IF EXISTS policy_pack_controls_approved_provenance,
  DROP CONSTRAINT IF EXISTS policy_pack_controls_effective_dates;

ALTER TABLE public.policy_pack_controls
  ADD CONSTRAINT policy_pack_controls_approved_target_decisions CHECK (
    status <> 'approved' OR cardinality(target_decisions) > 0
  ),
  ADD CONSTRAINT policy_pack_controls_approved_owner CHECK (
    status <> 'approved' OR length(trim(COALESCE(owner_role, ''))) > 0
  ),
  ADD CONSTRAINT policy_pack_controls_approved_provenance CHECK (
    status <> 'approved'
    OR jsonb_array_length(COALESCE(source_refs, '[]'::jsonb)) > 0
    OR length(trim(COALESCE(rationale, ''))) > 0
  ),
  ADD CONSTRAINT policy_pack_controls_effective_dates CHECK (
    effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from
  );

-- Existing impact-analysis compilation must never attempt to mutate or compile
-- a published pack. Reuse an editable draft when one exists; otherwise create
-- the next version of the default pack and copy in the area's indexed sources.
CREATE OR REPLACE FUNCTION public.ensure_service_area_policy_pack(
  p_organization_id UUID,
  p_service_area_id UUID,
  p_user_id TEXT DEFAULT NULL
)
RETURNS public.policy_packs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id TEXT := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_pack public.policy_packs;
  v_doc RECORD;
  v_next_version INTEGER;
BEGIN
  IF v_user_id IS NULL OR v_user_id = '' THEN
    RAISE EXCEPTION 'No user context available' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.service_areas sa
    JOIN public.teams t ON t.organization_id = sa.organization_id
    JOIN public.team_members tm ON tm.team_id = t.id
    WHERE sa.id = p_service_area_id
      AND sa.organization_id = p_organization_id
      AND tm.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'User is not a member of the target organisation' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_pack
  FROM public.policy_packs
  WHERE organization_id = p_organization_id
    AND service_area_id = p_service_area_id
    AND pack_key = 'default'
    AND status IN ('draft','review')
  ORDER BY version DESC
  LIMIT 1;

  IF v_pack.id IS NULL THEN
    SELECT COALESCE(MAX(version), 0) + 1 INTO v_next_version
    FROM public.policy_packs
    WHERE organization_id = p_organization_id
      AND service_area_id = p_service_area_id
      AND pack_key = 'default';

    INSERT INTO public.policy_packs (
      organization_id, service_area_id, pack_key, name, description,
      status, version, is_active, created_by
    ) VALUES (
      p_organization_id,
      p_service_area_id,
      'default',
      CASE WHEN v_next_version = 1 THEN 'Default policy pack' ELSE 'Default policy pack v' || v_next_version END,
      'Draft assembled from indexed sources for this service area.',
      'draft',
      v_next_version,
      false,
      v_user_id
    ) RETURNING * INTO v_pack;
  END IF;

  FOR v_doc IN
    SELECT id, binding_status, authority_level
    FROM public.knowledge_documents
    WHERE organization_id = p_organization_id
      AND service_area_id = p_service_area_id
      AND indexing_status = 'indexed'
  LOOP
    INSERT INTO public.policy_pack_documents (
      policy_pack_id, knowledge_document_id, precedence, purpose
    ) VALUES (
      v_pack.id,
      v_doc.id,
      GREATEST(1, 100 - COALESCE(v_doc.authority_level, 50)),
      CASE WHEN v_doc.binding_status = 'binding' THEN 'authority' ELSE 'evidence' END
    ) ON CONFLICT (policy_pack_id, knowledge_document_id) DO NOTHING;
  END LOOP;

  RETURN v_pack;
END;
$$;
GRANT EXECUTE ON FUNCTION public.ensure_service_area_policy_pack(UUID, UUID, TEXT)
  TO anon, authenticated, service_role;

-- UUID convenience overload used by atomic policy publication audit calls.
CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_actor_user_id TEXT,
  p_action TEXT,
  p_resource_type TEXT,
  p_resource_id UUID,
  p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.log_audit_event(
    p_actor_user_id,
    p_action,
    p_resource_type,
    p_resource_id::TEXT,
    p_metadata
  );
$$;
GRANT EXECUTE ON FUNCTION public.log_audit_event(TEXT, TEXT, TEXT, UUID, JSONB)
  TO authenticated, service_role;
