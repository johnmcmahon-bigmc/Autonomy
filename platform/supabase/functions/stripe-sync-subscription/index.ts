// One-shot recovery: re-syncs subscription state from Stripe to the
// organizations table for any org that has a stripe_subscription_id but
// plan_key IS NULL (caused by the pre-b7db87a5 webhook regression where
// customer.subscription.created clobbered the row with null plan metadata).
//
// Safe to invoke multiple times — it only acts on orgs that look broken
// and writes the canonical values from Stripe.

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import Stripe from 'https://esm.sh/stripe@14.21.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2024-12-18.acacia' as never,
});
const admin = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
);

// Map Stripe price IDs → (plan_key, cadence). Reads from the same secrets
// the checkout-session function uses, so there's a single source of truth.
function buildPriceMap(): Record<string, { plan_key: string; cadence: string }> {
  const env = Deno.env.toObject();
  const map: Record<string, { plan_key: string; cadence: string }> = {};
  const tiers = ['pro', 'max', 'ultra'] as const;
  for (const tier of tiers) {
    for (const cadence of ['monthly', 'annual'] as const) {
      const key = `STRIPE_PRICE_${tier.toUpperCase()}_${cadence.toUpperCase()}`;
      const priceId = env[key];
      if (priceId) map[priceId] = { plan_key: tier, cadence };
    }
  }
  return map;
}

serve(async () => {
  const priceMap = buildPriceMap();

  const { data: orgs, error } = await admin
    .from('organizations')
    .select('id, stripe_subscription_id, stripe_customer_id')
    .not('stripe_subscription_id', 'is', null)
    .is('plan_key', null);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const results: Array<Record<string, unknown>> = [];

  for (const org of orgs ?? []) {
    try {
      const sub = await stripe.subscriptions.retrieve(org.stripe_subscription_id!, {
        expand: ['items.data.price', 'default_payment_method'],
      });
      const price = sub.items.data[0]?.price;
      const priceMeta = (price?.metadata ?? {}) as Record<string, string>;
      const subMeta = (sub.metadata ?? {}) as Record<string, string>;

      // Resolve plan_key: prefer Stripe price metadata, then subscription
      // metadata, then look up by price_id in the env-secret map.
      const planKey =
        priceMeta.plan_key ??
        subMeta.plan_key ??
        (price?.id ? priceMap[price.id]?.plan_key : undefined) ??
        null;
      const cadence =
        priceMeta.billing_cadence ??
        subMeta.billing_cadence ??
        (price?.id ? priceMap[price.id]?.cadence : undefined) ??
        null;

      if (!planKey) {
        results.push({ org: org.id, status: 'unresolved', price_id: price?.id });
        continue;
      }

      await admin.from('organizations').update({
        stripe_price_id: price?.id ?? null,
        plan_key: planKey,
        billing_cadence: cadence,
        subscription_status: sub.status,
        billing_period_start: new Date(sub.current_period_start * 1000).toISOString(),
        billing_period_end: new Date(sub.current_period_end * 1000).toISOString(),
        trial_end: sub.trial_end ? new Date(sub.trial_end * 1000).toISOString() : null,
        cancel_at_period_end: sub.cancel_at_period_end,
      }).eq('id', org.id);

      results.push({ org: org.id, status: 'synced', plan_key: planKey, cadence });
    } catch (err) {
      results.push({ org: org.id, status: `error: ${err}` });
    }
  }

  return new Response(JSON.stringify({ results }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
