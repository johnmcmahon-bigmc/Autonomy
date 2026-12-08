import { supabase } from '@/integrations/supabase/client';

export interface OnboardingStatus {
  completed: boolean;
  shouldRedirectToDashboard: boolean;
  shouldRedirectToOnboarding: boolean;
}

/**
 * Robust onboarding status checker.
 *
 * Uses the bootstrap_workspace RPC which passes p_user_id directly,
 * avoiding RLS session-config issues on pooled connections that caused
 * intermittent false-negatives (user incorrectly sent back to onboarding).
 *
 * Fallback chain:
 *   1. localStorage (instant, set on successful completion)
 *   2. bootstrap_workspace RPC (authoritative, no RLS dependency)
 *   3. Default to dashboard (never send a potentially-completed user
 *      back through onboarding — that's the worse UX failure).
 */
export async function getOnboardingStatus(userId: string): Promise<OnboardingStatus> {
  console.log('[onboarding] Checking onboarding status for user:', userId);

  // ── Fast path: localStorage flag ──────────────────────────────────────────
  const localCompleted = localStorage.getItem('vee-onboarding-completed') === 'true';
  if (localCompleted) {
    console.log('[onboarding] localStorage says completed — skipping DB call');
    return { completed: true, shouldRedirectToDashboard: true, shouldRedirectToOnboarding: false };
  }

  // ── Authoritative path: bootstrap_workspace RPC ───────────────────────────
  try {
    const { data, error } = await supabase
      .rpc('bootstrap_workspace', { p_user_id: userId });

    if (!error && data && data.length > 0) {
      const row = data[0];
      const isComplete = !!row.onboarding_completed;
      console.log('[onboarding] bootstrap_workspace returned completed:', isComplete);

      if (isComplete) {
        // Persist so future checks are instant
        localStorage.setItem('vee-onboarding-completed', 'true');
        return { completed: true, shouldRedirectToDashboard: true, shouldRedirectToOnboarding: false };
      }

      // Has workspace data but onboarding not marked complete —
      // check if they at least have a team (org setup done).
      // If they have an org + team + product, they're effectively done.
      if (row.organization_id && row.team_id && row.current_product_id) {
        console.log('[onboarding] User has org+team+product — treating as completed');
        localStorage.setItem('vee-onboarding-completed', 'true');
        return { completed: true, shouldRedirectToDashboard: true, shouldRedirectToOnboarding: false };
      }

      // Genuinely incomplete
      return { completed: false, shouldRedirectToDashboard: false, shouldRedirectToOnboarding: true };
    }

    // No rows returned — truly new user
    if (!error) {
      console.log('[onboarding] No workspace data — new user');
      return { completed: false, shouldRedirectToDashboard: false, shouldRedirectToOnboarding: true };
    }

    // RPC error — fall through to safe default
    console.error('[onboarding] bootstrap_workspace error:', error);
  } catch (err) {
    console.error('[onboarding] Exception checking status:', err);
  }

  // ── Safe default: send to dashboard ───────────────────────────────────────
  // Rationale: falsely sending a completed user back to onboarding is far
  // worse than briefly showing a dashboard to an incomplete user (who will
  // be nudged by empty-state UX to finish setup).
  console.warn('[onboarding] Falling back to dashboard (fail-open)');
  return { completed: true, shouldRedirectToDashboard: true, shouldRedirectToOnboarding: false };
}
