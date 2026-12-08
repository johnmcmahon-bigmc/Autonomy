-- PRD 03: first-party Autonomy Cases connector command surface.
-- Depends on 20260724100000_autonomy_case_management_core.sql.

CREATE OR REPLACE FUNCTION public.assign_service_case(
  p_case_id uuid,
  p_assigned_team_id uuid,
  p_assigned_user_id text,
  p_expected_version bigint,
  p_actor_type text,
  p_actor_id text,
  p_reason text DEFAULT NULL,
  p_execution_id uuid DEFAULT NULL,
  p_node_id text DEFAULT NULL
)
RETURNS public.service_cases
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_case public.service_cases;
  v_previous jsonb;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id = p_case_id FOR UPDATE;
  IF v_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
  IF p_actor_type = 'user' AND NOT public.is_current_user_org_member(v_case.organization_id) THEN
    RAISE EXCEPTION 'Not authorised for organisation';
  END IF;
  IF v_case.record_version <> p_expected_version THEN
    RAISE EXCEPTION 'Case version conflict: expected %, current %', p_expected_version, v_case.record_version;
  END IF;

  v_previous := jsonb_build_object('teamId', v_case.owning_team_id, 'userId', v_case.assigned_user_id);
  UPDATE public.service_cases
  SET owning_team_id = p_assigned_team_id,
      assigned_user_id = p_assigned_user_id,
      record_version = record_version + 1,
      updated_at = now()
  WHERE id = p_case_id
  RETURNING * INTO v_case;

  INSERT INTO public.case_events(
    organization_id, case_id, event_type, actor_type, actor_id, source,
    execution_id, node_id, reason, previous_value, new_value
  ) VALUES (
    v_case.organization_id, v_case.id, 'case.assigned', p_actor_type, p_actor_id,
    'AssignCase', p_execution_id, p_node_id, p_reason, v_previous,
    jsonb_build_object('teamId', v_case.owning_team_id, 'userId', v_case.assigned_user_id)
  );
  RETURN v_case;
END;
$$;

CREATE OR REPLACE FUNCTION public.attach_service_case_evidence(
  p_case_id uuid,
  p_evidence_id text,
  p_evidence_kind text,
  p_source text,
  p_classification text,
  p_purpose text,
  p_actor_type text,
  p_actor_id text,
  p_execution_id uuid DEFAULT NULL,
  p_node_id text DEFAULT NULL
)
RETURNS public.case_evidence_links
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_case public.service_cases;
  v_link public.case_evidence_links;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id = p_case_id;
  IF v_case.id IS NULL THEN RAISE EXCEPTION 'Case not found'; END IF;
  IF p_actor_type = 'user' AND NOT public.is_current_user_org_member(v_case.organization_id) THEN
    RAISE EXCEPTION 'Not authorised for organisation';
  END IF;

  INSERT INTO public.case_evidence_links(
    case_id, evidence_id, evidence_kind, source, classification, purpose,
    execution_id, node_id, created_by_actor_type, created_by_actor_id
  ) VALUES (
    p_case_id, p_evidence_id, p_evidence_kind, coalesce(p_source, 'upload'),
    coalesce(p_classification, 'operational'), p_purpose, p_execution_id,
    p_node_id, p_actor_type, p_actor_id
  )
  ON CONFLICT (case_id, evidence_id) DO UPDATE
  SET purpose = EXCLUDED.purpose,
      classification = EXCLUDED.classification
  RETURNING * INTO v_link;

  INSERT INTO public.case_events(
    organization_id, case_id, event_type, actor_type, actor_id, source,
    execution_id, node_id, new_value
  ) VALUES (
    v_case.organization_id, p_case_id, 'case.evidence.attached', p_actor_type,
    p_actor_id, 'AttachEvidence', p_execution_id, p_node_id,
    jsonb_build_object('evidenceId', p_evidence_id, 'kind', p_evidence_kind)
  );
  RETURN v_link;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_case_human_task(
  p_organization_id uuid,
  p_case_id uuid,
  p_execution_id uuid,
  p_node_execution_id uuid,
  p_node_id text,
  p_title text,
  p_description text,
  p_decision_contract jsonb,
  p_evidence_context jsonb,
  p_policy_context jsonb,
  p_assigned_team_id uuid DEFAULT NULL,
  p_assigned_user_id text DEFAULT NULL,
  p_due_at timestamptz DEFAULT NULL,
  p_escalation_at timestamptz DEFAULT NULL,
  p_actor_type text DEFAULT 'agent',
  p_actor_id text DEFAULT NULL
)
RETURNS public.case_tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task public.case_tasks;
BEGIN
  IF p_case_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.service_cases
    WHERE id = p_case_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Case is not in the supplied organisation';
  END IF;

  INSERT INTO public.case_tasks(
    organization_id, case_id, execution_id, node_execution_id, node_id,
    task_type, title, description, status, assigned_team_id, assigned_user_id,
    decision_contract, evidence_context, policy_context, due_at, escalation_at,
    created_by_actor_type, created_by_actor_id
  ) VALUES (
    p_organization_id, p_case_id, p_execution_id, p_node_execution_id, p_node_id,
    'human_review', p_title, coalesce(p_description, ''),
    CASE WHEN p_assigned_user_id IS NOT NULL OR p_assigned_team_id IS NOT NULL THEN 'assigned' ELSE 'open' END,
    p_assigned_team_id, p_assigned_user_id,
    coalesce(p_decision_contract, '{"outcomes":[]}'::jsonb),
    coalesce(p_evidence_context, '[]'::jsonb),
    coalesce(p_policy_context, '[]'::jsonb),
    p_due_at, p_escalation_at, p_actor_type, p_actor_id
  )
  ON CONFLICT (execution_id, node_id, task_type)
    WHERE status IN ('open','assigned','in_review')
  DO UPDATE SET
    case_id = coalesce(EXCLUDED.case_id, public.case_tasks.case_id),
    description = EXCLUDED.description,
    decision_contract = EXCLUDED.decision_contract,
    evidence_context = EXCLUDED.evidence_context,
    policy_context = EXCLUDED.policy_context,
    due_at = EXCLUDED.due_at,
    escalation_at = EXCLUDED.escalation_at,
    updated_at = now()
  RETURNING * INTO v_task;

  IF p_case_id IS NOT NULL THEN
    INSERT INTO public.case_events(
      organization_id, case_id, event_type, actor_type, actor_id, source,
      execution_id, node_id, new_value
    ) VALUES (
      p_organization_id, p_case_id, 'case.task.created', p_actor_type,
      p_actor_id, 'CreateHumanTask', p_execution_id, p_node_id,
      jsonb_build_object('taskId', v_task.id, 'title', v_task.title)
    );
  END IF;
  RETURN v_task;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_case_human_task(
  p_task_id uuid,
  p_outcome_key text,
  p_rationale text,
  p_actor_id text
)
RETURNS public.case_tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task public.case_tasks;
  v_allowed boolean;
