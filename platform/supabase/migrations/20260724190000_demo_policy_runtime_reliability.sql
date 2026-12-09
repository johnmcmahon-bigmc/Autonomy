-- Demo reliability: make policy/model reads deterministic and remove direct-table RLS
-- dependencies from the Resident Experience editor and Policy Gate configuration.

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
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM public._policy_pack_assert_member(p_service_area_id, p_user_id);
  RETURN QUERY
  SELECT
    pp.id::uuid,
    pp.pack_key::text,
    pp.name::text,
    pp.version::integer,
    pp.approved_at::timestamptz,
    sdm.id::uuid,
    sdm.model_key::text,
    sdm.name::text,
    sdm.version::integer,
    sdm.model_hash::text,
    sdm.schema_version::text,
    COALESCE(sdm.model, '{}'::jsonb),
    COALESCE(sdm.validation_report, '{}'::jsonb)
  FROM public.policy_packs AS pp
  JOIN public.service_decision_models AS sdm
    ON sdm.id = pp.active_decision_model_id
    OR (pp.active_decision_model_id IS NULL AND sdm.policy_pack_id = pp.id AND sdm.is_active = true)
  WHERE pp.service_area_id = p_service_area_id
    AND pp.is_active = true
    AND pp.status = 'published'
    AND sdm.status = 'published'
    AND sdm.validation_status = 'ready'
  ORDER BY sdm.version DESC
  LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_active_policy_decision_model(uuid, text)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_policy_gate_decisions(
  p_service_area_id uuid,
  p_user_id text
) RETURNS TABLE(decision_key text, source text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM public._policy_pack_assert_member(p_service_area_id, p_user_id);

  RETURN QUERY
  WITH candidate_models AS (
    SELECT sdm.model, 1 AS priority
    FROM public.policy_packs pp
    JOIN public.service_decision_models sdm ON sdm.policy_pack_id = pp.id
    WHERE pp.service_area_id = p_service_area_id
      AND pp.is_active = true
      AND pp.status = 'published'
      AND sdm.status = 'published'
      AND sdm.validation_status = 'ready'
    ORDER BY sdm.version DESC
    LIMIT 1
  ), model_decisions AS (
    SELECT DISTINCT value #>> '{}' AS key
    FROM candidate_models cm,
      LATERAL jsonb_array_elements(COALESCE(cm.model->'decisions', '[]'::jsonb)) value
    WHERE jsonb_typeof(value) = 'string'
    UNION
    SELECT DISTINCT COALESCE(value->>'decisionId', value->>'decision_id', value->>'key', value->>'id', value->>'name')
    FROM candidate_models cm,
      LATERAL jsonb_array_elements(COALESCE(cm.model->'decisions', '[]'::jsonb)) value
    WHERE jsonb_typeof(value) = 'object'
    UNION
    SELECT DISTINCT target
    FROM candidate_models cm,
      LATERAL jsonb_array_elements(COALESCE(cm.model->'rules', '[]'::jsonb)) rule,
      LATERAL jsonb_array_elements_text(COALESCE(rule->'targetDecisions', '[]'::jsonb)) target
  ), control_decisions AS (
    SELECT DISTINCT unnest(c.target_decisions) AS key
    FROM public.policy_pack_controls c
    JOIN public.policy_packs pp ON pp.id = c.policy_pack_id
    WHERE pp.service_area_id = p_service_area_id
      AND c.status = 'approved'
      AND pp.status IN ('draft', 'review', 'published')
  )
  SELECT md.key, 'published model'::text FROM model_decisions md
  WHERE md.key IS NOT NULL AND md.key <> '' AND md.key <> '*'
  UNION
  SELECT cd.key, 'approved control'::text FROM control_decisions cd
  WHERE cd.key IS NOT NULL AND cd.key <> '' AND cd.key <> '*'
  ORDER BY 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_policy_gate_decisions(uuid, text)
  TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_procedure_resident_experience(
  p_procedure_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_procedure public.service_area_procedures%ROWTYPE;
  v_contract public.procedure_invocation_contracts%ROWTYPE;
BEGIN
  SELECT * INTO v_procedure
  FROM public.service_area_procedures
  WHERE id = p_procedure_id;

  IF v_procedure.id IS NULL THEN
    RAISE EXCEPTION 'Procedure not found' USING ERRCODE = '42704';
  END IF;

  PERFORM public._policy_pack_assert_member(v_procedure.service_area_id, p_user_id);

  SELECT * INTO v_contract
  FROM public.procedure_invocation_contracts
  WHERE service_area_procedure_id = p_procedure_id
    AND status = 'published'
  ORDER BY version DESC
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
