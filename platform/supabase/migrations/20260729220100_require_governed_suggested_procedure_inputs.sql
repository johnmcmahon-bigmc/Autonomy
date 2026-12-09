-- A suggested procedure must be grounded in a selected published policy context
-- and at least one scoped business decision. This prevents a trigger/end-only
-- Canvas being applied when policy analysis is missing or incomplete.

ALTER TABLE public.procedure_generation_runs
  ADD CONSTRAINT procedure_generation_runs_governed_inputs_check
  CHECK (
    status <> 'applied'
    OR (
      input_manifest->'policyPack' IS NOT NULL
      AND jsonb_typeof(input_manifest->'policyPack') = 'object'
      AND coalesce(input_manifest->'policyPack'->>'id', '') <> ''
      AND jsonb_typeof(coalesce(input_manifest->'decisions', '[]'::jsonb)) = 'array'
      AND jsonb_array_length(coalesce(input_manifest->'decisions', '[]'::jsonb)) > 0
    )
  );
