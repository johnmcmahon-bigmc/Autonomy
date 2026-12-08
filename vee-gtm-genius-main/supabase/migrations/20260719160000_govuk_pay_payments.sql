-- ============================================================================
-- Autonomy platform — Phase 10: GOV.UK Pay integration. Real payment
-- creation + webhook-driven resolution, per docs/prds/govuk-pay-node-design.md.
-- ============================================================================
-- Service-role only — an audit trail written by govuk-pay-create-payment
-- and updated by govuk-pay-webhook, not yet surfaced in any UI. Mirrors the
-- govuk_notify_notifications pattern (Phase 9b).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.govuk_pay_payments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  star_execution_id   UUID REFERENCES public.star_executions(id) ON DELETE SET NULL,
  node_id             TEXT,
  -- GOV.UK Pay's own payment id once creation succeeds; null on a failed
  -- create attempt (nothing to reference yet).
  payment_id          TEXT,
  reference           TEXT NOT NULL,
  amount_pence         INTEGER NOT NULL,
  -- Mirrors GOV.UK Pay's own state.status vocabulary, plus a local 'failed'
  -- for create-attempt failures that never got a GOV.UK Pay status at all.
  status              TEXT NOT NULL CHECK (status IN ('created', 'started', 'submitted', 'success', 'failed', 'cancelled', 'error')),
  resumed_at          TIMESTAMPTZ,
  error_message       TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_govuk_pay_payments_execution
  ON public.govuk_pay_payments(star_execution_id);
CREATE INDEX IF NOT EXISTS idx_govuk_pay_payments_payment_id
  ON public.govuk_pay_payments(payment_id);

CREATE TRIGGER set_govuk_pay_payments_updated_at
  BEFORE UPDATE ON public.govuk_pay_payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.govuk_pay_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY govuk_pay_payments_service_bypass ON public.govuk_pay_payments
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);
