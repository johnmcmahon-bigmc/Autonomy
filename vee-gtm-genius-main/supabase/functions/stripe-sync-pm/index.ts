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

serve(async () => {
  // Find all orgs with a stripe_customer_id but no payment method on file.
  const { data: orgs, error } = await admin
    .from('organizations')
    .select('id, stripe_customer_id')
    .not('stripe_customer_id', 'is', null)
    .is('payment_method_last4', null);

  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

  const results: { org: string; status: string }[] = [];

  for (const org of orgs ?? []) {
    try {
      const list = await stripe.paymentMethods.list({
        customer: org.stripe_customer_id,
        type: 'card',
        limit: 1,
      });
      const pm = list.data[0];
      if (!pm?.card) {
        results.push({ org: org.id, status: 'no_pm_in_stripe' });
        continue;
      }
      await admin.from('organizations').update({
        payment_method_brand: pm.card.brand,
        payment_method_last4: pm.card.last4,
        payment_method_exp_month: pm.card.exp_month,
        payment_method_exp_year: pm.card.exp_year,
      }).eq('id', org.id);
      results.push({ org: org.id, status: 'synced', last4: pm.card.last4 });
    } catch (err) {
      results.push({ org: org.id, status: `error: ${err}` });
    }
  }

  return new Response(JSON.stringify({ results }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
