-- Policy-compiled Resident Experience.
--
-- Turns the existing policy-analysis blueprint, approved controls, procedure
-- Canvas, case configuration and published invocation contract into a durable,
-- reviewable Resident Experience draft. AI-derived wording remains a proposal;
-- publication is deterministic, atomic and officer-approved.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Procedure-level decision context
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.procedure_policy_contexts (
  service_area_procedure_id uuid PRIMARY KEY
    REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  policy_pack_id uuid REFERENCES public.policy_packs(id) ON DELETE SET NULL,
  target_decisions text[] NOT NULL DEFAULT '{}',
  evidence_strategy text NOT NULL DEFAULT 'minimum_sufficient'
    CHECK (evidence_strategy IN ('minimum_sufficient','comprehensive','progressive','emergency_first')),
  question_strategy text NOT NULL DEFAULT 'safety_then_decision_value'
    CHECK (question_strategy IN ('safety_then_decision_value','highest_decision_value','safety_first','policy_order','user_led','fixed_operational_order')),
  minimum_confidence numeric(4,3) NOT NULL DEFAULT 0.800
    CHECK (minimum_confidence BETWEEN 0 AND 1),
  human_review_policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by text,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_procedure_policy_contexts_area
  ON public.procedure_policy_contexts(service_area_id);
CREATE INDEX IF NOT EXISTS idx_procedure_policy_contexts_pack
  ON public.procedure_policy_contexts(policy_pack_id);

-- ---------------------------------------------------------------------------
-- Durable compilation and review lifecycle
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.resident_experience_compile_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  service_area_procedure_id uuid NOT NULL
    REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','resolving','synthesising','validating','completed','failed','superseded')),
  trigger text NOT NULL DEFAULT 'initial'
    CHECK (trigger IN ('initial','manual_regenerate','policy_change','canvas_change','case_change','connector_change','assurance_change')),
  input_manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  input_hash text NOT NULL,
  model_provider text,
  model_name text,
  prompt_version text NOT NULL DEFAULT 'policy-compiled-resident-experience-v1',
  progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  diagnostics jsonb NOT NULL DEFAULT '[]'::jsonb,
  warnings jsonb NOT NULL DEFAULT '[]'::jsonb,
  error_message text,
  created_by text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_resident_experience_compile_procedure
  ON public.resident_experience_compile_runs(service_area_procedure_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_resident_experience_compile_hash
  ON public.resident_experience_compile_runs(service_area_procedure_id, input_hash, status);

CREATE TABLE IF NOT EXISTS public.resident_experience_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  service_area_procedure_id uuid NOT NULL
    REFERENCES public.service_area_procedures(id) ON DELETE CASCADE,
  compile_run_id uuid REFERENCES public.resident_experience_compile_runs(id) ON DELETE SET NULL,
  base_contract_id uuid REFERENCES public.procedure_invocation_contracts(id) ON DELETE SET NULL,
  base_contract_version integer,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','review','ready','published','superseded')),
  presentation jsonb NOT NULL DEFAULT '{}'::jsonb,
  contract jsonb NOT NULL DEFAULT '{}'::jsonb,
  information_plan jsonb NOT NULL DEFAULT '[]'::jsonb,
  provenance jsonb NOT NULL DEFAULT '{}'::jsonb,
  readiness_report jsonb NOT NULL DEFAULT '{}'::jsonb,
  change_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  draft_hash text NOT NULL,
  created_by text,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_resident_experience_draft
  ON public.resident_experience_drafts(service_area_procedure_id)
  WHERE status IN ('draft','review','ready');
CREATE INDEX IF NOT EXISTS idx_resident_experience_drafts_procedure
  ON public.resident_experience_drafts(service_area_procedure_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.resident_experience_item_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL REFERENCES public.resident_experience_drafts(id) ON DELETE CASCADE,
  item_kind text NOT NULL
    CHECK (item_kind IN ('presentation','fact','intent','exclusion','completion','condition','acquisition','test')),
  item_key text NOT NULL,
  proposal jsonb NOT NULL DEFAULT '{}'::jsonb,
  review_state text NOT NULL DEFAULT 'proposed'
    CHECK (review_state IN ('proposed','accepted','edited','locked','rejected','superseded','conflicted','invalid')),
  overrides jsonb NOT NULL DEFAULT '{}'::jsonb,
  lock_scope text
    CHECK (lock_scope IS NULL OR lock_scope IN ('wording','ordering','acquisition','full')),
  rationale text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(draft_id, item_kind, item_key)
);

ALTER TABLE public.procedure_policy_contexts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resident_experience_compile_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resident_experience_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resident_experience_item_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS procedure_policy_contexts_service_bypass ON public.procedure_policy_contexts;
CREATE POLICY procedure_policy_contexts_service_bypass
  ON public.procedure_policy_contexts FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS resident_experience_compile_runs_service_bypass ON public.resident_experience_compile_runs;
CREATE POLICY resident_experience_compile_runs_service_bypass
  ON public.resident_experience_compile_runs FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS resident_experience_drafts_service_bypass ON public.resident_experience_drafts;
CREATE POLICY resident_experience_drafts_service_bypass
  ON public.resident_experience_drafts FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS resident_experience_item_reviews_service_bypass ON public.resident_experience_item_reviews;
CREATE POLICY resident_experience_item_reviews_service_bypass
  ON public.resident_experience_item_reviews FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON public.procedure_policy_contexts TO service_role;
GRANT ALL ON public.resident_experience_compile_runs TO service_role;
GRANT ALL ON public.resident_experience_drafts TO service_role;
GRANT ALL ON public.resident_experience_item_reviews TO service_role;

DROP TRIGGER IF EXISTS set_procedure_policy_contexts_updated_at ON public.procedure_policy_contexts;
CREATE TRIGGER set_procedure_policy_contexts_updated_at
  BEFORE UPDATE ON public.procedure_policy_contexts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_resident_experience_compile_runs_updated_at ON public.resident_experience_compile_runs;
CREATE TRIGGER set_resident_experience_compile_runs_updated_at
  BEFORE UPDATE ON public.resident_experience_compile_runs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_resident_experience_drafts_updated_at ON public.resident_experience_drafts;
CREATE TRIGGER set_resident_experience_drafts_updated_at
  BEFORE UPDATE ON public.resident_experience_drafts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_resident_experience_item_reviews_updated_at ON public.resident_experience_item_reviews;
CREATE TRIGGER set_resident_experience_item_reviews_updated_at
  BEFORE UPDATE ON public.resident_experience_item_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Membership and context helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public._resident_experience_assert_member(
  p_procedure_id uuid,
  p_user_id text
) RETURNS TABLE(organization_id uuid, service_area_id uuid)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT sa.organization_id, sa.id
  FROM public.service_area_procedures sap
  JOIN public.service_areas sa ON sa.id = sap.service_area_id
  WHERE sap.id = p_procedure_id
    AND EXISTS (
      SELECT 1
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE t.organization_id = sa.organization_id
        AND tm.user_id = p_user_id
    )
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Procedure not found or user is not authorised'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.upsert_procedure_policy_context(
  p_procedure_id uuid,
  p_user_id text,
  p_policy_pack_id uuid DEFAULT NULL,
  p_target_decisions text[] DEFAULT '{}',
  p_evidence_strategy text DEFAULT 'minimum_sufficient',
  p_question_strategy text DEFAULT 'safety_then_decision_value',
  p_minimum_confidence numeric DEFAULT 0.8,
  p_human_review_policy jsonb DEFAULT '{}'::jsonb
) RETURNS public.procedure_policy_contexts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_scope record;
  v_context public.procedure_policy_contexts;
BEGIN
  SELECT * INTO v_scope
  FROM public._resident_experience_assert_member(p_procedure_id, p_user_id);

  IF p_policy_pack_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.policy_packs pp
    WHERE pp.id = p_policy_pack_id
      AND pp.service_area_id = v_scope.service_area_id
  ) THEN
    RAISE EXCEPTION 'The selected policy pack does not belong to this service'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.procedure_policy_contexts(
    service_area_procedure_id, organization_id, service_area_id, policy_pack_id,
    target_decisions, evidence_strategy, question_strategy,
    minimum_confidence, human_review_policy, created_by, updated_by
  ) VALUES (
    p_procedure_id, v_scope.organization_id, v_scope.service_area_id, p_policy_pack_id,
    COALESCE(p_target_decisions, '{}'),
    COALESCE(NULLIF(p_evidence_strategy, ''), 'minimum_sufficient'),
    COALESCE(NULLIF(p_question_strategy, ''), 'safety_then_decision_value'),
    GREATEST(0, LEAST(1, COALESCE(p_minimum_confidence, 0.8))),
    COALESCE(p_human_review_policy, '{}'::jsonb), p_user_id, p_user_id
  )
  ON CONFLICT (service_area_procedure_id) DO UPDATE
  SET policy_pack_id = EXCLUDED.policy_pack_id,
      target_decisions = EXCLUDED.target_decisions,
      evidence_strategy = EXCLUDED.evidence_strategy,
      question_strategy = EXCLUDED.question_strategy,
      minimum_confidence = EXCLUDED.minimum_confidence,
      human_review_policy = EXCLUDED.human_review_policy,
      updated_by = p_user_id,
      updated_at = now()
  RETURNING * INTO v_context;

  RETURN v_context;
