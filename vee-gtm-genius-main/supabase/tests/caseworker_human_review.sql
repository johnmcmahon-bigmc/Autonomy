BEGIN;

INSERT INTO public.organizations(id,name) VALUES ('50000000-0000-0000-0000-000000000001','Review workspace test');
INSERT INTO public.teams(id,organization_id) VALUES ('50000000-0000-0000-0000-000000000002','50000000-0000-0000-0000-000000000001');
INSERT INTO public.team_members(team_id,user_id) VALUES ('50000000-0000-0000-0000-000000000002','test-user');
INSERT INTO public.service_areas(id,organization_id,slug,name,domain)
VALUES ('50000000-0000-0000-0000-000000000003','50000000-0000-0000-0000-000000000001','licensing','Licensing','civic');
INSERT INTO public.case_types(id,organization_id,service_area_id,case_type_key,name)
VALUES ('50000000-0000-0000-0000-000000000004','50000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000003','licence-review','Licence review');
INSERT INTO public.case_type_versions(id,case_type_id,version,status,schema,status_model,published_at)
VALUES (
  '50000000-0000-0000-0000-000000000005','50000000-0000-0000-0000-000000000004',1,'published','{"properties":[]}'::jsonb,
  '{"initialStatus":"in_review","statuses":[{"key":"in_review"}],"transitions":[]}'::jsonb,now()
);
INSERT INTO public.star_definitions(id,organization_id,name)
VALUES ('50000000-0000-0000-0000-000000000006','50000000-0000-0000-0000-000000000001','Licence evidence review');
INSERT INTO public.star_executions(id,star_id,status,outputs)
VALUES ('50000000-0000-0000-0000-000000000007','50000000-0000-0000-0000-000000000006','running','{}'::jsonb);
INSERT INTO public.node_executions(id,execution_id,node_id,node_type,status,output_snapshot)
VALUES (
  '50000000-0000-0000-0000-000000000008','50000000-0000-0000-0000-000000000007','gate-1','gatekeeperNode','awaiting_async',
  '{"label":"Licensing officer decision","reviewCriteria":"Check identity and supporting evidence.","decisionContract":{"outcomes":[{"key":"approve","label":"Approve","resumeMode":"approve"},{"key":"request_more","label":"Request more evidence","resumeMode":"reject","rationaleRequired":true}]},"policyProvenance":[{"rule":"licensing.identity"}]}'::jsonb
);

DO $$
DECLARE
  v_case public.service_cases;
  v_task public.case_tasks;
  v_resume record;
  v_bundle jsonb;
BEGIN
  v_case := public.create_service_case(
    '50000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000003','50000000-0000-0000-0000-000000000004',
    'Licence review','Evidence requires an officer decision','{}'::jsonb,'web','system','test','review-case-1',NULL,'normal',NULL,NULL,
    '50000000-0000-0000-0000-000000000007','create-case',NULL
  );

  UPDATE public.star_executions
  SET status='awaiting_approval', awaiting_async_node='gate-1', outputs=jsonb_build_object('gate-1',(SELECT output_snapshot FROM public.node_executions WHERE id='50000000-0000-0000-0000-000000000008'))
  WHERE id='50000000-0000-0000-0000-000000000007';

  SELECT * INTO v_task FROM public.case_tasks WHERE execution_id='50000000-0000-0000-0000-000000000007';
  IF v_task.id IS NULL OR v_task.case_id <> v_case.id OR v_task.title <> 'Licensing officer decision' THEN
    RAISE EXCEPTION 'Gatekeeper did not create a visible case review task';
  END IF;
  IF jsonb_array_length(v_task.decision_contract->'outcomes') <> 2 THEN
    RAISE EXCEPTION 'Gatekeeper decision contract was not preserved';
  END IF;

  BEGIN
    PERFORM public.complete_case_review_and_prepare_resume(v_task.id,'request_more','','test-user');
    RAISE EXCEPTION 'Expected rationale requirement';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'A rationale is required%' THEN RAISE; END IF;
  END;

  SELECT * INTO v_resume FROM public.complete_case_review_and_prepare_resume(v_task.id,'approve','Evidence verified.','test-user');
  IF v_resume.execution_id <> '50000000-0000-0000-0000-000000000007'::uuid OR v_resume.node_id <> 'gate-1' THEN
    RAISE EXCEPTION 'Review completion did not return resume coordinates';
  END IF;

  v_bundle := public.get_case_workspace_bundle(v_case.id);
  IF jsonb_array_length(v_bundle->'tasks') <> 1 OR jsonb_array_length(v_bundle->'executions') <> 1 THEN
    RAISE EXCEPTION 'Case workspace bundle is incomplete';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.case_events WHERE case_id=v_case.id AND event_type='case.task.completed') THEN
    RAISE EXCEPTION 'Human decision was not written to case history';
  END IF;
END $$;

ROLLBACK;
