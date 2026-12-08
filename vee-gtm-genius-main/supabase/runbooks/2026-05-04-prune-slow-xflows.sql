-- ─────────────────────────────────────────────────────────────────────────────
-- Runbook: Delete XFlows with average completion time > 3 hours
-- Date: 2026-05-04
--
-- Purpose
--   Deletes star_definitions (XFlows) whose completed runs have averaged more
--   than 3 hours to finish. Targets long-running, likely-stuck or abandoned
--   flows that the user wants to clear out.
--
-- How to run
--   1. Open Supabase SQL Editor.
--   2. Find your org id:
--        SELECT id, name FROM public.organizations ORDER BY created_at DESC;
--      Copy the UUID for your organization.
--   3. Replace the UUID on the `params` line in BOTH the preview and the
--      DELETE blocks below with that org id.
--   4. Run the PREVIEW first and inspect each XFlow that would be deleted.
--   5. If the list is correct, run the DELETE block.
--
-- Safety
--   - DESTRUCTIVE. Deleting an XFlow cascades to its star_executions,
--     node_executions, schedules, and any FK-linked artifacts.
--   - This is NOT an auto-applied migration. Run it manually.
--   - The `:'org_id'` psql substitution syntax does NOT work in the
--     Supabase web editor; we use a CTE-based parameter instead.
--   - Wrapped in a transaction so you can ROLLBACK if the list looks wrong.
--
-- Threshold
--   3 hours = 10800 seconds. Adjust the constant in both blocks if needed.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. Preview ──────────────────────────────────────────────────────────────
WITH
params AS (SELECT 'PASTE-YOUR-ORG-UUID-HERE'::uuid AS org_id),
avg_durations AS (
  SELECT
    se.star_id,
    AVG(EXTRACT(EPOCH FROM (se.completed_at - se.started_at))) AS avg_seconds,
    COUNT(*) AS completed_runs
  FROM public.star_executions se
  WHERE se.completed_at IS NOT NULL
    AND se.started_at IS NOT NULL
    AND se.status = 'completed'
  GROUP BY se.star_id
)
SELECT
  sd.id,
  sd.name AS xflow_name,
  ad.completed_runs,
  ROUND((ad.avg_seconds / 3600)::numeric, 2) AS avg_hours_to_complete
FROM public.star_definitions sd
JOIN avg_durations ad ON ad.star_id = sd.id
CROSS JOIN params
WHERE sd.organization_id = params.org_id
  AND ad.avg_seconds > 10800   -- 3 hours
ORDER BY ad.avg_seconds DESC;

-- ── 2. Execute (only after preview looks correct) ───────────────────────────
BEGIN;

WITH
params AS (SELECT 'PASTE-YOUR-ORG-UUID-HERE'::uuid AS org_id),
avg_durations AS (
  SELECT
    se.star_id,
    AVG(EXTRACT(EPOCH FROM (se.completed_at - se.started_at))) AS avg_seconds
  FROM public.star_executions se
  WHERE se.completed_at IS NOT NULL
    AND se.started_at IS NOT NULL
    AND se.status = 'completed'
  GROUP BY se.star_id
),
slow_xflow_ids AS (
  SELECT sd.id
  FROM public.star_definitions sd
  JOIN avg_durations ad ON ad.star_id = sd.id
  CROSS JOIN params
  WHERE sd.organization_id = params.org_id
    AND ad.avg_seconds > 10800
)
DELETE FROM public.star_definitions
WHERE id IN (SELECT id FROM slow_xflow_ids);

-- Confirm row count, then:
COMMIT;
-- …or ROLLBACK; if it isn't.
