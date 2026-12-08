/**
 * Twilio Inbound Webhook — receives SMS/WhatsApp messages from Twilio
 * and triggers matching STAR flows.
 *
 * POST /functions/v1/twilio-webhook
 * Twilio sends: application/x-www-form-urlencoded
 *   MessageSid, From, To, Body, NumMedia, MediaUrl0..N, AccountSid
 *
 * Returns: 200 OK with empty TwiML <Response/> to suppress auto-replies.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { hmac } from 'https://deno.land/x/hmac@v2.0.1/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Decryption helpers ───────────────────────────────────────────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

async function getCryptoKey(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
}

async function decryptSecret(encrypted: string): Promise<string> {
  if (!encrypted.includes(':')) return encrypted;
  const key = await getCryptoKey();
  if (!key) return encrypted;
  const [ivB64, cipherB64] = encrypted.split(':');
  const iv = b64ToBytes(ivB64);
  const cipher = b64ToBytes(cipherB64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

/** Strip whatsapp: prefix from phone numbers */
function stripWhatsAppPrefix(num: string): string {
  return num.replace(/^whatsapp:/i, '');
}

/** Validate Twilio webhook signature (HMAC-SHA1) */
function validateTwilioSignature(
  url: string, params: URLSearchParams, signature: string, authToken: string,
): boolean {
  const sortedKeys = Array.from(params.keys()).sort();
  let data = url;
  for (const key of sortedKeys) {
    data += key + (params.get(key) ?? '');
  }
  const expected = hmac('sha1', authToken, data, 'utf8', 'base64');
  return expected === signature;
}

