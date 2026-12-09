/**
 * SendGrid Connect — API-key-based integration.
 *
 * POST  { product_id, api_key, data_region, default_sender_email, default_template_id? }
 *   -> Validates the key against SendGrid's /v3/scopes endpoint on the
 *      region-appropriate base URL.
 *   -> Upserts an integration row + encrypted API key.
 *   -> Fires-and-forgets the initial templates+senders sync.
 *   -> Returns { success: true, integration_id, account_name }.
 *
 * Mirrors the Twilio connect pattern (which is API-key, not OAuth).
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Encryption helpers (same AES-GCM pattern as twilio-connect) ──────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null;
  const key = await getCryptoKeyOptional();
  if (!key) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

// ── Region-aware base URL (shared by all sendgrid-* functions) ───────────────
function getSendGridBaseUrl(region: string | null | undefined): string {
  return region === 'eu' ? 'https://api.eu.sendgrid.com' : 'https://api.sendgrid.com';
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    const {
      product_id,
      api_key,
      data_region,
      default_sender_email,
      default_template_id,
    } = await req.json();

    if (!product_id || !api_key || !default_sender_email) {
      return json({ error: 'product_id, api_key, and default_sender_email are required' }, 400);
    }

    const region = data_region === 'eu' ? 'eu' : 'us';

    // Strip whitespace, newlines, zero-width chars, quotes
    const trimmedKey = String(api_key).replace(/[\s\u200B\u200C\u200D\uFEFF"'`]/g, '');
    const trimmedSender = String(default_sender_email).trim();

    console.log(`[sendgrid-connect] Validating key ${trimmedKey.slice(0, 6)}...${trimmedKey.slice(-4)} (${trimmedKey.length} chars) region=${region}`);

    // SendGrid API keys always start with "SG."
    if (!trimmedKey.startsWith('SG.')) {
      return json({
        error: 'Invalid SendGrid API key. SendGrid keys start with "SG.". Find or create one at app.sendgrid.com/settings/api_keys.',
      }, 400);
    }

    const baseUrl = getSendGridBaseUrl(region);

    // ── 1. Validate credentials against SendGrid /v3/scopes ─────────────
    const scopesRes = await fetch(`${baseUrl}/v3/scopes`, {
      headers: {
        Authorization: `Bearer ${trimmedKey}`,
        'Content-Type': 'application/json',
      },
    });

    console.log(`[sendgrid-connect] SendGrid /v3/scopes responded: ${scopesRes.status}`);

    if (!scopesRes.ok) {
      const errText = await scopesRes.text().catch(() => '');
      console.error(`[sendgrid-connect] SendGrid rejected credentials: HTTP ${scopesRes.status}`, errText);
      return json({
        error: `SendGrid rejected the API key (HTTP ${scopesRes.status}). Verify the key has at least "mail.send" scope at app.sendgrid.com/settings/api_keys.`,
      }, 400);
    }

    const scopesBody = await scopesRes.json().catch(() => ({}));
    const scopes: string[] = Array.isArray(scopesBody?.scopes) ? scopesBody.scopes : [];

    // Ensure the key can actually send mail. Full-access keys sometimes return
    // scopes: [] from /v3/scopes — we only hard-fail when an explicit list is
    // present AND mail.send is missing.
    if (scopes.length > 0 && !scopes.includes('mail.send')) {
      return json({
        error: 'The SendGrid API key is missing the "mail.send" scope. Create a new key with Full Access or at least Mail Send permission.',
      }, 400);
    }

    const accountName = `SendGrid — ${trimmedSender}`;

    // ── 2. Upsert integration row ───────────────────────────────────────
    const { data: integration, error: upsertErr } = await supabase
      .from('integrations')
      .upsert(
        {
          product_id,
          integration_type: 'sendgrid',
          account_name: accountName,
          connection_data: {
            data_region: region,
            default_sender_email: trimmedSender,
            default_template_id: default_template_id ?? null,
            scopes,
          },
          last_synced_at: null,
        },
        { onConflict: 'product_id,integration_type' },
      )
      .select('id')
      .single();

    if (upsertErr) throw upsertErr;
    const integrationId = integration.id;

    // ── 3. Store encrypted API key ──────────────────────────────────────
    const encryptedKey = await encryptToken(trimmedKey);
    await supabase.from('integration_secrets').upsert(
      {
        integration_id: integrationId,
        encrypted_access_token: encryptedKey,
        encrypted_refresh_token: null,
        key_id: 'v1',
      },
      { onConflict: 'integration_id' },
    );

    // ── 4. Fire-and-forget initial sync (templates + senders) ──────────
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    try {
      // Intentionally not awaited — the connect flow returns immediately.
      fetch(`${supabaseUrl}/functions/v1/sendgrid-sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${serviceKey}`,
        },
        body: JSON.stringify({
          integration_id: integrationId,
          sync_types: ['templates', 'senders'],
          sync_source: 'initial',
        }),
      }).catch((e) => console.warn('[sendgrid-connect] initial sync dispatch failed:', e));
    } catch (e) {
      console.warn('[sendgrid-connect] initial sync dispatch threw:', e);
    }

    console.log(`[sendgrid-connect] Integration created: ${integrationId}, account: ${accountName}`);

    return json({ success: true, integration_id: integrationId, account_name: accountName });
  } catch (err: any) {
    console.error('sendgrid-connect error:', err);
    return json({ error: err?.message ?? 'Internal error' }, 500);
  }
});
