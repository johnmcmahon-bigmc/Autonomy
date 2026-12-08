// ─────────────────────────────────────────────────────────────────────────
// Shared per-organisation credential resolution for Public Sector connectors
// (GOV.UK Notify, GOV.UK Pay). Reads `public_sector_integrations` +
// `public_sector_integration_secrets` (see the govuk-notify-connect /
// govuk-pay-connect edge functions, which write these rows), decrypting
// with the same AES-GCM/ENCRYPTION_KEY convention as sendgrid-send.
//
// Every resolver returns `null` rather than throwing when an org has no
// connected credential — callers fall back to the global
// GOVUK_NOTIFY_API_KEY / GOVUK_PAY_API_KEY / GOVUK_PAY_WEBHOOK_SECRET
// Supabase secrets, so existing demo/seeded content that predates this
// per-org system keeps working unchanged.
// ─────────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function getCryptoKey(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
}

async function decryptSecret(encrypted: string): Promise<string> {
  if (!encrypted.includes(':')) return encrypted; // plaintext passthrough (no ENCRYPTION_KEY at connect time)
  const key = await getCryptoKey();
  if (!key) return encrypted;
  const [ivB64, cipherB64] = encrypted.split(':');
  const iv = b64ToBytes(ivB64);
  const cipher = b64ToBytes(cipherB64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

interface IntegrationRow {
  id: string;
}

interface SecretRow {
  encrypted_api_key: string | null;
  encrypted_webhook_secret: string | null;
}

async function loadSecret(
  admin: SupabaseClient,
  organizationId: string,
  integrationType: 'govuk_notify' | 'govuk_pay',
): Promise<SecretRow | null> {
  const { data: integration } = await admin
    .from('public_sector_integrations')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('integration_type', integrationType)
    .eq('status', 'connected')
    .maybeSingle<IntegrationRow>();
  if (!integration) return null;

  const { data: secret } = await admin
    .from('public_sector_integration_secrets')
    .select('encrypted_api_key, encrypted_webhook_secret')
    .eq('integration_id', integration.id)
    .maybeSingle<SecretRow>();
  if (!secret) return null;

  return secret;
}

/**
 * Resolves the GOV.UK Notify API key for an organisation, falling back to
 * the global GOVUK_NOTIFY_API_KEY secret when no org-specific credential is
 * connected yet.
 */
export async function resolveGovUkNotifyApiKey(
  admin: SupabaseClient,
  organizationId: string | null | undefined,
): Promise<string | null> {
  if (organizationId) {
    const secret = await loadSecret(admin, organizationId, 'govuk_notify');
    if (secret?.encrypted_api_key) {
      return await decryptSecret(secret.encrypted_api_key);
    }
  }
  return Deno.env.get('GOVUK_NOTIFY_API_KEY') ?? null;
}

export interface GovUkPayCredentials {
  apiKey: string;
  webhookSecret: string | null;
}

/**
 * Resolves GOV.UK Pay credentials for an organisation, falling back to the
 * global GOVUK_PAY_API_KEY / GOVUK_PAY_WEBHOOK_SECRET secrets when no
 * org-specific credential is connected yet.
 */
export async function resolveGovUkPayCredentials(
  admin: SupabaseClient,
  organizationId: string | null | undefined,
): Promise<GovUkPayCredentials | null> {
  if (organizationId) {
    const secret = await loadSecret(admin, organizationId, 'govuk_pay');
    if (secret?.encrypted_api_key) {
      const apiKey = await decryptSecret(secret.encrypted_api_key);
      const webhookSecret = secret.encrypted_webhook_secret
        ? await decryptSecret(secret.encrypted_webhook_secret)
        : null;
      return { apiKey, webhookSecret };
    }
  }
  const globalApiKey = Deno.env.get('GOVUK_PAY_API_KEY');
  if (!globalApiKey) return null;
  return { apiKey: globalApiKey, webhookSecret: Deno.env.get('GOVUK_PAY_WEBHOOK_SECRET') ?? null };
}

/**
 * Resolves GOV.UK Pay credentials by organisation_id when only the
 * webhook secret is needed to verify a signature (govuk-pay-webhook doesn't
 * know which org a payment belongs to until the signature is verified and
 * the payment is looked up — see that function's ?organization_id= query
 * param convention).
 */
export async function resolveGovUkPayWebhookSecret(
  admin: SupabaseClient,
  organizationId: string | null | undefined,
): Promise<string | null> {
  const creds = await resolveGovUkPayCredentials(admin, organizationId);
  return creds?.webhookSecret ?? null;
}
