BEGIN;

INSERT INTO public.organizations(id, name)
VALUES ('40000000-0000-0000-0000-000000000001', 'Case type designer test');
INSERT INTO public.teams(id, organization_id)
VALUES ('40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001');
INSERT INTO public.team_members(team_id, user_id)
VALUES ('40000000-0000-0000-0000-000000000002', 'test-user');
INSERT INTO public.service_areas(id, organization_id, slug, name, domain)
VALUES ('40000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000001', 'benefits', 'Benefits', 'civic');

DO $$
DECLARE
  v_draft public.case_type_versions;
  v_saved public.case_type_versions;
  v_published public.case_type_versions;
  v_clone public.case_type_versions;
  v_validation jsonb;
BEGIN
  v_draft := public.create_case_type_draft(
    '40000000-0000-0000-0000-000000000001',
    '40000000-0000-0000-0000-000000000003',
    'change-of-circumstances',
    'Change of circumstances',
    'Generic benefits case',
    'test-user'
  );
  IF v_draft.status <> 'draft' OR v_draft.version <> 1 THEN
    RAISE EXCEPTION 'Initial case type draft was not created';
  END IF;

  v_validation := public.validate_case_type_definition(
    '{"properties":[{"key":"change_date","label":"Change date","dataType":"date","required":true}]}'::jsonb,
    '{"initialStatus":"new","statuses":[{"key":"new","label":"New","category":"open"},{"key":"closed","label":"Closed","category":"closed","closed":true}],"transitions":[{"key":"close","from":"new","to":"closed"}]}'::jsonb,
    '{"deadlines":[]}'::jsonb
  );
  IF NOT (v_validation->>'valid')::boolean THEN
    RAISE EXCEPTION 'Valid case type definition was rejected: %', v_validation;
  END IF;

  v_saved := public.save_case_type_draft(
    v_draft.id,
    '{"properties":[{"key":"change_date","label":"Change date","dataType":"date","required":true}]}'::jsonb,
    '{"sections":[{"key":"summary","label":"Summary"}]}'::jsonb,
    '{"initialStatus":"new","statuses":[{"key":"new","label":"New","category":"open"},{"key":"closed","label":"Closed","category":"closed","closed":true}],"transitions":[{"key":"close","label":"Close","from":"new","to":"closed"}]}'::jsonb,
    '{"deadlines":[]}'::jsonb,
    '{"fields":{"change_date":{"agentWrite":true}}}'::jsonb,
    true
  );
  IF v_saved.status <> 'review' OR v_saved.schema_hash IS NULL THEN
    RAISE EXCEPTION 'Draft save/review/hash failed';
  END IF;

  v_published := public.publish_case_type_version(v_saved.id, 'test-user');
  IF v_published.status <> 'published' OR v_published.published_at IS NULL THEN
    RAISE EXCEPTION 'Case type publication failed';
  END IF;

  BEGIN
    PERFORM public.save_case_type_draft(
      v_published.id, v_published.schema, v_published.layout,
      v_published.status_model, v_published.sla_model, v_published.permissions, false
    );
    RAISE EXCEPTION 'Published version should have been immutable';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'Published or retired case type versions are immutable%' THEN RAISE; END IF;
  END;

  v_clone := public.clone_case_type_draft(v_published.case_type_id, 'test-user');
  IF v_clone.version <> 2 OR v_clone.status <> 'draft' OR v_clone.schema <> v_published.schema THEN
    RAISE EXCEPTION 'Draft cloning failed';
  END IF;
END $$;

ROLLBACK;
