-- ── Star Scheduler Infrastructure ────────────────────────────────────────────
-- Adds next_run_at to star_definitions so the star-scheduler Edge Function can
-- efficiently find STARs that are due to execute without scanning every row.
--
-- Also adds a trigger to automatically initialise / clear next_run_at whenever
-- a star's trigger_type, enabled flag, or trigger_config is updated.

-- ── Add scheduling column ─────────────────────────────────────────────────────
ALTER TABLE public.star_definitions
  ADD COLUMN IF NOT EXISTS next_run_at TIMESTAMPTZ;

-- Partial index: only index rows that are actually candidates for scheduling
CREATE INDEX IF NOT EXISTS idx_star_definitions_next_run_at
  ON public.star_definitions (next_run_at)
  WHERE enabled = true AND trigger_type = 'schedule';

-- ── Backfill: prime existing schedule stars to run on the next scheduler tick ─
UPDATE public.star_definitions
SET next_run_at = NOW()
WHERE trigger_type = 'schedule'
  AND enabled = true
  AND next_run_at IS NULL;

-- ── Trigger function: auto-manage next_run_at on upsert ───────────────────────
CREATE OR REPLACE FUNCTION public.manage_star_next_run_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Enable scheduling: prime to run on next scheduler tick
  IF NEW.trigger_type = 'schedule' AND NEW.enabled = true AND NEW.next_run_at IS NULL THEN
    NEW.next_run_at := NOW();
  END IF;

  -- Disable scheduling: clear next run time
  IF NEW.trigger_type != 'schedule' OR NEW.enabled = false THEN
    NEW.next_run_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_manage_star_next_run_at ON public.star_definitions;
CREATE TRIGGER trg_manage_star_next_run_at
  BEFORE INSERT OR UPDATE OF trigger_type, enabled, trigger_config
  ON public.star_definitions
  FOR EACH ROW EXECUTE FUNCTION public.manage_star_next_run_at();

-- ── pg_cron setup (requires pg_cron + pg_net extensions) ─────────────────────
-- Enable these extensions via the Supabase Dashboard:
--   Database → Extensions → pg_cron  (enable)
--   Database → Extensions → pg_net   (enable)
--
-- After enabling the extensions, run the following SQL in the Supabase SQL
-- editor (replace YOUR_PROJECT_REF and YOUR_SERVICE_ROLE_KEY with real values,
-- or configure them via Supabase Vault for production security):
--
-- SELECT cron.schedule(
--   'star-scheduler-tick',            -- job name (unique)
--   '* * * * *',                      -- every minute
--   $$
--     SELECT net.http_post(
--       url     := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/star-scheduler',
--       headers := jsonb_build_object(
--         'Content-Type',  'application/json',
--         'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
--       ),
--       body    := '{}'::jsonb
--     );
--   $$
-- );
--
-- To verify: SELECT * FROM cron.job;
-- To remove: SELECT cron.unschedule('star-scheduler-tick');
--
-- The cron job is intentionally NOT created inline here because it requires
-- project-specific secrets that should not be stored in migration files.
-- Configure it post-deployment via the Supabase Dashboard SQL editor.
