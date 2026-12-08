-- ============================================================================
-- Autonomy platform — real per-organisation credentials for Public Sector
-- connectors (GOV.UK Notify, GOV.UK Pay, and future ones), replacing the
-- single shared GOVUK_NOTIFY_API_KEY / GOVUK_PAY_API_KEY / GOVUK_PAY_WEBHOOK_SECRET
-- Supabase Edge Function secrets.
-- ============================================================================
-- Deliberately a NEW, parallel pair of tables rather than extending the
-- existing GTM-side `integrations`/`integration_secrets` (product_id-scoped
-- — Public Sector has no "product" concept at all, only organization_id).
-- Mirrors that pair's proven shape/security posture exactly:
--   - public_sector_integrations: one row per (organization, connector),
--     staff-readable via anon+Clerk RLS so a connection status is visible
--     in the UI, service-role for writes (the connect edge function does
--     the actual write after validating against the real API).
--   - public_sector_integration_secrets: the encrypted credential values,
--     service-role ONLY — never anon-readable, exactly like
--     integration_secrets. AES-GCM encrypted with the same shared
--     ENCRYPTION_KEY every other *-connect edge function already uses
--     (sendgrid-connect, twilio-connect) — the encryption key is a single
--     app-level secret; each org's actual credential VALUE is what's
--     stored per-row, encrypted.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.public_sector_integrations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  integration_type  TEXT NOT NULL CHECK (integration_type IN ('govuk_notify', 'govuk_pay')),
  account_name      TEXT,
  connection_data   JSONB NOT NULL DEFAULT '{}'::jsonb,
  status            TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'error')),
  last_validated_at TIMESTAMPTZ,
  connected_by      TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, integration_type)
);

CREATE INDEX IF NOT EXISTS idx_public_sector_integrations_org
  ON public.public_sector_integrations(organization_id);

CREATE TRIGGER set_public_sector_integrations_updated_at
  BEFORE UPDATE ON public.public_sector_integrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.public_sector_integrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY psi_service_bypass ON public.public_sector_integrations
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

CREATE POLICY psi_anon_select ON public.public_sector_integrations
  FOR SELECT TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- Disconnect happens directly via RLS DELETE (cascades to the secrets row)
-- rather than a dedicated edge function — there's nothing privileged about
-- removing a connection, only about creating/validating one.
CREATE POLICY psi_anon_delete ON public.public_sector_integrations
  FOR DELETE TO anon
  USING (
    organization_id IN (
      SELECT t.organization_id FROM public.teams t
      JOIN public.team_members tm ON tm.team_id = t.id
      WHERE tm.user_id = public.get_current_clerk_user_id()
    )
  );

-- ── public_sector_integration_secrets ────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.public_sector_integration_secrets (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id           UUID NOT NULL UNIQUE REFERENCES public.public_sector_integrations(id) ON DELETE CASCADE,
  encrypted_api_key        TEXT,
  -- Only GOV.UK Pay uses this — a separate secret to authenticate GOV.UK
  -- Pay's webhook *to* this app, never the same value as the API key
  -- (which authenticates this app *to* GOV.UK Pay).
  encrypted_webhook_secret TEXT,
  key_id                   TEXT NOT NULL DEFAULT 'v1',
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER set_public_sector_integration_secrets_updated_at
  BEFORE UPDATE ON public.public_sector_integration_secrets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.public_sector_integration_secrets ENABLE ROW LEVEL SECURITY;

CREATE POLICY psis_service_bypass ON public.public_sector_integration_secrets
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);