END;
$$;

-- Returns all version-pinned inputs required by the deterministic TypeScript
-- compiler. Raw Canvas and case schemas are intentionally returned; semantic
-- interpretation happens once in the compiler, not in multiple UI components.
CREATE OR REPLACE FUNCTION public.get_procedure_experience_context(
  p_procedure_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_scope record;
  v_procedure public.service_area_procedures%ROWTYPE;
  v_area public.service_areas%ROWTYPE;
  v_star public.star_definitions%ROWTYPE;
  v_context public.procedure_policy_contexts%ROWTYPE;
  v_pack public.policy_packs%ROWTYPE;
  v_contract public.procedure_invocation_contracts%ROWTYPE;
  v_draft public.resident_experience_drafts%ROWTYPE;
  v_run public.resident_experience_compile_runs%ROWTYPE;
  v_model jsonb;
  v_analysis jsonb;
  v_controls jsonb;
  v_case_types jsonb;
  v_item_reviews jsonb;
  v_target_decisions text[] := '{}';
  v_gaps jsonb := '[]'::jsonb;
  v_control_count integer := 0;
  v_case_type_count integer := 0;
BEGIN
  SELECT * INTO v_scope
  FROM public._resident_experience_assert_member(p_procedure_id, p_user_id);

  SELECT * INTO v_procedure
  FROM public.service_area_procedures
  WHERE id = p_procedure_id;
  SELECT * INTO v_area FROM public.service_areas WHERE id = v_scope.service_area_id;
  SELECT * INTO v_star FROM public.star_definitions WHERE id = v_procedure.star_definition_id;
  SELECT * INTO v_context FROM public.procedure_policy_contexts
  WHERE service_area_procedure_id = p_procedure_id;

  SELECT * INTO v_contract
  FROM public.procedure_invocation_contracts
  WHERE service_area_procedure_id = p_procedure_id
    AND status = 'published'
  ORDER BY version DESC
  LIMIT 1;

  SELECT * INTO v_draft
  FROM public.resident_experience_drafts
  WHERE service_area_procedure_id = p_procedure_id
    AND status IN ('draft','review','ready')
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT * INTO v_run
  FROM public.resident_experience_compile_runs
  WHERE service_area_procedure_id = p_procedure_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_context.policy_pack_id IS NOT NULL THEN
    SELECT * INTO v_pack FROM public.policy_packs WHERE id = v_context.policy_pack_id;
  END IF;

  IF v_pack.id IS NULL THEN
    SELECT * INTO v_pack
    FROM public.policy_packs
    WHERE service_area_id = v_scope.service_area_id
    ORDER BY
      CASE WHEN is_active AND status = 'published' THEN 0
           WHEN status IN ('draft','review') THEN 1 ELSE 2 END,
      updated_at DESC
    LIMIT 1;
  END IF;

  IF v_pack.id IS NOT NULL THEN
    SELECT to_jsonb(sdm) INTO v_model
    FROM public.service_decision_models sdm
    WHERE sdm.policy_pack_id = v_pack.id
    ORDER BY
      CASE WHEN sdm.is_active AND sdm.status = 'published' THEN 0
           WHEN sdm.validation_status = 'ready' THEN 1 ELSE 2 END,
      sdm.version DESC
    LIMIT 1;

    SELECT jsonb_build_object(
      'run', to_jsonb(par),
      'proposals', COALESCE((
        SELECT jsonb_agg(to_jsonb(pcp) ORDER BY pcp.confidence DESC, pcp.created_at)
        FROM public.policy_control_proposals pcp
        WHERE pcp.analysis_run_id = par.id
      ), '[]'::jsonb)
    ) INTO v_analysis
    FROM public.policy_pack_analysis_runs par
    WHERE par.policy_pack_id = v_pack.id
      AND par.status = 'completed'
    ORDER BY par.created_at DESC
    LIMIT 1;

    SELECT COALESCE(jsonb_agg(to_jsonb(c) ORDER BY c.created_at, c.control_key), '[]'::jsonb),
           count(*)::integer
    INTO v_controls, v_control_count
    FROM public.policy_pack_controls c
    WHERE c.policy_pack_id = v_pack.id
      AND c.status = 'approved';
  END IF;

  v_controls := COALESCE(v_controls, '[]'::jsonb);
  v_analysis := COALESCE(v_analysis, 'null'::jsonb);
  v_model := COALESCE(v_model, 'null'::jsonb);

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', ct.id,
      'case_type_key', ct.case_type_key,
      'name', ct.name,
      'description', ct.description,
      'is_enabled', ct.is_enabled,
      'publishedVersion', (
        SELECT jsonb_build_object(
          'id', ctv.id,
          'version', ctv.version,
          'status', ctv.status,
          'schema', ctv.schema,
          'layout', ctv.layout,
          'status_model', ctv.status_model,
          'sla_model', ctv.sla_model,
          'permissions', ctv.permissions,
          'schema_hash', ctv.schema_hash,
          'published_at', ctv.published_at
        )
        FROM public.case_type_versions ctv
        WHERE ctv.case_type_id = ct.id
          AND ctv.status = 'published'
        ORDER BY ctv.version DESC
        LIMIT 1
      )
    ) ORDER BY ct.name
  ), '[]'::jsonb), count(*)::integer
  INTO v_case_types, v_case_type_count
  FROM public.case_types ct
  WHERE ct.service_area_id = v_scope.service_area_id
    AND ct.is_enabled = true
    AND EXISTS (
      SELECT 1 FROM public.case_type_versions ctv
      WHERE ctv.case_type_id = ct.id AND ctv.status = 'published'
    );

  IF v_draft.id IS NOT NULL THEN
    SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.item_kind, r.item_key), '[]'::jsonb)
    INTO v_item_reviews
    FROM public.resident_experience_item_reviews r
    WHERE r.draft_id = v_draft.id;
  END IF;
  v_item_reviews := COALESCE(v_item_reviews, '[]'::jsonb);

  IF v_context.service_area_procedure_id IS NOT NULL
     AND cardinality(v_context.target_decisions) > 0 THEN
    v_target_decisions := v_context.target_decisions;
  ELSE
    SELECT COALESCE(array_agg(DISTINCT target ORDER BY target), '{}')
    INTO v_target_decisions
    FROM (
      SELECT jsonb_array_elements_text(COALESCE(node->'data'->'targetDecisions', '[]'::jsonb)) AS target
      FROM jsonb_array_elements(COALESCE(v_star.canvas_data->'nodes', '[]'::jsonb)) node
      WHERE node->>'type' = 'policyGateNode'
      UNION
      SELECT jsonb_array_elements_text(COALESCE(rule->'targetDecisions', '[]'::jsonb)) AS target
      FROM jsonb_array_elements(COALESCE(v_model->'model'->'rules', '[]'::jsonb)) rule
    ) decisions
    WHERE target IS NOT NULL AND target <> '' AND target <> '*';
  END IF;

  IF v_pack.id IS NULL THEN
    v_gaps := v_gaps || jsonb_build_array(jsonb_build_object(
      'key','policy_pack','severity','blocking','label','Select a governing policy pack',
      'action','Open Train and create or select a policy pack for this service.'
    ));
  END IF;
  IF v_pack.id IS NOT NULL AND v_analysis = 'null'::jsonb THEN
    v_gaps := v_gaps || jsonb_build_array(jsonb_build_object(
      'key','policy_analysis','severity','warning','label','Analyse the policy pack',
      'action','Run AI service blueprint analysis to improve wording, intents and resident fact proposals.'
    ));
  END IF;
  IF v_pack.id IS NOT NULL AND v_control_count = 0 THEN
    v_gaps := v_gaps || jsonb_build_array(jsonb_build_object(
      'key','approved_controls','severity','blocking','label','Approve policy controls',
      'action','Accept or author at least one control with a target decision and required facts.'
    ));
  END IF;
  IF cardinality(v_target_decisions) = 0 THEN
    v_gaps := v_gaps || jsonb_build_array(jsonb_build_object(
      'key','target_decisions','severity','blocking','label','Confirm the procedure decisions',
      'action','Add Policy Gate target decisions on the Canvas or configure Decision context.'
    ));
  END IF;
  IF v_case_type_count = 0 THEN
    v_gaps := v_gaps || jsonb_build_array(jsonb_build_object(
      'key','case_type','severity','warning','label','No published case type',
      'action','Create and publish a case type where this procedure must create a durable case.'
    ));
  END IF;

  RETURN jsonb_build_object(
    'procedure', jsonb_build_object(
      'id', v_procedure.id,
      'service_area_id', v_procedure.service_area_id,
      'star_definition_id', v_procedure.star_definition_id,
      'procedure_key', v_procedure.procedure_key,
      'intent', v_procedure.intent,
      'status', v_procedure.status,
      'owner_role', v_procedure.owner_role,
      'sla_hours', v_procedure.sla_hours,
      'resident_label', v_procedure.resident_label,
      'resident_description', v_procedure.resident_description,
      'discoverable', v_procedure.discoverable,
      'featured', v_procedure.featured,
      'supported_channels', v_procedure.supported_channels,
      'sort_order', v_procedure.sort_order,
      'intent_examples', v_procedure.intent_examples,
      'exclusion_examples', v_procedure.exclusion_examples,
      'name', v_star.name,
      'description', v_star.description,
      'canvas_data', COALESCE(v_star.canvas_data, '{"nodes":[],"edges":[]}'::jsonb),
      'canvas_version', v_star.latest_version
    ),
    'serviceArea', jsonb_build_object(
      'id', v_area.id,
      'organization_id', v_area.organization_id,
      'slug', v_area.slug,
      'name', v_area.name,
      'description', v_area.description,
      'domain', v_area.domain,
      'channels', v_area.channels,
      'connected_systems', v_area.connected_systems,
      'guidance', v_area.guidance,
      'escalation_routes', v_area.escalation_routes
    ),
    'policyContext', CASE WHEN v_context.service_area_procedure_id IS NULL THEN NULL ELSE to_jsonb(v_context) END,
    'policyPack', CASE WHEN v_pack.id IS NULL THEN NULL ELSE to_jsonb(v_pack) END,
    'decisionModel', v_model,
    'policyAnalysis', v_analysis,
    'controls', v_controls,
    'targetDecisions', to_jsonb(COALESCE(v_target_decisions, '{}')),
    'caseTypes', COALESCE(v_case_types, '[]'::jsonb),
    'currentContract', CASE WHEN v_contract.id IS NULL THEN NULL ELSE to_jsonb(v_contract) END,
    'activeDraft', CASE WHEN v_draft.id IS NULL THEN NULL ELSE to_jsonb(v_draft) END,
    'itemReviews', v_item_reviews,
    'latestCompileRun', CASE WHEN v_run.id IS NULL THEN NULL ELSE to_jsonb(v_run) END,
    'readiness', jsonb_build_object(
      'gaps', v_gaps,
      'blockingCount', (
        SELECT count(*) FROM jsonb_array_elements(v_gaps) gap
        WHERE gap->>'severity' = 'blocking'
      ),
      'warningCount', (
        SELECT count(*) FROM jsonb_array_elements(v_gaps) gap
        WHERE gap->>'severity' = 'warning'
      )
    )
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Compile, save and publish RPCs
-- ---------------------------------------------------------------------------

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

  v_context := public.get_procedure_experience_context(p_procedure_id, p_user_id);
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
    'serviceGuidance', v_context#>'{serviceArea,guidance}',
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

CREATE OR REPLACE FUNCTION public.complete_resident_experience_compile(
  p_compile_run_id uuid,
  p_user_id text,
  p_presentation jsonb,
  p_contract jsonb,
  p_information_plan jsonb,
  p_provenance jsonb,
  p_readiness_report jsonb,
  p_change_summary jsonb DEFAULT '{}'::jsonb,
  p_item_reviews jsonb DEFAULT '[]'::jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_run public.resident_experience_compile_runs%ROWTYPE;
  v_scope record;
  v_contract public.procedure_invocation_contracts%ROWTYPE;
  v_draft public.resident_experience_drafts%ROWTYPE;
  v_hash text;
  v_review jsonb;
BEGIN
  SELECT * INTO v_run
  FROM public.resident_experience_compile_runs
  WHERE id = p_compile_run_id
  FOR UPDATE;
  IF v_run.id IS NULL THEN RAISE EXCEPTION 'Compile run not found' USING ERRCODE = '42704'; END IF;

  SELECT * INTO v_scope
  FROM public._resident_experience_assert_member(v_run.service_area_procedure_id, p_user_id);

  IF p_contract IS NULL OR jsonb_typeof(p_contract) <> 'object' THEN
    RAISE EXCEPTION 'Compiled resident contract must be a JSON object' USING ERRCODE = '22023';
  END IF;
  IF p_presentation IS NULL OR jsonb_typeof(p_presentation) <> 'object' THEN
    RAISE EXCEPTION 'Compiled resident presentation must be a JSON object' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_contract
  FROM public.procedure_invocation_contracts
  WHERE service_area_procedure_id = v_run.service_area_procedure_id
    AND status = 'published'
  ORDER BY version DESC
  LIMIT 1;

  UPDATE public.resident_experience_drafts
  SET status = 'superseded', updated_by = p_user_id, updated_at = now()
  WHERE service_area_procedure_id = v_run.service_area_procedure_id
    AND status IN ('draft','review','ready');

  v_hash := encode(digest(convert_to(jsonb_build_object(
    'presentation', p_presentation,
    'contract', p_contract,
    'informationPlan', COALESCE(p_information_plan, '[]'::jsonb)
  )::text, 'UTF8'), 'sha256'), 'hex');

  INSERT INTO public.resident_experience_drafts(
    organization_id, service_area_id, service_area_procedure_id,
    compile_run_id, base_contract_id, base_contract_version,
    status, presentation, contract, information_plan, provenance,
    readiness_report, change_summary, source_manifest, draft_hash,
    created_by, updated_by
  ) VALUES (
    v_scope.organization_id, v_scope.service_area_id, v_run.service_area_procedure_id,
    v_run.id, v_contract.id, v_contract.version,
    CASE WHEN COALESCE(jsonb_array_length(p_readiness_report->'errors'), 0) = 0 THEN 'ready' ELSE 'review' END,
    p_presentation, p_contract, COALESCE(p_information_plan, '[]'::jsonb),
    COALESCE(p_provenance, '{}'::jsonb), COALESCE(p_readiness_report, '{}'::jsonb),
    COALESCE(p_change_summary, '{}'::jsonb), v_run.input_manifest, v_hash,
    p_user_id, p_user_id
  ) RETURNING * INTO v_draft;

  IF jsonb_typeof(COALESCE(p_item_reviews, '[]'::jsonb)) = 'array' THEN
    FOR v_review IN SELECT value FROM jsonb_array_elements(COALESCE(p_item_reviews, '[]'::jsonb))
    LOOP
      INSERT INTO public.resident_experience_item_reviews(
        draft_id, item_kind, item_key, proposal, review_state,
        overrides, lock_scope, rationale, reviewed_by, reviewed_at
      ) VALUES (
        v_draft.id,
        COALESCE(NULLIF(v_review->>'item_kind',''), 'fact'),
        COALESCE(NULLIF(v_review->>'item_key',''), gen_random_uuid()::text),
        COALESCE(v_review->'proposal', '{}'::jsonb),
        COALESCE(NULLIF(v_review->>'review_state',''), 'proposed'),
        COALESCE(v_review->'overrides', '{}'::jsonb),
        NULLIF(v_review->>'lock_scope',''),
        NULLIF(v_review->>'rationale',''),
        p_user_id,
        CASE WHEN COALESCE(v_review->>'review_state','proposed') = 'proposed' THEN NULL ELSE now() END
      )
      ON CONFLICT (draft_id, item_kind, item_key) DO UPDATE
      SET proposal = EXCLUDED.proposal,
          review_state = EXCLUDED.review_state,
          overrides = EXCLUDED.overrides,
          lock_scope = EXCLUDED.lock_scope,
          rationale = EXCLUDED.rationale,
          reviewed_by = EXCLUDED.reviewed_by,
          reviewed_at = EXCLUDED.reviewed_at,
          updated_at = now();
    END LOOP;
  END IF;

  UPDATE public.resident_experience_compile_runs
  SET status = 'completed',
      progress = jsonb_build_object('stage','completed','completedSteps',4,'totalSteps',4),
      completed_at = now(),
      error_message = NULL
  WHERE id = v_run.id
  RETURNING * INTO v_run;

  RETURN jsonb_build_object('draft', to_jsonb(v_draft), 'run', to_jsonb(v_run));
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
  SELECT public.get_procedure_experience_context(p_procedure_id, p_user_id);
$$;

CREATE OR REPLACE FUNCTION public.save_resident_experience_draft(
  p_draft_id uuid,
  p_user_id text,
  p_patch jsonb,
  p_item_reviews jsonb DEFAULT '[]'::jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_draft public.resident_experience_drafts%ROWTYPE;
  v_scope record;
  v_review jsonb;
  v_hash text;
BEGIN
  SELECT * INTO v_draft
  FROM public.resident_experience_drafts
  WHERE id = p_draft_id
  FOR UPDATE;
  IF v_draft.id IS NULL THEN RAISE EXCEPTION 'Resident Experience draft not found' USING ERRCODE = '42704'; END IF;
  IF v_draft.status NOT IN ('draft','review','ready') THEN
    RAISE EXCEPTION 'Published or superseded drafts are immutable' USING ERRCODE = '55000';
  END IF;

  SELECT * INTO v_scope
  FROM public._resident_experience_assert_member(v_draft.service_area_procedure_id, p_user_id);

  v_hash := encode(digest(convert_to(jsonb_build_object(
    'presentation', COALESCE(p_patch->'presentation', v_draft.presentation),
    'contract', COALESCE(p_patch->'contract', v_draft.contract),
    'informationPlan', COALESCE(p_patch->'information_plan', v_draft.information_plan)
  )::text, 'UTF8'), 'sha256'), 'hex');

  UPDATE public.resident_experience_drafts
  SET presentation = COALESCE(p_patch->'presentation', presentation),
      contract = COALESCE(p_patch->'contract', contract),
      information_plan = COALESCE(p_patch->'information_plan', information_plan),
      provenance = COALESCE(p_patch->'provenance', provenance),
      readiness_report = COALESCE(p_patch->'readiness_report', readiness_report),
      change_summary = COALESCE(p_patch->'change_summary', change_summary),
      draft_hash = v_hash,
      status = CASE
        WHEN COALESCE(jsonb_array_length(COALESCE(p_patch->'readiness_report', readiness_report)->'errors'), 0) = 0 THEN 'ready'
        ELSE 'review'
      END,
      updated_by = p_user_id,
      updated_at = now()
  WHERE id = p_draft_id
  RETURNING * INTO v_draft;

  IF jsonb_typeof(COALESCE(p_item_reviews, '[]'::jsonb)) = 'array' THEN
    FOR v_review IN SELECT value FROM jsonb_array_elements(COALESCE(p_item_reviews, '[]'::jsonb))
    LOOP
      INSERT INTO public.resident_experience_item_reviews(
        draft_id, item_kind, item_key, proposal, review_state,
        overrides, lock_scope, rationale, reviewed_by, reviewed_at
      ) VALUES (
        v_draft.id,
        COALESCE(NULLIF(v_review->>'item_kind',''), 'fact'),
        COALESCE(NULLIF(v_review->>'item_key',''), gen_random_uuid()::text),
        COALESCE(v_review->'proposal', '{}'::jsonb),
        COALESCE(NULLIF(v_review->>'review_state',''), 'proposed'),
        COALESCE(v_review->'overrides', '{}'::jsonb),
        NULLIF(v_review->>'lock_scope',''),
        NULLIF(v_review->>'rationale',''),
        p_user_id,
        CASE WHEN COALESCE(v_review->>'review_state','proposed') = 'proposed' THEN NULL ELSE now() END
      )
      ON CONFLICT (draft_id, item_kind, item_key) DO UPDATE
      SET proposal = EXCLUDED.proposal,
          review_state = EXCLUDED.review_state,
          overrides = EXCLUDED.overrides,
          lock_scope = EXCLUDED.lock_scope,
          rationale = EXCLUDED.rationale,
          reviewed_by = EXCLUDED.reviewed_by,
          reviewed_at = EXCLUDED.reviewed_at,
          updated_at = now();
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'draft', to_jsonb(v_draft),
    'itemReviews', COALESCE((
      SELECT jsonb_agg(to_jsonb(r) ORDER BY r.item_kind, r.item_key)
      FROM public.resident_experience_item_reviews r
      WHERE r.draft_id = v_draft.id
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_procedure_resident_experience_v2(
  p_draft_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_draft public.resident_experience_drafts%ROWTYPE;
  v_procedure public.service_area_procedures%ROWTYPE;
  v_scope record;
  v_next_version integer;
  v_contract_id uuid;
  v_checksum text;
  v_contract jsonb;
  v_facts jsonb;
BEGIN
  SELECT * INTO v_draft
  FROM public.resident_experience_drafts
  WHERE id = p_draft_id
  FOR UPDATE;
  IF v_draft.id IS NULL THEN RAISE EXCEPTION 'Resident Experience draft not found' USING ERRCODE = '42704'; END IF;
  IF v_draft.status NOT IN ('draft','review','ready') THEN
    RAISE EXCEPTION 'Only an active draft can be published' USING ERRCODE = '55000';
  END IF;

  SELECT * INTO v_scope
  FROM public._resident_experience_assert_member(v_draft.service_area_procedure_id, p_user_id);
  SELECT * INTO v_procedure
  FROM public.service_area_procedures
  WHERE id = v_draft.service_area_procedure_id
  FOR UPDATE;

  IF jsonb_typeof(v_draft.contract) <> 'object' THEN
    RAISE EXCEPTION 'Resident invocation contract must be a JSON object' USING ERRCODE = '22023';
  END IF;
  IF length(trim(COALESCE(v_draft.presentation->>'residentLabel',''))) = 0 THEN
    RAISE EXCEPTION 'Resident label is required' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(jsonb_array_length(v_draft.readiness_report->'errors'), 0) > 0 THEN
    RAISE EXCEPTION 'Resolve all blocking readiness errors before publishing' USING ERRCODE = '55000';
  END IF;

  v_facts := COALESCE(v_draft.contract#>'{interactionPlan,facts}', v_draft.contract->'requiredFacts', '[]'::jsonb);
  IF jsonb_typeof(v_facts) <> 'array' THEN
    RAISE EXCEPTION 'Contract facts must be an array' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_facts) fact
    WHERE length(trim(COALESCE(fact->>'key',''))) = 0
       OR (COALESCE((fact->>'residentAskable')::boolean, true)
           AND length(trim(COALESCE(fact->>'label',''))) = 0)
  ) THEN
    RAISE EXCEPTION 'Every resident-askable fact needs a semantic key and label' USING ERRCODE = '22023';
  END IF;

  v_contract := v_draft.contract || jsonb_build_object(
    '_authoring', jsonb_build_object(
      'compileRunId', v_draft.compile_run_id,
      'draftId', v_draft.id,
      'inputHash', v_draft.source_manifest->>'input_hash',
      'draftHash', v_draft.draft_hash,
      'sourceManifest', v_draft.source_manifest,
      'provenance', v_draft.provenance,
      'publishedBy', p_user_id,
      'publishedAt', now()
    )
  );
  v_checksum := encode(digest(convert_to(v_contract::text, 'UTF8'), 'sha256'), 'hex');

  UPDATE public.service_area_procedures
  SET resident_label = trim(v_draft.presentation->>'residentLabel'),
      resident_description = NULLIF(trim(COALESCE(v_draft.presentation->>'residentDescription','')), ''),
      discoverable = COALESCE((v_draft.presentation->>'discoverable')::boolean, true),
      featured = COALESCE((v_draft.presentation->>'featured')::boolean, false),
      supported_channels = COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(v_draft.presentation->'supportedChannels')),
        ARRAY['web']::text[]
      ),
      sort_order = COALESCE((v_draft.presentation->>'sortOrder')::integer, 100),
      intent_examples = COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(v_draft.presentation->'intentExamples')),
        '{}'::text[]
      ),
      exclusion_examples = COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(v_draft.presentation->'exclusionExamples')),
        '{}'::text[]
      ),
      updated_at = now()
  WHERE id = v_procedure.id;

  SELECT COALESCE(MAX(version), 0) + 1
  INTO v_next_version
  FROM public.procedure_invocation_contracts
  WHERE service_area_procedure_id = v_procedure.id;

  UPDATE public.procedure_invocation_contracts
  SET status = 'retired', updated_at = now()
  WHERE service_area_procedure_id = v_procedure.id
    AND status = 'published';

  INSERT INTO public.procedure_invocation_contracts(
    organization_id, service_area_procedure_id, version, status,
    contract, checksum, approved_by, approved_at, created_by
  ) VALUES (
    v_scope.organization_id, v_procedure.id, v_next_version, 'published',
    v_contract, v_checksum, p_user_id, now(), p_user_id
  ) RETURNING id INTO v_contract_id;

  UPDATE public.resident_experience_drafts
  SET status = 'published', published_at = now(), updated_by = p_user_id, updated_at = now()
  WHERE id = v_draft.id;

  RETURN jsonb_build_object(
    'contract_id', v_contract_id,
    'version', v_next_version,
    'checksum', v_checksum,
    'draft_id', v_draft.id
  );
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
  v_current_hash text;
  v_published_hash text;
