BEGIN;
INSERT INTO public.organizations(id,name) VALUES ('60000000-0000-0000-0000-000000000001','XFlow test');
INSERT INTO public.teams(id,organization_id) VALUES ('60000000-0000-0000-0000-000000000002','60000000-0000-0000-0000-000000000001');
INSERT INTO public.team_members(team_id,user_id) VALUES ('60000000-0000-0000-0000-000000000002','test-user');
INSERT INTO public.service_areas(id,organization_id,slug,name,domain) VALUES ('60000000-0000-0000-0000-000000000003','60000000-0000-0000-0000-000000000001','waste','Waste','civic');
INSERT INTO public.star_definitions(id,organization_id,name,canvas_data) VALUES ('60000000-0000-0000-0000-000000000004','60000000-0000-0000-0000-000000000001','Missed bin flow','{"nodes":[{"id":"old-node","type":"triggerNode","data":{"label":"Resident report"}},{"id":"work-node","type":"systemUpdateNode","data":{"label":"Create missed-bin case"}}],"edges":[{"source":"old-node","target":"work-node"}]}'::jsonb);
INSERT INTO public.service_area_procedures(id,service_area_id,star_definition_id,procedure_key,status) VALUES ('60000000-0000-0000-0000-000000000005','60000000-0000-0000-0000-000000000003','60000000-0000-0000-0000-000000000004','missed-bin','live');
INSERT INTO public.case_types(id,organization_id,service_area_id,case_type_key,name) VALUES ('60000000-0000-0000-0000-000000000006','60000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000003','missed-bin','Missed bin');
INSERT INTO public.case_type_versions(id,case_type_id,version,status,schema,status_model,published_at) VALUES ('60000000-0000-0000-0000-000000000007','60000000-0000-0000-0000-000000000006',1,'published','{"properties":[]}'::jsonb,'{"initialStatus":"new","statuses":[{"key":"new"}],"transitions":[]}'::jsonb,now());

DO $$
DECLARE
  v_exec public.star_executions;
  v_case public.service_cases;
  v_canvas record;
  v_context jsonb;
  v_xflow jsonb;
BEGIN
  INSERT INTO public.star_executions(id,star_id,status) VALUES ('60000000-0000-0000-0000-000000000008','60000000-0000-0000-0000-000000000004','running') RETURNING * INTO v_exec;
  IF v_exec.canvas_snapshot->'nodes'->0->>'id' <> 'old-node' OR v_exec.service_area_id <> '60000000-0000-0000-0000-000000000003'::uuid THEN
    RAISE EXCEPTION 'Execution observability context was not pinned';
  END IF;

  INSERT INTO public.node_executions(
    id,execution_id,node_id,node_type,status,input_snapshot,output_snapshot,started_at,completed_at
  ) VALUES
    ('60000000-0000-0000-0000-000000000009','60000000-0000-0000-0000-000000000008','old-node','triggerNode','completed','{}'::jsonb,'{"accepted":true}'::jsonb,now()-interval '2 seconds',now()-interval '1 second'),
    ('60000000-0000-0000-0000-000000000010','60000000-0000-0000-0000-000000000008','work-node','systemUpdateNode','running','{"caseType":"missed-bin"}'::jsonb,NULL,now(),NULL);

  UPDATE public.star_definitions SET canvas_data='{"nodes":[{"id":"new-node","type":"triggerNode"}],"edges":[]}'::jsonb WHERE id='60000000-0000-0000-0000-000000000004';
  SELECT * INTO v_canvas FROM public.get_execution_canvas_for_user('test-user','60000000-0000-0000-0000-000000000008');
  IF v_canvas.canvas_data->'nodes'->0->>'id' <> 'old-node' THEN RAISE EXCEPTION 'Historical XFlow changed after procedure edit'; END IF;

  v_xflow := public.get_xflow_execution_for_user('test-user','60000000-0000-0000-0000-000000000008');
  IF v_xflow->>'executionStatus' <> 'running' THEN RAISE EXCEPTION 'Execution status missing from XFlow payload'; END IF;
  IF v_xflow->'canvasData'->'nodes'->0->>'id' <> 'old-node' THEN RAISE EXCEPTION 'Atomic XFlow payload did not use immutable Canvas'; END IF;
  IF jsonb_array_length(v_xflow->'nodeExecutions') <> 2 THEN RAISE EXCEPTION 'Atomic XFlow payload omitted node executions'; END IF;
  IF v_xflow->'nodeExecutions'->0->>'status' <> 'completed' OR v_xflow->'nodeExecutions'->1->>'status' <> 'running' THEN
    RAISE EXCEPTION 'Atomic XFlow payload lost node progression states: %', v_xflow->'nodeExecutions';
  END IF;
  IF public.get_xflow_execution_for_user('not-a-member','60000000-0000-0000-0000-000000000008') IS NOT NULL THEN
    RAISE EXCEPTION 'Unauthorised user could read XFlow';
  END IF;

  v_case:=public.create_service_case('60000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000003','60000000-0000-0000-0000-000000000006','Missed bin','', '{}'::jsonb,'web','system','test','xflow-case-1',NULL,'normal',NULL,NULL,'60000000-0000-0000-0000-000000000008','create',NULL);
  SELECT primary_case_id INTO v_exec.primary_case_id FROM public.star_executions WHERE id='60000000-0000-0000-0000-000000000008';
  IF v_exec.primary_case_id <> v_case.id THEN RAISE EXCEPTION 'Execution primary case was not linked'; END IF;
  v_context:=public.get_execution_observability_context('test-user','60000000-0000-0000-0000-000000000008');
  IF v_context->'case'->>'reference' <> v_case.reference OR v_context->'serviceArea'->>'slug' <> 'waste' THEN RAISE EXCEPTION 'Observability context is incomplete'; END IF;
END $$;
ROLLBACK;
