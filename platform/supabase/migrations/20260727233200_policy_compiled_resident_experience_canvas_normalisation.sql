-- Normalise the real Canvas connector shape into the compiler's semantic input.
-- Public Service Data Source nodes persist authored capability metadata under
-- capabilityConfig and outputFields. The compiler consumes a stable inputs /
-- outputs projection without changing the stored Canvas or vendor adapter data.

CREATE OR REPLACE FUNCTION public._normalise_resident_experience_context(
  p_context jsonb
) RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_nodes jsonb;
  v_context jsonb := COALESCE(p_context, '{}'::jsonb);
BEGIN
  SELECT COALESCE(jsonb_agg(
    CASE
      WHEN node->>'type' IN ('dataSourceNode','systemUpdateNode') THEN
        jsonb_set(
          node,
          '{data}',
          COALESCE(node->'data', '{}'::jsonb)
          || jsonb_build_object(
            'capabilityId', COALESCE(
              node#>>'{data,capabilityId}',
              node#>>'{data,capability}',
              node#>>'{data,capabilityConfig,capabilityId}'
            ),
            'inputs', COALESCE(
              node#>'{data,inputs}',
              node#>'{data,inputMappings}',
              node#>'{data,capabilityConfig,inputMappings}',
              '{}'::jsonb
            ),
            'outputs', COALESCE(
              node#>'{data,outputs}',
              node#>'{data,outputMappings}',
              node#>'{data,outputFields}',
              node#>'{data,capabilityConfig,outputFields}',
              '[]'::jsonb
            )
          ),
          true
        )
      ELSE node
    END
  ), '[]'::jsonb)
  INTO v_nodes
  FROM jsonb_array_elements(COALESCE(v_context#>'{procedure,canvas_data,nodes}', '[]'::jsonb)) node;

  RETURN jsonb_set(v_context, '{procedure,canvas_data,nodes}', v_nodes, true);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_procedure_resident_experience_editor(
  p_procedure_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public._normalise_resident_experience_context(
    public.get_procedure_experience_context(p_procedure_id, p_user_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.start_resident_experience_compile(
  p_procedure_id uuid,
  p_user_id text,
  p_force boolean DEFAULT false,
  p_trigger text DEFAULT 'initial'
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_scope record;
  v_context jsonb;
  v_manifest jsonb;
  v_hash text;
  v_run public.resident_experience_compile_runs%ROWTYPE;
BEGIN
  SELECT * INTO v_scope
  FROM public._resident_experience_assert_member(p_procedure_id, p_user_id);

  v_context := public._normalise_resident_experience_context(
    public.get_procedure_experience_context(p_procedure_id, p_user_id)
  );
  v_manifest := jsonb_build_object(
    'procedure', jsonb_build_object(
      'id', v_context#>>'{procedure,id}',
      'key', v_context#>>'{procedure,procedure_key}',
      'canvasVersion', v_context#>'{procedure,canvas_version}',
      'canvas', v_context#>'{procedure,canvas_data}'
    ),
    'policyPack', v_context->'policyPack',
    'decisionModel', v_context->'decisionModel',
    'analysisRun', v_context#>'{policyAnalysis,run}',
    'controls', v_context->'controls',
    'targetDecisions', v_context->'targetDecisions',
    'caseTypes', v_context->'caseTypes',
    'serviceGuidance', v_context#>'{serviceArea,guidance}'
  );
  v_hash := encode(digest(convert_to(v_manifest::text, 'UTF8'), 'sha256'), 'hex');

  IF NOT p_force THEN
    SELECT * INTO v_run
    FROM public.resident_experience_compile_runs
    WHERE service_area_procedure_id = p_procedure_id
      AND input_hash = v_hash
      AND status = 'completed'
    ORDER BY created_at DESC
    LIMIT 1;
    IF v_run.id IS NOT NULL THEN
      RETURN jsonb_build_object('run', to_jsonb(v_run), 'context', v_context, 'reused', true);
    END IF;
  END IF;

  UPDATE public.resident_experience_compile_runs
  SET status = 'superseded'
  WHERE service_area_procedure_id = p_procedure_id
    AND status IN ('queued','resolving','synthesising','validating');

  INSERT INTO public.resident_experience_compile_runs(
    organization_id, service_area_id, service_area_procedure_id,
    status, trigger, input_manifest, input_hash, progress,
    created_by, started_at
  ) VALUES (
    v_scope.organization_id, v_scope.service_area_id, p_procedure_id,
    'resolving', COALESCE(NULLIF(p_trigger, ''), 'initial'),
    v_manifest, v_hash,
    jsonb_build_object('stage','context_resolved','completedSteps',1,'totalSteps',4),
    p_user_id, now()
  ) RETURNING * INTO v_run;

  RETURN jsonb_build_object('run', to_jsonb(v_run), 'context', v_context, 'reused', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_resident_experience_change_impact(
  p_procedure_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_context jsonb;
  v_manifest jsonb;
  v_current_hash text;
  v_published_hash text;
  v_has_published boolean;
BEGIN
  v_context := public._normalise_resident_experience_context(
    public.get_procedure_experience_context(p_procedure_id, p_user_id)
  );
  v_manifest := jsonb_build_object(
    'procedure', jsonb_build_object(
      'id', v_context#>>'{procedure,id}',
      'key', v_context#>>'{procedure,procedure_key}',
      'canvasVersion', v_context#>'{procedure,canvas_version}',
      'canvas', v_context#>'{procedure,canvas_data}'
    ),
    'policyPack', v_context->'policyPack',
    'decisionModel', v_context->'decisionModel',
    'analysisRun', v_context#>'{policyAnalysis,run}',
    'controls', v_context->'controls',
    'targetDecisions', v_context->'targetDecisions',
    'caseTypes', v_context->'caseTypes',
    'serviceGuidance', v_context#>'{serviceArea,guidance}'
  );
  v_current_hash := encode(digest(convert_to(v_manifest::text, 'UTF8'), 'sha256'), 'hex');
  v_published_hash := COALESCE(
    v_context#>>'{currentContract,contract,_authoring,inputHash}',
    v_context#>>'{currentContract,contract,_authoring,sourceManifest,inputHash}',
    v_context#>>'{currentContract,contract,_authoring,sourceManifest,input_hash}'
  );
  v_has_published := NULLIF(v_context#>>'{currentContract,id}', '') IS NOT NULL;

  RETURN jsonb_build_object(
    'changed', NOT v_has_published OR v_published_hash IS NULL OR v_published_hash <> v_current_hash,
    'publishedInputHash', v_published_hash,
    'currentInputHash', v_current_hash,
    'hasPublishedContract', v_has_published,
    'readiness', v_context->'readiness'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_procedure_resident_experience_editor(uuid,text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_resident_experience_compile(uuid,text,boolean,text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_resident_experience_change_impact(uuid,text)
  TO anon, authenticated, service_role;
