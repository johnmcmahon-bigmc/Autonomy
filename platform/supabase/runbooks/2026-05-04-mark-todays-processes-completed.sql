-- ─────────────────────────────────────────────────────────────────────────────
-- Runbook: Mark today's processes as completed
-- Date: 2026-05-04
--
-- Purpose
--   Marks all star_executions (XFlow runs) created today as `completed`,
--   regardless of their current status (queued / running / failed / etc.).
--   Used to clear the failed-status indicator on the XFlow timeline after a
--   wave of operational hiccups (transient delivery errors, mis-configured
--   integrations) that the user is comfortable writing off.
--
-- How to run
--   1. Open Supabase SQL Editor.
--   2. Find your org id:
--        SELECT id, name FROM public.organizations ORDER BY created_at DESC;
--      Copy the UUID for your organization.
--   3. Replace the UUID on the `params` line below with that org id.
--   4. Run the PREVIEW first and inspect the rows that will be affected.
--   5. If the preview looks correct, run the UPDATE block.
--
-- Notes
--   - This is NOT an auto-applied migration. Run it manually.
--   - The `:'org_id'` psql substitution syntax does NOT work in the
--     Supabase web editor; we use a CTE-based parameter instead.
--   - Wrapped in a transaction so you can ROLLBACK if the row count is wrong.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Preview ──────────────────────────────────────────────────────────────
WITH params AS (SELECT 'PASTE-YOUR-ORG-UUID-HERE'::uuid AS org_id)
SELECT
  se.id,
  se.star_id,
  sd.name AS xflow_name,
  se.status AS current_status,
  se.created_at,
  se.started_at,
  se.completed_at
FROM public.star_executions se
JOIN public.star_definitions sd ON sd.id = se.star_id
CROSS JOIN params
WHERE sd.organization_id = params.org_id
  AND se.created_at >= date_trunc('day', NOW())
  AND se.status <> 'completed'
ORDER BY se.created_at DESC;

-- ── 2. Execute (only after preview looks correct) ───────────────────────────
BEGIN;

WITH params AS (SELECT 'PASTE-YOUR-ORG-UUID-HERE'::uuid AS org_id)
UPDATE public.star_executions se
SET
  status = 'completed',
  completed_at = COALESCE(se.completed_at, NOW())
FROM public.star_definitions sd, params
WHERE sd.id = se.star_id
  AND sd.organization_id = params.org_id
  AND se.created_at >= date_trunc('day', NOW())
  AND se.status <> 'completed';

-- Confirm row count, then:
COMMIT;
-- …or ROLLBACK; if it isn't.
