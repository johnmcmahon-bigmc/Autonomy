-- ============================================================================
-- Autonomy platform — Phase 9b: log every GOV.UK Notify send attempt.
-- ============================================================================
-- Service-role only — this is an audit trail written by govuk-notify-send,
-- not yet surfaced in any UI. Mirrors the existing twilio_messages pattern
-- (a system-of-record table per external channel), scoped to
-- star_executions/node_executions since every send here originates from a
-- deliveryNode, not a standalone integration.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.govuk_notify_notifications (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  star_execution_id   UUID REFERENCES public.star_executions(id) ON DELETE SET NULL,
  node_id             TEXT,
  channel             TEXT NOT NULL CHECK (channel IN ('sms', 'email', 'letter')),
  template_id         TEXT NOT NULL,
  reference           TEXT,
  -- Notify's own notification id once the send succeeds; null on failure.
  notify_notification_id UUID,
  status              TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'skipped')),
  error_message       TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_govuk_notify_notifications_execution
  ON public.govuk_notify_notifications(star_execution_id);

ALTER TABLE public.govuk_notify_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY govuk_notify_notifications_service_bypass ON public.govuk_notify_notifications
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);
