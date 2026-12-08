ALTER TABLE public.service_decision_models
  ADD COLUMN IF NOT EXISTS schema_version text NOT NULL DEFAULT '2.1',
  ADD COLUMN IF NOT EXISTS compiler_version text,
  ADD COLUMN IF NOT EXISTS compiler_model text,
  ADD COLUMN IF NOT EXISTS compiler_prompt_version text,
  ADD COLUMN IF NOT EXISTS source_manifest jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS validation_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS validation_report jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS model_hash text,
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS supersedes_model_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS service_decision_models_active_per_service
  ON public.service_decision_models (service_area_id)
  WHERE is_active;

CREATE INDEX IF NOT EXISTS service_decision_models_pack_idx
  ON public.service_decision_models (policy_pack_id);