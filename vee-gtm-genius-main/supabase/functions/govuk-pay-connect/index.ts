// ─────────────────────────────────────────────────────────────────────────
// govuk-pay-connect
//
// Real per-organisation GOV.UK Pay credential storage, replacing the
// single shared GOVUK_PAY_API_KEY / GOVUK_PAY_WEBHOOK_SECRET Supabase
// secrets. Mirrors govuk-notify-connect / sendgrid-connect / twilio-connect:
// validate the API key against the real API first, then upsert a
// public_sector_integrations row + an AES-GCM encrypted secret row.
//
// POST { organization_id, api_key, webhook_secret?, user_id }
//   -> Validates the API key with a harmless read-only call
//      (GET /v1/payments — search payments, no params required, sends
//      nothing, safe to call with real production credentials repeatedly).
//   -> The webhook secret is NOT independently verifiable against GOV.UK
//      Pay's API — it's a value the org pastes in when configuring their
//      own webhook subscription in the GOV.UK Pay admin dashboard, and
//      GOV.UK Pay itself never gives an API back to check it. It's stored
//      as-is (encrypted) once entered; correctness is only proven the
//      first time a real webhook arrives and its signature verifies.
//   -> Upserts public_sector_integrations (organization_id, integration_type
//      = 'govuk_pay') + public_sector_integration_secrets (encrypted key +
//      encrypted webhook secret).
//   -> Returns { success: true, integration_id, webhook_url } — the
//      webhook_url is org-specific (?organization_id=<uuid>) and must be
//      pasted into the org's own GOV.UK Pay webhook subscription config so
//      govuk-pay-webhook can resolve which org's credentials/executions a
//      given delivery belongs to (see that function for the routing side).
// ─────────────────────────────────────────────────────────────────────────
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const DEFAULT_BASE_URL = 'https://publicapi.payments.service.gov.uk/v1';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ── Encryption (same AES-GCM pattern as govuk-notify-connect/sendgrid-connect) ──
// Fails closed: a public-sector credential is never stored in plaintext.
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

async function getCryptoKey(): Promise<CryptoKey> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) throw new Error('Secure credential storage is not configured. Contact an administrator.');
  let raw: Uint8Array;
  try {
    raw = Uint8Array.from(atob(keyB64), (c) => c.charCodeAt(0));
  } catch {
    throw new Error('Secure credential storage is misconfigured. Contact an administrator.');
  }
  try {
    return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  } catch {
    throw new Error('Secure credential storage is misconfigured. Contact an administrator.');
  }
}

async function encryptSecret(plain: string): Promise<string> {
  const key = await getCryptoKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

interface ConnectRequest {
  organization_id?: string;
  api_key?: string;
  webhook_secret?: string;
  user_id?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: ConnectRequest;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const { organization_id, api_key, webhook_secret, user_id } = body;
  if (!organization_id || !api_key) {
    return json({ error: 'organization_id and api_key are required' }, 400);
  }

  const trimmedKey = String(api_key).replace(/[\s\u200B\u200C\u200D\uFEFF"'`]/g, '');
  if (trimmedKey.length < 20) {
    return json({ error: 'That doesn\'t look like a GOV.UK Pay API key.' }, 400);
  }
  const trimmedWebhookSecret = webhook_secret ? String(webhook_secret).replace(/[\s\u200B\u200C\u200D\uFEFF"'`]/g, '') : null;

  const baseUrl = Deno.env.get('GOVUK_PAY_BASE_URL') || DEFAULT_BASE_URL;

  try {
    const validateRes = await fetch(`${baseUrl}/payments`, {
      headers: { Authorization: `Bearer ${trimmedKey}` },
    });

    if (!validateRes.ok) {
      const errBody = await validateRes.text().catch(() => '');
      console.error('[govuk-pay-connect] validation failed:', validateRes.status, errBody);
      return json({
        error: `GOV.UK Pay rejected the API key (HTTP ${validateRes.status}). Check the key in your GOV.UK Pay admin dashboard.`,
      }, 400);
    }

    const { data: integration, error: upsertErr } = await admin
      .from('public_sector_integrations')
      .upsert(
        {
          organization_id,
          integration_type: 'govuk_pay',
          account_name: 'GOV.UK Pay',
          status: 'connected',
          last_validated_at: new Date().toISOString(),
          connected_by: user_id ?? null,
        },
        { onConflict: 'organization_id,integration_type' },
      )
      .select('id')
      .single();
    if (upsertErr) throw upsertErr;

    const encryptedKey = await encryptSecret(trimmedKey);
    const encryptedWebhookSecret = trimmedWebhookSecret ? await encryptSecret(trimmedWebhookSecret) : null;
    const { error: secretErr } = await admin
      .from('public_sector_integration_secrets')
      .upsert(
        {
          integration_id: integration.id,
          encrypted_api_key: encryptedKey,
          encrypted_webhook_secret: encryptedWebhookSecret,
        },
        { onConflict: 'integration_id' },
      );
    if (secretErr) throw secretErr;

    const webhookUrl = `${supabaseUrl}/functions/v1/govuk-pay-webhook?organization_id=${organization_id}`;

    return json({ success: true, integration_id: integration.id, webhook_url: webhookUrl });
  } catch (err) {
    console.error('[govuk-pay-connect] error:', err);
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});
