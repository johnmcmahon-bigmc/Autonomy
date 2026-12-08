-- Preserve generated structured fields when an accepted proposal has no explicit
-- reviewer override. ARRAY(SELECT ... FROM a missing JSON key) returns an empty
-- array rather than NULL, so COALESCE would otherwise erase required_facts.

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
  v_required_facts text[];
  v_refs jsonb;
  v_key text;
BEGIN
  SELECT * INTO v_proposal
  FROM public.policy_control_proposals
  WHERE id = p_proposal_id
  FOR UPDATE;

  IF v_proposal.id IS NULL THEN
    RAISE EXCEPTION 'Proposal not found' USING ERRCODE = '42704';
  END IF;

  SELECT * INTO v_pack
  FROM public.policy_packs
  WHERE id = v_proposal.policy_pack_id
  FOR UPDATE;

  PERFORM public._policy_pack_assert_member(v_pack.service_area_id, p_user_id);

  IF v_pack.status NOT IN ('draft','review') THEN
    RAISE EXCEPTION 'Controls cannot be accepted into a % policy pack', v_pack.status
      USING ERRCODE = '55000';
  END IF;

  IF v_proposal.review_status = 'accepted' AND v_proposal.accepted_control_id IS NOT NULL THEN
    RETURN v_proposal.accepted_control_id;
  END IF;

  IF v_proposal.review_status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending proposals can be accepted' USING ERRCODE = '55000';
  END IF;

  v_statement := COALESCE(NULLIF(trim(p_overrides->>'statement'), ''), v_proposal.statement);
  v_owner := COALESCE(
    NULLIF(trim(p_overrides->>'ownerRole'), ''),
    v_proposal.suggested_owner_role,
    v_pack.owner_role
  );
  v_rationale := COALESCE(NULLIF(trim(p_overrides->>'rationale'), ''), v_proposal.rationale);

  v_targets := CASE
    WHEN jsonb_typeof(p_overrides->'targetDecisions') = 'array'
      THEN ARRAY(SELECT jsonb_array_elements_text(p_overrides->'targetDecisions'))
    ELSE v_proposal.target_decisions
  END;

  v_required_facts := CASE
    WHEN jsonb_typeof(p_overrides->'requiredFacts') = 'array'
      THEN ARRAY(SELECT jsonb_array_elements_text(p_overrides->'requiredFacts'))
    ELSE v_proposal.required_facts
  END;

  v_refs := CASE
    WHEN jsonb_typeof(p_overrides->'sourceRefs') = 'array'
      THEN p_overrides->'sourceRefs'
    ELSE COALESCE(v_proposal.source_refs, '[]'::jsonb)
  END;

  IF cardinality(v_targets) = 0 THEN
    RAISE EXCEPTION 'The proposal needs at least one target decision' USING ERRCODE = '22023';
  END IF;
  IF length(trim(COALESCE(v_owner, ''))) = 0 THEN
    RAISE EXCEPTION 'Assign an accountable owner before accepting' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(COALESCE(v_refs, '[]'::jsonb)) = 0
     AND length(trim(COALESCE(v_rationale, ''))) = 0 THEN
    RAISE EXCEPTION 'The proposal needs source provenance or a governance rationale'
      USING ERRCODE = '22023';
  END IF;

  v_key := 'ai-' || regexp_replace(v_proposal.proposal_key, '[^a-zA-Z0-9_-]+', '-', 'g');
  IF EXISTS (
    SELECT 1
    FROM public.policy_pack_controls
    WHERE policy_pack_id = v_pack.id
      AND control_key = v_key
  ) THEN
    v_key := v_key || '-' || substr(v_proposal.id::text, 1, 8);
  END IF;

  INSERT INTO public.policy_pack_controls(
    policy_pack_id, control_key, statement_type, statement,
    target_decisions, conditions, required_facts, result,
    severity, on_violation, source_refs, rationale, owner_role,
    status, origin, approved_by, approved_at, created_by
  ) VALUES (
    v_pack.id,
    v_key,
    COALESCE(NULLIF(p_overrides->>'statementType',''), v_proposal.statement_type),
    v_statement,
    v_targets,
    CASE WHEN p_overrides ? 'conditions' THEN COALESCE(p_overrides->'conditions', '[]'::jsonb) ELSE v_proposal.conditions END,
    v_required_facts,
    CASE WHEN p_overrides ? 'result' THEN COALESCE(p_overrides->'result', '{}'::jsonb) ELSE v_proposal.result END,
    COALESCE(NULLIF(p_overrides->>'severity',''), v_proposal.severity),
    COALESCE(NULLIF(p_overrides->>'onViolation',''), v_proposal.on_violation),
    v_refs,
    v_rationale,
    v_owner,
    'approved',
    'ai_proposed',
    p_user_id,
    now(),
    p_user_id
  ) RETURNING id INTO v_control_id;

  UPDATE public.policy_control_proposals
  SET review_status = 'accepted',
      reviewed_by = p_user_id,
      reviewed_at = now(),
      accepted_control_id = v_control_id
  WHERE id = v_proposal.id;

  RETURN v_control_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_policy_control_proposal(uuid, text, jsonb)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
