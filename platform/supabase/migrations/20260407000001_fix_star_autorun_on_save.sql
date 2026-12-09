-- ── Fix: Stars no longer auto-run on save ────────────────────────────────────
-- Previously the manage_star_next_run_at trigger fired on every save because
-- update_star_definition always issues `trigger_config = COALESCE(...)` (and
-- friends) — and PostgreSQL's "UPDATE OF column" trigger semantics fire
-- whenever those columns appear in the SET list, regardless of whether the
-- value actually changed. Combined with the fallback `next_run_at := NOW()`
-- branch, this caused saved canvas changes to inadvertently trigger an
-- execution within a minute, burning AI credits unnecessarily.
--
-- New rules — agents only run when:
--   a) the user explicitly clicks Run, or
--   b) the cron scheduler legitimately fires the next matching minute.
--
-- The trigger now ONLY primes next_run_at on a true state transition:
--   • INSERT of a new schedule+enabled star
--   • UPDATE that flips enabled from false → true
--   • UPDATE that changes trigger_type to 'schedule'
-- All other saves (canvas tweaks, name/description edits, action_chain
-- changes, etc.) leave next_run_at completely untouched.

CREATE OR REPLACE FUNCTION public.manage_star_next_run_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  -- Always clear next_run_at when the star is no longer a scheduled+enabled trigger.
  IF NEW.trigger_type IS DISTINCT FROM 'schedule' OR NEW.enabled = false THEN
    NEW.next_run_at := NULL;
    RETURN NEW;
  END IF;

  -- INSERT path: brand-new schedule+enabled star — prime it once so the
  -- scheduler can pick it up on its next legitimate cron occurrence.
  IF (TG_OP = 'INSERT') THEN
    IF NEW.next_run_at IS NULL THEN
      NEW.next_run_at := NOW();
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE path: only re-prime next_run_at on a real transition into the
  -- "scheduled & enabled" state. Saving canvas, editing trigger_config alone,
  -- or any other field update must NOT advance the run schedule.
  IF (TG_OP = 'UPDATE') THEN
    DECLARE
      transitioned_to_enabled  boolean := (OLD.enabled = false AND NEW.enabled = true);
      transitioned_to_schedule boolean := (OLD.trigger_type IS DISTINCT FROM 'schedule'
                                            AND NEW.trigger_type = 'schedule');
    BEGIN
      IF (transitioned_to_enabled OR transitioned_to_schedule)
         AND NEW.next_run_at IS NULL THEN
        NEW.next_run_at := NOW();
      END IF;
      -- Otherwise: leave next_run_at as-is. This is the critical change —
      -- previously we always reset NULL → NOW(), causing runs on every save.
    END;
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger definition is unchanged — only the function body has been updated.
-- (Re-create defensively in case the trigger was dropped between deployments.)
DROP TRIGGER IF EXISTS trg_manage_star_next_run_at ON public.star_definitions;
CREATE TRIGGER trg_manage_star_next_run_at
  BEFORE INSERT OR UPDATE OF trigger_type, enabled, trigger_config
  ON public.star_definitions
  FOR EACH ROW EXECUTE FUNCTION public.manage_star_next_run_at();
