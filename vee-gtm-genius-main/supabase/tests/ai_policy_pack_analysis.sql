BEGIN;

INSERT INTO public.organizations(id, name)
VALUES ('51000000-0000-0000-0000-000000000001', 'Blueprint test organisation');
INSERT INTO public.service_areas(id, organization_id, name)
VALUES ('51000000-0000-0000-0000-000000000002', '51000000-0000-0000-0000-000000000001', 'Generic regulated service');
INSERT INTO public.teams(id, organization_id)
VALUES ('51000000-0000-0000-0000-000000000003', '51000000-0000-0000-0000-000000000001');
INSERT INTO public.team_members(team_id, user_id)
VALUES ('51000000-0000-0000-0000-000000000003', 'test-user');

INSERT INTO public.policy_packs(
  id, organization_id, service_area_id, pack_key, name, description, status, owner_role
) VALUES (
  '51000000-0000-0000-0000-000000000004',
  '51000000-0000-0000-0000-000000000001',
  '51000000-0000-0000-0000-000000000002',
  'generic-service',
  'Generic service policy pack',
  'Domain-neutral policy pack',
  'draft',
  'Service owner'
);

INSERT INTO public.knowledge_documents(
  id, organization_id, service_area_id, document_key, title,
  document_type, authority_level, binding_status, checksum, indexing_status
) VALUES (
  '51000000-0000-0000-0000-000000000005',
  '51000000-0000-0000-0000-000000000001',
  '51000000-0000-0000-0000-000000000002',
  'source-one',
  'Source one',
  'local_policy',
  80,
  'binding',
  'checksum-one',
  'indexed'
);

INSERT INTO public.internal_knowledge_chunks(
  id, knowledge_document_id, chunk_index, content, title
) VALUES (
  '51000000-0000-0000-0000-000000000006',
  '51000000-0000-0000-0000-000000000005',
  0,
  'The service must verify the customer before a sensitive action.',
  'Identity controls'
);

INSERT INTO public.policy_pack_documents(
  policy_pack_id, knowledge_document_id, precedence, purpose
) VALUES (
  '51000000-0000-0000-0000-000000000004',
  '51000000-0000-0000-0000-000000000005',
  10,
  'authority'
);

DO $$
DECLARE
  v_run_id uuid;
  v_reused_id uuid;
  v_proposal_id uuid;
  v_control_id uuid;
  v_payload jsonb;
  v_control public.policy_pack_controls%ROWTYPE;
