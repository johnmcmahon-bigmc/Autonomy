// ─────────────────────────────────────────────────────────────────────────
// govuk-notify-send
//
// Autonomy platform Phase 9b — GOV.UK Notify integration. Every seeded
// public-sector procedure's deliveryNode already references a
// "govuk_notify" channel (see the Phase 1 canvas seed), but nothing
// implemented it — star-executor's deliveryNode fell through to the
// generic "pending_delivery" no-op for it, same as any unrecognised
// channel. This is the real send, covering all three GOV.UK Notify
// channels: SMS, email and letter.
// https://docs.notifications.service.gov.uk/rest-api.html
//
// Auth: GOV.UK Notify API keys are the form
// "<key_name>-<service_id UUID>-<api_secret UUID>". The last 73 characters
// are always "<service_id>-<api_secret>" (36 + 1 + 36), regardless of the
// key name's own length or hyphens — that's how every official client
// library extracts them. Requests are signed as a short-lived HS256 JWT
// (header {typ:"JWT",alg:"HS256"}, claims {iss: service_id, iat: now}),
// sent as `Authorization: Bearer <jwt>` — never the raw API key.
//
// Server-to-server only (verify_jwt = false, same posture as every other
// Autonomy platform function): star-executor calls this with its own
// service-role key.
//
// Request body:
//   {
//     channel: 'sms' | 'email' | 'letter',
//     template_id: string,             // a real template from the caller's
//                                        // GOV.UK Notify service — this
//                                        // function has no way to invent
//                                        // one, same as any other "no
//                                        // config yet" gap in this codebase
//     phone_number?: string,           // required for channel: 'sms'
//     email_address?: string,          // required for channel: 'email'
//     personalisation?: Record<string, string>,
//                                        // for 'letter', must include
//                                        // address_line_1 and either
//                                        // address_line_2 or postcode per
//                                        // Notify's addressing rules
//     reference?: string,
//     organization_id?: string,          // resolves that org's own connected
//                                        // GOV.UK Notify credential (see
//                                        // govuk-notify-connect); falls back
//                                        // to the shared GOVUK_NOTIFY_API_KEY
//                                        // secret when absent/not connected
//   }
// Response (success): the notification object Notify returns —
//   { id, reference, content, template, uri }
// Response (failure): { error: string, details?: unknown }
// ─────────────────────────────────────────────────────────────────────────
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { resolveGovUkNotifyApiKey } from '../_shared/public_sector_credentials.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const NOTIFY_BASE_URL = 'https://api.notifications.service.gov.uk';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

async function logAttempt(row: {
  star_execution_id?: string | null;
  node_id?: string | null;
  channel: string;
  template_id: string;
  reference: string | null;
  notify_notification_id: string | null;
  status: 'sent' | 'failed' | 'skipped';
  error_message: string | null;
}) {
  try {
    await admin.from('govuk_notify_notifications').insert(row);
  } catch (err) {
    console.error('[govuk-notify-send] audit log write failed (non-fatal):', err);
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function base64url(bytes: Uint8Array): string {
  let str = '';
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Splits a GOV.UK Notify combined API key into its service_id + secret UUIDs. */
function parseApiKey(apiKey: string): { serviceId: string; secret: string } {
  // The trailing "<service_id>-<secret>" is always exactly 73 chars
  // (36-char UUID + hyphen + 36-char UUID), however long the key's own
  // name prefix is.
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

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput));
  const sigB64 = base64url(new Uint8Array(signature));

  return `${signingInput}.${sigB64}`;
}

interface NotifyRequest {
  channel?: 'sms' | 'email' | 'letter';
  template_id?: string;
  phone_number?: string;
  email_address?: string;
  personalisation?: Record<string, string>;
  reference?: string;
  star_execution_id?: string;
  node_id?: string;
  organization_id?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: NotifyRequest;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  // Prefer the calling organisation's own connected GOV.UK Notify credential
  // (public_sector_integrations); fall back to the single shared
  // GOVUK_NOTIFY_API_KEY secret for orgs that haven't connected one yet.
  const apiKey = await resolveGovUkNotifyApiKey(admin, body.organization_id);
  if (!apiKey) {
    return json({ error: 'No GOV.UK Notify credential configured for this organisation, and no GOVUK_NOTIFY_API_KEY fallback is set' }, 500);
  }

  const { channel, template_id, phone_number, email_address, personalisation, reference } = body;

  if (!channel || !['sms', 'email', 'letter'].includes(channel)) {
    return json({ error: "channel must be one of 'sms', 'email', 'letter'" }, 400);
  }
  if (!template_id) {
    return json({ error: 'template_id is required — create a template in your GOV.UK Notify service and pass its id' }, 400);
  }
  if (channel === 'sms' && !phone_number) {
    return json({ error: 'phone_number is required for channel: sms' }, 400);
  }
  if (channel === 'email' && !email_address) {
    return json({ error: 'email_address is required for channel: email' }, 400);
  }
  if (channel === 'letter' && !personalisation?.address_line_1) {
    return json({ error: 'personalisation.address_line_1 is required for channel: letter' }, 400);
  }

  const path = `/v2/notifications/${channel}`;
  const payload: Record<string, unknown> = { template_id, personalisation: personalisation ?? {}, reference: reference ?? null };
  if (channel === 'sms') payload.phone_number = phone_number;
  if (channel === 'email') payload.email_address = email_address;

  try {
    const { serviceId, secret } = parseApiKey(apiKey);
    const jwt = await createNotifyJwt(serviceId, secret);

    const response = await fetch(`${NOTIFY_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jwt}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const responseBody = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error('[govuk-notify-send] Notify API error:', response.status, JSON.stringify(responseBody));
      await logAttempt({
        star_execution_id: body.star_execution_id ?? null,
        node_id: body.node_id ?? null,
        channel,
        template_id,
        reference: reference ?? null,
        notify_notification_id: null,
        status: 'failed',
        error_message: `GOV.UK Notify returned ${response.status}: ${JSON.stringify(responseBody).slice(0, 500)}`,
      });
      return json({ error: `GOV.UK Notify returned ${response.status}`, details: responseBody }, response.status);
    }

    await logAttempt({
      star_execution_id: body.star_execution_id ?? null,
      node_id: body.node_id ?? null,
      channel,
      template_id,
      reference: reference ?? null,
      notify_notification_id: responseBody.id ?? null,
      status: 'sent',
      error_message: null,
    });
    return json(responseBody);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown error';
    console.error('[govuk-notify-send] error:', err);
    await logAttempt({
      star_execution_id: body.star_execution_id ?? null,
      node_id: body.node_id ?? null,
      channel,
      template_id,
      reference: reference ?? null,
      notify_notification_id: null,
      status: 'failed',
      error_message: errMsg,
    });
    return json({ error: errMsg }, 500);
  }
});
