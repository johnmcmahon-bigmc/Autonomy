// ─────────────────────────────────────────────────────────────────────────
// stripe-customer-portal
//
// Creates a Stripe Billing Portal session for the caller's organization.
// Optionally deep-links into a specific flow (cancel, payment_method, or
// subscription_update) so the in-app CTAs land users where they expect.
//
// Body:
//   { flow?: 'cancel' | 'payment_method' | 'subscription_update',
//     organization_id: UUID,
//     user_id: <clerk user id> }
//
// Returns: { url: string }
// ─────────────────────────────────────────────────────────────────────────
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import Stripe from 'npm:stripe@17';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');
const appUrl = Deno.env.get('APP_URL') ?? 'http://localhost:8080';

const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function isOrgMember(userId: string, organizationId: string): Promise<boolean> {
  const teamRes = await admin.from('teams').select('id').eq('organization_id', organizationId);
  if (teamRes.error) return false;
  const teamIds = (teamRes.data ?? []).map((t) => t.id);
  if (teamIds.length === 0) return false;
  const { count, error } = await admin
    .from('team_members')
    .select('user_id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .in('team_id', teamIds);
  if (error) return false;
  return (count ?? 0) > 0;
}

function flowDataFor(flow: string | undefined): Record<string, unknown> | undefined {
  if (!flow) return undefined;
  if (flow === 'cancel') {
    return {
      type: 'subscription_cancel',
      after_completion: { type: 'redirect', redirect: { return_url: `${appUrl}/settings/billing` } },
    };
  }
  if (flow === 'payment_method') {
    return { type: 'payment_method_update' };
  }
  if (flow === 'subscription_update') {
    // Generic subscription update — Stripe surfaces all available plans
    // configured in the customer portal settings.
    return { type: 'subscription_update' };
  }
  return undefined;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    if (!stripeSecretKey) return json({ error: 'billing_not_configured' }, 500);

    const body = await req.json().catch(() => ({}));
    const organizationId = (body?.organization_id ?? '').toString();
    const userId = (body?.user_id ?? '').toString();
    const flow = typeof body?.flow === 'string' ? body.flow : undefined;

    if (!organizationId) return json({ error: 'missing_organization_id' }, 400);
    if (!userId) return json({ error: 'unauthorized' }, 401);

    const member = await isOrgMember(userId, organizationId);
    if (!member) return json({ error: 'forbidden' }, 403);

    const { data: org, error: orgErr } = await admin
      .from('organizations')
      .select('id, stripe_customer_id, stripe_subscription_id')
      .eq('id', organizationId)
      .maybeSingle();
    if (orgErr || !org) return json({ error: 'organization_not_found' }, 404);
    if (!org.stripe_customer_id) {
      return json({ error: 'no_stripe_customer', hint: 'Subscribe before opening the portal.' }, 400);
    }

    const stripe = new Stripe(stripeSecretKey, { apiVersion: '2024-12-18.acacia' as never });

    const flowData = flowDataFor(flow);
    if (flowData && flow === 'cancel' && org.stripe_subscription_id) {
      // Stripe requires the subscription id on cancel flows.
      (flowData as { subscription_cancel?: { subscription: string } }).subscription_cancel = {
        subscription: org.stripe_subscription_id,
      };
    }
    if (flowData && flow === 'subscription_update' && org.stripe_subscription_id) {
      (flowData as { subscription_update?: { subscription: string } }).subscription_update = {
        subscription: org.stripe_subscription_id,
      };
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: org.stripe_customer_id,
      return_url: `${appUrl}/settings/billing`,
      ...(flowData ? { flow_data: flowData as never } : {}),
    });

    return json({ url: session.url });
  } catch (err) {
    console.error('[stripe-customer-portal] error:', err);
    const message = err instanceof Error ? err.message : 'unknown';
    return json({ error: message }, 500);
  }
});
