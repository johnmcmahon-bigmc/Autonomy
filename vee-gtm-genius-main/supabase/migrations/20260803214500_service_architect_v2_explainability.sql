-- Service Architect v2: retain the evidence needed to explain and assess generated plans.

ALTER TABLE public.autonomy_service_generation_runs
  ADD COLUMN IF NOT EXISTS system_prompt text,
  ADD COLUMN IF NOT EXISTS user_prompt text,
  ADD COLUMN IF NOT EXISTS raw_response jsonb,
  ADD COLUMN IF NOT EXISTS generation_explanation jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS quality_score integer CHECK (quality_score IS NULL OR quality_score BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS quality_issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS source_coverage jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS system_coverage jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS revision_count integer NOT NULL DEFAULT 0 CHECK (revision_count BETWEEN 0 AND 3);

COMMENT ON COLUMN public.autonomy_service_generation_runs.system_prompt IS
  'Exact system prompt used for the final Service Architect model call.';
COMMENT ON COLUMN public.autonomy_service_generation_runs.user_prompt IS
  'Exact user prompt used for the final Service Architect model call.';
COMMENT ON COLUMN public.autonomy_service_generation_runs.raw_response IS
  'Final parsed model response before normalisation.';
COMMENT ON COLUMN public.autonomy_service_generation_runs.generation_explanation IS
  'Source-grounded section rationale and quality-assessment metadata shown in the Service Plan audit view.';
COMMENT ON COLUMN public.autonomy_service_generation_runs.source_coverage IS
  'Coverage assessment for every linked governing source.';
COMMENT ON COLUMN public.autonomy_service_generation_runs.system_coverage IS
  'Coverage assessment for Autonomy and every selected system.';

NOTIFY pgrst, 'reload schema';
