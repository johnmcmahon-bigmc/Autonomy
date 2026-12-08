-- ─────────────────────────────────────────────────────────────────────────
-- credit_rules + consume_credits()
--
-- Centralises Vee's credit pricing (PRD §28) so edge functions don't
-- hardcode tier→credit numbers and the agent-builder UI can render labels
-- from a single source of truth. Also introduces the canonical entry point
-- for runtime credit consumption: a SECURITY DEFINER function that locks
-- the active balance row, increments credits_used (with overage spillover),
-- and appends a ledger row in one transaction.
--
-- Free connective-tissue actions (HubSpot sync, Slack post, formatting)
-- can still call consume_credits with credits_consumed=0 — the ledger row
-- is then logged for the "free value visibility" panel (PRD §25).
-- ─────────────────────────────────────────────────────────────────────────

-- 1. credit_rules — central pricing config ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.credit_rules (
  rule_id           TEXT PRIMARY KEY,
  category          TEXT NOT NULL
                    CHECK (category IN (
                      'cognitive_engine',
                      'premium_data',
                      'premium_delivery',
                      'generative_assets',
                      'connective_tissue'
                    )),
  provider          TEXT,                              -- e.g. openai, anthropic, clay, twilio, heygen
  model             TEXT,                              -- e.g. gpt5, gemini-3.1-pro
  tier              TEXT
                    CHECK (tier IS NULL OR tier IN ('fast','balanced','smart')),
  unit_type         TEXT NOT NULL
                    CHECK (unit_type IN (
                      'flat_ai_call',
                      'per_record',
                      'per_message',
                      'per_30s',
                      'per_minute',
                      'per_deck',
                      'free'
                    )),
  unit_credit_cost  INTEGER NOT NULL CHECK (unit_credit_cost >= 0),
  display_label     TEXT,                              -- human label e.g. "10 credits / contact"
  is_active         BOOLEAN NOT NULL DEFAULT true,
  effective_from    TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS credit_rules_lookup_idx
  ON public.credit_rules (category, provider, tier) WHERE is_active = true;

ALTER TABLE public.credit_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "credit_rules_read_all" ON public.credit_rules;
CREATE POLICY "credit_rules_read_all"
  ON public.credit_rules FOR SELECT
  USING (true);

-- Seed the PRD §23.4 + §28.2 rules. Tier-only "fallback" rules (no provider)
-- let callers pass just the tier when they don't know the exact model.
INSERT INTO public.credit_rules
  (rule_id, category, provider, model, tier, unit_type, unit_credit_cost, display_label)
VALUES
  -- Cognitive engine — tier fallbacks
  ('cog_fast',                 'cognitive_engine', NULL,        NULL,                'fast',     'flat_ai_call', 2,   '2 credits'),
  ('cog_balanced',             'cognitive_engine', NULL,        NULL,                'balanced', 'flat_ai_call', 10,  '10 credits'),
  ('cog_smart',                'cognitive_engine', NULL,        NULL,                'smart',    'flat_ai_call', 40,  '40 credits'),
  -- Cognitive engine — model-specific (PRD §23.4)
  ('cog_openai_gpt5_nano',     'cognitive_engine', 'openai',    'gpt5-nano',         'fast',     'flat_ai_call', 2,   '2 credits'),
  ('cog_google_flash',         'cognitive_engine', 'google',    'gemini-2.5-flash',  'fast',     'flat_ai_call', 2,   '2 credits'),
  ('cog_anthropic_haiku',      'cognitive_engine', 'anthropic', 'claude-haiku-4-5',  'fast',     'flat_ai_call', 2,   '2 credits'),
  ('cog_openai_gpt5_mini',     'cognitive_engine', 'openai',    'gpt5-mini',         'balanced', 'flat_ai_call', 10,  '10 credits'),
  ('cog_google_pro_25',        'cognitive_engine', 'google',    'gemini-2.5-pro',    'balanced', 'flat_ai_call', 10,  '10 credits'),
  ('cog_anthropic_sonnet',     'cognitive_engine', 'anthropic', 'claude-sonnet-4-6', 'balanced', 'flat_ai_call', 10,  '10 credits'),
  ('cog_openai_gpt5',          'cognitive_engine', 'openai',    'gpt5',              'smart',    'flat_ai_call', 40,  '40 credits'),
  ('cog_google_pro_31',        'cognitive_engine', 'google',    'gemini-3.1-pro',    'smart',    'flat_ai_call', 40,  '40 credits'),
  ('cog_anthropic_opus',       'cognitive_engine', 'anthropic', 'claude-opus-4-7',   'smart',    'flat_ai_call', 40,  '40 credits'),
  -- Premium data
  ('data_clay',                'premium_data',     'clay',      NULL,                NULL,       'per_record',   10,  '10 credits / contact'),
  ('data_apollo',              'premium_data',     'apollo',    NULL,                NULL,       'per_record',   10,  '10 credits / contact'),
  ('data_zoominfo',            'premium_data',     'zoominfo',  NULL,                NULL,       'per_record',   10,  '10 credits / contact'),
  -- Premium delivery
  ('delivery_twilio_sms',      'premium_delivery', 'twilio',    'sms',               NULL,       'per_message',  5,   '5 credits / message'),
  ('delivery_twilio_whatsapp', 'premium_delivery', 'twilio',    'whatsapp',          NULL,       'per_message',  15,  '15 credits / message'),
  -- Generative assets
  ('gen_elevenlabs',           'generative_assets','elevenlabs',NULL,                NULL,       'per_30s',      30,  '30 credits / 30 seconds'),
  ('gen_gamma',                'generative_assets','gamma',     NULL,                NULL,       'per_deck',     50,  '50 credits / deck'),
  ('gen_heygen',               'generative_assets','heygen',    NULL,                NULL,       'per_minute',   200, '200 credits / minute'),
  ('gen_synthesia',            'generative_assets','synthesia', NULL,                NULL,       'per_minute',   200, '200 credits / minute'),
  -- Free connective tissue (single rule; specific provider not needed)
  ('connective_free',          'connective_tissue',NULL,        NULL,                NULL,       'free',         0,   '0 credits')
ON CONFLICT (rule_id) DO UPDATE SET
  category         = EXCLUDED.category,
  provider         = EXCLUDED.provider,
  model            = EXCLUDED.model,
  tier             = EXCLUDED.tier,
  unit_type        = EXCLUDED.unit_type,
  unit_credit_cost = EXCLUDED.unit_credit_cost,
  display_label    = EXCLUDED.display_label,
  updated_at       = now();

-- 2. consume_credits — runtime entry point ─────────────────────────────────
-- Service-role only. Edge functions invoke after a successful provider call.
-- Returns the post-deduction snapshot so callers can surface it on receipts.
CREATE OR REPLACE FUNCTION public.consume_credits(
  p_organization_id  UUID,
  p_team_id          UUID,
  p_user_id          TEXT,
  p_action_type      TEXT,
  p_credits_consumed INTEGER,
  p_provider         TEXT     DEFAULT NULL,
  p_model            TEXT     DEFAULT NULL,
  p_agent_id         UUID     DEFAULT NULL,
  p_workflow_id      UUID     DEFAULT NULL,
  p_metadata         JSONB    DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org             RECORD;
  v_balance         RECORD;
  v_total_allowance INTEGER;
  v_remaining       INTEGER;
  v_overage_added   INTEGER := 0;
  v_credits_used_after INTEGER;
BEGIN
  IF p_credits_consumed IS NULL OR p_credits_consumed < 0 THEN
    RAISE EXCEPTION 'invalid_credits_consumed';
  END IF;

  -- Read plan key/cadence so the ledger row carries authoritative attribution.
  SELECT id, plan_key, billing_cadence
    INTO v_org
    FROM public.organizations
   WHERE id = p_organization_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'organization_not_found';
  END IF;

  -- Free / 0-credit actions: log only, no balance write.
  IF p_credits_consumed = 0 THEN
    INSERT INTO public.subscription_credit_ledger
      (organization_id, team_id, user_id, plan_key, billing_cadence,
       action_type, agent_id, workflow_id, credits_consumed, provider, model, metadata)
    VALUES
      (p_organization_id, p_team_id, p_user_id, v_org.plan_key, v_org.billing_cadence,
       p_action_type, p_agent_id, p_workflow_id, 0, p_provider, p_model, p_metadata);

    RETURN jsonb_build_object(
      'credits_consumed', 0,
      'overage_added',    0
    );
  END IF;

  -- Lock the active balance row for update so concurrent calls serialise.
  SELECT * INTO v_balance
    FROM public.subscription_credit_balances
   WHERE organization_id = p_organization_id
   ORDER BY credit_period_end DESC
   LIMIT 1
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no_active_credit_period';
  END IF;

  v_total_allowance := COALESCE(v_balance.included_credits, 0)
                      + COALESCE(v_balance.trial_credits, 0);
  v_remaining       := v_total_allowance - COALESCE(v_balance.credits_used, 0);

  IF v_remaining >= p_credits_consumed THEN
    -- Fully covered by plan allowance.
    UPDATE public.subscription_credit_balances
       SET credits_used = credits_used + p_credits_consumed,
           updated_at   = now()
     WHERE id = v_balance.id;
  ELSE
    -- Partial or full overage. credits_used always reflects the gross
    -- usage; overage_credits tracks the portion above plan.
    v_overage_added := p_credits_consumed - GREATEST(v_remaining, 0);
    UPDATE public.subscription_credit_balances
       SET credits_used    = credits_used + p_credits_consumed,
           overage_credits = overage_credits + v_overage_added,
           updated_at      = now()
     WHERE id = v_balance.id;
  END IF;

  v_credits_used_after := COALESCE(v_balance.credits_used, 0) + p_credits_consumed;

  INSERT INTO public.subscription_credit_ledger
    (organization_id, team_id, user_id, plan_key, billing_cadence,
     action_type, agent_id, workflow_id, credits_consumed, provider, model, metadata)
  VALUES
    (p_organization_id, p_team_id, p_user_id, v_org.plan_key, v_org.billing_cadence,
     p_action_type, p_agent_id, p_workflow_id, p_credits_consumed, p_provider, p_model, p_metadata);

  RETURN jsonb_build_object(
    'credits_consumed',   p_credits_consumed,
    'overage_added',      v_overage_added,
    'credits_used_total', v_credits_used_after,
    'credits_remaining',  GREATEST(0, v_total_allowance - v_credits_used_after),
    'plan_allowance',     v_total_allowance
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.consume_credits(
  UUID, UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, UUID, UUID, JSONB
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_credits(
  UUID, UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, UUID, UUID, JSONB
) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────
COMMENT ON TABLE public.credit_rules IS
  'Central credit pricing config (PRD §28). Read-only to clients; writes via migration only.';
COMMENT ON FUNCTION public.consume_credits(UUID, UUID, TEXT, TEXT, INTEGER, TEXT, TEXT, UUID, UUID, JSONB) IS
  'Service-role entry point for credit consumption. Locks the active balance row, increments credits_used (with overage spillover), appends a ledger row, returns the post-deduction snapshot. PRD §10.1, §10.4, §27.';
