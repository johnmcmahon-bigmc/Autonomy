import { useMemo } from 'react';
import { computeValueScore } from '@/components/stars/starUtils';
import type { StarDefinition, StarExecution } from '@/types/stars';

/** Per-success-run estimate of human time saved. Conservative — refine later
 *  by deriving from action_chain shape (more steps = more time saved). */
export const HOURS_SAVED_PER_SUCCESS_RUN = 0.5;

const SUCCESS_STATUSES = new Set(['completed', 'approved']);
const FAILURE_STATUSES = new Set(['failed']);

/** A real (non-template) DB star. Templates have ids prefixed `template-`
 *  and an empty organization_id; they can never have executions and must be
 *  excluded from every stat. */
function isRealStar(s: StarDefinition): boolean {
  return !s.id.startsWith('template-');
}

export interface RegistryStats {
  /** Enabled non-template stars. */
  agentsActive: number;
  /** Total non-template stars (active + inactive). */
  agentsTotal: number;
  /** Successful runs completed today (local midnight boundary). */
  tasksCompletedToday: number;
  /** Failed runs that completed today. */
  tasksFailedToday: number;
  /** Successful runs that completed yesterday — for the delta chip. */
  tasksCompletedYesterday: number;
  /** completed / (completed + failed) * 100 today. 100 if zero runs. */
  onTrackPct: number;
  /** Star id with most successful runs in the last 7 days, or null. */
  topPerformerStarId: string | null;
  /** Map of star_id → successful runs in the last 7 days. */
  weeklyRunsByStarId: Map<string, number>;
  /** Completed runs (success + failure) per hour for the last 24h, oldest → newest. Length 24. */
  hourlyTasksLast24h: number[];
}

interface UseRegistryStatsArgs {
  stars: StarDefinition[];
  executions: StarExecution[];
}

/** Pure derivation hook — no network calls. The 10s polling cadence is
 *  owned by useStarExecutions; this just slices the already-loaded data. */
export function useRegistryStats({ stars, executions }: UseRegistryStatsArgs): RegistryStats {
  return useMemo(() => {
    const realStars = stars.filter(isRealStar);
    const enabledStarIds = new Set(realStars.filter((s) => s.enabled).map((s) => s.id));

    // Local-midnight boundaries — JS Date math is in ms so timezone-correct
    const now = Date.now();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayStartMs = todayStart.getTime();
    const yesterdayStartMs = todayStartMs - 24 * 60 * 60 * 1000;
    const weekStartMs = now - 7 * 24 * 60 * 60 * 1000;
    const last24hStartMs = now - 24 * 60 * 60 * 1000;
    const HOUR_MS = 60 * 60 * 1000;

    let tasksCompletedToday = 0;
    let tasksFailedToday = 0;
    let tasksCompletedYesterday = 0;
    const weeklyRunsByStarId = new Map<string, number>();
    const hourlyTasksLast24h = new Array(24).fill(0) as number[];

    for (const exec of executions) {
      if (!exec.completed_at) continue;
      const completedMs = new Date(exec.completed_at).getTime();
      const isSuccess = SUCCESS_STATUSES.has(exec.status);
      const isFailure = FAILURE_STATUSES.has(exec.status);

      if (completedMs >= todayStartMs) {
        if (isSuccess) tasksCompletedToday += 1;
        else if (isFailure) tasksFailedToday += 1;
      } else if (completedMs >= yesterdayStartMs && completedMs < todayStartMs) {
        if (isSuccess) tasksCompletedYesterday += 1;
      }

      // Per-hour bucket for the 24h sparkline — counts every completed run
      // (success or failure) so the curve reflects raw activity, not outcome.
      if (completedMs >= last24hStartMs && completedMs <= now) {
        const hoursAgo = Math.floor((now - completedMs) / HOUR_MS);
        const bucket = 23 - hoursAgo;
        if (bucket >= 0 && bucket < 24) hourlyTasksLast24h[bucket] += 1;
      }

      // Weekly success counts — only for enabled real stars (templates can't
      // produce executions anyway, but a disabled star shouldn't be the
      // featured pick even if it has historical successes).
      if (isSuccess && completedMs >= weekStartMs && enabledStarIds.has(exec.star_id)) {
        weeklyRunsByStarId.set(
          exec.star_id,
          (weeklyRunsByStarId.get(exec.star_id) ?? 0) + 1,
        );
      }
    }

    const totalTodayWithOutcome = tasksCompletedToday + tasksFailedToday;
    const onTrackPct = totalTodayWithOutcome === 0
      ? 100
      : Math.round((tasksCompletedToday / totalTodayWithOutcome) * 100);

    // Featured pick — most weekly successes among enabled stars, with a
    // deterministic tiebreak chain so the hero doesn't flicker between
    // equally-scored agents on each render.
    const enabledStars = realStars.filter((s) => s.enabled);
    let topPerformerStarId: string | null = null;
    if (enabledStars.length > 0) {
      const ranked = [...enabledStars].sort((a, b) => {
        const aRuns = weeklyRunsByStarId.get(a.id) ?? 0;
        const bRuns = weeklyRunsByStarId.get(b.id) ?? 0;
        if (aRuns !== bRuns) return bRuns - aRuns;
        const aScore = computeValueScore(a);
        const bScore = computeValueScore(b);
        if (aScore !== bScore) return bScore - aScore;
        const aCreated = new Date(a.created_at).getTime();
        const bCreated = new Date(b.created_at).getTime();
        if (aCreated !== bCreated) return bCreated - aCreated;
        return a.name.localeCompare(b.name);
      });
      topPerformerStarId = ranked[0]?.id ?? null;
    }

    return {
      agentsActive: enabledStarIds.size,
      agentsTotal: realStars.length,
      tasksCompletedToday,
      tasksFailedToday,
      tasksCompletedYesterday,
      onTrackPct,
      topPerformerStarId,
      weeklyRunsByStarId,
      hourlyTasksLast24h,
    };
  }, [stars, executions]);
}
