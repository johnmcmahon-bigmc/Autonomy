-- AI-assisted service blueprint and policy-control authoring.
--
-- Governed documents are analysed before publication. The model proposes
-- controls, resident facts/questions and connector capabilities, but only a
-- human acceptance action creates an approved executable control. Publication
-- remains deterministic and versioned.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  ALTER TABLE public.policy_pack_controls
    DROP CONSTRAINT IF EXISTS policy_pack_controls_origin_check;
  ALTER TABLE public.policy_pack_controls
    ADD CONSTRAINT policy_pack_controls_origin_check
    CHECK (origin IN ('human_authored','ai_proposed','compiler_amendment','legacy_migration'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.policy_pack_analysis_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_area_id uuid NOT NULL REFERENCES public.service_areas(id) ON DELETE CASCADE,
  policy_pack_id uuid NOT NULL REFERENCES public.policy_packs(id) ON DELETE CASCADE,
  source_manifest_hash text NOT NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','completed','failed','superseded')),
  model text,
  prompt_version text NOT NULL DEFAULT 'service-blueprint-v1',
  progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  blueprint jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_count integer NOT NULL DEFAULT 0,
  proposal_count integer NOT NULL DEFAULT 0,
  conflict_count integer NOT NULL DEFAULT 0,
  error_message text,
  created_by text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_policy_pack_analysis_pack
  ON public.policy_pack_analysis_runs(policy_pack_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_policy_pack_analysis_status
  ON public.policy_pack_analysis_runs(status);

CREATE TABLE IF NOT EXISTS public.policy_control_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_run_id uuid NOT NULL REFERENCES public.policy_pack_analysis_runs(id) ON DELETE CASCADE,
  policy_pack_id uuid NOT NULL REFERENCES public.policy_packs(id) ON DELETE CASCADE,
  proposal_key text NOT NULL,
  statement_type text NOT NULL CHECK (statement_type IN ('must','must_not','requires_review')),
  statement text NOT NULL,
  target_decisions text[] NOT NULL DEFAULT '{}',
  conditions jsonb NOT NULL DEFAULT '[]'::jsonb,
  required_facts text[] NOT NULL DEFAULT '{}',
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  severity text NOT NULL DEFAULT 'blocking'
    CHECK (severity IN ('advisory','blocking','critical')),
  on_violation text NOT NULL DEFAULT 'human_review'
    CHECK (on_violation IN ('halt','human_review','redact_and_continue')),
  source_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  rationale text,
  suggested_owner_role text,
  confidence numeric(4,3) NOT NULL DEFAULT 0.500 CHECK (confidence BETWEEN 0 AND 1),
  confidence_rationale text,
  duplicate_of_proposal_id uuid REFERENCES public.policy_control_proposals(id) ON DELETE SET NULL,
  conflicts jsonb NOT NULL DEFAULT '[]'::jsonb,
  review_status text NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending','accepted','rejected','merged','superseded')),
  reviewed_by text,
  reviewed_at timestamptz,
  accepted_control_id uuid REFERENCES public.policy_pack_controls(id) ON DELETE SET NULL,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (analysis_run_id, proposal_key)
);

CREATE INDEX IF NOT EXISTS idx_policy_control_proposals_pack
  ON public.policy_control_proposals(policy_pack_id, review_status, confidence DESC);
CREATE INDEX IF NOT EXISTS idx_policy_control_proposals_run
  ON public.policy_control_proposals(analysis_run_id);

ALTER TABLE public.policy_pack_analysis_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policy_control_proposals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS policy_pack_analysis_service_bypass ON public.policy_pack_analysis_runs;
CREATE POLICY policy_pack_analysis_service_bypass ON public.policy_pack_analysis_runs
  FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS policy_control_proposals_service_bypass ON public.policy_control_proposals;
CREATE POLICY policy_control_proposals_service_bypass ON public.policy_control_proposals
  FOR ALL TO service_role USING (true) WITH CHECK (true);

GRANT ALL ON public.policy_pack_analysis_runs TO service_role;
GRANT ALL ON public.policy_control_proposals TO service_role;

DROP TRIGGER IF EXISTS set_policy_pack_analysis_runs_updated_at ON public.policy_pack_analysis_runs;
CREATE TRIGGER set_policy_pack_analysis_runs_updated_at
  BEFORE UPDATE ON public.policy_pack_analysis_runs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS set_policy_control_proposals_updated_at ON public.policy_control_proposals;
CREATE TRIGGER set_policy_control_proposals_updated_at
  BEFORE UPDATE ON public.policy_control_proposals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.start_policy_pack_analysis(
  p_policy_pack_id uuid,
  p_user_id text,
  p_force boolean DEFAULT false
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_pack public.policy_packs%ROWTYPE;
  v_hash text;
  v_source_count integer;
  v_existing uuid;
  v_run_id uuid;
BEGIN
  SELECT * INTO v_pack
  FROM public.policy_packs
  WHERE id = p_policy_pack_id;

  IF v_pack.id IS NULL THEN
    RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704';
  END IF;

  PERFORM public._policy_pack_assert_member(v_pack.service_area_id, p_user_id);

  IF v_pack.status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Create a new draft version before analysing a % pack', v_pack.status
      USING ERRCODE = '55000';
  END IF;

  SELECT count(*)::integer,
         encode(digest(convert_to(COALESCE(string_agg(
           concat_ws('|', kd.id::text, COALESCE(kd.checksum, ''), kd.updated_at::text,
                     ppd.precedence::text, ppd.purpose),
           '||' ORDER BY ppd.precedence, kd.id
         ), ''), 'UTF8'), 'sha256'), 'hex')
  INTO v_source_count, v_hash
  FROM public.policy_pack_documents ppd
  JOIN public.knowledge_documents kd ON kd.id = ppd.knowledge_document_id
  WHERE ppd.policy_pack_id = p_policy_pack_id
    AND kd.indexing_status = 'indexed';

  IF v_source_count = 0 THEN
    RAISE EXCEPTION 'Add at least one indexed governed source before analysing'
      USING ERRCODE = '55000';
  END IF;

  IF NOT p_force THEN
    SELECT id INTO v_existing
    FROM public.policy_pack_analysis_runs
    WHERE policy_pack_id = p_policy_pack_id
      AND source_manifest_hash = v_hash
      AND status IN ('queued','running','completed')
    ORDER BY created_at DESC
    LIMIT 1;
    IF v_existing IS NOT NULL THEN RETURN v_existing; END IF;
  END IF;

  UPDATE public.policy_pack_analysis_runs
  SET status = 'superseded'
  WHERE policy_pack_id = p_policy_pack_id
    AND status IN ('queued','running');

  INSERT INTO public.policy_pack_analysis_runs(
    organization_id, service_area_id, policy_pack_id,
    source_manifest_hash, source_count, created_by,
    progress
  ) VALUES (
    v_pack.organization_id, v_pack.service_area_id, v_pack.id,
    v_hash, v_source_count, p_user_id,
    jsonb_build_object('stage', 'queued', 'completedSources', 0, 'totalSources', v_source_count)
  ) RETURNING id INTO v_run_id;

  RETURN v_run_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_policy_pack_analysis(
  p_policy_pack_id uuid,
  p_user_id text
) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_area uuid;
  v_run public.policy_pack_analysis_runs%ROWTYPE;
  v_proposals jsonb;
BEGIN
  SELECT service_area_id INTO v_area FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);

  SELECT * INTO v_run
  FROM public.policy_pack_analysis_runs
  WHERE policy_pack_id = p_policy_pack_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_run.id IS NULL THEN RETURN NULL; END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(p) ORDER BY p.confidence DESC, p.created_at), '[]'::jsonb)
  INTO v_proposals
  FROM public.policy_control_proposals p
  WHERE p.analysis_run_id = v_run.id;

  RETURN jsonb_build_object(
    'run', to_jsonb(v_run),
    'proposals', v_proposals
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_policy_control_proposal(
  p_proposal_id uuid,
  p_user_id text,
  p_overrides jsonb DEFAULT '{}'::jsonb
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_proposal public.policy_control_proposals%ROWTYPE;
  v_pack public.policy_packs%ROWTYPE;
  v_control_id uuid;
  v_statement text;
  v_owner text;
  v_rationale text;
  v_targets text[];
  v_refs jsonb;
  v_key text;
BEGIN
  SELECT * INTO v_proposal
  FROM public.policy_control_proposals
  WHERE id = p_proposal_id
  FOR UPDATE;

  IF v_proposal.id IS NULL THEN RAISE EXCEPTION 'Proposal not found' USING ERRCODE = '42704'; END IF;
  SELECT * INTO v_pack FROM public.policy_packs WHERE id = v_proposal.policy_pack_id FOR UPDATE;
  PERFORM public._policy_pack_assert_member(v_pack.service_area_id, p_user_id);

  IF v_pack.status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Controls cannot be accepted into a % policy pack', v_pack.status USING ERRCODE = '55000';
  END IF;
  IF v_proposal.review_status = 'accepted' AND v_proposal.accepted_control_id IS NOT NULL THEN
    RETURN v_proposal.accepted_control_id;
  END IF;
  IF v_proposal.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending proposals can be accepted' USING ERRCODE = '55000';
  END IF;

  v_statement := COALESCE(NULLIF(trim(p_overrides->>'statement'), ''), v_proposal.statement);
  v_owner := COALESCE(NULLIF(trim(p_overrides->>'ownerRole'), ''), v_proposal.suggested_owner_role, v_pack.owner_role);
  v_rationale := COALESCE(NULLIF(trim(p_overrides->>'rationale'), ''), v_proposal.rationale);
  v_targets := CASE
    WHEN jsonb_typeof(p_overrides->'targetDecisions') = 'array'
      THEN ARRAY(SELECT jsonb_array_elements_text(p_overrides->'targetDecisions'))
    ELSE v_proposal.target_decisions
  END;
  v_refs := COALESCE(p_overrides->'sourceRefs', v_proposal.source_refs, '[]'::jsonb);

  IF cardinality(v_targets) = 0 THEN RAISE EXCEPTION 'The proposal needs at least one target decision' USING ERRCODE = '22023'; END IF;
  IF length(trim(COALESCE(v_owner, ''))) = 0 THEN RAISE EXCEPTION 'Assign an accountable owner before accepting' USING ERRCODE = '22023'; END IF;
  IF jsonb_array_length(COALESCE(v_refs, '[]'::jsonb)) = 0 AND length(trim(COALESCE(v_rationale, ''))) = 0 THEN
    RAISE EXCEPTION 'The proposal needs source provenance or a governance rationale' USING ERRCODE = '22023';
  END IF;

  v_key := 'ai-' || regexp_replace(v_proposal.proposal_key, '[^a-zA-Z0-9_-]+', '-', 'g');
  IF EXISTS (SELECT 1 FROM public.policy_pack_controls WHERE policy_pack_id = v_pack.id AND control_key = v_key) THEN
    v_key := v_key || '-' || substr(v_proposal.id::text, 1, 8);
  END IF;

  INSERT INTO public.policy_pack_controls(
    policy_pack_id, control_key, statement_type, statement,
    target_decisions, conditions, required_facts, result,
    severity, on_violation, source_refs, rationale, owner_role,
    status, origin, approved_by, approved_at, created_by
  ) VALUES (
    v_pack.id, v_key,
    COALESCE(NULLIF(p_overrides->>'statementType',''), v_proposal.statement_type),
    v_statement, v_targets,
    COALESCE(p_overrides->'conditions', v_proposal.conditions),
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_overrides->'requiredFacts')), v_proposal.required_facts),
    COALESCE(p_overrides->'result', v_proposal.result),
    COALESCE(NULLIF(p_overrides->>'severity',''), v_proposal.severity),
    COALESCE(NULLIF(p_overrides->>'onViolation',''), v_proposal.on_violation),
    v_refs, v_rationale, v_owner,
    'approved', 'ai_proposed', p_user_id, now(), p_user_id
  ) RETURNING id INTO v_control_id;

  UPDATE public.policy_control_proposals
  SET review_status = 'accepted', reviewed_by = p_user_id, reviewed_at = now(),
      accepted_control_id = v_control_id
  WHERE id = v_proposal.id;

  RETURN v_control_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_recommended_policy_controls(
  p_policy_pack_id uuid,
  p_user_id text,
  p_min_confidence numeric DEFAULT 0.800
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_area uuid;
  v_proposal record;
  v_count integer := 0;
BEGIN
  SELECT service_area_id INTO v_area FROM public.policy_packs WHERE id = p_policy_pack_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Policy pack not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);

  FOR v_proposal IN
    SELECT p.id
    FROM public.policy_control_proposals p
    JOIN public.policy_pack_analysis_runs r ON r.id = p.analysis_run_id
    WHERE p.policy_pack_id = p_policy_pack_id
      AND r.status = 'completed'
      AND p.review_status = 'pending'
      AND p.confidence >= p_min_confidence
      AND p.duplicate_of_proposal_id IS NULL
      AND jsonb_array_length(COALESCE(p.conflicts, '[]'::jsonb)) = 0
      AND cardinality(p.target_decisions) > 0
      AND length(trim(COALESCE(p.suggested_owner_role, ''))) > 0
      AND (jsonb_array_length(COALESCE(p.source_refs, '[]'::jsonb)) > 0
           OR length(trim(COALESCE(p.rationale, ''))) > 0)
    ORDER BY p.confidence DESC
  LOOP
    PERFORM public.accept_policy_control_proposal(v_proposal.id, p_user_id, '{}'::jsonb);
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_policy_control_proposal(
  p_proposal_id uuid,
  p_user_id text,
  p_reason text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_area uuid;
BEGIN
  SELECT pp.service_area_id INTO v_area
  FROM public.policy_control_proposals p
  JOIN public.policy_packs pp ON pp.id = p.policy_pack_id
  WHERE p.id = p_proposal_id;
  IF v_area IS NULL THEN RAISE EXCEPTION 'Proposal not found' USING ERRCODE = '42704'; END IF;
  PERFORM public._policy_pack_assert_member(v_area, p_user_id);

  UPDATE public.policy_control_proposals
  SET review_status = 'rejected', reviewed_by = p_user_id, reviewed_at = now(),
      rejection_reason = NULLIF(trim(COALESCE(p_reason, '')), '')
  WHERE id = p_proposal_id AND review_status = 'pending';
END;
$$;

GRANT EXECUTE ON FUNCTION public.start_policy_pack_analysis(uuid, text, boolean)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_policy_pack_analysis(uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.accept_policy_control_proposal(uuid, text, jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.accept_recommended_policy_controls(uuid, text, numeric)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reject_policy_control_proposal(uuid, text, text)
  TO anon, authenticated, service_role;

COMMENT ON TABLE public.policy_pack_analysis_runs IS
  'Auditable AI analysis runs that propose a generic service blueprint from governed policy-pack sources.';
COMMENT ON TABLE public.policy_control_proposals IS
  'Source-linked AI proposals that remain outside the executable policy boundary until a human accepts them.';

NOTIFY pgrst, 'reload schema';
