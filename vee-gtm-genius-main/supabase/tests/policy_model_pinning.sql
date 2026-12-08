BEGIN;

CREATE OR REPLACE FUNCTION pg_temp.assert_text_equal(
  actual TEXT,
  expected TEXT,
  assertion_name TEXT
) RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  IF actual IS DISTINCT FROM expected THEN
    RAISE EXCEPTION 'ASSERTION FAILED: %; expected %, got %', assertion_name, expected, actual;
  END IF;
  RAISE NOTICE 'PASS: %', assertion_name;
END;
$$;

-- Stable fixture identifiers keep assertions readable and make the test fully
-- transactional. The final ROLLBACK removes every fixture row.
INSERT INTO public.organizations (id, name)
VALUES ('00000000-0000-0000-0000-000000000101', 'Policy pin test organisation');

INSERT INTO public.service_areas (
  id, organization_id, slug, name, domain, ready
) VALUES (
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000101',
  'policy-pin-test', 'Policy pin test', 'housing', true
);

INSERT INTO public.star_definitions (
  id, organization_id, name, direction, trigger_type, autonomy_level,
  canvas_data, enabled
) VALUES (
  '00000000-0000-0000-0000-000000000103',
  '00000000-0000-0000-0000-000000000101',
  'Policy pin test procedure', 'cross_functional', 'manual', 'approve',
  jsonb_build_object(
    'nodes', jsonb_build_array(
      jsonb_build_object(
        'id', 'policy',
        'type', 'policyGateNode',
        'data', jsonb_build_object(
          'policyId', 'pack::00000000-0000-0000-0000-000000000102::hazard.urgency'
        )
      )
    ),
    'edges', '[]'::jsonb
  ),
  true
);

INSERT INTO public.service_area_procedures (
  id, service_area_id, star_definition_id, procedure_key, status
) VALUES (
  '00000000-0000-0000-0000-000000000110',
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000103',
  'policy-pin-test', 'live'
);

INSERT INTO public.policy_packs (
  id, organization_id, service_area_id, pack_key, name, status, version,
  is_active, approved_at
) VALUES (
  '00000000-0000-0000-0000-000000000104',
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000102',
  'policy-pin-test', 'Policy pin test v1', 'published', 1, true, now()
);

INSERT INTO public.service_decision_models (
  id, organization_id, service_area_id, policy_pack_id, model_key, name,
  status, version, model, compilation_report, validation_status, model_hash,
  is_active, published_at
) VALUES (
  '00000000-0000-0000-0000-000000000105',
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000104',
  'policy-pin-test', 'Policy pin model v1', 'published', 1,
  '{"rules":[]}'::jsonb, '{}'::jsonb, 'ready', 'hash-v1', true, now()
);

-- The BEFORE INSERT trigger must pin the currently active model.
INSERT INTO public.star_executions (
  id, star_id, status, outputs, started_at
) VALUES (
  '00000000-0000-0000-0000-000000000106',
  '00000000-0000-0000-0000-000000000103',
  'running', '{}'::jsonb, now()
);

SELECT pg_temp.assert_text_equal(
  (SELECT service_decision_model_id::text
   FROM public.star_executions
   WHERE id = '00000000-0000-0000-0000-000000000106'),
  '00000000-0000-0000-0000-000000000105',
  'fresh execution pins the active decision model'
);

SELECT pg_temp.assert_text_equal(
  (SELECT decision_model_hash
   FROM public.star_executions
   WHERE id = '00000000-0000-0000-0000-000000000106'),
  'hash-v1',
  'fresh execution records the immutable model hash'
);

-- Publish v2 by retiring v1, mirroring the atomic activation lifecycle.
UPDATE public.service_decision_models
SET is_active = false, status = 'retired'
WHERE id = '00000000-0000-0000-0000-000000000105';

UPDATE public.policy_packs
SET is_active = false, status = 'retired'
WHERE id = '00000000-0000-0000-0000-000000000104';

INSERT INTO public.policy_packs (
  id, organization_id, service_area_id, pack_key, name, status, version,
  is_active, approved_at
) VALUES (
  '00000000-0000-0000-0000-000000000107',
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000102',
  'policy-pin-test', 'Policy pin test v2', 'published', 2, true, now()
);

INSERT INTO public.service_decision_models (
  id, organization_id, service_area_id, policy_pack_id, model_key, name,
  status, version, model, compilation_report, validation_status, model_hash,
  is_active, published_at
) VALUES (
  '00000000-0000-0000-0000-000000000108',
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000102',
  '00000000-0000-0000-0000-000000000107',
  'policy-pin-test', 'Policy pin model v2', 'published', 2,
  '{"rules":[]}'::jsonb, '{}'::jsonb, 'ready', 'hash-v2', true, now()
);

SELECT pg_temp.assert_text_equal(
  (SELECT decision_model_id::text
   FROM public.get_or_pin_execution_policy_model(
     '00000000-0000-0000-0000-000000000106',
     '00000000-0000-0000-0000-000000000101',
     '00000000-0000-0000-0000-000000000102'
   )),
  '00000000-0000-0000-0000-000000000105',
  'an in-flight execution retains v1 after v2 is published'
);

SELECT pg_temp.assert_text_equal(
  (SELECT decision_model_status
   FROM public.get_or_pin_execution_policy_model(
     '00000000-0000-0000-0000-000000000106',
     '00000000-0000-0000-0000-000000000101',
     '00000000-0000-0000-0000-000000000102'
   )),
  'retired',
  'a retired pinned model remains valid for resume and retry'
);

-- New executions must use the newly active model.
INSERT INTO public.star_executions (
  id, star_id, status, outputs, started_at
) VALUES (
  '00000000-0000-0000-0000-000000000109',
  '00000000-0000-0000-0000-000000000103',
  'running', '{}'::jsonb, now()
);

SELECT pg_temp.assert_text_equal(
  (SELECT service_decision_model_id::text
   FROM public.star_executions
   WHERE id = '00000000-0000-0000-0000-000000000109'),
  '00000000-0000-0000-0000-000000000108',
  'a new execution pins the newly published v2 model'
);

-- Editing the current canvas must not invalidate an already pinned historical
-- execution. The execution continues to resolve its stored model, not the
-- procedure's latest policy configuration.
UPDATE public.star_definitions
SET canvas_data = '{"nodes":[],"edges":[]}'::jsonb
WHERE id = '00000000-0000-0000-0000-000000000103';

SELECT pg_temp.assert_text_equal(
  (SELECT decision_model_id::text
   FROM public.get_or_pin_execution_policy_model(
     '00000000-0000-0000-0000-000000000106',
     '00000000-0000-0000-0000-000000000101',
     '00000000-0000-0000-0000-000000000102'
   )),
  '00000000-0000-0000-0000-000000000105',
  'a pinned execution survives a later procedure canvas change'
);

ROLLBACK;
