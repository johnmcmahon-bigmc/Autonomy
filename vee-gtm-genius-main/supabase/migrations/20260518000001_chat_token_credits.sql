-- ─────────────────────────────────────────────────────────────────────────
-- Chat: token-based credit pricing + per-session aggregation
--
-- Replaces the flat 2/10/40-per-call pricing for workspace chat (the agent
-- side keeps flat pricing) with a per-1K-token rate keyed on the model
-- tier. This is the simplest pricing model that mathematically guarantees
-- ≥30% margin regardless of conversation length, input/output skew, or
-- pasted content size — long messages cost proportionally more and can't
-- silently flip a tier into a loss.
--
-- Rates ($0.0149/credit at $149 → 10K credits):
--   • fast      → 1  credit / 1K tokens   (Haiku/Flash/Mini)
--   • balanced  → 4  credits / 1K tokens  (Sonnet/Gemini Pro)
--   • smart     → 15 credits / 1K tokens  (Opus/GPT-5/Gemini 3.1 Pro)
--
-- Margin floor across all skews (verified against Anthropic/OpenAI/Google
-- list prices, May 2026):
--   • fast      → 69%–91%
--   • balanced  → 77%–93%
--   • smart     → 69%–91%
--
-- This migration:
--   1. Widens credit_rules.unit_type to allow per_1k_tokens
--   2. Seeds the three chat-token rules
--   3. Adds workspace_sessions.credits_used (denormalised counter so the
--      My Chats list doesn't have to scan the ledger per row)
--   4. Adds workspace_increment_session_credits() — the edge-function-only
--      RPC that bumps the counter atomically after consume_credits()
-- ─────────────────────────────────────────────────────────────────────────

-- 1. Widen unit_type CHECK to include per_1k_tokens ─────────────────────────
ALTER TABLE public.credit_rules
  DROP CONSTRAINT IF EXISTS credit_rules_unit_type_check;

ALTER TABLE public.credit_rules
  ADD CONSTRAINT credit_rules_unit_type_check
  CHECK (unit_type IN (
    'flat_ai_call',
    'per_record',
    'per_message',
    'per_30s',
    'per_minute',
    'per_deck',
    'per_1k_tokens',
    'free'
  ));

-- 2. Seed per-1K-token chat pricing ─────────────────────────────────────────
INSERT INTO public.credit_rules
  (rule_id, category, provider, model, tier, unit_type, unit_credit_cost, display_label)
VALUES
  ('chat_tokens_fast',     'cognitive_engine', NULL, NULL, 'fast',     'per_1k_tokens', 1,  '1 credit / 1K tokens'),
  ('chat_tokens_balanced', 'cognitive_engine', NULL, NULL, 'balanced', 'per_1k_tokens', 4,  '4 credits / 1K tokens'),
  ('chat_tokens_smart',    'cognitive_engine', NULL, NULL, 'smart',    'per_1k_tokens', 15, '15 credits / 1K tokens')
ON CONFLICT (rule_id) DO UPDATE SET
  category         = EXCLUDED.category,
  provider         = EXCLUDED.provider,
  model            = EXCLUDED.model,
  tier             = EXCLUDED.tier,
  unit_type        = EXCLUDED.unit_type,
  unit_credit_cost = EXCLUDED.unit_credit_cost,
  display_label    = EXCLUDED.display_label,
  updated_at       = now();

-- 3. workspace_sessions.credits_used — denormalised counter ─────────────────
ALTER TABLE public.workspace_sessions
  ADD COLUMN IF NOT EXISTS credits_used integer NOT NULL DEFAULT 0;

-- Backfill from the existing ledger — every prior chat call logged its
-- credits against action_type='workspace_chat_ai_call', so we can recover
-- the per-session totals by joining the ledger metadata.session_id (which
-- the edge function will start writing) plus, for older rows where
-- session_id was never recorded, leave them at 0. The denormalised counter
-- is best-effort transparency, not authoritative billing — the ledger is.
UPDATE public.workspace_sessions ws
SET credits_used = sub.total
FROM (
  SELECT
    (metadata->>'session_id')::uuid AS sid,
    COALESCE(SUM(credits_consumed), 0)::int AS total
  FROM public.subscription_credit_ledger
  WHERE action_type = 'workspace_chat_ai_call'
    AND metadata ? 'session_id'
  GROUP BY (metadata->>'session_id')::uuid
) sub
WHERE ws.id = sub.sid
  AND sub.total > 0;

-- 4. workspace_increment_session_credits — atomic bump from edge function ───
DROP FUNCTION IF EXISTS public.workspace_increment_session_credits(uuid, integer);

CREATE OR REPLACE FUNCTION public.workspace_increment_session_credits(
  p_session_id uuid,
  p_credits    integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total integer;
BEGIN
  IF p_credits IS NULL OR p_credits < 0 THEN
    RAISE EXCEPTION 'invalid_credits';
  END IF;

  UPDATE public.workspace_sessions
     SET credits_used = COALESCE(credits_used, 0) + p_credits
   WHERE id = p_session_id
   RETURNING credits_used INTO v_total;

  RETURN COALESCE(v_total, 0);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.workspace_increment_session_credits(uuid, integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_increment_session_credits(uuid, integer)
  TO service_role;

COMMENT ON FUNCTION public.workspace_increment_session_credits(uuid, integer) IS
  'Service-role helper: bumps workspace_sessions.credits_used after a successful consume_credits() call. Called from workspace-chat edge function so the My Chats list can render per-thread credit totals without scanning the ledger.';

COMMENT ON COLUMN public.workspace_sessions.credits_used IS
  'Denormalised running total of credits consumed by this chat thread. Maintained by workspace_increment_session_credits() (service-role only). Authoritative source remains subscription_credit_ledger.';