BEGIN
  SELECT * INTO v_task FROM public.case_tasks WHERE id = p_task_id FOR UPDATE;
  IF v_task.id IS NULL THEN RAISE EXCEPTION 'Human-review task not found'; END IF;
  IF NOT public.is_current_user_org_member(v_task.organization_id) THEN
    RAISE EXCEPTION 'Not authorised for organisation';
  END IF;
  IF v_task.status NOT IN ('open','assigned','in_review') THEN
    RAISE EXCEPTION 'Human-review task is not open';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM jsonb_array_elements(coalesce(v_task.decision_contract->'outcomes', '[]'::jsonb)) outcome
    WHERE outcome->>'key' = p_outcome_key
  ) INTO v_allowed;
  IF NOT v_allowed THEN
    RAISE EXCEPTION 'Outcome is not permitted by the task contract';
  END IF;

  UPDATE public.case_tasks
  SET status = 'completed',
      outcome_key = p_outcome_key,
      rationale = p_rationale,
      completed_by = p_actor_id,
      completed_at = now(),
      updated_at = now()
  WHERE id = p_task_id
  RETURNING * INTO v_task;

  IF v_task.case_id IS NOT NULL THEN
    INSERT INTO public.case_events(
      organization_id, case_id, event_type, actor_type, actor_id, source,
      execution_id, node_id, reason, new_value
    ) VALUES (
      v_task.organization_id, v_task.case_id, 'case.task.completed', 'user',
      p_actor_id, 'CompleteHumanTask', v_task.execution_id, v_task.node_id,
      p_rationale, jsonb_build_object('taskId', v_task.id, 'outcome', p_outcome_key)
    );
  END IF;
  RETURN v_task;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_service_case_bundle(p_case_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_case public.service_cases;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id = p_case_id;
  IF v_case.id IS NULL OR NOT public.is_current_user_org_member(v_case.organization_id) THEN
    RAISE EXCEPTION 'Case not found or not authorised';
  END IF;

  RETURN jsonb_build_object(
    'case', to_jsonb(v_case),
    'caseType', (SELECT to_jsonb(ct) FROM public.case_types ct WHERE ct.id = v_case.case_type_id),
    'caseTypeVersion', (SELECT to_jsonb(ctv) FROM public.case_type_versions ctv WHERE ctv.id = v_case.case_type_version_id),
    'notes', coalesce((SELECT jsonb_agg(to_jsonb(n) ORDER BY n.created_at DESC) FROM public.case_notes n WHERE n.case_id = v_case.id), '[]'::jsonb),
    'events', coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.created_at DESC) FROM public.case_events e WHERE e.case_id = v_case.id), '[]'::jsonb),
    'tasks', coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC) FROM public.case_tasks t WHERE t.case_id = v_case.id), '[]'::jsonb),
    'deadlines', coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.due_at) FROM public.case_deadlines d WHERE d.case_id = v_case.id), '[]'::jsonb),
    'evidence', coalesce((SELECT jsonb_agg(to_jsonb(ev) ORDER BY ev.created_at DESC) FROM public.case_evidence_links ev WHERE ev.case_id = v_case.id), '[]'::jsonb),
    'executions', coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC) FROM public.case_execution_links x WHERE x.case_id = v_case.id), '[]'::jsonb),
    'externalReferences', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC) FROM public.case_external_references r WHERE r.case_id = v_case.id), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.assign_service_case(uuid,uuid,text,bigint,text,text,text,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.attach_service_case_evidence(uuid,text,text,text,text,text,text,text,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_case_human_task(uuid,uuid,uuid,uuid,text,text,text,jsonb,jsonb,jsonb,uuid,text,timestamptz,timestamptz,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_case_human_task(uuid,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_service_case_bundle(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_service_case(uuid,uuid,text,bigint,text,text,text,uuid,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.attach_service_case_evidence(uuid,text,text,text,text,text,text,text,uuid,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.create_case_human_task(uuid,uuid,uuid,uuid,text,text,text,jsonb,jsonb,jsonb,uuid,text,timestamptz,timestamptz,text,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.complete_case_human_task(uuid,text,text,text) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_service_case_bundle(uuid) TO anon, service_role;
