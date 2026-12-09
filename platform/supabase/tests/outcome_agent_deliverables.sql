-- Regression tests for the Outcome Agent deliverables and telemetry migration.
--
-- These exist because the runtime cannot start at all if any of this is wrong:
-- the loop's first action insert uses a new action type, its slice handover uses
-- a new run status, and its artefacts have nowhere to go without the new table.
-- Every assertion raises, so a regression fails the job rather than printing a
-- warning nobody reads.

\set ON_ERROR_STOP on

CREATE OR REPLACE FUNCTION public.assert(condition boolean, description text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF condition IS NOT TRUE THEN
    RAISE EXCEPTION 'FAILED: %', description;
  END IF;
  RAISE NOTICE 'ok: %', description;
END $$;

INSERT INTO public.organizations (id) VALUES ('11111111-1111-1111-1111-111111111111');
INSERT INTO public.star_executions (id) VALUES ('22222222-2222-2222-2222-222222222222');
INSERT INTO public.agent_contracts (id) VALUES ('33333333-3333-3333-3333-333333333333');

-- ── The slice handover state ─────────────────────────────────────────────────
-- A run that exhausts its wall-clock slice with budget remaining is parked as
-- 'continuing' and re-invoked. Without this value the runtime cannot hand over.
INSERT INTO public.agent_runs (
  organization_id, star_execution_id, parent_node_id, agent_contract_id,
  agent_contract_version, objective, resolved_objective, scope_snapshot,
  capability_snapshot, model_profile, status
) VALUES (
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
  'agent-1', '33333333-3333-3333-3333-333333333333', 1,
  'Investigate {{sub-1.reference}} and draft a Stage 1 response',
  'Investigate CMP-4417 and draft a Stage 1 response',
  '{}'::jsonb, '[]'::jsonb, 'balanced', 'continuing'
);
SELECT public.assert(
  (SELECT status = 'continuing' FROM public.agent_runs WHERE parent_node_id = 'agent-1'),
  'a run can be parked as continuing between slices');

SELECT public.assert(
  (SELECT resolved_objective <> objective FROM public.agent_runs WHERE parent_node_id = 'agent-1'),
  'the interpolated objective is stored separately from the authored one');

-- ── Run telemetry the XFlow header totals ────────────────────────────────────
UPDATE public.agent_runs SET
  prompt_tokens = 1200, completion_tokens = 430, model_calls = 5,
  systems_accessed = ARRAY['MRI Housing', 'Classify complaint'],
  records_read = 11, deliverable_count = 3, next_sequence = 8, slice_count = 2,
  capability_drift = '[{"capabilityId":"cap-x","reason":"suspended after publication"}]'::jsonb
WHERE parent_node_id = 'agent-1';

SELECT public.assert(
  (SELECT prompt_tokens = 1200 AND completion_tokens = 430 AND model_calls = 5
          AND records_read = 11 AND slice_count = 2
          AND array_length(systems_accessed, 1) = 2
          AND jsonb_array_length(capability_drift) = 1
   FROM public.agent_runs WHERE parent_node_id = 'agent-1'),
  'every run telemetry column the header reads is writable');

-- ── New action types ─────────────────────────────────────────────────────────
INSERT INTO public.agent_actions (
  organization_id, agent_run_id, sequence_number, action_type, status,
  authority, permission_decision, control_decisions, observation
)
SELECT '11111111-1111-1111-1111-111111111111', id, 1, 'deliverable', 'completed',
  'propose',
  '{"outcome":"requires_approval","reason":"resident_communications requires a person to approve"}'::jsonb,
  '[{"controlId":"decision.resident_communications","outcome":"allowed_pending_approval"}]'::jsonb,
  '{"summary":"Drafted Draft Stage 1 response — awaiting human approval"}'::jsonb
FROM public.agent_runs WHERE parent_node_id = 'agent-1';

INSERT INTO public.agent_actions (organization_id, agent_run_id, sequence_number, action_type, status)
SELECT '11111111-1111-1111-1111-111111111111', id, 2, 'control_evaluation', 'completed'
FROM public.agent_runs WHERE parent_node_id = 'agent-1';

SELECT public.assert(
  (SELECT count(*) = 2 FROM public.agent_actions
   WHERE action_type IN ('deliverable', 'control_evaluation')),
  'deliverable and control_evaluation actions are accepted');

-- Widening must not have narrowed: the original action types still insert.
INSERT INTO public.agent_actions (organization_id, agent_run_id, sequence_number, action_type, status)
SELECT '11111111-1111-1111-1111-111111111111', id, 3, 'capability_call', 'completed'
FROM public.agent_runs WHERE parent_node_id = 'agent-1';
SELECT public.assert(
  (SELECT count(*) = 1 FROM public.agent_actions WHERE action_type = 'capability_call'),
  'pre-existing action types still insert after the widening');

SELECT public.assert(
  (SELECT permission_decision->>'outcome' = 'requires_approval'
          AND jsonb_array_length(control_decisions) = 1
   FROM public.agent_actions WHERE sequence_number = 1),
  'the permission and control decisions are persisted on the action');

-- ── Exactly one CHECK guards each widened column ─────────────────────────────
-- Dropping by guessed constraint name would leave the original in place and the
-- new values would still be rejected at runtime, so count what actually guards.
SELECT public.assert(
  (SELECT count(*) = 1 FROM pg_constraint c
   JOIN pg_class t ON t.oid = c.conrelid
   JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY (c.conkey)
   WHERE t.relname = 'agent_runs' AND c.contype = 'c' AND a.attname = 'status'),
  'exactly one CHECK guards agent_runs.status');

SELECT public.assert(
  (SELECT count(*) = 1 FROM pg_constraint c
   JOIN pg_class t ON t.oid = c.conrelid
   JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY (c.conkey)
   WHERE t.relname = 'agent_actions' AND c.contype = 'c' AND a.attname = 'action_type'),
  'exactly one CHECK guards agent_actions.action_type');

-- ── Artefacts ────────────────────────────────────────────────────────────────
INSERT INTO public.agent_run_deliverables (
  organization_id, agent_run_id, action_id, deliverable_key, label, format,
  content, evidence_action_ids, status, sensitivity
)
SELECT '11111111-1111-1111-1111-111111111111', r.id, a.id,
  'stage_1_response', 'Draft Stage 1 response', 'markdown',
  '{"title":"Your complaint about damp","body":"We have investigated…","evidence":["a1"]}'::jsonb,
  ARRAY[a.id], 'proposed', 'personal'
FROM public.agent_runs r
JOIN public.agent_actions a ON a.agent_run_id = r.id AND a.sequence_number = 1
WHERE r.parent_node_id = 'agent-1';

SELECT public.assert(
  (SELECT status = 'proposed' AND sensitivity = 'personal' AND revision = 1
          AND array_length(evidence_action_ids, 1) = 1
          AND content->>'body' IS NOT NULL
   FROM public.agent_run_deliverables WHERE deliverable_key = 'stage_1_response'),
  'an artefact is stored as a proposal with its evidence and sensitivity');

-- A timeline and a determination round-trip through the same table.
INSERT INTO public.agent_run_deliverables (organization_id, agent_run_id, deliverable_key, label, format, content)
SELECT '11111111-1111-1111-1111-111111111111', id, 'timeline', 'Timeline of events', 'timeline',
  '{"summary":"Reported March","events":[{"date":"2026-03-04","description":"Damp reported"}],"gaps":["No inspection record"]}'::jsonb
FROM public.agent_runs WHERE parent_node_id = 'agent-1';
INSERT INTO public.agent_run_deliverables (organization_id, agent_run_id, deliverable_key, label, format, content)
SELECT '11111111-1111-1111-1111-111111111111', id, 'determination', 'Investigation finding', 'determination',
  '{"determination":"upheld","reasoning":"Repair was not completed within policy","evidence":["a1"]}'::jsonb
FROM public.agent_runs WHERE parent_node_id = 'agent-1';

SELECT public.assert(
  (SELECT count(*) = 3 FROM public.agent_run_deliverables),
  'the three complaint-investigation artefacts all persist');

-- ── Approval request the runtime raises ──────────────────────────────────────
INSERT INTO public.agent_approvals (
  organization_id, agent_run_id, action_id, requested_authority,
  proposed_action, evidence_snapshot, control_snapshot, review_criteria, requested_by
)
SELECT '11111111-1111-1111-1111-111111111111', r.id, a.id, 'approval_required',
  '{"kind":"deliverable","deliverableKey":"stage_1_response"}'::jsonb,
  '[{"actionId":"a1","summary":"MRI Housing · 6 records"}]'::jsonb,
  a.control_decisions,
  'Check Draft Stage 1 response against the evidence before it is used or sent.',
  'user_test'
FROM public.agent_runs r
JOIN public.agent_actions a ON a.agent_run_id = r.id AND a.sequence_number = 1
WHERE r.parent_node_id = 'agent-1';

SELECT public.assert(
  (SELECT status = 'pending' AND requested_authority = 'approval_required'
   FROM public.agent_approvals),
  'a drafted artefact can raise a pending approval request');

-- A run spanning several slices rebuilds its state from the ledger, so an
-- approval raised in an earlier slice has to be discoverable by exactly this
-- query. Without it a run that drafted in slice one and completed in slice two
-- would finish as completed and let the Procedure send an unapproved draft.
SELECT public.assert(
  (SELECT count(*) = 1
   FROM public.agent_approvals a
   JOIN public.agent_runs r ON r.id = a.agent_run_id
   WHERE r.parent_node_id = 'agent-1'
     AND a.status = 'pending'
     AND a.proposed_action->>'deliverableKey' = 'stage_1_response'),
  'a pending approval is recoverable from the ledger across a slice boundary');

-- ── The guards guard ─────────────────────────────────────────────────────────
DO $$
BEGIN
  BEGIN
    UPDATE public.agent_runs SET status = 'not_a_status' WHERE parent_node_id = 'agent-1';
    RAISE EXCEPTION 'FAILED: an invalid run status was accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'ok: an invalid run status is still rejected';
  END;

  BEGIN
    INSERT INTO public.agent_actions (organization_id, agent_run_id, sequence_number, action_type, status)
    SELECT '11111111-1111-1111-1111-111111111111', id, 99, 'not_an_action', 'completed'
    FROM public.agent_runs WHERE parent_node_id = 'agent-1';
    RAISE EXCEPTION 'FAILED: an invalid action type was accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'ok: an invalid action type is still rejected';
  END;

  BEGIN
    INSERT INTO public.agent_run_deliverables (organization_id, agent_run_id, deliverable_key, label, format, content)
    SELECT '11111111-1111-1111-1111-111111111111', id, 'x', 'X', 'not_a_format', '{}'::jsonb
    FROM public.agent_runs WHERE parent_node_id = 'agent-1';
    RAISE EXCEPTION 'FAILED: an invalid artefact format was accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'ok: an invalid artefact format is rejected';
  END;

  -- A redraft has to be a new revision, so history is never overwritten.
  BEGIN
    INSERT INTO public.agent_run_deliverables (organization_id, agent_run_id, deliverable_key, label, format, content, revision)
    SELECT '11111111-1111-1111-1111-111111111111', id, 'timeline', 'Timeline of events', 'timeline', '{}'::jsonb, 1
    FROM public.agent_runs WHERE parent_node_id = 'agent-1';
    RAISE EXCEPTION 'FAILED: a duplicate artefact revision was accepted';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'ok: a duplicate artefact revision is rejected';
  END;
END $$;

-- A redraft at revision 2 is allowed.
INSERT INTO public.agent_run_deliverables (organization_id, agent_run_id, deliverable_key, label, format, content, revision)
SELECT '11111111-1111-1111-1111-111111111111', id, 'timeline', 'Timeline of events', 'timeline',
  '{"summary":"Revised"}'::jsonb, 2
FROM public.agent_runs WHERE parent_node_id = 'agent-1';
SELECT public.assert(
  (SELECT count(*) = 2 FROM public.agent_run_deliverables WHERE deliverable_key = 'timeline'),
  'a redraft is stored as a new revision alongside the original');

-- ── Row-level security and live streaming ────────────────────────────────────
SELECT public.assert(
  (SELECT relrowsecurity FROM pg_class WHERE relname = 'agent_run_deliverables'),
  'row-level security is enabled on agent_run_deliverables');

SELECT public.assert(
  (SELECT count(*) = 2 FROM pg_policies WHERE tablename = 'agent_run_deliverables'),
  'agent_run_deliverables has a member read policy and a service write policy');

-- Realtime UPDATE payloads arrive without the changed columns unless the table
-- replicates full rows, which is what the live XFlow header depends on.
SELECT public.assert(
  (SELECT count(*) = 2 FROM pg_class
   WHERE relname IN ('agent_runs', 'agent_actions') AND relreplident = 'f'),
  'agent_runs and agent_actions replicate full rows for realtime');

-- Cascading a run must take its artefacts with it.
DELETE FROM public.agent_runs WHERE parent_node_id = 'agent-1';
SELECT public.assert(
  (SELECT count(*) = 0 FROM public.agent_run_deliverables),
  'deleting a run removes its artefacts');

DROP FUNCTION public.assert(boolean, text);
