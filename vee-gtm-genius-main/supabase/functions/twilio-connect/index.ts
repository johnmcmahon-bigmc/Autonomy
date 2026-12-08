/**
 * Twilio Connect — API-key-based integration (SID + Auth Token).
 *
 * POST  { product_id, account_sid, auth_token, from_number }
 *   -> Validates credentials against Twilio Accounts API
 *   -> Upserts an integration record + encrypted secret
 *   -> Returns { success: true, integration_id, account_name }
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Encryption helpers (same AES-GCM pattern as elevenlabs-connect) ──────────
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
    const { product_id, account_sid, auth_token, from_number } = await req.json();
    if (!product_id || !account_sid || !auth_token) {
      return json({ error: 'product_id, account_sid, and auth_token are required' }, 400);
    }

    // Strip whitespace, newlines, zero-width chars, quotes
    const trimmedSid = account_sid.replace(/[\s\u200B\u200C\u200D\uFEFF"'`]/g, '');
    const trimmedToken = auth_token.replace(/[\s\u200B\u200C\u200D\uFEFF"'`]/g, '');
    const trimmedFrom = (from_number ?? '').replace(/[\s\u200B\u200C\u200D\uFEFF"'`]/g, '');

    console.log(`[twilio-connect] Validating SID: ${trimmedSid.slice(0, 6)}...${trimmedSid.slice(-4)} (${trimmedSid.length} chars)`);

    // Validate SID format — must start with AC (Account SID)
    if (!trimmedSid.startsWith('AC')) {
      return json({
        error: `Invalid Account SID. Twilio Account SIDs start with "AC". You provided one starting with "${trimmedSid.slice(0, 2)}". Find your Account SID at twilio.com/console.`,
      }, 400);
    }

    // ── 1. Validate credentials against Twilio ─────────────────────────
    const twilioRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${trimmedSid}.json`, {
      headers: {
        Authorization: 'Basic ' + btoa(`${trimmedSid}:${trimmedToken}`),
        'Content-Type': 'application/json',
      },
    });

    console.log(`[twilio-connect] Twilio API responded: ${twilioRes.status}`);

    if (!twilioRes.ok) {
      const errText = await twilioRes.text();
      console.error(`[twilio-connect] Twilio rejected credentials: HTTP ${twilioRes.status}`, errText);
      return json({
        error: `Twilio rejected the credentials (HTTP ${twilioRes.status}). Verify your Account SID and Auth Token at twilio.com/console.`,
      }, 400);
    }

    const twilioData = await twilioRes.json();
    const friendlyName = twilioData.friendly_name ?? 'Twilio Account';
    const accountStatus = twilioData.status ?? 'active';
    const accountName = `Twilio — ${friendlyName}`;

    // ── 2. Upsert integration record ────────────────────────────────────
    const { data: integration, error: upsertErr } = await supabase
      .from('integrations')
      .upsert(
        {
          product_id,
          integration_type: 'twilio',
          account_name: accountName,
          connection_data: {
            account_sid: trimmedSid,
            from_number: trimmedFrom,
            account_status: accountStatus,
          },
          last_synced_at: null,
        },
        { onConflict: 'product_id,integration_type' },
      )
      .select('id')
      .single();

    if (upsertErr) throw upsertErr;
    const integrationId = integration.id;

    // ── 3. Store encrypted Auth Token ───────────────────────────────────
    const encryptedToken = await encryptToken(trimmedToken);
    await supabase.from('integration_secrets').upsert(
      {
        integration_id: integrationId,
        encrypted_access_token: encryptedToken,
        encrypted_refresh_token: null,
        key_id: 'v1',
      },
      { onConflict: 'integration_id' },
    );

    // ── 4. Upsert phone number into twilio_phone_numbers ──────────────
    //
    // Capability inference:
    //   * +14155238886 is Twilio's WhatsApp Sandbox shared number. It is
    //     owned by Twilio, not by this account, and can only be used for
    //     the WhatsApp Sandbox — Twilio will reject any SMS send from it
    //     with "Mismatch between the 'From' number +14155238886 and the
    //     account ACxxxxxx...". Mark it whatsapp-only.
    //   * Any other number the user pasted is assumed to be a real number
    //     they have provisioned under their own account. We default it to
    //     ['sms','whatsapp'] for backward compatibility; real-world
    //     capability detection (via Twilio's IncomingPhoneNumbers API)
    //     can be layered in separately.
    if (trimmedFrom) {
      const WHATSAPP_SANDBOX_NUMBER = '+14155238886';
      const isWhatsAppSandbox = trimmedFrom === WHATSAPP_SANDBOX_NUMBER;
      const capabilities = isWhatsAppSandbox ? ['whatsapp'] : ['sms', 'whatsapp'];
      const friendlyName = isWhatsAppSandbox ? 'WhatsApp Sandbox' : 'Primary Number';

      await supabase.from('twilio_phone_numbers').upsert(
        {
          integration_id: integrationId,
          phone_number: trimmedFrom,
          friendly_name: friendlyName,
          capabilities,
          is_default: true,
          is_active: true,
        },
        { onConflict: 'integration_id,phone_number' },
      );
    }

    console.log(`[twilio-connect] Integration created: ${integrationId}, account: ${friendlyName}`);

    return json({ success: true, integration_id: integrationId, account_name: accountName });
  } catch (err: any) {
    console.error('twilio-connect error:', err);
    return json({ error: err.message ?? 'Internal error' }, 500);
  }
});
