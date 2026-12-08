BEGIN;

INSERT INTO public.organizations(id,name) VALUES ('70000000-0000-0000-0000-000000000001','Hazard package test');
INSERT INTO public.teams(id,organization_id) VALUES ('70000000-0000-0000-0000-000000000002','70000000-0000-0000-0000-000000000001');
INSERT INTO public.team_members(team_id,user_id) VALUES ('70000000-0000-0000-0000-000000000002','test-user');
INSERT INTO public.service_areas(id,organization_id,slug,name,domain) VALUES
 ('70000000-0000-0000-0000-000000000003','70000000-0000-0000-0000-000000000001','housing','Housing','housing'),
 ('70000000-0000-0000-0000-000000000004','70000000-0000-0000-0000-000000000001','waste','Waste','civic');

DO $$
DECLARE
  v_version public.case_type_versions;
  v_second public.case_type_versions;
  v_type public.case_types;
BEGIN
  v_version:=public.seed_housing_hazard_case_type('70000000-0000-0000-0000-000000000003','test-user');
  SELECT * INTO v_type FROM public.case_types WHERE id=v_version.case_type_id;
  IF v_type.case_type_key <> 'housing-hazard' OR v_version.status <> 'published' THEN
    RAISE EXCEPTION 'Housing hazard package was not published';
  END IF;
  IF jsonb_array_length(v_version.schema->'properties') < 10 THEN
    RAISE EXCEPTION 'Housing hazard package is missing typed properties';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_version.status_model->'statuses') s WHERE s->>'key'='works_completed') THEN
    RAISE EXCEPTION 'Housing hazard workflow was not configured';
  END IF;
  IF jsonb_array_length(v_version.sla_model->'deadlines') < 3 THEN
    RAISE EXCEPTION 'Housing hazard deadline definitions are incomplete';
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='service_cases'
      AND column_name IN ('hazard_type','resident_name','property_address','awaabs_law_deadline')
  ) THEN
    RAISE EXCEPTION 'Hazard-specific columns leaked into the generic case core';
  END IF;
  BEGIN
    PERFORM public.seed_housing_hazard_case_type('70000000-0000-0000-0000-000000000004','test-user');
    RAISE EXCEPTION 'Expected non-housing seed protection';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'Hazard package can only be seeded%' THEN RAISE; END IF;
  END;

  v_second:=public.seed_housing_hazard_case_type('70000000-0000-0000-0000-000000000003','test-user');
  IF v_second.id <> v_version.id THEN
    RAISE EXCEPTION 'Hazard package seeding is not idempotent';
  END IF;
END $$;

ROLLBACK;
