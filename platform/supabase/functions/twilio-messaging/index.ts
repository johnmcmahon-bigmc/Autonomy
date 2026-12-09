/**
 * Twilio Messaging — outbound SMS and WhatsApp delivery.
 *
 * POST  { integration_id, to, channel, body, media_url? }
 *   -> Decrypts auth token from integration_secrets
 *   -> Sends message via Twilio REST API
 *   -> Returns { success: true, message_sid, status }
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Decryption helpers (same AES-GCM pattern as star-executor) ───────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

async function getCryptoKey(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
}

async function decryptSecret(encrypted: string): Promise<string> {
  if (!encrypted.includes(':')) return encrypted; // plaintext passthrough
  const key = await getCryptoKey();
  if (!key) return encrypted;
  const [ivB64, cipherB64] = encrypted.split(':');
  const iv = b64ToBytes(ivB64);
  const cipher = b64ToBytes(cipherB64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

/** Strip markdown for WhatsApp: headers, link syntax, bold/italic markers */
function sanitiseForWhatsApp(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, '')               // strip # headers
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')    // [text](url) → text
    .replace(/\*\*(.+?)\*\*/g, '*$1*')          // **bold** → *bold* (WhatsApp format)
    .replace(/__(.+?)__/g, '_$1_');              // __italic__ → _italic_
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
    const { integration_id, to, channel, body, media_url, from_number_id } = await req.json();

    if (!integration_id || !to || !channel || !body) {
      return json({ error: 'integration_id, to, channel, and body are required' }, 400);
    }

    // ── 1. Fetch integration + decrypt auth token ───────────────────────
    const { data: integration, error: intErr } = await supabase
      .from('integrations')
      .select('id, connection_data, product_id')
      .eq('id', integration_id)
      .eq('integration_type', 'twilio')
      .single();

    if (intErr || !integration) {
      return json({ error: 'Twilio integration not found' }, 404);
    }

    const accountSid = integration.connection_data?.account_sid;

    // ── Channel-aware "from" number resolution ─────────────────────────
    //
    // A single Twilio integration typically holds multiple phone numbers,
    // each with a `capabilities` array (e.g. ['sms'], ['whatsapp'], or
    // ['sms','whatsapp']). Historically this resolver simply picked the
    // `is_default` number, which meant an SMS delivery could end up using
    // a WhatsApp-only number — most notably the Twilio WhatsApp Sandbox
    // shared number (+14155238886) which is NOT owned by the caller's
    // account and will be rejected by the Twilio REST API with:
    //
    //   "Mismatch between the 'From' number +14155238886 and the account
    //    ACxxxxxx..."
    //
    // Fix: require the resolved number to support the requested channel.
    // Explicit from_number_id is still honoured first (the Delivery node
    // allows per-flow override) but the chosen row must still have the
    // requested channel in its capabilities array. Otherwise we fall back
    // to the default number filtered by capability, then to ANY active
    // number with the capability, then fail with a clear error.
    const WHATSAPP_SANDBOX_NUMBER = '+14155238886';

    const hasCapability = (caps: string[] | null | undefined, channel: string) =>
      Array.isArray(caps) && caps.includes(channel);

    let fromNumber: string | null = null;

    if (from_number_id) {
      const { data: phoneRow } = await supabase
        .from('twilio_phone_numbers')
        .select('phone_number, capabilities')
        .eq('id', from_number_id)
        .eq('integration_id', integration_id)
        .eq('is_active', true)
        .maybeSingle();
      if (phoneRow && hasCapability(phoneRow.capabilities as string[] | null, channel)) {
        fromNumber = phoneRow.phone_number ?? null;
      } else if (phoneRow) {
        return json({
          error: `The phone number ${phoneRow.phone_number} is not configured for ${channel}. ` +
            `Update its capabilities in Integrations → Twilio, or pick a different number on the Delivery node.`,
        }, 400);
      }
    }

    if (!fromNumber) {
      // Load all active numbers for this integration and pick one that
      // actually supports the requested channel.
      const { data: phoneRows } = await supabase
        .from('twilio_phone_numbers')
        .select('phone_number, capabilities, is_default')
        .eq('integration_id', integration_id)
        .eq('is_active', true);

      const candidates = (phoneRows ?? []).filter((r) =>
        hasCapability(r.capabilities as string[] | null, channel),
      );

      // Prefer the default number if it supports the channel, otherwise
      // take the first capability-matching number we find.
      const chosen = candidates.find((r) => r.is_default) ?? candidates[0] ?? null;
      fromNumber = chosen?.phone_number ?? null;
    }

    if (!accountSid) {
      return json({ error: 'Twilio integration is missing account_sid. Please reconnect.' }, 400);
    }

    if (!fromNumber) {
      return json({
        error: `No ${channel}-capable Twilio number is configured for this integration. ` +
          (channel === 'sms'
            ? `SMS requires a real Twilio number you have provisioned under your account — ` +
              `the WhatsApp Sandbox number cannot send SMS. Provision an SMS-capable number ` +
              `at twilio.com/console/phone-numbers/incoming, then add it in Integrations → Twilio.`
            : `Add a ${channel}-capable number in Integrations → Twilio.`),
      }, 400);
    }

    // Defensive check — if somehow the resolver still picked the WhatsApp
    // Sandbox number for an SMS send, fail with a precise message rather
    // than letting Twilio return the cryptic "Mismatch between the 'From'
    // number" error.
    if (channel === 'sms' && fromNumber === WHATSAPP_SANDBOX_NUMBER) {
      return json({
        error: `Cannot send SMS from the WhatsApp Sandbox number (${WHATSAPP_SANDBOX_NUMBER}). ` +
          `It is a Twilio-owned shared sandbox number usable only for WhatsApp. ` +
          `Provision a real Twilio number at twilio.com/console/phone-numbers/incoming ` +
          `and mark it SMS-capable in Integrations → Twilio.`,
      }, 400);
    }

    const { data: secret, error: secErr } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token')
      .eq('integration_id', integration_id)
      .single();

    if (secErr || !secret?.encrypted_access_token) {
      return json({ error: 'Twilio auth token not found. Please reconnect the integration.' }, 404);
    }

    const authToken = await decryptSecret(secret.encrypted_access_token);

    // ── 2. Prepare message ──────────────────────────────────────────────
    const isWhatsApp = channel === 'whatsapp';
    const charLimit = isWhatsApp ? 4096 : 1600;

    let messageBody = isWhatsApp ? sanitiseForWhatsApp(body) : body;
    if (messageBody.length > charLimit) {
      messageBody = messageBody.slice(0, charLimit - 14) + '...[Truncated]';
    }

    // Format To/From with whatsapp: prefix if needed
    const toFormatted = isWhatsApp ? `whatsapp:${to}` : to;
    const fromFormatted = isWhatsApp ? `whatsapp:${fromNumber}` : fromNumber;

    // ── 3. Send via Twilio REST API ─────────────────────────────────────
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;

    const formParams = new URLSearchParams();
    formParams.append('To', toFormatted);
    formParams.append('From', fromFormatted);
    formParams.append('Body', messageBody);
    formParams.append('StatusCallback', `${supabaseUrl}/functions/v1/twilio-status-callback`);
    if (media_url) {
      formParams.append('MediaUrl', media_url);
    }

    console.log(`[twilio-messaging] Sending ${channel} to ${to} from ${fromNumber}`);

    const twilioRes = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + btoa(`${accountSid}:${authToken}`),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formParams.toString(),
    });

    const twilioBody = await twilioRes.json();

    if (!twilioRes.ok) {
      console.error(`[twilio-messaging] Twilio error ${twilioRes.status}:`, twilioBody);

      // Handle specific Twilio error codes
      const errorCode = twilioBody.code;
      if (twilioRes.status === 429) {
        return json({ error: 'Rate limited by Twilio. Please wait and try again.', twilio_code: errorCode }, 429);
      }
      if (errorCode === 63016) {
        return json({
          error: 'WhatsApp 24-hour messaging window has closed. The recipient must message you first, or use a pre-approved template.',
          twilio_code: errorCode,
        }, 400);
      }

      return json({
        error: twilioBody.message || `Twilio API error (HTTP ${twilioRes.status})`,
        twilio_code: errorCode,
      }, twilioRes.status);
    }

    console.log(`[twilio-messaging] Message sent: ${twilioBody.sid}, status: ${twilioBody.status}`);

    // ── 4. Log outbound message ─────────────────────────────────────────
    // Resolve organization_id from integration's product for the audit log
    const { data: product } = await supabase
      .from('products')
      .select('portfolio:portfolios(team:teams(organization_id))')
      .eq('id', integration.product_id ?? '')
      .maybeSingle();
    const orgId = (product as any)?.portfolio?.team?.organization_id ?? null;

    await supabase.from('twilio_messages').insert({
      organization_id: orgId,
      integration_id: integration_id,
      message_sid: twilioBody.sid,
      from_number: fromNumber,
      to_number: to,
      channel,
      direction: 'outbound',
      body: messageBody,
      media_urls: media_url ? [media_url] : [],
      status: twilioBody.status ?? 'queued',
    }).then(({ error: logErr }) => {
      if (logErr) console.warn('[twilio-messaging] Failed to log outbound message:', logErr.message);
    });

    return json({
      success: true,
      message_sid: twilioBody.sid,
      status: twilioBody.status,
    });
  } catch (err: any) {
    console.error('twilio-messaging error:', err);
    return json({ error: err.message ?? 'Internal error' }, 500);
  }
});
