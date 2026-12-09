\set ON_ERROR_STOP on

BEGIN;

DROP TABLE IF EXISTS public.service_decision_models CASCADE;
DROP TABLE IF EXISTS public.policy_packs CASCADE;

-- Reproduce the older schema that existed before executable-model provenance
-- columns were introduced.
CREATE TABLE public.policy_packs (
  id uuid PRIMARY KEY,
  service_area_id uuid NOT NULL
);

CREATE TABLE public.service_decision_models (
  id uuid PRIMARY KEY,
  service_area_id uuid NOT NULL,
  policy_pack_id uuid,
  status text NOT NULL DEFAULT 'draft'
);

\ir ../migrations/20260725223000_policy_runtime_schema_drift_repair.sql
-- The migration must also be safe when replayed against a complete schema.
\ir ../migrations/20260725223000_policy_runtime_schema_drift_repair.sql

DO $$
DECLARE
  v_missing text[];
BEGIN
  SELECT array_agg(required.column_name ORDER BY required.column_name)
  INTO v_missing
  FROM (VALUES
    ('schema_version'),
    ('compiler_version'),
    ('compiler_model'),
    ('compiler_prompt_version'),
    ('source_manifest'),
    ('validation_status'),
    ('validation_report'),
    ('model_hash'),
    ('is_active'),
    ('published_at'),
    ('supersedes_model_id')
  ) AS required(column_name)
  WHERE NOT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'service_decision_models'
      AND c.column_name = required.column_name
  );

  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION 'Runtime repair did not add columns: %', v_missing;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'policy_packs'
      AND c.column_name = 'is_active'
  ) THEN
    RAISE EXCEPTION 'Runtime repair did not add policy_packs.is_active';
  END IF;
END;
$$;

INSERT INTO public.service_decision_models (
  id,
  service_area_id,
  status,
  schema_version,
  compiler_version,
  compiler_model,
  compiler_prompt_version,
  source_manifest,
  validation_status,
  validation_report,
  model_hash,
  is_active
) VALUES (
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000010',
  'draft',
  '2.1',
  'policy-pack-deterministic/1.0',
  'none',
  'approved-controls-v1',
  '[]'::jsonb,
  'ready',
  '{"valid":true}'::jsonb,
  'test-model-hash',
  false
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.service_decision_models
    WHERE schema_version = '2.1'
      AND validation_status = 'ready'
      AND model_hash = 'test-model-hash'
  ) THEN
    RAISE EXCEPTION 'Runtime columns could not be used after repair';
  END IF;
END;
$$;

ROLLBACK;