BEGIN
  v_context := public.get_procedure_experience_context(p_procedure_id, p_user_id);
  v_current_hash := encode(digest(convert_to(jsonb_build_object(
    'policyPack', v_context->'policyPack',
    'decisionModel', v_context->'decisionModel',
    'analysisRun', v_context#>'{policyAnalysis,run}',
    'controls', v_context->'controls',
    'targetDecisions', v_context->'targetDecisions',
    'canvas', v_context#>'{procedure,canvas_data}',
    'caseTypes', v_context->'caseTypes'
  )::text, 'UTF8'), 'sha256'), 'hex');
  v_published_hash := v_context#>>'{currentContract,contract,_authoring,inputHash}';

  RETURN jsonb_build_object(
    'changed', v_published_hash IS NULL OR v_published_hash <> v_current_hash,
    'publishedInputHash', v_published_hash,
    'currentInputHash', v_current_hash,
    'hasPublishedContract', v_context->'currentContract' IS NOT NULL,
    'readiness', v_context->'readiness'
  );
END;
$$;

REVOKE ALL ON FUNCTION public._resident_experience_assert_member(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_procedure_policy_context(uuid,text,uuid,text[],text,text,numeric,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_procedure_experience_context(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.start_resident_experience_compile(uuid,text,boolean,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_resident_experience_compile(uuid,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_procedure_resident_experience_editor(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_resident_experience_draft(uuid,text,jsonb,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_procedure_resident_experience_v2(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_resident_experience_change_impact(uuid,text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.upsert_procedure_policy_context(uuid,text,uuid,text[],text,text,numeric,jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_procedure_experience_context(uuid,text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_resident_experience_compile(uuid,text,boolean,text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_resident_experience_compile(uuid,text,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_procedure_resident_experience_editor(uuid,text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_resident_experience_draft(uuid,text,jsonb,jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.publish_procedure_resident_experience_v2(uuid,text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_resident_experience_change_impact(uuid,text)
  TO anon, authenticated, service_role;

COMMENT ON TABLE public.resident_experience_drafts IS
  'Reviewable, evidence-backed Resident Experience drafts compiled from policy, procedure, case and connector context.';
COMMENT ON FUNCTION public.get_procedure_experience_context(uuid,text) IS
  'Returns all governed inputs needed to compile and explain a procedure Resident Experience.';
COMMENT ON FUNCTION public.publish_procedure_resident_experience_v2(uuid,text) IS
  'Atomically validates and publishes an immutable invocation contract from an approved Resident Experience draft.';
