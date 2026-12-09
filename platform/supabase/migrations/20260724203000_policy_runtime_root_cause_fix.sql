-- Policy/runtime root-cause correction.
--
-- 1. Removes references to columns that do not exist on policy_packs and
--    service_area_procedures.
-- 2. Makes compilation deterministic from approved controls, so publishing is
--    not dependent on a large LLM request or an Edge Function calling another
--    Edge Function.
-- 3. Provides governed RPCs for draft compilation, atomic publication and
--    Resident Experience publication.

-- ---------------------------------------------------------------------------
-- Active model lookup
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_active_policy_decision_model(
  p_service_area_id uuid,
  p_user_id text
) RETURNS TABLE(
  policy_pack_id uuid,
  pack_key text,
  pack_name text,
  pack_version integer,
  approved_at timestamptz,
  decision_model_id uuid,
  model_key text,
  model_name text,
  model_version integer,
  model_hash text,
  schema_version text,
  model jsonb,
  validation_report jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public._policy_pack_assert_member(p_service_area_id, p_user_id);

  RETURN QUERY
  SELECT
    pp.id,
    pp.pack_key,
    pp.name,
    pp.version,
    pp.approved_at,
    sdm.id,
    sdm.model_key,
    sdm.name,
    sdm.version,
    sdm.model_hash,
    sdm.schema_version,
    COALESCE(sdm.model, '{}'::jsonb),
    COALESCE(sdm.validation_report, '{}'::jsonb)
  FROM public.policy_packs pp
  JOIN public.service_decision_models sdm
    ON sdm.policy_pack_id = pp.id
  WHERE pp.service_area_id = p_service_area_id
    AND pp.is_active = true
    AND pp.status = 'published'
    AND sdm.is_active = true
    AND sdm.status = 'published'
    AND sdm.validation_status = 'ready'
  ORDER BY sdm.version DESC
  LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_active_policy_decision_model(uuid, text)
  TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Deterministic compiler
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.compile_policy_pack_draft_model(
  p_policy_pack_id uuid,
  p_user_id text,
  p_model_key text DEFAULT NULL,
  p_name text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pack public.policy_packs%ROWTYPE;
  v_saved public.service_decision_models%ROWTYPE;
  v_source_manifest jsonb;
  v_rules jsonb;
  v_decisions jsonb;
  v_facts jsonb;
  v_outcomes jsonb;
  v_human_review jsonb;
  v_model jsonb;
  v_validation_report jsonb;
  v_compilation_report jsonb;
  v_model_key text;
  v_model_name text;
  v_model_hash text;
  v_input_hash text;
  v_previous_id uuid;
  v_next_version integer;
  v_document_count integer;
  v_chunk_count integer;
  v_bad_document_count integer;
  v_unapproved_control_count integer;
  v_approved_control_count integer;
  v_invalid_control_count integer;
BEGIN
  SELECT * INTO v_pack
  FROM public.policy_packs
  WHERE id = p_policy_pack_id
  FOR UPDATE;

  IF v_pack.id IS NULL THEN
    RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704';
  END IF;

  PERFORM public._policy_pack_assert_member(v_pack.service_area_id, p_user_id);

  IF v_pack.status NOT IN ('draft', 'review') THEN
    RAISE EXCEPTION 'Only draft or review policy packs can be compiled; this pack is %', v_pack.status
      USING ERRCODE = '55000';
  END IF;

  SELECT COUNT(*)::integer,
         COALESCE(SUM(kd.chunk_count), 0)::integer
  INTO v_document_count, v_chunk_count
  FROM public.policy_pack_documents ppd
  JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
  WHERE ppd.policy_pack_id = p_policy_pack_id;

  IF v_document_count = 0 THEN
    RAISE EXCEPTION 'Add at least one governed source before compiling'
      USING ERRCODE = '55000';
  END IF;

  SELECT COUNT(*)::integer INTO v_bad_document_count
  FROM public.policy_pack_documents ppd
  JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
  WHERE ppd.policy_pack_id = p_policy_pack_id
    AND kd.binding_status = 'binding'
    AND (
      kd.indexing_status <> 'indexed'
      OR (kd.effective_to IS NOT NULL AND kd.effective_to < current_date)
    );

  IF v_bad_document_count > 0 THEN
    RAISE EXCEPTION 'One or more binding sources are unindexed or expired'
      USING ERRCODE = '55000';
  END IF;

  SELECT COUNT(*)::integer INTO v_unapproved_control_count
  FROM public.policy_pack_controls
  WHERE policy_pack_id = p_policy_pack_id
    AND status NOT IN ('approved', 'retired');

  IF v_unapproved_control_count > 0 THEN
    RAISE EXCEPTION 'Approve or retire every active policy control before compiling'
      USING ERRCODE = '55000';
  END IF;

  SELECT COUNT(*)::integer INTO v_approved_control_count
  FROM public.policy_pack_controls
  WHERE policy_pack_id = p_policy_pack_id
    AND status = 'approved';

  IF v_approved_control_count = 0 THEN
    RAISE EXCEPTION 'Add and approve at least one policy control before compiling'
      USING ERRCODE = '55000';
  END IF;

  SELECT COUNT(*)::integer INTO v_invalid_control_count
  FROM public.policy_pack_controls
  WHERE policy_pack_id = p_policy_pack_id
    AND status = 'approved'
    AND (
      cardinality(target_decisions) = 0
      OR length(trim(COALESCE(owner_role, ''))) = 0
      OR (
        jsonb_array_length(COALESCE(source_refs, '[]'::jsonb)) = 0
        AND length(trim(COALESCE(rationale, ''))) = 0
      )
    );

  IF v_invalid_control_count > 0 THEN
    RAISE EXCEPTION 'Approved controls require target decisions, an accountable owner and provenance'
      USING ERRCODE = '55000';
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'documentId', kd.id,
      'documentKey', kd.document_key,
      'title', kd.title,
      'checksum', kd.checksum,
      'precedence', ppd.precedence,
      'purpose', ppd.purpose,
      'documentType', kd.document_type,
      'authorityLevel', kd.authority_level,
      'bindingStatus', kd.binding_status,
      'sourceUrl', kd.source_url,
      'effectiveFrom', kd.effective_from,
      'effectiveTo', kd.effective_to,
      'indexingStatus', kd.indexing_status,
      'chunkCount', kd.chunk_count
    ) ORDER BY ppd.precedence, kd.title
  ), '[]'::jsonb)
  INTO v_source_manifest
  FROM public.policy_pack_documents ppd
  JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
  WHERE ppd.policy_pack_id = p_policy_pack_id;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'ruleId', c.control_key,
      'name', c.statement,
      'description', COALESCE(c.rationale, c.statement),
      'origin', 'approved_control',
      'controlId', c.id,
      'statementType', c.statement_type,
      'statement', c.statement,
      'targetDecisions', to_jsonb(c.target_decisions),
      'conditions', COALESCE(c.conditions, '[]'::jsonb),
      'must', CASE WHEN c.statement_type = 'must' THEN to_jsonb(ARRAY[c.statement]) ELSE '[]'::jsonb END,
      'mustNot', CASE WHEN c.statement_type = 'must_not' THEN to_jsonb(ARRAY[c.statement]) ELSE '[]'::jsonb END,
      'requiredFacts', to_jsonb(c.required_facts),
      'evidenceRequirements', '[]'::jsonb,
      'result', COALESCE(c.result, '{}'::jsonb),
      'severity', c.severity,
      'onViolation', c.on_violation,
      'sourceRefs', COALESCE(c.source_refs, '[]'::jsonb),
      'rationale', c.rationale,
      'ownerRole', c.owner_role
    ) ORDER BY c.created_at, c.control_key
  ), '[]'::jsonb)
  INTO v_rules
  FROM public.policy_pack_controls c
  WHERE c.policy_pack_id = p_policy_pack_id
    AND c.status = 'approved';

  SELECT COALESCE(jsonb_agg(to_jsonb(d.decision_key) ORDER BY d.decision_key), '[]'::jsonb)
  INTO v_decisions
  FROM (
    SELECT DISTINCT unnest(target_decisions) AS decision_key
    FROM public.policy_pack_controls
    WHERE policy_pack_id = p_policy_pack_id
      AND status = 'approved'
  ) d
  WHERE d.decision_key IS NOT NULL
    AND d.decision_key <> ''
    AND d.decision_key <> '*';

  SELECT COALESCE(jsonb_agg(to_jsonb(f.fact_key) ORDER BY f.fact_key), '[]'::jsonb)
  INTO v_facts
  FROM (
    SELECT DISTINCT unnest(required_facts) AS fact_key
    FROM public.policy_pack_controls
    WHERE policy_pack_id = p_policy_pack_id
      AND status = 'approved'
  ) f
  WHERE f.fact_key IS NOT NULL AND f.fact_key <> '';

  SELECT COALESCE(jsonb_agg(c.result ORDER BY c.created_at), '[]'::jsonb)
  INTO v_outcomes
  FROM public.policy_pack_controls c
  WHERE c.policy_pack_id = p_policy_pack_id
    AND c.status = 'approved'
    AND COALESCE(c.result, '{}'::jsonb) <> '{}'::jsonb;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'ruleId', c.control_key,
      'statement', c.statement,
      'targetDecisions', to_jsonb(c.target_decisions),
      'requiredFacts', to_jsonb(c.required_facts),
      'reason', COALESCE(c.rationale, c.statement)
    ) ORDER BY c.created_at
  ), '[]'::jsonb)
  INTO v_human_review
  FROM public.policy_pack_controls c
  WHERE c.policy_pack_id = p_policy_pack_id
    AND c.status = 'approved'
    AND (c.statement_type = 'requires_review' OR c.on_violation = 'human_review');

  v_model := jsonb_build_object(
    'schemaVersion', '2.1',
    'policyPack', jsonb_build_object(
      'id', v_pack.id,
      'key', v_pack.pack_key,
      'name', v_pack.name,
      'version', v_pack.version
    ),
    'facts', v_facts,
    'rules', v_rules,
    'decisions', v_decisions,
    'outcomes', v_outcomes,
    'humanReviewConditions', v_human_review,
    'unresolvedQuestions', '[]'::jsonb,
    'conflicts', '[]'::jsonb,
    'controls', v_rules
  );

  v_validation_report := jsonb_build_object(
    'valid', true,
    'invalidRuleIds', '[]'::jsonb,
    'unresolvedCount', 0,
    'approvedControlCount', v_approved_control_count,
    'extractedRuleCount', 0,
    'targetDecisions', v_decisions
  );

  v_compilation_report := jsonb_build_object(
    'documentCount', v_document_count,
    'chunkCount', v_chunk_count,
    'controlCount', v_approved_control_count,
    'invalidRuleCount', 0,
    'unresolvedCount', 0,
    'requiresExpertReview', false,
    'compiledAt', now(),
    'compilerVersion', 'policy-pack-deterministic/1.0',
    'compilerModel', 'none',
    'promptVersion', 'approved-controls-v1'
  );

  v_model_key := COALESCE(NULLIF(trim(p_model_key), ''), v_pack.pack_key || '-compiled');
  v_model_name := COALESCE(NULLIF(trim(p_name), ''), v_pack.name || ' — executable model');
  v_input_hash := encode(digest(convert_to(
    jsonb_build_object(
      'sourceManifest', v_source_manifest,
      'rules', v_rules,
      'compilerVersion', 'policy-pack-deterministic/1.0'
    )::text,
    'UTF8'
  ), 'sha256'), 'hex');
  v_model_hash := encode(digest(convert_to(v_model::text, 'UTF8'), 'sha256'), 'hex');

  SELECT id, version
  INTO v_previous_id, v_next_version
  FROM public.service_decision_models
  WHERE organization_id = v_pack.organization_id
    AND model_key = v_model_key
  ORDER BY version DESC
  LIMIT 1;

  v_next_version := COALESCE(v_next_version, 0) + 1;

  INSERT INTO public.service_decision_models (
    organization_id,
    service_area_id,
    policy_pack_id,
    model_key,
    name,
    status,
    version,
    model,
    compilation_report,
    compiled_from_hash,
    compiled_at,
    schema_version,
    compiler_version,
    compiler_model,
    compiler_prompt_version,
    source_manifest,
    validation_status,
    validation_report,
    model_hash,
    is_active,
    supersedes_model_id,
    created_by
  ) VALUES (
    v_pack.organization_id,
    v_pack.service_area_id,
    v_pack.id,
    v_model_key,
    v_model_name,
    'draft',
    v_next_version,
    v_model,
    v_compilation_report,
    v_input_hash,
    now(),
    '2.1',
    'policy-pack-deterministic/1.0',
    'none',
    'approved-controls-v1',
    v_source_manifest,
    'ready',
    v_validation_report,
    v_model_hash,
    false,
    v_previous_id,
    p_user_id
  ) RETURNING * INTO v_saved;

  RETURN jsonb_build_object(
    'policy_pack_id', v_pack.id,
    'policy_pack_name', v_pack.name,
    'decision_model', to_jsonb(v_saved),
    'validation_report', v_validation_report,
    'compilation_report', v_compilation_report
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.compile_policy_pack_draft_model(uuid, text, text, text)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.compile_service_area_draft_model(
  p_service_area_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pack_id uuid;
BEGIN
  PERFORM public._policy_pack_assert_member(p_service_area_id, p_user_id);

  SELECT pp.id INTO v_pack_id
  FROM public.policy_packs pp
  WHERE pp.service_area_id = p_service_area_id
    AND pp.status IN ('draft', 'review')
  ORDER BY
    CASE WHEN pp.pack_key = 'default' THEN 1 ELSE 0 END,
    pp.updated_at DESC,
    pp.version DESC
  LIMIT 1;

  IF v_pack_id IS NULL THEN
    RAISE EXCEPTION 'No editable policy pack exists for this service area. Create a draft or a new version first.'
      USING ERRCODE = '55000';
  END IF;

  RETURN public.compile_policy_pack_draft_model(v_pack_id, p_user_id, NULL, NULL);
END;
$$;

GRANT EXECUTE ON FUNCTION public.compile_service_area_draft_model(uuid, text)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.publish_policy_pack_runtime(
  p_policy_pack_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pack public.policy_packs%ROWTYPE;
  v_compiled jsonb;
  v_model_id uuid;
  v_activated_model_id uuid;
BEGIN
  SELECT * INTO v_pack
  FROM public.policy_packs
  WHERE id = p_policy_pack_id
  FOR UPDATE;

  IF v_pack.id IS NULL THEN
    RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704';
  END IF;

  PERFORM public._policy_pack_assert_member(v_pack.service_area_id, p_user_id);

  IF v_pack.status NOT IN ('draft', 'review') THEN
    RAISE EXCEPTION 'Only draft or review packs can be published; this pack is %', v_pack.status
      USING ERRCODE = '55000';
  END IF;

  v_compiled := public.compile_policy_pack_draft_model(
    p_policy_pack_id,
    p_user_id,
    v_pack.pack_key || '-compiled',
    v_pack.name || ' — executable model'
  );

  v_model_id := (v_compiled #>> '{decision_model,id}')::uuid;
  IF v_model_id IS NULL THEN
    RAISE EXCEPTION 'Compiler did not return a decision model' USING ERRCODE = '55000';
  END IF;

  v_activated_model_id := public.activate_policy_pack_model(
    p_policy_pack_id,
    v_model_id,
    p_user_id
  );

  RETURN jsonb_build_object(
    'policy_pack_id', p_policy_pack_id,
    'decision_model_id', v_activated_model_id,
    'model_hash', v_compiled #>> '{decision_model,model_hash}',
    'validation_report', v_compiled->'validation_report',
    'compilation_report', v_compiled->'compilation_report'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.publish_policy_pack_runtime(uuid, text)
  TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Resident Experience read and publish
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_procedure_resident_experience(
  p_procedure_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_procedure record;
  v_contract record;
BEGIN
  SELECT
    sap.id,
    sap.service_area_id,
    sa.organization_id,
    sap.procedure_key,
    sap.resident_label,
    sap.resident_description,
    sap.discoverable,
    sap.featured,
    sap.supported_channels,
    sap.sort_order,
    sap.intent_examples,
    sap.exclusion_examples
  INTO v_procedure
  FROM public.service_area_procedures sap
  JOIN public.service_areas sa ON sa.id = sap.service_area_id
  WHERE sap.id = p_procedure_id;

  IF v_procedure.id IS NULL THEN
    RAISE EXCEPTION 'Procedure not found' USING ERRCODE = '42704';
  END IF;

  PERFORM public._policy_pack_assert_member(v_procedure.service_area_id, p_user_id);

  SELECT pic.id, pic.version, pic.status, pic.contract
  INTO v_contract
  FROM public.procedure_invocation_contracts pic
  WHERE pic.service_area_procedure_id = p_procedure_id
    AND pic.status = 'published'
  ORDER BY pic.version DESC
  LIMIT 1;

  RETURN jsonb_build_object(
    'procedure', jsonb_build_object(
      'id', v_procedure.id,
      'organization_id', v_procedure.organization_id,
      'procedure_key', v_procedure.procedure_key,
      'resident_label', v_procedure.resident_label,
      'resident_description', v_procedure.resident_description,
      'discoverable', v_procedure.discoverable,
      'featured', v_procedure.featured,
      'supported_channels', COALESCE(v_procedure.supported_channels, ARRAY['web']::text[]),
      'sort_order', COALESCE(v_procedure.sort_order, 100),
      'intent_examples', COALESCE(v_procedure.intent_examples, ARRAY[]::text[]),
      'exclusion_examples', COALESCE(v_procedure.exclusion_examples, ARRAY[]::text[])
    ),
    'contract', CASE WHEN v_contract.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id', v_contract.id,
      'version', v_contract.version,
      'status', v_contract.status,
      'contract', v_contract.contract
    ) END
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_procedure_resident_experience(uuid, text)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.publish_procedure_resident_experience(
  p_procedure_id uuid,
  p_user_id text,
  p_resident_label text,
  p_resident_description text,
  p_discoverable boolean,
  p_featured boolean,
  p_supported_channels text[],
  p_sort_order integer,
  p_intent_examples text[],
  p_exclusion_examples text[],
  p_contract jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service_area_id uuid;
  v_organization_id uuid;
  v_contract_id uuid;
  v_next_version integer;
BEGIN
  SELECT sap.service_area_id, sa.organization_id
  INTO v_service_area_id, v_organization_id
  FROM public.service_area_procedures sap
  JOIN public.service_areas sa ON sa.id = sap.service_area_id
  WHERE sap.id = p_procedure_id
  FOR UPDATE;

  IF v_service_area_id IS NULL OR v_organization_id IS NULL THEN
    RAISE EXCEPTION 'Procedure not found' USING ERRCODE = '42704';
  END IF;

  PERFORM public._policy_pack_assert_member(v_service_area_id, p_user_id);

  IF length(trim(COALESCE(p_resident_label, ''))) = 0 THEN
    RAISE EXCEPTION 'Resident label is required' USING ERRCODE = '22023';
  END IF;

  IF p_contract IS NULL OR jsonb_typeof(p_contract) <> 'object' THEN
    RAISE EXCEPTION 'Resident invocation contract must be a JSON object' USING ERRCODE = '22023';
  END IF;

  UPDATE public.service_area_procedures
  SET resident_label = trim(p_resident_label),
      resident_description = NULLIF(trim(COALESCE(p_resident_description, '')), ''),
      discoverable = COALESCE(p_discoverable, true),
      featured = COALESCE(p_featured, false),
      supported_channels = COALESCE(p_supported_channels, ARRAY['web']::text[]),
      sort_order = COALESCE(p_sort_order, 100),
      intent_examples = COALESCE(p_intent_examples, ARRAY[]::text[]),
      exclusion_examples = COALESCE(p_exclusion_examples, ARRAY[]::text[]),
      updated_at = now()
  WHERE id = p_procedure_id;

  SELECT COALESCE(MAX(version), 0) + 1
  INTO v_next_version
  FROM public.procedure_invocation_contracts
  WHERE service_area_procedure_id = p_procedure_id;

  UPDATE public.procedure_invocation_contracts
  SET status = 'retired', updated_at = now()
  WHERE service_area_procedure_id = p_procedure_id
    AND status = 'published';

  INSERT INTO public.procedure_invocation_contracts (
    organization_id,
    service_area_procedure_id,
    version,
    status,
    contract,
    approved_by,
    approved_at,
    created_by
  ) VALUES (
    v_organization_id,
    p_procedure_id,
    v_next_version,
    'published',
    p_contract,
    p_user_id,
    now(),
    p_user_id
  ) RETURNING id INTO v_contract_id;

  RETURN jsonb_build_object(
    'contract_id', v_contract_id,
    'version', v_next_version
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.publish_procedure_resident_experience(
  uuid, text, text, text, boolean, boolean, text[], integer, text[], text[], jsonb
) TO anon, authenticated, service_role;
