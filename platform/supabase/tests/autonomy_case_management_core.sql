BEGIN;

INSERT INTO public.organizations(id, name)
VALUES ('10000000-0000-0000-0000-000000000001', 'Case core test');
INSERT INTO public.teams(id, organization_id)
VALUES ('10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001');
INSERT INTO public.team_members(team_id, user_id)
VALUES ('10000000-0000-0000-0000-000000000002', 'test-user');
INSERT INTO public.service_areas(id, organization_id, slug, name, domain)
VALUES ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'waste', 'Waste', 'civic');
INSERT INTO public.case_types(id, organization_id, service_area_id, case_type_key, name)
VALUES ('10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 'missed-bin', 'Missed bin');
INSERT INTO public.case_type_versions(
  id, case_type_id, version, status, schema, status_model, schema_hash, published_at
) VALUES (
  '10000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000004',
  1,
  'published',
  '{"properties":[{"key":"collection_date","required":true}]}'::jsonb,
  '{"initialStatus":"new","statuses":[{"key":"new"},{"key":"closed","closed":true}],"transitions":[{"key":"close","from":"new","to":"closed"}]}'::jsonb,
  'test-hash',
  now()
);
INSERT INTO public.star_executions(id)
VALUES ('10000000-0000-0000-0000-000000000006');

DO $$
DECLARE
  v_case public.service_cases;
  v_case_again public.service_cases;
  v_updated public.service_cases;
  v_closed public.service_cases;
BEGIN
  v_case := public.create_service_case(
    '10000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000004',
    'Missed collection',
    'Resident reports a missed recycling collection',
    '{"collection_date":"2026-07-23"}'::jsonb,
    'web',
    'system',
    'test-suite',
    'case-create-1',
    NULL,
    'normal',
    'party-1',
    'location-1',
    '10000000-0000-0000-0000-000000000006',
    'create-case-node',
    NULL
  );

  IF v_case.id IS NULL OR v_case.reference IS NULL THEN
    RAISE EXCEPTION 'CreateCase did not return a durable case';
  END IF;
  IF v_case.status_key <> 'new' OR v_case.record_version <> 1 THEN
    RAISE EXCEPTION 'CreateCase did not apply the published initial status';
  END IF;

  v_case_again := public.create_service_case(
    '10000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000004',
    'Duplicate retry',
    'This must not create another case',
    '{"collection_date":"2026-07-23"}'::jsonb,
    'web',
    'system',
    'test-suite',
    'case-create-1',
    NULL,
    'normal',
    NULL,
    NULL,
    '10000000-0000-0000-0000-000000000006',
    'create-case-node',
    NULL
  );

  IF v_case_again.id <> v_case.id THEN
    RAISE EXCEPTION 'CreateCase idempotency failed';
  END IF;
  IF (SELECT count(*) FROM public.service_cases) <> 1 THEN
    RAISE EXCEPTION 'CreateCase retry inserted a duplicate';
  END IF;
  IF (SELECT count(*) FROM public.case_execution_links WHERE case_id = v_case.id) <> 1 THEN
    RAISE EXCEPTION 'Execution was not linked to the created case';
  END IF;

  v_updated := public.update_service_case_properties(
    v_case.id,
    '{"crew":"round-12"}'::jsonb,
    1,
    'system',
    'test-suite',
    'Crew assigned',
    '10000000-0000-0000-0000-000000000006',
    'update-case-node'
  );
  IF v_updated.record_version <> 2 OR v_updated.properties->>'crew' <> 'round-12' THEN
    RAISE EXCEPTION 'Typed case update failed';
  END IF;

  BEGIN
    PERFORM public.update_service_case_properties(
      v_case.id, '{"crew":"stale"}'::jsonb, 1, 'system', 'test-suite', NULL, NULL, NULL
    );
    RAISE EXCEPTION 'Expected an optimistic concurrency failure';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'Case version conflict:%' THEN RAISE; END IF;
  END;

  v_closed := public.transition_service_case(
    v_case.id,
    'close',
    2,
    'system',
    'test-suite',
    'Collection completed',
    '10000000-0000-0000-0000-000000000006',
    'transition-node'
  );
  IF v_closed.status_key <> 'closed' OR v_closed.closed_at IS NULL THEN
    RAISE EXCEPTION 'Governed status transition failed';
  END IF;

  IF (SELECT count(*) FROM public.case_events WHERE case_id = v_case.id) < 3 THEN
    RAISE EXCEPTION 'Case mutations did not create an append-only event history';
  END IF;
END $$;

ROLLBACK;
