BEGIN;

INSERT INTO public.organizations(id, name)
VALUES ('20000000-0000-0000-0000-000000000001', 'Autonomy Cases connector test');
INSERT INTO public.teams(id, organization_id)
VALUES ('20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001');
INSERT INTO public.team_members(team_id, user_id)
VALUES ('20000000-0000-0000-0000-000000000002', 'test-user');
INSERT INTO public.service_areas(id, organization_id, slug, name, domain)
VALUES ('20000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'planning', 'Planning', 'civic');
INSERT INTO public.case_types(id, organization_id, service_area_id, case_type_key, name)
VALUES ('20000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 'planning-enquiry', 'Planning enquiry');
INSERT INTO public.case_type_versions(id, case_type_id, version, status, schema, status_model, published_at)
VALUES (
  '20000000-0000-0000-0000-000000000005',
  '20000000-0000-0000-0000-000000000004',
  1,
  'published',
  '{"properties":[{"key":"site_address","required":true}]}'::jsonb,
  '{"initialStatus":"new","statuses":[{"key":"new"},{"key":"closed","closed":true}],"transitions":[{"key":"close","from":"new","to":"closed"}]}'::jsonb,
  now()
);
INSERT INTO public.star_executions(id)
VALUES ('20000000-0000-0000-0000-000000000006');
INSERT INTO public.node_executions(id, execution_id, node_id)
VALUES ('20000000-0000-0000-0000-000000000007', '20000000-0000-0000-0000-000000000006', 'review-node');

DO $$
DECLARE
  v_case public.service_cases;
  v_task public.case_tasks;
  v_task_again public.case_tasks;
  v_completed public.case_tasks;
  v_bundle jsonb;
BEGIN
  v_case := public.create_service_case(
    '20000000-0000-0000-0000-000000000001',
    '20000000-0000-0000-0000-000000000003',
    '20000000-0000-0000-0000-000000000004',
    'Planning enquiry',
    'Review supporting evidence',
    '{"site_address":"1 High Street"}'::jsonb,
    'web', 'system', 'connector-test', 'planning-case-1',
    NULL, 'normal', 'party-2', 'location-2',
    '20000000-0000-0000-0000-000000000006', 'create-node', NULL
  );

  v_task := public.create_case_human_task(
    '20000000-0000-0000-0000-000000000001',
    v_case.id,
    '20000000-0000-0000-0000-000000000006',
    '20000000-0000-0000-0000-000000000007',
    'review-node',
    'Planning officer review',
    'Confirm whether the evidence is sufficient.',
    '{"outcomes":[{"key":"approve","label":"Approve"},{"key":"request_more","label":"Request more evidence"}]}'::jsonb,
    '[{"kind":"document","id":"evidence-1"}]'::jsonb,
    '[{"rule":"planning.validation"}]'::jsonb,
    '20000000-0000-0000-0000-000000000002',
    NULL,
    now() + interval '1 day',
    now() + interval '20 hours',
    'agent',
    'planning-agent'
  );
  IF v_task.id IS NULL OR v_task.case_id <> v_case.id OR v_task.status <> 'assigned' THEN
    RAISE EXCEPTION 'CreateHumanTask did not produce an assigned case task';
  END IF;

  v_task_again := public.create_case_human_task(
    '20000000-0000-0000-0000-000000000001',
    v_case.id,
    '20000000-0000-0000-0000-000000000006',
    '20000000-0000-0000-0000-000000000007',
    'review-node',
    'Planning officer review',
    'Updated review description.',
    '{"outcomes":[{"key":"approve","label":"Approve"},{"key":"request_more","label":"Request more evidence"}]}'::jsonb,
    '[]'::jsonb,
    '[]'::jsonb,
    '20000000-0000-0000-0000-000000000002',
    NULL,
    now() + interval '1 day',
    NULL,
    'agent',
    'planning-agent'
  );
  IF v_task_again.id <> v_task.id OR (SELECT count(*) FROM public.case_tasks) <> 1 THEN
    RAISE EXCEPTION 'CreateHumanTask idempotency failed';
  END IF;

  v_completed := public.complete_case_human_task(v_task.id, 'approve', 'Evidence is sufficient.', 'test-user');
  IF v_completed.status <> 'completed' OR v_completed.outcome_key <> 'approve' THEN
    RAISE EXCEPTION 'Human task completion failed';
  END IF;

  BEGIN
    PERFORM public.complete_case_human_task(v_task.id, 'request_more', 'Duplicate completion', 'test-user');
    RAISE EXCEPTION 'Expected completed-task protection';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'Human-review task is not open%' THEN RAISE; END IF;
  END;

  v_bundle := public.get_service_case_bundle(v_case.id);
  IF jsonb_array_length(v_bundle->'tasks') <> 1 OR jsonb_array_length(v_bundle->'executions') <> 1 THEN
    RAISE EXCEPTION 'Case bundle did not return linked task and execution';
  END IF;
END $$;

ROLLBACK;
