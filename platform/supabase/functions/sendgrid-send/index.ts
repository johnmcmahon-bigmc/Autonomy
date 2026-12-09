/**
 * SendGrid Send — outbound transactional email delivery.
 *
 * POST  {
 *   integration_id,
 *   mode: 'standard' | 'template',
 *   to: string[] | string,
 *   from?: string,
 *   reply_to?: string,
 *   subject?: string,         // standard mode
 *   body?: string,            // standard mode (text/plain)
 *   html_body?: string,       // standard mode (text/html, optional)
 *   template_id?: string,     // template mode
 *   dynamic_template_data?: Record<string, unknown>,  // template mode
 *   categories?: string[],
 *   bcc?: string[] | string,
 *   cc?: string[] | string,
 * }
 *
 *   -> Decrypts the API key from integration_secrets.
 *   -> Resolves the region-aware base URL (US vs EU).
 *   -> Builds the /v3/mail/send payload based on mode.
 *   -> Returns { success, message_id, status_code }.
 *
 * Used by both star-executor (delivery node runtime) and the Delivery node
 * "Test send" button in DeliveryNodeModal.tsx.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Decryption helpers (AES-GCM, shared key with sendgrid-sync) ──────────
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

function getSendGridBaseUrl(region: string | null | undefined): string {
  return region === 'eu' ? 'https://api.eu.sendgrid.com' : 'https://api.sendgrid.com';
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Normalise address inputs: accept string or string[], split on comma, trim,
// drop empties.
function parseAddressList(input: unknown): string[] {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input
      .flatMap((x) => String(x).split(','))
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return String(input)
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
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
      integration_id,
      mode: rawMode,
      to: rawTo,
      from,
      reply_to,
      subject,
      body,
      html_body,
      template_id,
      dynamic_template_data,
      categories,
      bcc,
      cc,
    } = await req.json();

    if (!integration_id) {
      return json({ error: 'integration_id is required' }, 400);
    }

    const mode: 'standard' | 'template' = rawMode === 'template' ? 'template' : 'standard';

    const toList = parseAddressList(rawTo);
    if (toList.length === 0) {
      return json({ error: 'At least one recipient is required' }, 400);
    }

    const ccList = parseAddressList(cc);
    const bccList = parseAddressList(bcc);

    // ── 1. Load integration + decrypt API key ────────────────────────
    const { data: integration, error: intErr } = await supabase
      .from('integrations')
      .select('id, connection_data, product_id')
      .eq('id', integration_id)
      .eq('integration_type', 'sendgrid')
      .single();
    if (intErr || !integration) {
      return json({ error: 'SendGrid integration not found' }, 404);
    }

    const region = integration.connection_data?.data_region ?? 'us';
    const defaultSender: string | null = integration.connection_data?.default_sender_email ?? null;
    const defaultTemplateId: string | null = integration.connection_data?.default_template_id ?? null;
    const baseUrl = getSendGridBaseUrl(region);

    const { data: secret, error: secErr } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token')
      .eq('integration_id', integration_id)
      .single();
    if (secErr || !secret?.encrypted_access_token) {
      return json({ error: 'SendGrid API key not found. Please reconnect the integration.' }, 404);
    }
    const apiKey = await decryptSecret(secret.encrypted_access_token);

    // ── 2. Resolve sender + template ─────────────────────────────────
    const resolvedFrom: string | null = (typeof from === 'string' && from.trim()) || defaultSender;
    if (!resolvedFrom) {
      return json({
        error: 'No sender address. Set a default sender on the SendGrid integration or pass `from` in the request.',
      }, 400);
    }

    let resolvedTemplateId: string | null = null;
    if (mode === 'template') {
      resolvedTemplateId = (typeof template_id === 'string' && template_id.trim()) || defaultTemplateId;
      if (!resolvedTemplateId) {
        return json({
          error: 'Template mode requires a template_id (or a default template on the integration).',
        }, 400);
      }
    }

    // ── 3. Build /v3/mail/send payload ───────────────────────────────
    const personalization: Record<string, unknown> = {
      to: toList.map((email) => ({ email })),
    };
    if (ccList.length) personalization.cc = ccList.map((email) => ({ email }));
    if (bccList.length) personalization.bcc = bccList.map((email) => ({ email }));
    if (mode === 'template' && dynamic_template_data && typeof dynamic_template_data === 'object') {
      personalization.dynamic_template_data = dynamic_template_data;
    }
    // Standard mode puts subject on personalization so per-recipient subjects
    // could be supported later. For now we only ever have one personalization.
    if (mode === 'standard' && typeof subject === 'string' && subject) {
      personalization.subject = subject;
    }

    const payload: Record<string, unknown> = {
      personalizations: [personalization],
      from: { email: resolvedFrom },
    };

    if (typeof reply_to === 'string' && reply_to.trim()) {
      payload.reply_to = { email: reply_to.trim() };
    }

    if (Array.isArray(categories) && categories.length > 0) {
      payload.categories = categories.map((c) => String(c)).filter(Boolean).slice(0, 10);
    }

    if (mode === 'template') {
      payload.template_id = resolvedTemplateId;
    } else {
      // Standard mode: subject lives on the top-level, content array carries
      // plain-text and optional HTML.
      if (typeof subject === 'string' && subject) payload.subject = subject;
      const contentParts: Array<{ type: string; value: string }> = [];
      if (typeof body === 'string' && body) {
        contentParts.push({ type: 'text/plain', value: body });
      }
      if (typeof html_body === 'string' && html_body) {
        contentParts.push({ type: 'text/html', value: html_body });
      }
      if (contentParts.length === 0) {
        return json({
          error: 'Standard mode requires a plain-text body (or html_body).',
        }, 400);
      }
      payload.content = contentParts;
    }

    // ── 4. POST /v3/mail/send ────────────────────────────────────────
    console.log(`[sendgrid-send] Sending ${mode} email to ${toList.length} recipient(s) via ${baseUrl}`);

    const res = await fetch(`${baseUrl}/v3/mail/send`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const messageId = res.headers.get('x-message-id');

    if (res.status === 202) {
      console.log(`[sendgrid-send] Accepted: ${messageId}`);
      return json({
        success: true,
        status_code: 202,
        message_id: messageId,
      });
    }

    // Non-2xx — parse SendGrid error envelope
    let errorText = '';
    let errorCode: string | null = null;
    try {
      const errBody = await res.json();
      const firstErr = Array.isArray(errBody?.errors) ? errBody.errors[0] : null;
      errorText = firstErr?.message ?? JSON.stringify(errBody);
      errorCode = firstErr?.field ?? null;
    } catch {
      errorText = await res.text().catch(() => `HTTP ${res.status}`);
    }

    console.error(`[sendgrid-send] Failed HTTP ${res.status}: ${errorText}`);

    if (res.status === 401 || res.status === 403) {
      return json({
        error: 'SendGrid rejected the API key. Please reconnect the integration.',
        status_code: res.status,
        sendgrid_error: errorText,
      }, 400);
    }
    if (res.status === 429) {
      return json({
        error: 'Rate limited by SendGrid. Please wait and try again.',
        status_code: 429,
        sendgrid_error: errorText,
      }, 429);
    }

    return json({
      error: errorText || `SendGrid API error (HTTP ${res.status})`,
      status_code: res.status,
      sendgrid_error: errorText,
      sendgrid_error_code: errorCode,
    }, res.status >= 500 ? 500 : 400);
  } catch (err: any) {
    console.error('sendgrid-send error:', err);
    return json({ error: err?.message ?? 'Internal error' }, 500);
  }
});
