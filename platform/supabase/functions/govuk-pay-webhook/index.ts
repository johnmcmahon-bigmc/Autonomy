// ─────────────────────────────────────────────────────────────────────────
// govuk-pay-webhook
//
// Autonomy platform Phase 10 — GOV.UK Pay integration, per
// docs/prds/govuk-pay-node-design.md. Receives GOV.UK Pay's payment-event
// webhooks, verifies the signature, and resumes the paused paymentNode
// execution once the payment reaches a terminal state.
// https://docs.payments.service.gov.uk/webhooks/
//
// Public endpoint (verify_jwt = false) — GOV.UK Pay has no concept of a
// Supabase JWT, so this function is itself the trust boundary via
// signature verification, same posture as stripe-webhook/pipedrive-webhook.
//
// Verification: every webhook message is signed with a `Pay-Signature`
// header — a lower-case hex HMAC-SHA256 of the *raw* request body, keyed
// with a webhook-specific signing secret that is NOT the same value as the
// API key used to create payments. Reusing one for the other silently
// breaks verification since they're unrelated values issued from different
// places in the GOV.UK Pay admin tool.
//
// Multi-tenant routing: each organisation's own GOV.UK Pay account has its
// own webhook subscription, configured (by that org, when they connect via
// govuk-pay-connect) to point at this URL with a ?organization_id=<uuid>
// query param — that's how this single public endpoint knows which org's
// secret to verify a given delivery against, since the request body alone
// doesn't carry a tenant identifier. Falls back to the single shared
// GOVUK_PAY_WEBHOOK_SECRET/GOVUK_PAY_API_KEY secrets when the URL has no
// organization_id (pre-multi-tenant webhook config).
//
// Trust model: the webhook body itself is only used to find *which*
// payment changed (its payment_id) — the actual status this function acts
// on comes from a fresh authenticated GET back to GOV.UK Pay, not from
// trusting whatever the webhook body claims. This sidesteps needing to
// pin down every exact webhook payload field and is generally the safer
// pattern for anything payment-related.
// ─────────────────────────────────────────────────────────────────────────
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { resolveGovUkPayCredentials } from '../_shared/public_sector_credentials.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, pay-signature',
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

// Constant-time string comparison to dodge timing attacks on the webhook
// signature, same pattern used by pipedrive-webhook in this codebase.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(signature)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const TERMINAL_STATUSES = new Set(['success', 'failed', 'cancelled', 'error']);

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  // Each organisation's own GOV.UK Pay account points its webhook
  // subscription at this URL with its own ?organization_id= query param
  // (issued by govuk-pay-connect) so this function can resolve which org's
  // secret to verify against. Falls back to the single shared
  // GOVUK_PAY_WEBHOOK_SECRET/GOVUK_PAY_API_KEY for orgs that haven't
  // connected their own credentials yet (the original, pre-multi-tenant
  // webhook URL with no query param).
  const url = new URL(req.url);
  const organizationId = url.searchParams.get('organization_id');

  const credentials = await resolveGovUkPayCredentials(admin, organizationId);
  const webhookSecret = credentials?.webhookSecret;
  if (!credentials || !webhookSecret) {
    console.error('[govuk-pay-webhook] no webhook secret configured for this endpoint — rejecting');
    return json({ error: 'Webhook not configured' }, 500);
  }

  const rawBody = await req.text();
  const signatureHeader = req.headers.get('pay-signature') ?? '';
  const expectedSignature = await hmacSha256Hex(webhookSecret, rawBody);

  if (!signatureHeader || !timingSafeEqual(signatureHeader.toLowerCase(), expectedSignature)) {
    console.error('[govuk-pay-webhook] signature mismatch — rejecting');
    return json({ error: 'Invalid signature' }, 401);
  }

  let event: Record<string, unknown>;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const resource = event.resource as Record<string, unknown> | undefined;
  const paymentId = (resource?.payment_id as string | undefined) ?? (event.payment_id as string | undefined);
  if (!paymentId) {
    console.error('[govuk-pay-webhook] no payment_id in webhook body — cannot act on it');
    return json({ received: true, acted: false, reason: 'No payment_id in webhook body' });
  }

  try {
    const { data: paymentRow, error: lookupError } = await admin
      .from('govuk_pay_payments')
      .select('id, star_execution_id, node_id, status, resumed_at')
      .eq('payment_id', paymentId)
      .maybeSingle();
    if (lookupError) throw lookupError;

    if (!paymentRow) {
      console.warn(`[govuk-pay-webhook] no govuk_pay_payments row for payment_id ${paymentId} — ignoring`);
      return json({ received: true, acted: false, reason: 'Unknown payment_id' });
    }

    // Re-fetch authoritative status from GOV.UK Pay rather than trusting
    // the webhook body's own state — see the header comment. Uses the same
    // resolved credential the signature was verified against above.
    const apiKey = credentials.apiKey;
    const baseUrl = Deno.env.get('GOVUK_PAY_BASE_URL') || DEFAULT_BASE_URL;

    const statusRes = await fetch(`${baseUrl}/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!statusRes.ok) {
      console.error('[govuk-pay-webhook] failed to re-fetch payment status:', statusRes.status);
      return json({ error: `Failed to re-fetch payment status: HTTP ${statusRes.status}` }, 502);
    }
    const statusBody = await statusRes.json();
    const currentStatus = (statusBody.state?.status as string | undefined) ?? 'error';

    await admin
      .from('govuk_pay_payments')
      .update({ status: currentStatus })
      .eq('id', paymentRow.id);

    if (!TERMINAL_STATUSES.has(currentStatus)) {
      // Still in flight (created/started/submitted) — nothing to resume yet.
      return json({ received: true, acted: false, status: currentStatus });
    }

    if (paymentRow.resumed_at) {
      // Already resumed by an earlier webhook delivery — GOV.UK Pay retries
      // undelivered webhooks, so this is expected, not an error.
      return json({ received: true, acted: false, reason: 'Already resumed' });
    }

    if (!paymentRow.star_execution_id || !paymentRow.node_id) {
      console.warn(`[govuk-pay-webhook] payment ${paymentId} has no star_execution_id/node_id — nothing to resume`);
      return json({ received: true, acted: false, reason: 'No execution to resume' });
    }

    // Atomically claim the resume — only one webhook delivery should win if
    // GOV.UK Pay sends more than one for the same terminal state.
    const { data: claimed } = await admin
      .from('govuk_pay_payments')
      .update({ resumed_at: new Date().toISOString() })
      .eq('id', paymentRow.id)
      .is('resumed_at', null)
      .select('id');
    if (!claimed || claimed.length === 0) {
      return json({ received: true, acted: false, reason: 'Another delivery already claimed the resume' });
    }

    const resumeRes = await fetch(`${supabaseUrl}/functions/v1/star-executor-resume`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supabaseServiceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        execution_id: paymentRow.star_execution_id,
        node_id: paymentRow.node_id,
        output: {
          branch: currentStatus === 'success' ? 'allow' : 'deny',
          payment_id: paymentId,
          payment_status: currentStatus,
        },
      }),
    });

    if (!resumeRes.ok) {
      const errText = await resumeRes.text();
      console.error('[govuk-pay-webhook] star-executor-resume call failed:', errText);
      return json({ error: 'Failed to resume execution', details: errText }, 500);
    }

    return json({ received: true, acted: true, status: currentStatus });
  } catch (err) {
    console.error('[govuk-pay-webhook] error:', err);
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});