function twimlResponse(): Response {
  return new Response('<?xml version="1.0" encoding="UTF-8"?><Response/>', {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'text/xml' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    // ── 1. Parse form-encoded body ──────────────────────────────────────
    const bodyText = await req.text();
    const params = new URLSearchParams(bodyText);

    const messageSid = params.get('MessageSid') ?? '';
    const rawFrom = params.get('From') ?? '';
    const rawTo = params.get('To') ?? '';
    const body = params.get('Body') ?? '';
    const accountSid = params.get('AccountSid') ?? '';
    const numMedia = parseInt(params.get('NumMedia') ?? '0', 10);

    if (!messageSid || !rawFrom || !rawTo) {
      console.warn('[twilio-webhook] Missing required fields');
      return twimlResponse();
    }

    // Determine channel and clean phone numbers
    const isWhatsApp = rawTo.toLowerCase().startsWith('whatsapp:');
    const channel = isWhatsApp ? 'whatsapp' : 'sms';
    const fromNumber = stripWhatsAppPrefix(rawFrom);
    const toNumber = stripWhatsAppPrefix(rawTo);

    // Collect media URLs
    const mediaUrls: string[] = [];
    for (let i = 0; i < numMedia; i++) {
      const url = params.get(`MediaUrl${i}`);
      if (url) mediaUrls.push(url);
    }

    console.log(`[twilio-webhook] ${channel} from ${fromNumber} to ${toNumber}: "${body.slice(0, 80)}"`);

    // ── 2. Find matching phone number & integration ─────────────────────
    const { data: phoneMatch } = await supabase
      .from('twilio_phone_numbers')
      .select('id, integration_id')
      .eq('phone_number', toNumber)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    // Fallback: legacy matching via connection_data.from_number
    let integrationId: string | null = phoneMatch?.integration_id ?? null;
    let phoneNumberId: string | null = phoneMatch?.id ?? null;

    if (!integrationId) {
      const { data: integrations } = await supabase
        .from('integrations')
        .select('id, connection_data, product_id')
        .eq('integration_type', 'twilio');

      const legacy = (integrations ?? []).find((i: any) => {
        const fromNum = i.connection_data?.from_number;
        return fromNum && (fromNum === toNumber || fromNum === rawTo);
      });

      if (legacy) {
        integrationId = legacy.id;
      }
    }

    if (!integrationId) {
      console.warn(`[twilio-webhook] No integration found for To number: ${toNumber}`);
      return twimlResponse();
    }

    // ── 2b. Signature verification (opt-in) ─────────────────────────────
    const { data: integration } = await supabase
      .from('integrations')
      .select('id, connection_data, product_id')
      .eq('id', integrationId)
      .single();

    if (!integration) {
      console.warn(`[twilio-webhook] Integration ${integrationId} not found`);
      return twimlResponse();
    }

    const verifySignatures = integration.connection_data?.verify_signatures === true;
    if (verifySignatures) {
      const twilioSig = req.headers.get('X-Twilio-Signature') ?? '';
      if (!twilioSig) {
        console.warn('[twilio-webhook] Missing X-Twilio-Signature header (verification enabled)');
        return twimlResponse();
      }

      const { data: secret } = await supabase
        .from('integration_secrets')
        .select('encrypted_access_token')
        .eq('integration_id', integrationId)
        .single();

      if (secret?.encrypted_access_token) {
        const authToken = await decryptSecret(secret.encrypted_access_token);
        const webhookUrl = `${supabaseUrl}/functions/v1/twilio-webhook`;
        const valid = validateTwilioSignature(webhookUrl, params, twilioSig, authToken);
        if (!valid) {
          console.warn('[twilio-webhook] Invalid Twilio signature — rejecting request');
          return twimlResponse();
        }
      }
    }

    // Resolve organization_id from integration's product
    const { data: product } = await supabase
      .from('products')
      .select('portfolio:portfolios(team:teams(organization_id))')
      .eq('id', integration.product_id)
      .single();
    const orgId = (product as any)?.portfolio?.team?.organization_id ?? null;

    // ── 3. Store inbound message ────────────────────────────────────────
    await supabase.from('twilio_messages').insert({
      organization_id: orgId,
      integration_id: integrationId,
      message_sid: messageSid,
      from_number: fromNumber,
      to_number: toNumber,
      channel,
      direction: 'inbound',
      body,
      media_urls: mediaUrls,
      status: 'received',
      metadata: { account_sid: accountSid },
    });

    // ── 4. Trigger matching STAR flows ──────────────────────────────────
    const triggerPayload = {
      from_number: fromNumber,
      to_number: toNumber,
      body,
      channel,
      message_sid: messageSid,
      media_urls: mediaUrls,
      timestamp: new Date().toISOString(),
    };

    let triggeredStarId: string | null = null;

    // 4a. Check for explicit phone-number subscriptions first
    let usedSubscriptions = false;
    if (phoneNumberId) {
      const { data: subs } = await supabase
        .from('twilio_number_subscriptions')
        .select('star_id, channel_filter')
        .eq('phone_number_id', phoneNumberId)
        .eq('is_active', true);

      if (subs && subs.length > 0) {
        usedSubscriptions = true;
        for (const sub of subs) {
          // Apply channel filter
          if (sub.channel_filter !== '*' && sub.channel_filter !== channel) continue;

          // Verify the star is still enabled
          const { data: star } = await supabase
            .from('star_definitions')
            .select('id, enabled')
            .eq('id', sub.star_id)
            .eq('enabled', true)
            .maybeSingle();

          if (!star) continue;

          await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${supabaseKey}`,
            },
            body: JSON.stringify({
              star_id: star.id,
              trigger_payload: triggerPayload,
            }),
          });

          triggeredStarId = star.id;
          console.log(`[twilio-webhook] Triggered STAR ${star.id} via subscription for ${channel} from ${fromNumber}`);
        }
      }
    }

    // 4b. Fallback: scan all enabled event triggers with source='twilio'
    if (!usedSubscriptions) {
      const { data: candidates } = await supabase
        .from('star_definitions')
        .select('id, trigger_config')
        .eq('trigger_type', 'event')
        .eq('enabled', true);

      if (candidates && candidates.length > 0) {
        for (const star of candidates) {
          const trigConf = star.trigger_config as any;
          if (trigConf?.source !== 'twilio') continue;

          // Channel filter: match specific channel or wildcard
          const channelFilter = trigConf?.channel ?? '*';
          if (channelFilter !== '*' && channelFilter !== channel) continue;

          // Optional from-number filter
          const fromFilter = trigConf?.fromNumber;
          if (fromFilter && fromFilter !== fromNumber) continue;

          await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${supabaseKey}`,
            },
            body: JSON.stringify({
              star_id: star.id,
              trigger_payload: triggerPayload,
            }),
          });

          triggeredStarId = star.id;
          console.log(`[twilio-webhook] Triggered STAR ${star.id} for ${channel} from ${fromNumber}`);
        }
      }
    }

    // Update message record with triggered star ID
    if (triggeredStarId) {
      await supabase
        .from('twilio_messages')
        .update({ triggered_star_id: triggeredStarId })
        .eq('message_sid', messageSid);
    }

    return twimlResponse();
  } catch (err: any) {
    console.error('[twilio-webhook] error:', err);
    // Always return 200 to avoid Twilio retries
    return twimlResponse();
  }
});
