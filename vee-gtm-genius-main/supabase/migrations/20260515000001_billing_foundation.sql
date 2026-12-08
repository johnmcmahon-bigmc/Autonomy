-- ─────────────────────────────────────────────────────────────────────────
-- Billing foundation — Stripe-backed subscription model
--
-- Adds the data layer that the in-app /settings/billing page reads from
-- and the stripe-webhook edge function writes to. Subscriptions attach to
-- `organizations` (the existing top-level tenant). The PRD's "workspace"
-- limit (e.g. "Up to 3 workspaces") maps to `teams` within an org; the
-- limit is stored as `workspace_limit` on plan_entitlements for naming
-- alignment with the PRD, but enforcement of team-creation is deferred.
--
-- Distinct from the existing workspace_credits table (USD-denominated
-- top-up balance, owner-only). This migration introduces a credits-
-- denominated subscription balance with monthly allocation/reset, plus
-- an append-only ledger for usage attribution.
--
-- Note on monthly credit allocation for annual subscribers: get_billing_summary
-- performs lazy roll-forward (inserts the next period's row when the
-- caller's current period has ended). A pg_cron job that fires resets
-- on the dot is a follow-up.
-- ─────────────────────────────────────────────────────────────────────────

-- 1. organizations — billing columns ───────────────────────────────────────
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS stripe_customer_id        TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id    TEXT,
  ADD COLUMN IF NOT EXISTS stripe_price_id           TEXT,
  ADD COLUMN IF NOT EXISTS plan_key                  TEXT,
  ADD COLUMN IF NOT EXISTS billing_cadence           TEXT,
  ADD COLUMN IF NOT EXISTS subscription_status       TEXT,
  ADD COLUMN IF NOT EXISTS billing_period_start      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS billing_period_end        TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_end                 TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end      BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_method_brand      TEXT,
  ADD COLUMN IF NOT EXISTS payment_method_last4      TEXT,
  ADD COLUMN IF NOT EXISTS payment_method_exp_month  SMALLINT,
  ADD COLUMN IF NOT EXISTS payment_method_exp_year   SMALLINT;

DO $$ BEGIN
  ALTER TABLE public.organizations
    ADD CONSTRAINT organizations_plan_key_check
    CHECK (plan_key IS NULL OR plan_key IN ('pro', 'max', 'ultra'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.organizations
    ADD CONSTRAINT organizations_billing_cadence_check
    CHECK (billing_cadence IS NULL OR billing_cadence IN ('monthly', 'annual'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE public.organizations
    ADD CONSTRAINT organizations_subscription_status_check
    CHECK (subscription_status IS NULL OR subscription_status IN
      ('trialing','active','past_due','canceled','unpaid','incomplete','incomplete_expired'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS organizations_stripe_customer_id_idx
  ON public.organizations (stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS organizations_stripe_subscription_id_idx
  ON public.organizations (stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;

-- 2. plan_entitlements — read-only plan catalogue ──────────────────────────
CREATE TABLE IF NOT EXISTS public.plan_entitlements (
  plan_key                            TEXT PRIMARY KEY
                                      CHECK (plan_key IN ('pro','max','ultra')),
  monthly_credits                     INTEGER NOT NULL,
  trial_credits                       INTEGER NOT NULL DEFAULT 0,
  workspace_limit                     INTEGER,                -- NULL = unlimited
  workflow_concurrency_limit          INTEGER,                -- NULL = custom/unlimited
  agent_interaction_concurrency_limit INTEGER,                -- NULL = custom/unlimited
  enablement_hub_limit                INTEGER,                -- NULL = all
  audit_log_retention_days            INTEGER,                -- NULL = unlimited/custom
  rbac_level                          TEXT NOT NULL,          -- basic | granular | bespoke
  queue_priority                      TEXT NOT NULL,          -- standard | priority | dedicated
  support_level                       TEXT NOT NULL,          -- standard | priority | dedicated_csm
  sso_enabled                         BOOLEAN NOT NULL DEFAULT false,
  scim_enabled                        BOOLEAN NOT NULL DEFAULT false,
  overage_rate_per_1000_cents         INTEGER NOT NULL,       -- e.g. 1500 for $15
  created_at                          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                          TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.plan_entitlements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "plan_entitlements_read_all" ON public.plan_entitlements;
CREATE POLICY "plan_entitlements_read_all"
  ON public.plan_entitlements FOR SELECT
  USING (true);

INSERT INTO public.plan_entitlements
  (plan_key, monthly_credits, trial_credits, workspace_limit,
   workflow_concurrency_limit, agent_interaction_concurrency_limit,
   enablement_hub_limit, audit_log_retention_days,
   rbac_level, queue_priority, support_level,
   sso_enabled, scim_enabled, overage_rate_per_1000_cents)
VALUES
  ('pro',   10000,  2500, 1,    5,  10, 1,   30,  'basic',    'standard',  'standard',     false, false, 1500),
  ('max',   50000,     0, 3,   25,  50, 2,  365,  'granular', 'priority',  'priority',     false, false, 1200),
  ('ultra',250000,     0, NULL,NULL,NULL,NULL,NULL,'bespoke', 'dedicated', 'dedicated_csm', true,  true,  1000)
ON CONFLICT (plan_key) DO UPDATE SET
  monthly_credits                     = EXCLUDED.monthly_credits,
  trial_credits                       = EXCLUDED.trial_credits,
  workspace_limit                     = EXCLUDED.workspace_limit,
  workflow_concurrency_limit          = EXCLUDED.workflow_concurrency_limit,
  agent_interaction_concurrency_limit = EXCLUDED.agent_interaction_concurrency_limit,
  enablement_hub_limit                = EXCLUDED.enablement_hub_limit,
  audit_log_retention_days            = EXCLUDED.audit_log_retention_days,
  rbac_level                          = EXCLUDED.rbac_level,
  queue_priority                      = EXCLUDED.queue_priority,
  support_level                       = EXCLUDED.support_level,
  sso_enabled                         = EXCLUDED.sso_enabled,
  scim_enabled                        = EXCLUDED.scim_enabled,
  overage_rate_per_1000_cents         = EXCLUDED.overage_rate_per_1000_cents,
  updated_at                          = now();

-- 3. subscription_credit_balances — per-period credit allocation ──────────
CREATE TABLE IF NOT EXISTS public.subscription_credit_balances (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  credit_period_start   TIMESTAMPTZ NOT NULL,
  credit_period_end     TIMESTAMPTZ NOT NULL,
  included_credits      INTEGER NOT NULL DEFAULT 0,
  trial_credits         INTEGER NOT NULL DEFAULT 0,
  credits_used          INTEGER NOT NULL DEFAULT 0,
  overage_credits       INTEGER NOT NULL DEFAULT 0,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, credit_period_start)
);

CREATE INDEX IF NOT EXISTS scb_org_period_idx
  ON public.subscription_credit_balances (organization_id, credit_period_end DESC);

ALTER TABLE public.subscription_credit_balances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "scb_org_members_read" ON public.subscription_credit_balances;
CREATE POLICY "scb_org_members_read"
  ON public.subscription_credit_balances FOR SELECT
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- 4. subscription_credit_ledger — append-only usage audit trail ───────────
CREATE TABLE IF NOT EXISTS public.subscription_credit_ledger (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  team_id             UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  user_id             TEXT,
  plan_key            TEXT,
  billing_cadence     TEXT,
  action_type         TEXT NOT NULL,
  agent_id            UUID,
  workflow_id         UUID,
  credits_consumed    INTEGER NOT NULL,
  provider            TEXT,
  model               TEXT,
  metadata            JSONB,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS scl_org_created_idx
  ON public.subscription_credit_ledger (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS scl_created_idx
  ON public.subscription_credit_ledger (created_at DESC);

ALTER TABLE public.subscription_credit_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "scl_org_members_read" ON public.subscription_credit_ledger;
CREATE POLICY "scl_org_members_read"
  ON public.subscription_credit_ledger FOR SELECT
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- 5. billing_invoices — Stripe invoice cache for the table view ───────────
CREATE TABLE IF NOT EXISTS public.billing_invoices (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  stripe_invoice_id     TEXT UNIQUE,
  issued_at             TIMESTAMPTZ NOT NULL,
  amount_cents          INTEGER NOT NULL,
  currency              TEXT NOT NULL DEFAULT 'usd',
  status                TEXT NOT NULL,            -- paid | open | uncollectible | void | draft
  hosted_invoice_url    TEXT,
  pdf_url               TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS billing_invoices_org_issued_idx
  ON public.billing_invoices (organization_id, issued_at DESC);

ALTER TABLE public.billing_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "billing_invoices_org_members_read" ON public.billing_invoices;
CREATE POLICY "billing_invoices_org_members_read"
  ON public.billing_invoices FOR SELECT
  USING (
    organization_id IN (
      SELECT t.organization_id
      FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- 6. stripe_webhook_events — idempotency log ──────────────────────────────
CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  event_id      TEXT PRIMARY KEY,
  event_type    TEXT NOT NULL,
  received_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;
-- Service-role only; no public policies. The stripe-webhook function uses
-- the service-role key which bypasses RLS.

-- 7. get_billing_summary RPC ──────────────────────────────────────────────
-- SECURITY DEFINER so it can read across organization rows the caller has
-- access to via team_members. Performs lazy roll-forward: if the active
-- balance row's credit_period_end has passed, insert the next period's row
-- (and zero credits_used) before returning. Annual subscribers thus get
-- monthly drips on first visit after a month rolls over.
CREATE OR REPLACE FUNCTION public.get_billing_summary(p_organization_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller TEXT;
  v_member_count INTEGER;
  v_org RECORD;
  v_plan RECORD;
  v_balance RECORD;
  v_next_period_start TIMESTAMPTZ;
  v_next_period_end TIMESTAMPTZ;
  v_credits_remaining INTEGER;
  v_percent_used INTEGER;
BEGIN
  v_caller := public.get_current_clerk_user_id();
  IF v_caller IS NULL OR v_caller = '' THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT COUNT(*) INTO v_member_count
  FROM public.teams t
  JOIN public.team_members tm ON tm.team_id = t.id
  WHERE t.organization_id = p_organization_id
    AND tm.user_id = v_caller;

  IF v_member_count = 0 THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT * INTO v_org FROM public.organizations WHERE id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found';
  END IF;

  -- No subscription yet
  IF v_org.plan_key IS NULL THEN
    RETURN jsonb_build_object(
      'plan_key',                 NULL,
      'plan_name',                NULL,
      'billing_cadence',          NULL,
      'subscription_status',      NULL,
      'billing_period_end',       NULL,
      'trial_end',                NULL,
      'cancel_at_period_end',     v_org.cancel_at_period_end,
      'included_credits',         0,
      'trial_credits',            0,
      'credits_used',             0,
      'credits_remaining',        0,
      'overage_credits',          0,
      'percent_used',             0,
      'overage_rate_per_1000_cents', NULL,
      'workspace_limit',          NULL,
      'workflow_concurrency_limit', NULL,
      'agent_interaction_concurrency_limit', NULL,
      'support_level',            NULL,
      'payment_method_brand',     v_org.payment_method_brand,
      'payment_method_last4',     v_org.payment_method_last4,
      'payment_method_exp_month', v_org.payment_method_exp_month,
      'payment_method_exp_year',  v_org.payment_method_exp_year
    );
  END IF;

  SELECT * INTO v_plan FROM public.plan_entitlements WHERE plan_key = v_org.plan_key;

  -- Find the active balance row (latest by period_end)
  SELECT * INTO v_balance
    FROM public.subscription_credit_balances
   WHERE organization_id = p_organization_id
   ORDER BY credit_period_end DESC
   LIMIT 1;

  -- Lazy roll-forward: if the active period has ended, insert the next monthly window.
  -- This drives monthly credit drips for annual subscribers without a cron job.
  IF FOUND AND v_balance.credit_period_end IS NOT NULL AND v_balance.credit_period_end <= now() THEN
    v_next_period_start := v_balance.credit_period_end;
    v_next_period_end   := v_balance.credit_period_end + INTERVAL '1 month';
    -- Walk forward in case multiple months elapsed (e.g. dormant org)
    WHILE v_next_period_end < now() LOOP
      v_next_period_start := v_next_period_end;
      v_next_period_end   := v_next_period_end + INTERVAL '1 month';
    END LOOP;

    INSERT INTO public.subscription_credit_balances
      (organization_id, credit_period_start, credit_period_end,
       included_credits, trial_credits, credits_used, overage_credits)
    VALUES
      (p_organization_id, v_next_period_start, v_next_period_end,
       v_plan.monthly_credits, 0, 0, 0)
    ON CONFLICT (organization_id, credit_period_start) DO NOTHING;

    SELECT * INTO v_balance
      FROM public.subscription_credit_balances
     WHERE organization_id = p_organization_id
     ORDER BY credit_period_end DESC
     LIMIT 1;
  END IF;

  v_credits_remaining := COALESCE(v_balance.included_credits, 0) + COALESCE(v_balance.trial_credits, 0) - COALESCE(v_balance.credits_used, 0);
  IF v_credits_remaining < 0 THEN v_credits_remaining := 0; END IF;

  IF COALESCE(v_balance.included_credits, 0) + COALESCE(v_balance.trial_credits, 0) > 0 THEN
    v_percent_used := LEAST(100, (COALESCE(v_balance.credits_used, 0) * 100)
                             / GREATEST(1, COALESCE(v_balance.included_credits, 0) + COALESCE(v_balance.trial_credits, 0)));
  ELSE
    v_percent_used := 0;
  END IF;

  RETURN jsonb_build_object(
    'plan_key',                 v_org.plan_key,
    'plan_name',                INITCAP(v_org.plan_key),
    'billing_cadence',          v_org.billing_cadence,
    'subscription_status',      v_org.subscription_status,
    'billing_period_end',       v_org.billing_period_end,
    'trial_end',                v_org.trial_end,
    'cancel_at_period_end',     v_org.cancel_at_period_end,
    'included_credits',         COALESCE(v_balance.included_credits, 0),
    'trial_credits',            COALESCE(v_balance.trial_credits, 0),
    'credits_used',             COALESCE(v_balance.credits_used, 0),
    'credits_remaining',        v_credits_remaining,
    'overage_credits',          COALESCE(v_balance.overage_credits, 0),
    'percent_used',             v_percent_used,
    'overage_rate_per_1000_cents', v_plan.overage_rate_per_1000_cents,
    'workspace_limit',          v_plan.workspace_limit,
    'workflow_concurrency_limit', v_plan.workflow_concurrency_limit,
    'agent_interaction_concurrency_limit', v_plan.agent_interaction_concurrency_limit,
    'support_level',            v_plan.support_level,
    'payment_method_brand',     v_org.payment_method_brand,
    'payment_method_last4',     v_org.payment_method_last4,
    'payment_method_exp_month', v_org.payment_method_exp_month,
    'payment_method_exp_year',  v_org.payment_method_exp_year
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_billing_summary(UUID) TO authenticated, anon, service_role;

-- 8. Dev seed (idempotent, gated) ─────────────────────────────────────────
-- Optionally seed orgs that have no Stripe customer ID set with a Max-annual
-- subscription so the Billing page renders meaningfully against real data
-- in local/dev envs before Stripe is configured. Skipped automatically once
-- any org in the project has a stripe_customer_id (i.e. a real subscription).
DO $$
DECLARE
  v_should_seed BOOLEAN;
  v_org RECORD;
BEGIN
  SELECT NOT EXISTS (SELECT 1 FROM public.organizations WHERE stripe_customer_id IS NOT NULL)
    INTO v_should_seed;

  IF NOT v_should_seed THEN RETURN; END IF;

  FOR v_org IN SELECT id FROM public.organizations WHERE plan_key IS NULL LOOP
    -- Note: payment_method_* columns deliberately left NULL. The Billing
    -- page renders the honest "No payment method on file" empty state
    -- until the Stripe webhook populates real values via syncPaymentMethod
    -- on checkout.session.completed.
    UPDATE public.organizations
       SET plan_key                  = 'max',
           billing_cadence           = 'annual',
           subscription_status       = 'active',
           billing_period_start      = date_trunc('month', now() - INTERVAL '4 months'),
           billing_period_end        = date_trunc('month', now() - INTERVAL '4 months') + INTERVAL '1 year',
           trial_end                 = NULL,
           cancel_at_period_end      = false
     WHERE id = v_org.id;

    INSERT INTO public.subscription_credit_balances
      (organization_id, credit_period_start, credit_period_end,
       included_credits, trial_credits, credits_used, overage_credits)
    VALUES
      (v_org.id,
       date_trunc('month', now()),
       date_trunc('month', now()) + INTERVAL '1 month',
       50000, 0, 31240, 0)
    ON CONFLICT (organization_id, credit_period_start) DO NOTHING;

    INSERT INTO public.billing_invoices
      (organization_id, issued_at, amount_cents, currency, status)
    VALUES
      (v_org.id, date_trunc('month', now() - INTERVAL '1 month') + INTERVAL '29 days', 498800, 'usd', 'paid'),
      (v_org.id, date_trunc('month', now() - INTERVAL '2 months') + INTERVAL '30 days', 498800, 'usd', 'paid'),
      (v_org.id, date_trunc('month', now() - INTERVAL '3 months') + INTERVAL '28 days', 498800, 'usd', 'paid'),
      (v_org.id, date_trunc('month', now() - INTERVAL '4 months') + INTERVAL '30 days', 498800, 'usd', 'paid')
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;

-- ─────────────────────────────────────────────────────────────────────────
COMMENT ON TABLE public.plan_entitlements IS
  'Read-only plan catalogue. Source of truth for credits/limits/governance per plan_key. Edited only via migration.';
COMMENT ON TABLE public.subscription_credit_balances IS
  'Per-period subscription credit allocation. Distinct from workspace_credits (USD top-up). One row per org per credit period; webhook inserts a fresh row each invoice.paid; get_billing_summary lazily rolls forward annual subscribers.';
COMMENT ON TABLE public.subscription_credit_ledger IS
  'Append-only audit trail of credit-consuming actions. Populated by runtime engines (Stars, chat, asset gen) — integration is a follow-up plan.';
COMMENT ON TABLE public.billing_invoices IS
  'Cache of Stripe invoices for the in-app invoices table view. Populated by the stripe-webhook edge function on invoice.paid / invoice.payment_failed.';
COMMENT ON TABLE public.stripe_webhook_events IS
  'Idempotency log for stripe-webhook. Webhook upserts event_id and short-circuits on duplicate.';
