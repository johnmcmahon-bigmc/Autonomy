-- PRD 06: persisted caseworker work queues and Gatekeeper human-review tasks.
-- Depends on the generic case core and Autonomy Cases connector migrations.

CREATE OR REPLACE FUNCTION public.ensure_case_review_task_for_execution(p_execution_id uuid)
RETURNS public.case_tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_execution public.star_executions;
  v_org uuid;
  v_case_id uuid;
  v_node_execution_id uuid;
  v_node_output jsonb;
  v_contract jsonb;
  v_title text;
  v_description text;
  v_task public.case_tasks;
BEGIN
  SELECT * INTO v_execution FROM public.star_executions WHERE id = p_execution_id;
  IF v_execution.id IS NULL
     OR v_execution.status::text NOT IN ('awaiting_approval','awaiting_async')
     OR v_execution.awaiting_async_node IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT organization_id INTO v_org
  FROM public.star_definitions
  WHERE id = v_execution.star_id;
  IF v_org IS NULL THEN RETURN NULL; END IF;

  SELECT case_id INTO v_case_id
  FROM public.case_execution_links
  WHERE execution_id = p_execution_id
  ORDER BY CASE relationship WHEN 'created' THEN 0 WHEN 'primary' THEN 1 ELSE 2 END, created_at
  LIMIT 1;

  SELECT id, output_snapshot INTO v_node_execution_id, v_node_output
  FROM public.node_executions
  WHERE execution_id = p_execution_id
    AND node_id = v_execution.awaiting_async_node
  LIMIT 1;

  v_node_output := coalesce(v_node_output, v_execution.outputs->v_execution.awaiting_async_node, '{}'::jsonb);
  v_contract := coalesce(
    v_node_output->'decisionContract',
    v_node_output->'decision_contract',
    jsonb_build_object('outcomes', jsonb_build_array(
      jsonb_build_object('key','approve','label','Approve and continue','resumeMode','approve'),
      jsonb_build_object('key','reject','label','Reject and return','resumeMode','reject'),
      jsonb_build_object('key','escalate','label','Escalate to specialist','resumeMode','escalate')
    ))
  );
  v_title := coalesce(v_node_output->>'title', v_node_output->>'label', 'Human review required');
  v_description := coalesce(
    v_node_output->>'reviewCriteria',
    v_node_output->>'review_criteria',
    'Review the evidence and select an outcome before this procedure can continue.'
  );

  INSERT INTO public.case_tasks(
    organization_id, case_id, execution_id, node_execution_id, node_id,
    task_type, title, description, status, decision_contract,
    evidence_context, policy_context, due_at, escalation_at,
    created_by_actor_type, created_by_actor_id
  ) VALUES (
    v_org, v_case_id, p_execution_id, v_node_execution_id, v_execution.awaiting_async_node,
    'human_review', v_title, v_description, 'open', v_contract,
    coalesce(v_node_output->'evidence', '[]'::jsonb),
    coalesce(v_node_output->'policyProvenance', v_node_output->'policy_context', '[]'::jsonb),
    nullif(v_node_output->>'dueAt','')::timestamptz,
    nullif(v_node_output->>'escalationAt','')::timestamptz,
    'agent', v_execution.star_id::text
  )
  ON CONFLICT(execution_id,node_id,task_type)
    WHERE status IN ('open','assigned','in_review')
  DO UPDATE SET
    case_id = coalesce(EXCLUDED.case_id, public.case_tasks.case_id),
    node_execution_id = coalesce(EXCLUDED.node_execution_id, public.case_tasks.node_execution_id),
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    decision_contract = EXCLUDED.decision_contract,
    evidence_context = EXCLUDED.evidence_context,
    policy_context = EXCLUDED.policy_context,
    due_at = EXCLUDED.due_at,
    escalation_at = EXCLUDED.escalation_at,
    updated_at = now()
  RETURNING * INTO v_task;

  IF v_case_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.case_events
    WHERE case_id = v_case_id
      AND event_type = 'case.task.created'
      AND metadata->>'taskId' = v_task.id::text
  ) THEN
    INSERT INTO public.case_events(
      organization_id, case_id, event_type, actor_type, actor_id, source,
      execution_id, node_id, new_value, metadata
    ) VALUES (
      v_org, v_case_id, 'case.task.created', 'agent', v_execution.star_id::text,
      'Gatekeeper', p_execution_id, v_execution.awaiting_async_node,
      jsonb_build_object('title',v_task.title,'status',v_task.status),
      jsonb_build_object('taskId',v_task.id)
    );
  END IF;

  RETURN v_task;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_gatekeeper_review_task()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status::text IN ('awaiting_approval','awaiting_async')
     AND NEW.awaiting_async_node IS NOT NULL THEN
    PERFORM public.ensure_case_review_task_for_execution(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_gatekeeper_review_task ON public.star_executions;
CREATE TRIGGER sync_gatekeeper_review_task
  AFTER INSERT OR UPDATE OF status, awaiting_async_node, outputs
  ON public.star_executions
  FOR EACH ROW EXECUTE FUNCTION public.sync_gatekeeper_review_task();

CREATE OR REPLACE FUNCTION public.attach_review_task_to_linked_case()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.case_tasks
  SET case_id = NEW.case_id, updated_at = now()
  WHERE execution_id = NEW.execution_id
    AND case_id IS NULL
    AND status IN ('open','assigned','in_review');
  PERFORM public.ensure_case_review_task_for_execution(NEW.execution_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS attach_review_task_to_linked_case ON public.case_execution_links;
CREATE TRIGGER attach_review_task_to_linked_case
  AFTER INSERT OR UPDATE OF case_id ON public.case_execution_links
  FOR EACH ROW EXECUTE FUNCTION public.attach_review_task_to_linked_case();

CREATE OR REPLACE FUNCTION public.complete_case_review_and_prepare_resume(
  p_task_id uuid,
  p_outcome_key text,
  p_rationale text,
  p_actor_id text
)
RETURNS TABLE(
  task_id uuid,
  case_id uuid,
  execution_id uuid,
  node_id text,
  outcome_key text,
  resume_mode text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_task public.case_tasks;
  v_outcome jsonb;
BEGIN
  SELECT * INTO v_task FROM public.case_tasks WHERE id = p_task_id FOR UPDATE;
  IF v_task.id IS NULL THEN RAISE EXCEPTION 'Human-review task not found'; END IF;
  IF NOT public.is_current_user_org_member(v_task.organization_id) THEN
    RAISE EXCEPTION 'Not authorised for organisation';
  END IF;
  IF v_task.status NOT IN ('open','assigned','in_review') THEN
    RAISE EXCEPTION 'Human-review task is not open';
  END IF;

  SELECT value INTO v_outcome
  FROM jsonb_array_elements(coalesce(v_task.decision_contract->'outcomes','[]'::jsonb))
  WHERE value->>'key' = p_outcome_key
  LIMIT 1;
  IF v_outcome IS NULL THEN RAISE EXCEPTION 'Outcome is not permitted by the task contract'; END IF;
  IF coalesce((v_outcome->>'rationaleRequired')::boolean,false)
     AND trim(coalesce(p_rationale,'')) = '' THEN
    RAISE EXCEPTION 'A rationale is required for this outcome';
  END IF;

  UPDATE public.case_tasks
  SET status='completed', outcome_key=p_outcome_key, rationale=p_rationale,
      completed_by=p_actor_id, completed_at=now(), updated_at=now()
  WHERE id=p_task_id
  RETURNING * INTO v_task;

  IF v_task.case_id IS NOT NULL THEN
    INSERT INTO public.case_events(
      organization_id,case_id,event_type,actor_type,actor_id,source,
      execution_id,node_id,reason,new_value,metadata
    ) VALUES (
      v_task.organization_id,v_task.case_id,'case.task.completed','user',p_actor_id,
      'CaseworkerReview',v_task.execution_id,v_task.node_id,p_rationale,
      jsonb_build_object('outcome',p_outcome_key),jsonb_build_object('taskId',v_task.id)
    );
  END IF;

  RETURN QUERY SELECT
    v_task.id,
    v_task.case_id,
    v_task.execution_id,
    v_task.node_id,
    p_outcome_key,
    coalesce(v_outcome->>'resumeMode',p_outcome_key);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_case_workspace_bundle(p_case_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_case public.service_cases;
BEGIN
  SELECT * INTO v_case FROM public.service_cases WHERE id=p_case_id;
  IF v_case.id IS NULL OR NOT public.is_current_user_org_member(v_case.organization_id) THEN
    RAISE EXCEPTION 'Case not found or not authorised';
  END IF;
  RETURN jsonb_build_object(
    'case',to_jsonb(v_case),
    'caseType',(SELECT to_jsonb(ct) FROM public.case_types ct WHERE ct.id=v_case.case_type_id),
    'caseTypeVersion',(SELECT to_jsonb(ctv) FROM public.case_type_versions ctv WHERE ctv.id=v_case.case_type_version_id),
    'notes',coalesce((SELECT jsonb_agg(to_jsonb(n) ORDER BY n.created_at DESC) FROM public.case_notes n WHERE n.case_id=v_case.id),'[]'::jsonb),
    'events',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.created_at DESC) FROM public.case_events e WHERE e.case_id=v_case.id),'[]'::jsonb),
    'tasks',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY CASE WHEN t.status IN ('open','assigned','in_review') THEN 0 ELSE 1 END,t.created_at DESC) FROM public.case_tasks t WHERE t.case_id=v_case.id),'[]'::jsonb),
    'deadlines',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.due_at) FROM public.case_deadlines d WHERE d.case_id=v_case.id),'[]'::jsonb),
    'evidence',coalesce((SELECT jsonb_agg(to_jsonb(ev) ORDER BY ev.created_at DESC) FROM public.case_evidence_links ev WHERE ev.case_id=v_case.id),'[]'::jsonb),
    'executions',coalesce((SELECT jsonb_agg(jsonb_build_object('link',to_jsonb(l),'execution',to_jsonb(se),'starName',sd.name) ORDER BY l.created_at DESC)
      FROM public.case_execution_links l JOIN public.star_executions se ON se.id=l.execution_id
      LEFT JOIN public.star_definitions sd ON sd.id=se.star_id WHERE l.case_id=v_case.id),'[]'::jsonb),
    'conversations',coalesce((SELECT jsonb_agg(to_jsonb(cl) ORDER BY cl.created_at DESC) FROM public.case_conversation_links cl WHERE cl.case_id=v_case.id),'[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_case_review_task_for_execution(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_case_review_and_prepare_resume(uuid,text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_case_workspace_bundle(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_case_review_task_for_execution(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_case_review_and_prepare_resume(uuid,text,text,text) TO anon,service_role;
GRANT EXECUTE ON FUNCTION public.get_case_workspace_bundle(uuid) TO anon,service_role;
