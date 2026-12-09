-- ─────────────────────────────────────────────────────────────────────────
-- Star execution credit accounting
--
-- Three pieces:
--   1. credits_used column on star_executions — denormalised running total
--      that XFlow renders directly (no USD-to-credits conversion fudge).
--   2. Backfill of credits_used from token_usage_logs for any execution
--      that ran before consume_credits() existed in the schema (the function
--      was defined in 20260515000007 but the runtime was already live).
--   3. Refresh of get_star_executions_for_user() to surface credits_used.
--
-- Also bumps subscription_credit_balances.credits_used to match the
-- backfill so the Billing page reflects historical usage that escaped the
-- ledger. Future runs maintain credits_used through consume_credits +
-- explicit star_executions update in star-executor.
-- ─────────────────────────────────────────────────────────────────────────

-- 1. credits_used column (idempotent)
ALTER TABLE public.star_executions
  ADD COLUMN IF NOT EXISTS credits_used INTEGER NOT NULL DEFAULT 0;

-- 2. Tier-credit helper (mirrors aiTierForModel + creditsForTier in star-executor)
CREATE OR REPLACE FUNCTION public._tier_credits_for_model(p_model TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v TEXT := LOWER(COALESCE(p_model, ''));
BEGIN
  IF v ~ '(gpt-5-nano|haiku|flash|nano|2-0-flash|gemini-3-flash)' THEN
    RETURN 2;
  END IF;
  IF v ~ '(gpt-5-mini|sonnet|gemini-2\.5-pro|mini|gpt-4\.1$|gpt-4o-mini|2-0-pro|2-0$)' THEN
    RETURN 10;
  END IF;
  RETURN 40;
END;
$$;

-- 3. Backfill star_executions.credits_used from token_usage_logs.
--    Only touches rows where credits_used is still 0 (default), so re-running
--    the migration is safe and runtime-debited rows are preserved.
WITH credit_totals AS (
  SELECT execution_id,
         SUM(public._tier_credits_for_model(model_id))::INTEGER AS total
    FROM public.token_usage_logs
   WHERE execution_id IS NOT NULL
   GROUP BY execution_id
)
UPDATE public.star_executions se
   SET credits_used = ct.total
  FROM credit_totals ct
 WHERE ct.execution_id = se.id
   AND se.credits_used = 0
   AND ct.total > 0;

-- 4. Mirror the backfill into subscription_credit_balances.credits_used so
--    the Billing page reflects historical usage. Match each star_execution
--    to the org's active credit period by created_at.
WITH org_credits AS (
  SELECT sd.organization_id,
         SUM(se.credits_used)::INTEGER AS total,
         MIN(se.created_at) AS earliest
    FROM public.star_executions se
    JOIN public.star_definitions sd ON sd.id = se.star_id
   WHERE se.credits_used > 0
   GROUP BY sd.organization_id
)
UPDATE public.subscription_credit_balances scb
   SET credits_used = LEAST(
         oc.total,
         COALESCE(scb.included_credits, 0) + COALESCE(scb.trial_credits, 0)
       ),
       updated_at = now()
  FROM org_credits oc
 WHERE scb.organization_id = oc.organization_id
   AND scb.credit_period_end >= oc.earliest
   AND scb.credit_period_start <= now()
   AND scb.credits_used = 0;

-- 5. Refresh get_star_executions_for_user to include credits_used.
--    DROP first because changing return type is incompatible with CREATE OR REPLACE.
DROP FUNCTION IF EXISTS public.get_star_executions_for_user(TEXT, UUID);
DROP FUNCTION IF EXISTS public.get_star_executions_for_user(TEXT);

CREATE OR REPLACE FUNCTION public.get_star_executions_for_user(
  p_user_id TEXT,
  p_star_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id                  UUID,
  star_id             UUID,
  star_name           TEXT,
  star_direction      TEXT,
  status              TEXT,
  trigger_type        TEXT,
  trigger_payload     JSONB,
  outputs             JSONB,
  total_cost_usd      NUMERIC,
  credits_used        INTEGER,
  approval_decision   TEXT,
  approved_by         TEXT,
  rejection_reason    TEXT,
  awaiting_async_node TEXT,
  started_at          TIMESTAMPTZ,
  completed_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    se.id,
    se.star_id,
    sd.name                                  AS star_name,
    sd.direction                             AS star_direction,
    se.status,
    se.trigger_type,
    se.trigger_payload,
    se.outputs,
    se.total_cost_usd,
    se.credits_used,
    se.approval_decision,
    se.approved_by,
    se.rejection_reason,
    se.awaiting_async_node,
    se.started_at,
    se.completed_at,
    se.created_at
  FROM public.star_executions se
  JOIN public.star_definitions sd ON sd.id = se.star_id
  WHERE sd.organization_id IN (
    SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
     WHERE tm.user_id = p_user_id
  )
    AND (p_star_id IS NULL OR se.star_id = p_star_id)
  ORDER BY se.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_star_executions_for_user(TEXT, UUID)
  TO authenticated, anon, service_role;

-- 6. Service-role helper for star-executor to keep credits_used in sync.
CREATE OR REPLACE FUNCTION public.increment_execution_credits(
  p_execution_id UUID,
  p_credits      INTEGER
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_credits IS NULL OR p_credits < 0 THEN RETURN; END IF;
  UPDATE public.star_executions
     SET credits_used = COALESCE(credits_used, 0) + p_credits
   WHERE id = p_execution_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.increment_execution_credits(UUID, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_execution_credits(UUID, INTEGER)
  TO service_role;

NOTIFY pgrst, 'reload schema';
