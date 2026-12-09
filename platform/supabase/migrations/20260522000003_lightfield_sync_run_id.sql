-- Migration: add sync_run_id to lightfield_sync_logs so the UI can group
-- log rows by explicit run instead of time-proximity.
--
-- The IntegrationSyncCard was clustering log rows within a 5-minute window
-- into one "session". For Lightfield, where a single Sync-now click produces
-- 7 log rows (one per sync_type) all within seconds, this normally works —
-- but if the user clicks Sync-now twice within 5 minutes (e.g. retry after
-- failure), the previous run's failed logs get merged with the new run's
-- successful logs into one session, which then renders as "Manual Sync
-- Failed" even though most types succeeded.
--
-- The edge function now generates one uuid per /lightfield-sync invocation
-- and stamps it on every log row it writes. The card groups by that uuid.

ALTER TABLE public.lightfield_sync_logs
  ADD COLUMN IF NOT EXISTS sync_run_id uuid;

CREATE INDEX IF NOT EXISTS lightfield_sync_logs_run_idx
  ON public.lightfield_sync_logs (sync_run_id);
