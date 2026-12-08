-- Service Authoring v2: the linked Procedure input contract is a governed input
-- to Service Designer. Include confirmed Service decisions in the Procedure
-- Resident Experience compilation context so a first contract can be prepared
-- before Service design, even when the Procedure has no previous contract.

CREATE OR REPLACE FUNCTION public.get_procedure_service_experience_design(
  p_procedure_id uuid,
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
  SELECT s.* INTO v_service
  FROM public.autonomy_service_procedures sp
  JOIN public.autonomy_services s ON s.id = sp.service_id
  WHERE sp.procedure_id = p_procedure_id
  ORDER BY sp.is_primary DESC, sp.display_order
  LIMIT 1;

  IF v_service.id IS NULL THEN
    RETURN jsonb_build_object(
      'service', NULL,
      'serviceDecisions', '[]'::jsonb,
      'serviceAccessRequirements', '[]'::jsonb,
      'serviceInteractionRequirements', '[]'::jsonb,
      'authenticationMethods', '[]'::jsonb
    );
  END IF;

  IF NOT public.is_autonomy_service_member(v_service.organization_id, p_user_id) THEN
    RAISE EXCEPTION 'Procedure Service design is not available to this user'
      USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'service', to_jsonb(v_service),
    'serviceDecisions', COALESCE((
      SELECT jsonb_agg(to_jsonb(d) ORDER BY d.created_at)
      FROM public.autonomy_service_decisions d
      WHERE d.service_id = v_service.id
        AND d.status = 'confirmed'
    ), '[]'::jsonb),
    'serviceAccessRequirements', COALESCE((
      SELECT jsonb_agg(to_jsonb(ar) ORDER BY
        CASE WHEN ar.procedure_id IS NULL THEN 1 ELSE 0 END,
        ar.created_at
      )
      FROM public.autonomy_service_access_requirements ar
      WHERE ar.service_id = v_service.id
        AND (ar.procedure_id IS NULL OR ar.procedure_id = p_procedure_id)
        AND ar.review_status = 'confirmed'
    ), '[]'::jsonb),
    'serviceInteractionRequirements', COALESCE((
      SELECT jsonb_agg(to_jsonb(ir) ORDER BY
        CASE WHEN ir.procedure_id IS NULL THEN 1 ELSE 0 END,
        ir.display_order,
        ir.created_at
      )
      FROM public.autonomy_service_interaction_requirements ir
      WHERE ir.service_id = v_service.id
        AND (ir.procedure_id IS NULL OR ir.procedure_id = p_procedure_id)
        AND ir.review_status = 'confirmed'
    ), '[]'::jsonb),
    'authenticationMethods', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'methodKey', am.method_key,
        'version', am.version,
        'label', am.label,
        'description', am.description,
        'providerKey', am.provider_key,
        'strength', am.assurance_strength,
        'issuedClaims', am.issued_claims,
        'expirySeconds', am.expiry_seconds,
        'accessibilityRoutes', am.accessibility_routes
      ) ORDER BY am.label)
      FROM public.authentication_method_versions am
      WHERE am.organization_id = v_service.organization_id
        AND am.status = 'published'
        AND (
          cardinality(am.supported_service_areas) = 0
          OR v_service.service_area_id = ANY(am.supported_service_areas)
        )
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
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
  v_service_design jsonb;
  v_manifest jsonb;
  v_hash text;
  v_run public.resident_experience_compile_runs%ROWTYPE;
BEGIN
  SELECT * INTO v_scope
  FROM public._resident_experience_assert_member(p_procedure_id, p_user_id);

  v_context := public.get_procedure_experience_context(p_procedure_id, p_user_id);
  v_service_design := public.get_procedure_service_experience_design(p_procedure_id, p_user_id);
  v_context := v_context || v_service_design;

  v_manifest := jsonb_build_object(
    'procedure', jsonb_build_object(
      'id', v_context#>>'{procedure,id}',
      'key', v_context#>>'{procedure,procedure_key}',
      'canvasVersion', v_context#>'{procedure,canvas_version}',
      'canvas', v_context#>'{procedure,canvas_data}'
    ),
    'service', v_context->'service',
    'serviceDecisions', v_context->'serviceDecisions',
    'policyPack', v_context->'policyPack',
    'decisionModel', v_context->'decisionModel',
    'analysisRun', v_context#>'{policyAnalysis,run}',
    'controls', v_context->'controls',
    'targetDecisions', v_context->'targetDecisions',
    'caseTypes', v_context->'caseTypes',
    'serviceGuidance', v_context#>'{serviceArea,guidance}',
    'serviceAccessRequirements', v_context->'serviceAccessRequirements',
    'serviceInteractionRequirements', v_context->'serviceInteractionRequirements',
    'authenticationMethods', v_context->'authenticationMethods',
    'currentContract', v_context->'currentContract'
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

CREATE OR REPLACE FUNCTION public.get_procedure_resident_experience_editor(
  p_procedure_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_procedure_experience_context(p_procedure_id, p_user_id)
    || public.get_procedure_service_experience_design(p_procedure_id, p_user_id);
$$;

GRANT EXECUTE ON FUNCTION public.get_procedure_service_experience_design(uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_resident_experience_compile(uuid, text, boolean, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_procedure_resident_experience_editor(uuid, text)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
