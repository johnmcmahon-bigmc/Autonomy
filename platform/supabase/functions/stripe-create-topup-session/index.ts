// ─────────────────────────────────────────────────────────────────────────
// stripe-create-topup-session
//
// Creates a Stripe Checkout session in mode=payment for a one-time credit
// top-up purchase. The webhook handler picks up the resulting
// checkout.session.completed event, reads `credit_amount` off the price
// metadata, and applies the credits via apply_topup_credits().
//
// Body:
//   { pack: 'small' | 'medium' | 'large',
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

const PACK_PRICE_ENV: Record<string, string> = {
  small:  'STRIPE_PRICE_TOPUP_SMALL',
  medium: 'STRIPE_PRICE_TOPUP_MEDIUM',
  large:  'STRIPE_PRICE_TOPUP_LARGE',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function isOrgMember(userId: string, organizationId: string): Promise<boolean> {
  const { count, error } = await admin
    .from('team_members')
    .select('user_id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .in('team_id', (
      await admin
        .from('teams')
        .select('id')
        .eq('organization_id', organizationId)
    ).data?.map((t) => t.id) ?? []);
  if (error) {
    console.error('[stripe-create-topup-session] membership check failed:', error);
    return false;
  }
  return (count ?? 0) > 0;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    if (!stripeSecretKey) {
      return json({ error: 'billing_not_configured' }, 500);
    }

    const body = await req.json();
    const pack = (body?.pack ?? '').toString();
    const organizationId = (body?.organization_id ?? '').toString();
    const userId = (body?.user_id ?? '').toString();

    if (!['small', 'medium', 'large'].includes(pack)) return json({ error: 'invalid_pack' }, 400);
    if (!organizationId) return json({ error: 'missing_organization_id' }, 400);
    if (!userId) return json({ error: 'unauthorized' }, 401);

    const member = await isOrgMember(userId, organizationId);
    if (!member) return json({ error: 'forbidden' }, 403);

    const priceEnvKey = PACK_PRICE_ENV[pack];
    const priceId = priceEnvKey ? Deno.env.get(priceEnvKey) : null;
    if (!priceId) return json({ error: 'price_not_configured', priceEnvKey }, 500);

    const stripe = new Stripe(stripeSecretKey, { apiVersion: '2024-12-18.acacia' as never });

    // Resolve the org's existing Stripe customer (created during the first
    // subscription checkout). If they somehow reach top-up before
    // subscribing, mint a customer here so the receipt has somewhere to
    // attach.
    const { data: org, error: orgErr } = await admin
      .from('organizations')
      .select('id, name, stripe_customer_id')
      .eq('id', organizationId)
      .maybeSingle();
    if (orgErr || !org) return json({ error: 'organization_not_found' }, 404);

    let customerId = org.stripe_customer_id as string | null;
    if (!customerId) {
      const customer = await stripe.customers.create({
        name: org.name ?? undefined,
        metadata: { organization_id: organizationId },
      });
      customerId = customer.id;
      await admin
        .from('organizations')
        .update({ stripe_customer_id: customerId })
        .eq('id', organizationId);
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer: customerId,
      client_reference_id: organizationId,
      line_items: [{ price: priceId, quantity: 1 }],
      metadata: { organization_id: organizationId, pack_type: 'topup' },
      payment_intent_data: {
        metadata: { organization_id: organizationId, pack_type: 'topup' },
      },
      success_url: `${appUrl}/settings/billing?topup=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/settings/billing`,
    });

    return json({ url: session.url });
  } catch (err) {
    console.error('[stripe-create-topup-session] error:', err);
    const message = err instanceof Error ? err.message : 'unknown';
    return json({ error: message }, 500);
  }
});
