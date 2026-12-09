BEGIN;

INSERT INTO public.organizations(id, name)
VALUES ('30000000-0000-0000-0000-000000000001', 'Experience case test');
INSERT INTO public.teams(id, organization_id)
VALUES ('30000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001');
INSERT INTO public.team_members(team_id, user_id)
VALUES ('30000000-0000-0000-0000-000000000002', 'test-user');
INSERT INTO public.service_areas(id, organization_id, slug, name, domain)
VALUES ('30000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 'waste', 'Waste', 'civic');
INSERT INTO public.case_types(id, organization_id, service_area_id, case_type_key, name)
VALUES ('30000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 'missed-bin', 'Missed bin');
INSERT INTO public.case_type_versions(id, case_type_id, version, status, schema, status_model, published_at)
VALUES (
  '30000000-0000-0000-0000-000000000005',
  '30000000-0000-0000-0000-000000000004', 1, 'published',
  '{"properties":[]}'::jsonb,
  '{"initialStatus":"new","statuses":[{"key":"new"}],"transitions":[]}'::jsonb,
  now()
);
INSERT INTO public.star_executions(id)
VALUES ('30000000-0000-0000-0000-000000000006');
INSERT INTO public.conversation_sessions(id, organization_id, service_area_id)
VALUES ('30000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003');
INSERT INTO public.conversation_tasks(id, session_id, star_execution_id)
VALUES ('30000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000007', '30000000-0000-0000-0000-000000000006');

DO $$
DECLARE
  v_case public.service_cases;
  v_case_ref record;
BEGIN
  v_case := public.create_service_case(
    '30000000-0000-0000-0000-000000000001',
    '30000000-0000-0000-0000-000000000003',
    '30000000-0000-0000-0000-000000000004',
    'Missed bin', 'Collection was not completed', '{}'::jsonb,
    'web', 'system', 'conversation-runtime', 'conversation-case-1',
    NULL, 'normal', 'party-3', 'location-3',
    '30000000-0000-0000-0000-000000000006', 'create-case', NULL
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.case_conversation_links
    WHERE case_id = v_case.id
      AND session_id = '30000000-0000-0000-0000-000000000007'
      AND task_id = '30000000-0000-0000-0000-000000000008'
  ) THEN
    RAISE EXCEPTION 'Execution-to-conversation trigger did not link the case';
  END IF;

  SELECT * INTO v_case_ref
  FROM public.case_reference_for_execution('30000000-0000-0000-0000-000000000006');
  IF v_case_ref.case_id <> v_case.id OR v_case_ref.reference <> v_case.reference THEN
    RAISE EXCEPTION 'Case reference lookup did not return the case created by the execution';
  END IF;
END $$;

ROLLBACK;