BEGIN
  v_run_id := public.start_policy_pack_analysis(
    '51000000-0000-0000-0000-000000000004',
    'test-user',
    false
  );

  IF v_run_id IS NULL THEN RAISE EXCEPTION 'Analysis run was not created'; END IF;

  -- Unchanged sources should reuse an existing queued/running/completed run.
  v_reused_id := public.start_policy_pack_analysis(
    '51000000-0000-0000-0000-000000000004',
    'test-user',
    false
  );
  IF v_reused_id <> v_run_id THEN RAISE EXCEPTION 'Unchanged source manifest did not reuse the run'; END IF;

  INSERT INTO public.policy_control_proposals(
    analysis_run_id, policy_pack_id, proposal_key,
    statement_type, statement, target_decisions,
    conditions, required_facts, result,
    severity, on_violation, source_refs, rationale,
    suggested_owner_role, confidence, confidence_rationale
  ) VALUES (
    v_run_id,
    '51000000-0000-0000-0000-000000000004',
    'verify-customer-before-sensitive-action',
    'must',
    'The service must verify the customer before a sensitive action.',
    ARRAY['identity.assurance'],
    '[{"fact":"identity.confidence","operator":"gte","value":0.8}]'::jsonb,
    ARRAY['identity.confidence','customer.reference'],
    '{"decision":"allow","assurance":"verified"}'::jsonb,
    'critical',
    'halt',
    '[{"documentId":"51000000-0000-0000-0000-000000000005","chunkId":"51000000-0000-0000-0000-000000000006","supportingText":"Verify identity before sensitive action."}]'::jsonb,
    'The source requires identity verification before the action.',
    'Service owner',
    0.950,
    'Direct obligation in a binding source.'
  ) RETURNING id INTO v_proposal_id;

  UPDATE public.policy_pack_analysis_runs
  SET status = 'completed', proposal_count = 1, completed_at = now()
  WHERE id = v_run_id;

  v_control_id := public.accept_policy_control_proposal(v_proposal_id, 'test-user', '{}'::jsonb);
  SELECT * INTO v_control FROM public.policy_pack_controls WHERE id = v_control_id;

  IF v_control.origin <> 'ai_proposed' OR v_control.status <> 'approved' THEN
    RAISE EXCEPTION 'Accepted proposal did not create an approved AI-proposed control';
  END IF;
  IF v_control.target_decisions <> ARRAY['identity.assurance'] THEN
    RAISE EXCEPTION 'Target decisions were not preserved: %', v_control.target_decisions;
  END IF;
  IF v_control.required_facts <> ARRAY['identity.confidence','customer.reference'] THEN
    RAISE EXCEPTION 'Required facts were not preserved: %', v_control.required_facts;
  END IF;
  IF v_control.conditions <> '[{"fact":"identity.confidence","operator":"gte","value":0.8}]'::jsonb THEN
    RAISE EXCEPTION 'Conditions were not preserved: %', v_control.conditions;
  END IF;
  IF v_control.result <> '{"decision":"allow","assurance":"verified"}'::jsonb THEN
    RAISE EXCEPTION 'Decision result was not preserved: %', v_control.result;
  END IF;

  -- Acceptance is idempotent for an already accepted proposal.
  IF public.accept_policy_control_proposal(v_proposal_id, 'test-user', '{}'::jsonb) <> v_control_id THEN
    RAISE EXCEPTION 'Accepted proposal was not idempotent';
  END IF;

  v_payload := public.get_policy_pack_analysis(
    '51000000-0000-0000-0000-000000000004',
    'test-user'
  );
  IF v_payload->'run'->>'status' <> 'completed'
     OR jsonb_array_length(v_payload->'proposals') <> 1 THEN
    RAISE EXCEPTION 'Analysis payload was incomplete: %', v_payload;
  END IF;

  BEGIN
    PERFORM public.get_policy_pack_analysis(
      '51000000-0000-0000-0000-000000000004',
      'intruder'
    );
    RAISE EXCEPTION 'Unauthorised user could read policy analysis';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END $$;

-- Indexed metadata without linked readable chunks must fail before a run is queued.
INSERT INTO public.policy_packs(
  id, organization_id, service_area_id, pack_key, name, status, owner_role
) VALUES (
  '52000000-0000-0000-0000-000000000004',
  '51000000-0000-0000-0000-000000000001',
  '51000000-0000-0000-0000-000000000002',
  'broken-index',
  'Broken index policy pack',
  'draft',
  'Service owner'
);
INSERT INTO public.knowledge_documents(
  id, organization_id, service_area_id, document_key, title,
  document_type, authority_level, binding_status, checksum, indexing_status
) VALUES (
  '52000000-0000-0000-0000-000000000005',
  '51000000-0000-0000-0000-000000000001',
  '51000000-0000-0000-0000-000000000002',
  'empty-source',
  'Source marked indexed without passages',
  'local_policy',
  80,
  'binding',
  'checksum-empty',
  'indexed'
);
INSERT INTO public.policy_pack_documents(policy_pack_id, knowledge_document_id, precedence, purpose)
VALUES (
  '52000000-0000-0000-0000-000000000004',
  '52000000-0000-0000-0000-000000000005',
  10,
  'authority'
);

DO $$
BEGIN
  BEGIN
    PERFORM public.start_policy_pack_analysis(
      '52000000-0000-0000-0000-000000000004',
      'test-user',
      false
    );
    RAISE EXCEPTION 'A source without readable passages incorrectly passed readiness';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN
    IF position('no readable linked passages' in SQLERRM) = 0 THEN
      RAISE;
    END IF;
  END;
END $$;

ROLLBACK;
