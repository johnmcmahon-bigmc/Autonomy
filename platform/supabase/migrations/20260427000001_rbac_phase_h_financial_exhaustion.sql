-- RBAC Phase H — Financial exhaustion + degradation
--
-- Every workspace has a credit pool. LLM spend debits the pool per
-- token_usage_logs row. When the balance crosses a configurable low
-- threshold, an audit event fires so the owner sees it. When it hits
-- zero, the DAG engine's preflight check blocks new executions instead
-- of letting runaway costs accrue.
--
-- Data model:
--   - workspace_credits (one row per org): running balance, lifetime
--     top-up total, low-water threshold, alert-sent markers, exhaustion
--     timestamp.
--   - workspace_credit_ledger: append-only journal of every debit /
--     credit so an owner can reconcile a surprise balance change. Rows
--     carry the source execution_id when available.
--   - AFTER INSERT trigger on token_usage_logs calls the debit path.
--   - preflight_check_workspace_credits(org_id, estimated_cost) — called
--     by the DAG engine before kicking off a new execution. Returns
--     `{allowed, balance_usd, state}`. If state='exhausted' the engine
--     writes rejection_reason='credits_exhausted' and skips execution.
--   - top_up_workspace_credits(org_id, amount_usd) — admin-only; writes
--     a ledger row + resets the alert markers so the next crossing
--     alerts again.
--
-- Admin UI (Security page) shows current balance, threshold, and the
-- last 25 ledger entries. Top-up is exposed as a button gated behind
-- workspace:billing:manage.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. workspace_credits
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.workspace_credits (
  organization_id        UUID PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  balance_usd            DECIMAL(14, 6) NOT NULL DEFAULT 0,
  lifetime_topup_usd     DECIMAL(14, 6) NOT NULL DEFAULT 0,
  lifetime_spend_usd     DECIMAL(14, 6) NOT NULL DEFAULT 0,
  low_threshold_usd      DECIMAL(14, 6) NOT NULL DEFAULT 5.00,
  low_alert_sent_at      TIMESTAMPTZ,
  exhausted_at           TIMESTAMPTZ,
  last_topup_at          TIMESTAMPTZ,
  last_spend_at          TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (balance_usd >= 0 OR balance_usd IS NULL),
  CHECK (low_threshold_usd >= 0)
);

ALTER TABLE public.workspace_credits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workspace_admins_see_own_org_credits"
  ON public.workspace_credits
  FOR SELECT
  USING (
    public.has_permission(
      public.get_current_clerk_user_id(),
      'workspace:admin:manage',
      organization_id,
      NULL
    )
  );

COMMENT ON TABLE public.workspace_credits IS
  'RBAC Phase H — per-workspace credit pool with lifetime accounting and low/exhausted markers.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. workspace_credit_ledger
