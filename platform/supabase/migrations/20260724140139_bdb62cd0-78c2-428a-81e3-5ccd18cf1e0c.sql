
CREATE OR REPLACE FUNCTION public.get_active_policy_decision_model(
  p_service_area_id UUID,
  p_user_id TEXT
) RETURNS TABLE(
  policy_pack_id UUID,
  pack_key TEXT,
  pack_name TEXT,
  pack_version INTEGER,
  approved_at TIMESTAMPTZ,
  decision_model_id UUID,
  model_key TEXT,
  model_name TEXT,
  model_version INTEGER,
  model_hash TEXT,
  schema_version TEXT,
  model JSONB,
  validation_report JSONB
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public._policy_pack_assert_member(p_service_area_id, p_user_id);
  RETURN QUERY
  SELECT pp.id, pp.pack_key, pp.name, pp.version, pp.approved_at,
         sdm.id, sdm.model_key, sdm.name, sdm.version, sdm.model_hash,
         sdm.schema_version, sdm.model, sdm.validation_report
  FROM public.policy_packs pp
  JOIN public.service_decision_models sdm ON sdm.policy_pack_id = pp.id
  WHERE pp.service_area_id = p_service_area_id
    AND pp.is_active = true
    AND pp.status = 'published'
    AND sdm.is_active = true
    AND sdm.status = 'published'
    AND sdm.validation_status = 'ready'
  LIMIT 1;
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_active_policy_decision_model(UUID, TEXT)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.activate_policy_pack_model(
  p_policy_pack_id UUID,
  p_decision_model_id UUID,
  p_user_id TEXT
) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_area UUID;
  v_org UUID;
  v_pack_status TEXT;
  v_model_status TEXT;
  v_validation_status TEXT;
  v_invalid_count INTEGER;
  v_doc_count INTEGER;
  v_bad_docs INTEGER;
  v_unapproved_controls INTEGER;
BEGIN
  SELECT organization_id, service_area_id, status
  INTO v_org, v_area, v_pack_status
  FROM public.policy_packs WHERE id = p_policy_pack_id FOR UPDATE;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);
  IF v_pack_status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Only draft or review packs can be published' USING ERRCODE = '55000';
  END IF;

  SELECT status, validation_status,
         COALESCE((compilation_report->>'invalidRuleCount')::INTEGER, 0)
  INTO v_model_status, v_validation_status, v_invalid_count
  FROM public.service_decision_models
  WHERE id = p_decision_model_id
    AND policy_pack_id = p_policy_pack_id
    AND service_area_id = v_area
    AND organization_id = v_org
  FOR UPDATE;
  IF v_model_status IS NULL THEN RAISE EXCEPTION 'Decision model not found for this pack' USING ERRCODE = '42704'; END IF;
  IF v_validation_status <> 'ready' OR v_invalid_count > 0 THEN
    RAISE EXCEPTION 'Decision model has not passed validation' USING ERRCODE = '55000';
  END IF;

  SELECT COUNT(*) INTO v_doc_count
  FROM public.policy_pack_documents WHERE policy_pack_id = p_policy_pack_id;
  IF v_doc_count = 0 THEN RAISE EXCEPTION 'Add at least one governed source before publishing' USING ERRCODE = '55000'; END IF;

  SELECT COUNT(*) INTO v_bad_docs
  FROM public.policy_pack_documents ppd
  JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
  WHERE ppd.policy_pack_id = p_policy_pack_id
    AND kd.binding_status = 'binding'
    AND (kd.indexing_status <> 'indexed'
      OR (kd.effective_to IS NOT NULL AND kd.effective_to < current_date));
  IF v_bad_docs > 0 THEN
    RAISE EXCEPTION 'One or more binding sources are unindexed or expired' USING ERRCODE = '55000';
  END IF;

  SELECT COUNT(*) INTO v_unapproved_controls
  FROM public.policy_pack_controls
  WHERE policy_pack_id = p_policy_pack_id AND status NOT IN ('approved','retired');
  IF v_unapproved_controls > 0 THEN
    RAISE EXCEPTION 'All active policy controls must be approved before publishing' USING ERRCODE = '55000';
  END IF;

  UPDATE public.policy_packs
  SET is_active = false, status = 'retired', updated_at = now()
  WHERE service_area_id = v_area AND is_active = true AND id <> p_policy_pack_id;

  UPDATE public.service_decision_models
  SET is_active = false,
      status = CASE WHEN status = 'published' THEN 'retired' ELSE status END,
      updated_at = now()
  WHERE service_area_id = v_area AND is_active = true AND id <> p_decision_model_id;

  UPDATE public.policy_packs
  SET is_active = true, status = 'published', approved_by = p_user_id,
      approved_at = now(), updated_at = now()
  WHERE id = p_policy_pack_id;

  UPDATE public.service_decision_models
  SET is_active = true, status = 'published', approved_by = p_user_id,
      approved_at = now(), published_at = now(), updated_at = now()
  WHERE id = p_decision_model_id;

  BEGIN
    PERFORM public.log_audit_event(
      p_actor_user_id := p_user_id,
      p_action := 'policy_pack.published',
      p_resource_type := 'policy_packs',
      p_resource_id := p_policy_pack_id,
      p_metadata := jsonb_build_object(
        'service_area_id', v_area,
        'decision_model_id', p_decision_model_id
      )
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN p_decision_model_id;
END;
$$;
GRANT EXECUTE ON FUNCTION public.activate_policy_pack_model(UUID, UUID, TEXT)
  TO anon, authenticated, service_role;
