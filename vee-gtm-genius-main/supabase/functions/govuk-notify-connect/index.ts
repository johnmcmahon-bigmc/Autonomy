// ─────────────────────────────────────────────────────────────────────────
// govuk-notify-connect
//
// Real per-organisation GOV.UK Notify credential storage, replacing the
// single shared GOVUK_NOTIFY_API_KEY Supabase secret. Mirrors the proven
// sendgrid-connect/twilio-connect pattern: validate the key against the
// real API first, then upsert a public_sector_integrations row + an
// AES-GCM encrypted secret row.
//
// POST { organization_id, api_key, user_id }
//   -> Validates the key by signing a JWT and making a harmless read-only
//      call (GET /v2/notifications — lists recent notifications,
//      sends nothing). GOV.UK Notify has no lightweight "whoami"/scopes
//      endpoint like SendGrid's /v3/scopes, so this doubles as both
//      validation and a smoke test that the key can actually authenticate.
//   -> Upserts public_sector_integrations (organization_id, integration_type
//      = 'govuk_notify') + public_sector_integration_secrets (encrypted key).
//   -> Returns { success: true, integration_id }.
// ─────────────────────────────────────────────────────────────────────────
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const NOTIFY_BASE_URL = 'https://api.notifications.service.gov.uk';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ── JWT signing (same scheme as govuk-notify-send) ──────────────────────
function base64url(bytes: Uint8Array): string {
  let str = '';
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function parseApiKey(apiKey: string): { serviceId: string; secret: string } {
  const tail = apiKey.slice(-73);
  return { serviceId: tail.slice(0, 36), secret: tail.slice(37) };
}

async function createNotifyJwt(serviceId: string, secret: string): Promise<string> {
  const header = { typ: 'JWT', alg: 'HS256' };
  const payload = { iss: serviceId, iat: Math.floor(Date.now() / 1000) };
  const encoder = new TextEncoder();
  const headerB64 = base64url(encoder.encode(JSON.stringify(header)));
  const payloadB64 = base64url(encoder.encode(JSON.stringify(payload)));
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput));
  return `${signingInput}.${base64url(new Uint8Array(signature))}`;
}

// ── Encryption (same AES-GCM pattern as sendgrid-connect/twilio-connect) ──
// Fails closed: a public-sector credential is never stored in plaintext.
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

class SecureStorageUnavailable extends Error {}

async function getCryptoKey(): Promise<CryptoKey> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) throw new SecureStorageUnavailable('Secure credential storage is not configured. Contact an administrator.');
  let raw: Uint8Array;
  try {
    raw = Uint8Array.from(atob(keyB64), (c) => c.charCodeAt(0));
  } catch {
    throw new SecureStorageUnavailable('Secure credential storage is misconfigured. Contact an administrator.');
  }
  try {
    return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  } catch {
    throw new SecureStorageUnavailable('Secure credential storage is misconfigured. Contact an administrator.');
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
  user_id?: string;
  /** 'test' validates the credential and returns diagnostics without storing anything. */
  mode?: 'connect' | 'test';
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

  const { organization_id, api_key, user_id, mode } = body;
  const isTestOnly = mode === 'test';
  if (!organization_id || !api_key) {
    return json({ error: 'organization_id and api_key are required' }, 400);
  }

  const trimmedKey = String(api_key).replace(/[\s\u200B\u200C\u200D\uFEFF"'`]/g, '');
  if (trimmedKey.length < 73) {
    return json({ error: 'That doesn\'t look like a GOV.UK Notify API key — expected format "<name>-<service_id>-<secret>".' }, 400);
  }

  try {
    const { serviceId, secret } = parseApiKey(trimmedKey);
    const jwt = await createNotifyJwt(serviceId, secret);

    const validateRes = await fetch(`${NOTIFY_BASE_URL}/v2/notifications`, {
      headers: { Authorization: `Bearer ${jwt}` },
    });

    if (!validateRes.ok) {
      const errBody = await validateRes.text().catch(() => '');
      console.error('[govuk-notify-connect] validation failed:', validateRes.status, errBody);
      let providerMessage = '';
      try {
        const parsed = JSON.parse(errBody) as { errors?: Array<{ message?: string }>; message?: string };
        providerMessage = parsed.errors?.map((e) => e.message).filter(Boolean).join(' ') || parsed.message || '';
      } catch {
        providerMessage = errBody;
      }
      return json({
        error: `GOV.UK Notify rejected the API key (HTTP ${validateRes.status})${providerMessage ? `: ${providerMessage}` : ''}. Check the key on your service's API integration page at notifications.service.gov.uk.`,
        stage: 'credential_rejected',
      }, 400);
    }
    await validateRes.text().catch(() => '');

    // Template diagnostics — lets the UI show which templates the key can
    // actually address, so "send test email" isn't a guess.
    let templates: Array<{ id: string; name: string; type: string }> = [];
    try {
      const tplRes = await fetch(`${NOTIFY_BASE_URL}/v2/templates`, { headers: { Authorization: `Bearer ${jwt}` } });
      if (tplRes.ok) {
        const tplBody = await tplRes.json() as { templates?: Array<{ id: string; name: string; type: string }> };
        templates = (tplBody.templates ?? []).map((t) => ({ id: t.id, name: t.name, type: t.type }));
      } else {
        await tplRes.text().catch(() => '');
      }
    } catch (err) {
      console.warn('[govuk-notify-connect] template listing failed (non-fatal):', err);
    }

    const keyName = trimmedKey.slice(0, Math.max(0, trimmedKey.length - 74)) || 'GOV.UK Notify';
    const validatedAt = new Date().toISOString();

    if (isTestOnly) {
      return json({ success: true, tested: true, service_id: serviceId, account_name: keyName, templates, validated_at: validatedAt });
    }

    // Encrypt before writing anything: a public-sector credential must never
    // be stored in plaintext, so an unconfigured ENCRYPTION_KEY fails closed
    // rather than silently downgrading storage.
    const encryptedKey = await encryptSecret(trimmedKey);

    const { data: integration, error: upsertErr } = await admin
      .from('public_sector_integrations')
      .upsert(
        {
          organization_id,
          integration_type: 'govuk_notify',
          account_name: keyName,
          status: 'connected',
          last_validated_at: validatedAt,
          connected_by: user_id ?? null,
        },
        { onConflict: 'organization_id,integration_type' },
      )
      .select('id')
      .single();
    if (upsertErr) throw upsertErr;

    const { error: secretErr } = await admin
      .from('public_sector_integration_secrets')
      .upsert(
        { integration_id: integration.id, encrypted_api_key: encryptedKey },
        { onConflict: 'integration_id' },
      );
    if (secretErr) throw secretErr;

    return json({ success: true, integration_id: integration.id, account_name: keyName, service_id: serviceId, templates, validated_at: validatedAt });
  } catch (err) {
    if (err instanceof SecureStorageUnavailable) {
      console.error('[govuk-notify-connect] secure storage unavailable:', err.message);
      return json({ error: err.message, stage: 'encryption_unavailable' }, 503);
    }
    console.error('[govuk-notify-connect] error:', err);
    return json({ error: err instanceof Error ? err.message : 'Unknown error', stage: 'server_error' }, 500);
  }
});