-- ─────────────────────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.credit_ledger_kind AS ENUM ('debit', 'topup', 'adjustment');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.workspace_credit_ledger (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  kind              public.credit_ledger_kind NOT NULL,
  amount_usd        DECIMAL(14, 6) NOT NULL,      -- positive for topup/adjustment(+), negative for debit
  balance_after_usd DECIMAL(14, 6) NOT NULL,
  source_execution_id UUID,                        -- populated for debit rows
  note              TEXT,
  actor_user_id     TEXT,                          -- who did the topup / adjustment (NULL for trigger debits)
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_ledger_org_created
  ON public.workspace_credit_ledger (organization_id, created_at DESC);

ALTER TABLE public.workspace_credit_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workspace_admins_see_own_org_ledger"
  ON public.workspace_credit_ledger
  FOR SELECT
  USING (
    public.has_permission(
      public.get_current_clerk_user_id(),
      'workspace:admin:manage',
      organization_id,
      NULL
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Permission atoms
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO public.permissions (key, description, category, scope) VALUES
  ('workspace:credits:view',   'View workspace credit balance + ledger',    'billing', 'workspace'),
  ('workspace:credits:topup',  'Top up workspace credits',                  'billing', 'workspace')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('owner', 'workspace', 'workspace:credits:view'),
  ('owner', 'workspace', 'workspace:credits:topup'),
  ('admin', 'workspace', 'workspace:credits:view')
  -- admin can view but not top up (billing is owner-only per the PRD)
ON CONFLICT DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. ensure_workspace_credits — upsert-and-return helper
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.ensure_workspace_credits(p_organization_id UUID)
RETURNS public.workspace_credits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.workspace_credits;
BEGIN
  SELECT * INTO v_row FROM public.workspace_credits WHERE organization_id = p_organization_id;
  IF v_row.organization_id IS NULL THEN
    INSERT INTO public.workspace_credits (organization_id) VALUES (p_organization_id)
      ON CONFLICT (organization_id) DO NOTHING
      RETURNING * INTO v_row;
    IF v_row.organization_id IS NULL THEN
      SELECT * INTO v_row FROM public.workspace_credits WHERE organization_id = p_organization_id;
    END IF;
  END IF;
  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_workspace_credits(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_workspace_credits(UUID) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. debit_workspace_credits — internal; called by trigger on token_usage_logs
--
-- We use a row-level lock (FOR UPDATE) inside the debit path so concurrent
-- token-usage inserts from parallel node executions never race the balance.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.debit_workspace_credits(
  p_organization_id    UUID,
  p_amount_usd         DECIMAL,
  p_source_execution_id UUID DEFAULT NULL,
  p_note               TEXT DEFAULT NULL
) RETURNS public.workspace_credits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row      public.workspace_credits;
  v_was_above_threshold BOOLEAN;
  v_was_above_zero      BOOLEAN;
BEGIN
  IF p_amount_usd IS NULL OR p_amount_usd <= 0 THEN
    SELECT * INTO v_row FROM public.workspace_credits WHERE organization_id = p_organization_id;
    RETURN v_row;
  END IF;

  -- Ensure the row exists, then re-select FOR UPDATE for the lock.
  PERFORM public.ensure_workspace_credits(p_organization_id);
  SELECT * INTO v_row FROM public.workspace_credits
    WHERE organization_id = p_organization_id FOR UPDATE;

  v_was_above_threshold := v_row.balance_usd > v_row.low_threshold_usd;
  v_was_above_zero      := v_row.balance_usd > 0;

  v_row.balance_usd        := GREATEST(v_row.balance_usd - p_amount_usd, 0);
  v_row.lifetime_spend_usd := v_row.lifetime_spend_usd + p_amount_usd;
  v_row.last_spend_at      := now();
  v_row.updated_at         := now();

  -- Cross into "low": raise an audit event and stamp low_alert_sent_at so
  -- we don't spam. Reset on top-up.
  IF v_was_above_threshold AND v_row.balance_usd <= v_row.low_threshold_usd AND v_row.low_alert_sent_at IS NULL THEN
    v_row.low_alert_sent_at := now();
    PERFORM public.log_audit_event(
      'workspace_credits.low_balance',
      'workspace_credits',
      p_organization_id::TEXT,
      jsonb_build_object(
        'balance_usd',       v_row.balance_usd,
        'low_threshold_usd', v_row.low_threshold_usd
      )
    );
  END IF;

  -- Cross into zero: stamp exhausted_at and log. DAG engine's preflight
  -- will read this and refuse to start new executions.
  IF v_was_above_zero AND v_row.balance_usd <= 0 THEN
    v_row.exhausted_at := now();
    PERFORM public.log_audit_event(
      'workspace_credits.exhausted',
      'workspace_credits',
      p_organization_id::TEXT,
      jsonb_build_object('lifetime_spend_usd', v_row.lifetime_spend_usd)
    );
  END IF;

  UPDATE public.workspace_credits SET
    balance_usd        = v_row.balance_usd,
    lifetime_spend_usd = v_row.lifetime_spend_usd,
    last_spend_at      = v_row.last_spend_at,
    low_alert_sent_at  = v_row.low_alert_sent_at,
    exhausted_at       = v_row.exhausted_at,
    updated_at         = v_row.updated_at
    WHERE organization_id = p_organization_id;

  INSERT INTO public.workspace_credit_ledger
    (organization_id, kind, amount_usd, balance_after_usd, source_execution_id, note)
  VALUES
    (p_organization_id, 'debit', -p_amount_usd, v_row.balance_usd, p_source_execution_id, p_note);

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.debit_workspace_credits(UUID, DECIMAL, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.debit_workspace_credits(UUID, DECIMAL, UUID, TEXT) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. Trigger: token_usage_logs -> debit
--
-- Each token usage row knows its execution. We walk execution → star →
-- organization to find the pool to debit.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_token_usage_debit_credits()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org UUID;
BEGIN
  IF NEW.total_cost_usd IS NULL OR NEW.total_cost_usd <= 0 THEN
    RETURN NEW;
  END IF;

  SELECT sd.organization_id INTO v_org
    FROM public.star_executions se
    JOIN public.star_definitions sd ON sd.id = se.star_id
    WHERE se.id = NEW.execution_id;

  IF v_org IS NULL THEN
    -- Can't attribute: leave the usage row, skip the debit. Surfaces in
    -- reconciliation later if it ever happens.
    RETURN NEW;
  END IF;

  PERFORM public.debit_workspace_credits(
    v_org,
    NEW.total_cost_usd,
    NEW.execution_id,
    CONCAT('auto:', COALESCE(NEW.model_id, 'unknown'))
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS token_usage_debit_credits ON public.token_usage_logs;
CREATE TRIGGER token_usage_debit_credits
  AFTER INSERT ON public.token_usage_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_token_usage_debit_credits();

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. preflight_check_workspace_credits — DAG engine entry point
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.preflight_check_workspace_credits(
  p_organization_id UUID,
  p_estimated_cost  DECIMAL DEFAULT 0
) RETURNS TABLE (
  allowed      BOOLEAN,
  balance_usd  DECIMAL,
  state        TEXT,     -- 'healthy' | 'low' | 'exhausted'
  message      TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.workspace_credits;
BEGIN
  SELECT * INTO v_row FROM public.workspace_credits WHERE organization_id = p_organization_id;
  IF v_row.organization_id IS NULL THEN
    -- No pool yet → auto-provision with zero balance treated as exhausted.
    RETURN QUERY SELECT FALSE, 0::DECIMAL, 'exhausted'::TEXT,
      'Workspace has no active credit pool. A workspace owner must top up to continue.'::TEXT;
    RETURN;
  END IF;

  IF v_row.balance_usd <= 0 THEN
    RETURN QUERY SELECT FALSE, v_row.balance_usd, 'exhausted'::TEXT,
      'Credits exhausted. Owner must top up before new executions can start.'::TEXT;
    RETURN;
  END IF;

  IF v_row.balance_usd <= p_estimated_cost THEN
    RETURN QUERY SELECT FALSE, v_row.balance_usd, 'exhausted'::TEXT,
      'Estimated cost exceeds remaining credits.'::TEXT;
    RETURN;
  END IF;

  IF v_row.balance_usd <= v_row.low_threshold_usd THEN
    RETURN QUERY SELECT TRUE, v_row.balance_usd, 'low'::TEXT,
      'Balance below low-water threshold. Top up soon to avoid interruption.'::TEXT;
    RETURN;
  END IF;

  RETURN QUERY SELECT TRUE, v_row.balance_usd, 'healthy'::TEXT, NULL::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.preflight_check_workspace_credits(UUID, DECIMAL) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.preflight_check_workspace_credits(UUID, DECIMAL) TO service_role;
GRANT EXECUTE ON FUNCTION public.preflight_check_workspace_credits(UUID, DECIMAL) TO authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 8. top_up_workspace_credits — owner / billing-manager only
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.top_up_workspace_credits(
  p_user_id         TEXT,
  p_organization_id UUID,
  p_amount_usd      DECIMAL,
  p_note            TEXT DEFAULT NULL
) RETURNS public.workspace_credits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.workspace_credits;
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:credits:topup', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:credits:topup required';
  END IF;
  IF p_amount_usd IS NULL OR p_amount_usd <= 0 THEN
    RAISE EXCEPTION 'amount must be positive';
  END IF;
  IF p_amount_usd > 100000 THEN
    RAISE EXCEPTION 'amount exceeds single-top-up cap of $100,000';
  END IF;

  PERFORM public.ensure_workspace_credits(p_organization_id);
  SELECT * INTO v_row FROM public.workspace_credits
    WHERE organization_id = p_organization_id FOR UPDATE;

  v_row.balance_usd        := v_row.balance_usd + p_amount_usd;
  v_row.lifetime_topup_usd := v_row.lifetime_topup_usd + p_amount_usd;
  v_row.last_topup_at      := now();
  v_row.updated_at         := now();

  -- Reset alert markers so the next crossing fires again.
  IF v_row.balance_usd > v_row.low_threshold_usd THEN
    v_row.low_alert_sent_at := NULL;
  END IF;
  v_row.exhausted_at := NULL;

  UPDATE public.workspace_credits SET
    balance_usd        = v_row.balance_usd,
    lifetime_topup_usd = v_row.lifetime_topup_usd,
    last_topup_at      = v_row.last_topup_at,
    low_alert_sent_at  = v_row.low_alert_sent_at,
    exhausted_at       = v_row.exhausted_at,
    updated_at         = v_row.updated_at
    WHERE organization_id = p_organization_id;

  INSERT INTO public.workspace_credit_ledger
    (organization_id, kind, amount_usd, balance_after_usd, note, actor_user_id)
  VALUES
    (p_organization_id, 'topup', p_amount_usd, v_row.balance_usd, p_note, p_user_id);

  PERFORM public.log_audit_event(
    'workspace_credits.topup',
    'workspace_credits',
    p_organization_id::TEXT,
    jsonb_build_object('amount_usd', p_amount_usd, 'balance_after_usd', v_row.balance_usd, 'note', p_note)
  );

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.top_up_workspace_credits(TEXT, UUID, DECIMAL, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.top_up_workspace_credits(TEXT, UUID, DECIMAL, TEXT) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9. set_credits_low_threshold — admin-only
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_credits_low_threshold(
  p_user_id         TEXT,
  p_organization_id UUID,
  p_threshold_usd   DECIMAL
) RETURNS public.workspace_credits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.workspace_credits;
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:admin:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:admin:manage required';
  END IF;
  IF p_threshold_usd < 0 THEN
    RAISE EXCEPTION 'threshold must be non-negative';
  END IF;

  PERFORM public.ensure_workspace_credits(p_organization_id);
  UPDATE public.workspace_credits SET
    low_threshold_usd = p_threshold_usd,
    -- If new threshold pushes balance back above it, clear the alert marker.
    low_alert_sent_at = CASE WHEN balance_usd > p_threshold_usd THEN NULL ELSE low_alert_sent_at END,
    updated_at        = now()
    WHERE organization_id = p_organization_id
    RETURNING * INTO v_row;

  PERFORM public.log_audit_event(
    'workspace_credits.threshold_changed',
    'workspace_credits',
    p_organization_id::TEXT,
    jsonb_build_object('low_threshold_usd', p_threshold_usd)
  );
  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.set_credits_low_threshold(TEXT, UUID, DECIMAL) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_credits_low_threshold(TEXT, UUID, DECIMAL) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 10. get_workspace_credits_status — read path for UI
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_workspace_credits_status(
  p_user_id         TEXT,
  p_organization_id UUID
) RETURNS TABLE (
  balance_usd          DECIMAL,
  lifetime_topup_usd   DECIMAL,
  lifetime_spend_usd   DECIMAL,
  low_threshold_usd    DECIMAL,
  state                TEXT,
  low_alert_sent_at    TIMESTAMPTZ,
  exhausted_at         TIMESTAMPTZ,
  last_topup_at        TIMESTAMPTZ,
  last_spend_at        TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.workspace_credits;
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:credits:view', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:credits:view required';
  END IF;

  SELECT * INTO v_row FROM public.workspace_credits WHERE organization_id = p_organization_id;
  IF v_row.organization_id IS NULL THEN
    RETURN QUERY SELECT 0::DECIMAL, 0::DECIMAL, 0::DECIMAL, 5.00::DECIMAL,
      'uninitialised'::TEXT, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ,
      NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  RETURN QUERY
    SELECT
      v_row.balance_usd,
      v_row.lifetime_topup_usd,
      v_row.lifetime_spend_usd,
      v_row.low_threshold_usd,
      CASE
        WHEN v_row.balance_usd <= 0 THEN 'exhausted'
        WHEN v_row.balance_usd <= v_row.low_threshold_usd THEN 'low'
        ELSE 'healthy'
      END::TEXT AS state,
      v_row.low_alert_sent_at,
      v_row.exhausted_at,
      v_row.last_topup_at,
      v_row.last_spend_at;
END;
$$;

REVOKE ALL ON FUNCTION public.get_workspace_credits_status(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_workspace_credits_status(TEXT, UUID) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 11. list_workspace_credit_ledger — last N entries for UI
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.list_workspace_credit_ledger(
  p_user_id         TEXT,
  p_organization_id UUID,
  p_limit           INT DEFAULT 25
) RETURNS TABLE (
  id                   UUID,
  kind                 public.credit_ledger_kind,
  amount_usd           DECIMAL,
  balance_after_usd    DECIMAL,
  source_execution_id  UUID,
  note                 TEXT,
  actor_user_id        TEXT,
  created_at           TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:credits:view', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:credits:view required';
  END IF;

  RETURN QUERY
    SELECT l.id, l.kind, l.amount_usd, l.balance_after_usd, l.source_execution_id,
           l.note, l.actor_user_id, l.created_at
      FROM public.workspace_credit_ledger l
      WHERE l.organization_id = p_organization_id
      ORDER BY l.created_at DESC
      LIMIT LEAST(GREATEST(p_limit, 1), 500);
END;
$$;

REVOKE ALL ON FUNCTION public.list_workspace_credit_ledger(TEXT, UUID, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_workspace_credit_ledger(TEXT, UUID, INT) TO service_role;
