// ─────────────────────────────────────────────────────────────────────────
// govuk-pay-create-payment
//
// Autonomy platform Phase 10 — GOV.UK Pay integration, per
// docs/prds/govuk-pay-node-design.md. Creates a real payment against
// GOV.UK Pay's API and logs it, so star-executor's paymentNode has
// something to actually send the citizen and something to check status
// against later.
// https://docs.payments.service.gov.uk/api_reference/create_a_payment_reference/
//
// Auth: static Bearer API key (GOVUK_PAY_API_KEY) — unlike GOV.UK Notify,
// GOV.UK Pay does not require a signed JWT, just `Authorization: Bearer
// <api_key>` sent directly.
//
// Server-to-server only (verify_jwt = false, same posture as every other
// Autonomy platform function): star-executor calls this with its own
// service-role key.
//
// Request body:
//   {
//     amount_pence: number,     // GOV.UK Pay amounts are always in pence
//     reference: string,        // caller-supplied, should be unique per attempt
//     description: string,
//     return_url: string,
//     email?: string,
//     metadata?: Record<string, string | number | boolean>,
//     star_execution_id?: string,
//     node_id?: string,
//     organization_id?: string,  // resolves that org's own connected
//                                // GOV.UK Pay credential (see
//                                // govuk-pay-connect); falls back to the
//                                // shared GOVUK_PAY_API_KEY secret when
//                                // absent/not connected
//   }
// Response (success): { payment_id, next_url, status }
// Response (failure): { error: string, details?: unknown }
// ─────────────────────────────────────────────────────────────────────────
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { resolveGovUkPayCredentials } from '../_shared/public_sector_credentials.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// GOV.UK Pay's production base URL. Sandbox/test accounts use a different
// value issued per-account — override via GOVUK_PAY_BASE_URL rather than
// assuming every caller is production, per the open question in the design doc.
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

interface CreatePaymentRequest {
  amount_pence?: number;
  reference?: string;
  description?: string;
  return_url?: string;
  email?: string;
  metadata?: Record<string, string | number | boolean>;
  language?: string;                 // 'en' | 'cy'
  delayed_capture?: boolean;
  moto?: boolean;
  set_up_agreement?: string;         // agreement_id to set up during a web payment
  authorisation_mode?: string;       // 'web' (default) | 'agreement'
  agreement_id?: string;             // recurring: charge this active agreement
  prefilled_cardholder_details?: {
    cardholder_name?: string;
    billing_address?: { line1?: string; line2?: string; postcode?: string; city?: string; country?: string };
  };
  star_execution_id?: string;
  node_id?: string;
  organization_id?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  let body: CreatePaymentRequest;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  // Prefer the calling organisation's own connected GOV.UK Pay credential
  // (public_sector_integrations); fall back to the single shared
  // GOVUK_PAY_API_KEY secret for orgs that haven't connected one yet.
  const credentials = await resolveGovUkPayCredentials(admin, body.organization_id);
  if (!credentials) {
    return json({ error: 'No GOV.UK Pay credential configured for this organisation, and no GOVUK_PAY_API_KEY fallback is set' }, 500);
  }
  const apiKey = credentials.apiKey;
  const baseUrl = Deno.env.get('GOVUK_PAY_BASE_URL') || DEFAULT_BASE_URL;

  const {
    amount_pence, reference, description, return_url, email, metadata,
    language, delayed_capture, moto, set_up_agreement,
    authorisation_mode, agreement_id, prefilled_cardholder_details,
  } = body;

  if (!amount_pence || amount_pence <= 0 || !Number.isInteger(amount_pence)) {
    return json({ error: 'amount_pence must be a positive integer (GOV.UK Pay amounts are always in pence)' }, 400);
  }
  if (!reference) return json({ error: 'reference is required' }, 400);
  if (!description) return json({ error: 'description is required' }, 400);

  // Agreement (recurring) payments authorise an existing agreement's card and
  // must NOT include return_url / email / prefilled_cardholder_details. Standard
  // web payments require a return_url.
  const isAgreement = authorisation_mode === 'agreement';
  if (isAgreement) {
    if (!agreement_id) return json({ error: 'agreement_id is required when authorisation_mode is "agreement"' }, 400);
  } else if (!return_url) {
    return json({ error: 'return_url is required' }, 400);
  }

  const payload: Record<string, unknown> = {
    amount: amount_pence,
    reference,
    description,
  };
  if (metadata) payload.metadata = metadata;
  if (language === 'en' || language === 'cy') payload.language = language;
  if (delayed_capture === true) payload.delayed_capture = true;
  if (moto === true) payload.moto = true;

  if (isAgreement) {
    payload.authorisation_mode = 'agreement';
    payload.agreement_id = agreement_id;
  } else {
    payload.return_url = return_url;
    if (email) payload.email = email;
    if (set_up_agreement) payload.set_up_agreement = set_up_agreement;
    if (prefilled_cardholder_details && Object.keys(prefilled_cardholder_details).length > 0) {
      payload.prefilled_cardholder_details = prefilled_cardholder_details;
    }
  }

  try {
    const response = await fetch(`${baseUrl}/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const responseBody = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error('[govuk-pay-create-payment] GOV.UK Pay API error:', response.status, JSON.stringify(responseBody));
      await admin.from('govuk_pay_payments').insert({
        star_execution_id: body.star_execution_id ?? null,
        node_id: body.node_id ?? null,
        payment_id: null,
        reference,
        amount_pence,
        status: 'failed',
        error_message: `GOV.UK Pay returned ${response.status}: ${JSON.stringify(responseBody).slice(0, 500)}`,
      });
      return json({ error: `GOV.UK Pay returned ${response.status}`, details: responseBody }, response.status);
    }

    const paymentId = responseBody.payment_id as string | undefined;
    const nextUrl = responseBody._links?.next_url?.href as string | undefined;
    const status = (responseBody.state?.status as string | undefined) ?? 'created';

    await admin.from('govuk_pay_payments').insert({
      star_execution_id: body.star_execution_id ?? null,
      node_id: body.node_id ?? null,
      payment_id: paymentId ?? null,
      reference,
      amount_pence,
      status,
    });

    return json({ payment_id: paymentId, next_url: nextUrl, status });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown error';
    console.error('[govuk-pay-create-payment] error:', err);
    await admin.from('govuk_pay_payments').insert({
      star_execution_id: body.star_execution_id ?? null,
      node_id: body.node_id ?? null,
      payment_id: null,
      reference: reference ?? 'unknown',
      amount_pence: amount_pence ?? 0,
      status: 'failed',
      error_message: errMsg,
    });
    return json({ error: errMsg }, 500);
  }
});
