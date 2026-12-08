DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'agent_runs' AND column_name = 'launch_id'
  ) THEN
    EXECUTE 'ALTER TABLE public.agent_runs RENAME TO agent_runs_legacy_launch';
  END IF;
END $$;