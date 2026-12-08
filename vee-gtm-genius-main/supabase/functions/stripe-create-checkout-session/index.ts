// ─────────────────────────────────────────────────────────────────────────
// stripe-create-checkout-session
//
// Creates a Stripe Checkout session for the caller's active organization.
// Pro plans get a 14-day trial (PRD §5.1). Trial credit allocation (2,500)
// is performed server-side by the stripe-webhook handler on
// checkout.session.completed.
//
// Body:
//   { planKey: 'pro' | 'max' | 'ultra',
//     cadence: 'monthly' | 'annual',
//     organization_id: UUID,
//     user_id: <clerk user id>,
//     success_path?: string  // app-relative path; default '/checkout/success' }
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

const PLAN_PRICE_ENV: Record<string, string> = {
  pro_monthly:   'STRIPE_PRICE_PRO_MONTHLY',
  pro_annual:    'STRIPE_PRICE_PRO_ANNUAL',
  max_monthly:   'STRIPE_PRICE_MAX_MONTHLY',
  max_annual:    'STRIPE_PRICE_MAX_ANNUAL',
  ultra_monthly: 'STRIPE_PRICE_ULTRA_MONTHLY',
  ultra_annual:  'STRIPE_PRICE_ULTRA_ANNUAL',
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
    console.error('[stripe-create-checkout-session] membership check failed:', error);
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
    const planKey = (body?.planKey ?? '').toString();
    const cadence = (body?.cadence ?? '').toString();
    const organizationId = (body?.organization_id ?? '').toString();
    const userId = (body?.user_id ?? '').toString();
    // App-relative path the user lands on after Stripe checkout. Must
    // start with '/' to prevent open-redirect (we always prefix with the
    // configured APP_URL). Default sends new customers to the celebratory
    // /checkout/success page; the in-app AdjustPlanDrawer overrides this
    // to keep upgrades on /settings/billing.
    const rawSuccessPath = (body?.success_path ?? '/checkout/success').toString();
    const successPath = rawSuccessPath.startsWith('/') ? rawSuccessPath : '/checkout/success';

    if (!['pro', 'max', 'ultra'].includes(planKey)) return json({ error: 'invalid_plan' }, 400);
    if (!['monthly', 'annual'].includes(cadence)) return json({ error: 'invalid_cadence' }, 400);
    if (!organizationId) return json({ error: 'missing_organization_id' }, 400);
    if (!userId) return json({ error: 'unauthorized' }, 401);

    const member = await isOrgMember(userId, organizationId);
    if (!member) return json({ error: 'forbidden' }, 403);

    const priceEnvKey = PLAN_PRICE_ENV[`${planKey}_${cadence}`];
    const priceId = priceEnvKey ? Deno.env.get(priceEnvKey) : null;
    if (!priceId) return json({ error: 'price_not_configured', priceEnvKey }, 500);

    const stripe = new Stripe(stripeSecretKey, { apiVersion: '2024-12-18.acacia' as never });

    // Look up or create the Stripe customer for this org. We store
    // stripe_customer_id on organizations once minted.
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

    // Attach plan_key + billing_cadence to the SUBSCRIPTION metadata so the
    // webhook can recover the plan even if the Stripe price object is
    // missing the `plan_key`/`billing_cadence` price metadata (which is
    // currently the case for Ultra in some sandboxes). Also keep
    // organization_id so resolveOrgFromCustomer isn't strictly required.
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      client_reference_id: organizationId,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data: {
        metadata: {
          organization_id: organizationId,
          plan_key: planKey,
          billing_cadence: cadence,
        },
        ...(planKey === 'pro' ? { trial_period_days: 14 } : {}),
      },
      allow_promotion_codes: true,
      success_url: `${appUrl}${successPath}${successPath.includes('?') ? '&' : '?'}checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/pricing`,
    });

    return json({ url: session.url });
  } catch (err) {
    console.error('[stripe-create-checkout-session] error:', err);
    const message = err instanceof Error ? err.message : 'unknown';
    return json({ error: message }, 500);
  }
});
