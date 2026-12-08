CREATE OR REPLACE FUNCTION public.get_active_policy_decision_model(p_service_area_id uuid, p_user_id text)
RETURNS TABLE(policy_pack_id uuid, pack_key text, pack_name text, pack_version integer, approved_at timestamptz, decision_model_id uuid, model_key text, model_name text, model_version integer, model_hash text, schema_version text, model jsonb, validation_report jsonb)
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
    md5(COALESCE(sdm.model, '{}'::jsonb)::text) AS model_hash,
    COALESCE(sdm.model->>'schemaVersion', sdm.model->>'schema_version', '1') AS schema_version,
    COALESCE(sdm.model, '{}'::jsonb),
    COALESCE(sdm.compilation_report, '{}'::jsonb)
  FROM public.policy_packs pp
  JOIN public.service_decision_models sdm
    ON sdm.policy_pack_id = pp.id
  WHERE pp.service_area_id = p_service_area_id
    AND pp.is_active = true
    AND pp.status = 'published'
    AND sdm.status = 'published'
  ORDER BY sdm.version DESC
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_policy_gate_decisions(p_service_area_id uuid, p_user_id text)
RETURNS TABLE(decision_key text, source text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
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

GRANT EXECUTE ON FUNCTION public.get_active_policy_decision_model(uuid, text) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.list_policy_gate_decisions(uuid, text) TO authenticated, anon, service_role;