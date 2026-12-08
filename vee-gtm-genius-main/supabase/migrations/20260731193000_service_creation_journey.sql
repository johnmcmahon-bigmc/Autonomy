-- Guided Service Creation journey
-- Adds service-scoped source, system and generated-plan operations without
-- exposing the underlying tables directly to the browser.

CREATE OR REPLACE FUNCTION public.link_autonomy_service_source(
  p_service_id uuid,
  p_knowledge_document_id uuid,
  p_applicability text DEFAULT 'governing',
  p_user_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
  v_document public.knowledge_documents;
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  SELECT * INTO v_document FROM public.knowledge_documents WHERE id = p_knowledge_document_id;

  IF v_service.id IS NULL OR v_document.id IS NULL
     OR v_document.service_area_id <> v_service.service_area_id
     OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'Source cannot be linked to this service' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.autonomy_service_source_links(service_id, knowledge_document_id, applicability)
  VALUES (p_service_id, p_knowledge_document_id, COALESCE(p_applicability, 'governing'))
  ON CONFLICT (service_id, knowledge_document_id)
  DO UPDATE SET applicability = EXCLUDED.applicability;

  UPDATE public.autonomy_services
  SET updated_by = v_user_id, updated_at = now()
  WHERE id = p_service_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.unlink_autonomy_service_source(
  p_service_id uuid,
  p_knowledge_document_id uuid,
  p_user_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to update this service' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.autonomy_service_source_links
  WHERE service_id = p_service_id AND knowledge_document_id = p_knowledge_document_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_autonomy_service_system(
  p_service_id uuid,
  p_connector_id text,
  p_role_description text DEFAULT '',
  p_datasets jsonb DEFAULT '[]'::jsonb,
  p_required_capabilities jsonb DEFAULT '[]'::jsonb,
  p_resident_runtime_enabled boolean DEFAULT false,
  p_procedure_runtime_enabled boolean DEFAULT true,
  p_staff_runtime_enabled boolean DEFAULT true,
  p_user_id text DEFAULT NULL
)
RETURNS public.autonomy_service_systems
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
  v_row public.autonomy_service_systems;
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to configure systems for this service' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.autonomy_service_systems(
    service_id, connector_id, role_description, datasets, required_capabilities,
    resident_runtime_enabled, procedure_runtime_enabled, staff_runtime_enabled,
    mapping_status
  ) VALUES (
    p_service_id, p_connector_id, COALESCE(p_role_description, ''),
    COALESCE(p_datasets, '[]'::jsonb), COALESCE(p_required_capabilities, '[]'::jsonb),
    COALESCE(p_resident_runtime_enabled, false), COALESCE(p_procedure_runtime_enabled, true),
    COALESCE(p_staff_runtime_enabled, true), 'unreviewed'
  )
  ON CONFLICT (service_id, connector_id) DO UPDATE SET
    role_description = EXCLUDED.role_description,
    datasets = EXCLUDED.datasets,
    required_capabilities = EXCLUDED.required_capabilities,
    resident_runtime_enabled = EXCLUDED.resident_runtime_enabled,
    procedure_runtime_enabled = EXCLUDED.procedure_runtime_enabled,
    staff_runtime_enabled = EXCLUDED.staff_runtime_enabled,
    updated_at = now()
  RETURNING * INTO v_row;

  UPDATE public.autonomy_services SET updated_by = v_user_id, updated_at = now() WHERE id = p_service_id;
  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_autonomy_service_system(
  p_service_id uuid,
  p_connector_id text,
  p_user_id text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id text := COALESCE(NULLIF(public.get_current_clerk_user_id(), ''), p_user_id);
  v_service public.autonomy_services;
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, v_user_id) THEN
    RAISE EXCEPTION 'User is not permitted to configure systems for this service' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.autonomy_service_systems WHERE service_id = p_service_id AND connector_id = p_connector_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_autonomy_service_builder_context(
  p_service_id uuid,
  p_user_id text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.autonomy_services;
  v_result jsonb;
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'service', to_jsonb(v_service),
    'service_area', to_jsonb(sa),
    'sources', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', kd.id,
        'title', kd.title,
        'document_type', kd.document_type,
        'source_publisher', kd.source_publisher,
        'binding_status', kd.binding_status,
        'indexing_status', kd.indexing_status,
        'applicability', sl.applicability,
        'effective_from', kd.effective_from,
        'effective_to', kd.effective_to
      ) ORDER BY kd.authority_level DESC, kd.created_at)
      FROM public.autonomy_service_source_links sl
      JOIN public.knowledge_documents kd ON kd.id = sl.knowledge_document_id
      WHERE sl.service_id = v_service.id
    ), '[]'::jsonb),
    'systems', COALESCE((
      SELECT jsonb_agg(to_jsonb(ss) ORDER BY ss.created_at)
      FROM public.autonomy_service_systems ss
      WHERE ss.service_id = v_service.id
    ), '[]'::jsonb),
    'decisions', COALESCE((
      SELECT jsonb_agg(to_jsonb(d) ORDER BY d.created_at)
      FROM public.autonomy_service_decisions d
      WHERE d.service_id = v_service.id AND d.status <> 'superseded'
    ), '[]'::jsonb),
    'procedures', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id,
        'name', sd.name,
        'description', sd.description,
        'status', p.status,
        'purpose', sp.purpose,
        'is_primary', sp.is_primary
      ) ORDER BY sp.display_order)
      FROM public.autonomy_service_procedures sp
      JOIN public.service_area_procedures p ON p.id = sp.procedure_id
      LEFT JOIN public.star_definitions sd ON sd.id = p.star_definition_id
      WHERE sp.service_id = v_service.id
    ), '[]'::jsonb),
    'latest_generation', (
      SELECT to_jsonb(gr)
      FROM public.autonomy_service_generation_runs gr
      WHERE gr.service_id = v_service.id
      ORDER BY gr.created_at DESC
      LIMIT 1
    )
  ) INTO v_result
  FROM public.service_areas sa
  WHERE sa.id = v_service.service_area_id;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.start_autonomy_service_design(
  p_service_id uuid,
  p_input_manifest jsonb,
  p_user_id text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.autonomy_services;
  v_run_id uuid;
BEGIN
  SELECT * INTO v_service FROM public.autonomy_services WHERE id = p_service_id;
  IF v_service.id IS NULL OR NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Service not found or not permitted' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.autonomy_service_generation_runs(
    service_id, status, input_manifest, requested_by
  ) VALUES (
    p_service_id, 'running', COALESCE(p_input_manifest, '{}'::jsonb), p_user_id
  ) RETURNING id INTO v_run_id;

  RETURN v_run_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_autonomy_service_design(
  p_run_id uuid,
  p_service_plan jsonb,
  p_proposed_changes jsonb DEFAULT '[]'::jsonb,
  p_warnings jsonb DEFAULT '[]'::jsonb,
  p_decisions jsonb DEFAULT '[]'::jsonb,
  p_model_provider text DEFAULT NULL,
  p_model_name text DEFAULT NULL,
  p_prompt_version text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_run public.autonomy_service_generation_runs;
  v_decision jsonb;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_run FROM public.autonomy_service_generation_runs WHERE id = p_run_id FOR UPDATE;
  IF v_run.id IS NULL THEN RAISE EXCEPTION 'Generation run not found'; END IF;

  UPDATE public.autonomy_service_generation_runs SET
    status = 'completed',
    service_plan = COALESCE(p_service_plan, '{}'::jsonb),
    proposed_changes = COALESCE(p_proposed_changes, '[]'::jsonb),
    warnings = COALESCE(p_warnings, '[]'::jsonb),
    model_provider = p_model_provider,
    model_name = p_model_name,
    prompt_version = p_prompt_version,
    completed_at = now()
  WHERE id = p_run_id;

  UPDATE public.autonomy_service_decisions
  SET status = 'superseded', updated_at = now()
  WHERE service_id = v_run.service_id AND status = 'unresolved';

  FOR v_decision IN SELECT value FROM jsonb_array_elements(COALESCE(p_decisions, '[]'::jsonb))
  LOOP
    INSERT INTO public.autonomy_service_decisions(
      service_id, decision_key, label, question, rationale, recommendation,
      decision_class, confidence, source_refs, owner_role, status
    ) VALUES (
      v_run.service_id,
      COALESCE(NULLIF(v_decision ->> 'key', ''), 'decision-' || gen_random_uuid()::text),
      COALESCE(v_decision ->> 'label', 'Organisational decision'),
      COALESCE(v_decision ->> 'question', v_decision ->> 'label', 'Decision required'),
      COALESCE(v_decision ->> 'rationale', ''),
      COALESCE(v_decision -> 'recommendation', '{}'::jsonb),
      COALESCE(v_decision ->> 'class', 'operational'),
      NULLIF(v_decision ->> 'confidence', '')::numeric,
      COALESCE(v_decision -> 'sourceRefs', '[]'::jsonb),
      COALESCE(v_decision ->> 'ownerRole', ''),
      'unresolved'
    )
    ON CONFLICT (service_id, decision_key) DO UPDATE SET
      label = EXCLUDED.label,
      question = EXCLUDED.question,
      rationale = EXCLUDED.rationale,
      recommendation = EXCLUDED.recommendation,
      decision_class = EXCLUDED.decision_class,
      confidence = EXCLUDED.confidence,
      source_refs = EXCLUDED.source_refs,
      owner_role = EXCLUDED.owner_role,
      status = CASE WHEN public.autonomy_service_decisions.status = 'confirmed' THEN 'confirmed' ELSE 'unresolved' END,
      updated_at = now();
  END LOOP;

  UPDATE public.autonomy_services SET
    setup_state = jsonb_set(
      jsonb_set(COALESCE(setup_state, '{}'::jsonb), '{latestGenerationRunId}', to_jsonb(p_run_id::text), true),
      '{servicePlan}', COALESCE(p_service_plan, '{}'::jsonb), true
    ),
    readiness = COALESCE(p_service_plan -> 'readiness', '{}'::jsonb),
    updated_at = now()
  WHERE id = v_run.service_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.fail_autonomy_service_design(
  p_run_id uuid,
  p_error_message text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.autonomy_service_generation_runs
  SET status = 'failed', error_message = p_error_message, completed_at = now()
  WHERE id = p_run_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.link_autonomy_service_source(uuid, uuid, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.unlink_autonomy_service_source(uuid, uuid, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.upsert_autonomy_service_system(uuid, text, text, jsonb, jsonb, boolean, boolean, boolean, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.remove_autonomy_service_system(uuid, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_autonomy_service_builder_context(uuid, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_autonomy_service_design(uuid, jsonb, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_autonomy_service_design(uuid, jsonb, jsonb, jsonb, jsonb, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.fail_autonomy_service_design(uuid, text) TO service_role;

NOTIFY pgrst, 'reload schema';
