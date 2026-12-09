-- Repair deployments where the deterministic policy compiler functions were
-- installed after the base service_decision_models table, but the provenance
-- columns from the unified runtime migration were not recorded/applied.
--
-- This migration is deliberately idempotent so it is safe on both a complete
-- environment and a drifted demo environment.

ALTER TABLE public.policy_packs
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.service_decision_models
  ADD COLUMN IF NOT EXISTS schema_version TEXT NOT NULL DEFAULT '1.0',
  ADD COLUMN IF NOT EXISTS compiler_version TEXT,
  ADD COLUMN IF NOT EXISTS compiler_model TEXT,
  ADD COLUMN IF NOT EXISTS compiler_prompt_version TEXT,
  ADD COLUMN IF NOT EXISTS source_manifest JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS validation_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS validation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS model_hash TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS supersedes_model_id UUID REFERENCES public.service_decision_models(id) ON DELETE SET NULL;

-- Add the validation constraint only when it is absent. Existing drifted
-- environments may already have the column without the constraint.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.service_decision_models'::regclass
      AND conname = 'service_decision_models_validation_status_check'
  ) THEN
    ALTER TABLE public.service_decision_models
      ADD CONSTRAINT service_decision_models_validation_status_check
      CHECK (validation_status IN ('pending', 'ready', 'blocked', 'failed')) NOT VALID;
  END IF;
END;
$$;

-- Normalise any unexpected legacy values before validating the constraint.
UPDATE public.service_decision_models
SET validation_status = 'pending'
WHERE validation_status IS NULL
   OR validation_status NOT IN ('pending', 'ready', 'blocked', 'failed');

ALTER TABLE public.service_decision_models
  VALIDATE CONSTRAINT service_decision_models_validation_status_check;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_policy_packs_one_active_per_area
  ON public.policy_packs(service_area_id)
  WHERE is_active;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_service_decision_models_active_per_area
  ON public.service_decision_models(service_area_id)
  WHERE is_active;

CREATE INDEX IF NOT EXISTS idx_service_decision_models_pack_status
  ON public.service_decision_models(policy_pack_id, status, validation_status);

COMMENT ON COLUMN public.service_decision_models.schema_version IS
  'Version of the executable policy decision-model schema stored in model.';
COMMENT ON COLUMN public.service_decision_models.validation_status IS
  'Publication readiness of the compiled model: pending, ready, blocked or failed.';

NOTIFY pgrst, 'reload schema';
