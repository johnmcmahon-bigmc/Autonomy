ALTER TABLE public.resident_experience_compile_runs
DROP CONSTRAINT IF EXISTS resident_experience_compile_runs_trigger_check;

ALTER TABLE public.resident_experience_compile_runs
ADD CONSTRAINT resident_experience_compile_runs_trigger_check
CHECK (
  trigger IN (
    'initial',
    'manual_regenerate',
    'policy_change',
    'canvas_change',
    'case_change',
    'connector_change',
    'assurance_change',
    'service_design_refresh'
  )
);