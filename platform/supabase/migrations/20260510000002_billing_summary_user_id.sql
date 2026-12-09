-- Fix: add p_user_id parameter to get_billing_summary so the frontend can
-- call it without a Clerk JWT in the Supabase session (the anon client uses
-- the publishable key only; get_current_clerk_user_id() returns null).
-- Matches the pattern used by get_active_messaging_house, insert_value_proposition_with_rls, etc.

CREATE OR REPLACE FUNCTION public.get_billing_summary(
  p_organization_id UUID,
  p_user_id         TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member_count   INTEGER;
  v_org            RECORD;
  v_plan           RECORD;
  v_balance        RECORD;
  v_next_start     TIMESTAMPTZ;
  v_next_end       TIMESTAMPTZ;
  v_remaining      INTEGER;
  v_pct            INTEGER;
BEGIN
  IF p_user_id IS NULL OR p_user_id = '' THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT COUNT(*) INTO v_member_count
  FROM public.teams t
  JOIN public.team_members tm ON tm.team_id = t.id
  WHERE t.organization_id = p_organization_id
    AND tm.user_id = p_user_id;

  IF v_member_count = 0 THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT * INTO v_org FROM public.organizations WHERE id = p_organization_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Organization not found'; END IF;

  IF v_org.plan_key IS NULL THEN
    RETURN jsonb_build_object(
      'plan_key', NULL, 'plan_name', NULL, 'billing_cadence', NULL,
      'subscription_status', NULL, 'billing_period_end', NULL,
      'trial_end', NULL, 'cancel_at_period_end', v_org.cancel_at_period_end,
      'included_credits', 0, 'trial_credits', 0, 'credits_used', 0,
      'credits_remaining', 0, 'overage_credits', 0, 'percent_used', 0,
      'overage_rate_per_1000_cents', NULL, 'workspace_limit', NULL,
      'workflow_concurrency_limit', NULL, 'agent_interaction_concurrency_limit', NULL,
      'support_level', NULL,
      'payment_method_brand', v_org.payment_method_brand,
      'payment_method_last4', v_org.payment_method_last4,
      'payment_method_exp_month', v_org.payment_method_exp_month,
      'payment_method_exp_year', v_org.payment_method_exp_year
    );
  END IF;

  SELECT * INTO v_plan FROM public.plan_entitlements WHERE plan_key = v_org.plan_key;

  SELECT * INTO v_balance
  FROM public.subscription_credit_balances
  WHERE organization_id = p_organization_id
  ORDER BY credit_period_end DESC LIMIT 1;

  IF FOUND AND v_balance.credit_period_end IS NOT NULL AND v_balance.credit_period_end <= now() THEN
    v_next_start := v_balance.credit_period_end;
    v_next_end   := v_balance.credit_period_end + INTERVAL '1 month';
    WHILE v_next_end < now() LOOP
      v_next_start := v_next_end;
      v_next_end   := v_next_end + INTERVAL '1 month';
    END LOOP;
    INSERT INTO public.subscription_credit_balances
      (organization_id, credit_period_start, credit_period_end, included_credits, trial_credits, credits_used, overage_credits)
    VALUES
      (p_organization_id, v_next_start, v_next_end, v_plan.monthly_credits, 0, 0, 0)
    ON CONFLICT (organization_id, credit_period_start) DO NOTHING;
    SELECT * INTO v_balance FROM public.subscription_credit_balances
    WHERE organization_id = p_organization_id ORDER BY credit_period_end DESC LIMIT 1;
  END IF;

  v_remaining := GREATEST(0,
    COALESCE(v_balance.included_credits,0) + COALESCE(v_balance.trial_credits,0) - COALESCE(v_balance.credits_used,0));

  IF COALESCE(v_balance.included_credits,0) + COALESCE(v_balance.trial_credits,0) > 0 THEN
    v_pct := LEAST(100, (COALESCE(v_balance.credits_used,0) * 100)
              / GREATEST(1, COALESCE(v_balance.included_credits,0) + COALESCE(v_balance.trial_credits,0)));
  ELSE v_pct := 0; END IF;

  RETURN jsonb_build_object(
    'plan_key',                  v_org.plan_key,
    'plan_name',                 INITCAP(v_org.plan_key),
    'billing_cadence',           v_org.billing_cadence,
    'subscription_status',       v_org.subscription_status,
    'billing_period_end',        v_org.billing_period_end,
    'trial_end',                 v_org.trial_end,
    'cancel_at_period_end',      v_org.cancel_at_period_end,
    'included_credits',          COALESCE(v_balance.included_credits,0),
    'trial_credits',             COALESCE(v_balance.trial_credits,0),
    'credits_used',              COALESCE(v_balance.credits_used,0),
    'credits_remaining',         v_remaining,
    'overage_credits',           COALESCE(v_balance.overage_credits,0),
    'percent_used',              v_pct,
    'overage_rate_per_1000_cents', v_plan.overage_rate_per_1000_cents,
    'workspace_limit',           v_plan.workspace_limit,
    'workflow_concurrency_limit', v_plan.workflow_concurrency_limit,
    'agent_interaction_concurrency_limit', v_plan.agent_interaction_concurrency_limit,
    'support_level',             v_plan.support_level,
    'payment_method_brand',      v_org.payment_method_brand,
    'payment_method_last4',      v_org.payment_method_last4,
    'payment_method_exp_month',  v_org.payment_method_exp_month,
    'payment_method_exp_year',   v_org.payment_method_exp_year
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_billing_summary(UUID, TEXT) TO authenticated, anon, service_role;

-- Force PostgREST to reload its schema cache so the new (UUID, TEXT) overload
-- is immediately callable from the client without a server restart.
NOTIFY pgrst, 'reload schema';
