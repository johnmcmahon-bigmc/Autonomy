// ─────────────────────────────────────────────────────────────────────────
// stripe-webhook
//
// Handles Stripe events that drive subscription state in Vee. Idempotent —
// every event is upserted into stripe_webhook_events first; duplicates
// short-circuit. JWT auth is bypassed (verify_jwt = false in config.toml)
// because Stripe sends signed payloads, not Supabase JWTs.
//
// Events handled (PRD §11.1, §13.1):
//   checkout.session.completed       (subscription start AND topup purchase)
//   customer.subscription.created    (alias for updated)
//   customer.subscription.updated
//   customer.subscription.deleted
//   invoice.paid
//   invoice.payment_failed
//   customer.updated                 (cache payment method)
// ─────────────────────────────────────────────────────────────────────────
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import Stripe from 'npm:stripe@17';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');
const stripeWebhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');

const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

const PLAN_TRIAL_CREDITS: Record<string, number> = { pro: 2500 };
const PLAN_MONTHLY_CREDITS: Record<string, number> = { pro: 10000, max: 50000, ultra: 250000 };

interface PriceMetadata {
  plan_key?: string;
  billing_cadence?: string;
  pack_type?: string;
  credit_amount?: string;
}

function deriveOrgIdFromEvent(event: Stripe.Event): string | null {
  const obj = event.data.object as Record<string, unknown>;
  const metadata = (obj.metadata as Record<string, string> | undefined) ?? {};
  if (metadata.organization_id) return metadata.organization_id;
  // checkout.session.completed has client_reference_id
  if (typeof obj.client_reference_id === 'string') return obj.client_reference_id;
  return null;
}

async function resolveOrgFromCustomer(customerId: string): Promise<string | null> {
  const { data, error } = await admin
    .from('organizations')
    .select('id')
    .eq('stripe_customer_id', customerId)
    .maybeSingle();
  if (error || !data) return null;
  return data.id as string;
}

async function ensureCreditBalance(
  organizationId: string,
  planKey: string,
  status: string,
  periodStart: Date,
  periodEnd: Date,
) {
  const trialCredits = status === 'trialing' ? (PLAN_TRIAL_CREDITS[planKey] ?? 0) : 0;
  const includedCredits = status === 'trialing' ? 0 : (PLAN_MONTHLY_CREDITS[planKey] ?? 0);

  await admin
    .from('subscription_credit_balances')
    .upsert(
      {
        organization_id: organizationId,
        credit_period_start: periodStart.toISOString(),
        credit_period_end: periodEnd.toISOString(),
        included_credits: includedCredits,
        trial_credits: trialCredits,
        credits_used: 0,
        overage_credits: 0,
      },
      { onConflict: 'organization_id,credit_period_start' },
    );
}

// Resolve the active card payment method for a Stripe customer. We try
// the subscription's default first (Checkout for mode=subscription attaches
// the card here), then the customer's default invoice PM, and finally fall
// back to the most-recently-attached card on the customer. Whichever path
// finds a PM, we ALSO promote it to the customer's invoice_settings default
// so the customer portal and `customer.updated` events agree from then on.
async function resolvePaymentMethod(
  stripe: Stripe,
  customerId: string,
  subscription?: Stripe.Subscription,
): Promise<Stripe.PaymentMethod | null> {
  // 1. subscription.default_payment_method (Checkout for mode=subscription)
  const subPm = subscription?.default_payment_method;
  if (subPm) {
    const pmId = typeof subPm === 'string' ? subPm : subPm.id;
    if (pmId) {
      try { return await stripe.paymentMethods.retrieve(pmId); } catch (_) {}
    }
  }

  // 2. customer.invoice_settings.default_payment_method
  try {
    const customer = (await stripe.customers.retrieve(customerId)) as Stripe.Customer;
    const custPm = customer.invoice_settings?.default_payment_method;
    if (custPm) {
      const pmId = typeof custPm === 'string' ? custPm : custPm.id;
      if (pmId) {
        try { return await stripe.paymentMethods.retrieve(pmId); } catch (_) {}
      }
    }
  } catch (_) {}

  // 3. fall back to the most recently attached card
  try {
    const list = await stripe.paymentMethods.list({ customer: customerId, type: 'card', limit: 1 });
    if (list.data[0]) return list.data[0];
  } catch (_) {}

  return null;
}

async function syncPaymentMethod(
  stripe: Stripe,
  customerId: string,
  subscription?: Stripe.Subscription,
) {
  try {
    const pm = await resolvePaymentMethod(stripe, customerId, subscription);
    if (!pm?.card) return;

    await admin
      .from('organizations')
      .update({
        payment_method_brand: pm.card.brand,
        payment_method_last4: pm.card.last4,
        payment_method_exp_month: pm.card.exp_month,
        payment_method_exp_year: pm.card.exp_year,
      })
      .eq('stripe_customer_id', customerId);

    // Promote to customer default so the portal + future customer.updated
    // events stay consistent. Best-effort — failure here doesn't break the
    // org-row update above.
    try {
      await stripe.customers.update(customerId, {
        invoice_settings: { default_payment_method: pm.id },
      });
    } catch (err) {
      console.error('[stripe-webhook] promote PM to customer default failed:', err);
    }
  } catch (err) {
    console.error('[stripe-webhook] payment method sync failed:', err);
  }
}

async function handleCheckoutCompleted(stripe: Stripe, event: Stripe.Event) {
  const session = event.data.object as Stripe.Checkout.Session;

  // Top-up (one-time) checkout — separate flow from subscription start.
  if (session.mode === 'payment') {
    return handleTopUpCheckout(stripe, session);
  }

  const organizationId = (session.metadata?.organization_id ?? session.client_reference_id) as string | null;
  if (!organizationId) return;

  const subscriptionId = typeof session.subscription === 'string'
    ? session.subscription
    : session.subscription?.id;
  const customerId = typeof session.customer === 'string'
    ? session.customer
    : session.customer?.id;
  if (!subscriptionId || !customerId) return;

  const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ['items.data.price', 'default_payment_method', 'latest_invoice'],
  });
  const price = subscription.items.data[0]?.price;
  const priceMetadata = (price?.metadata ?? {}) as PriceMetadata;
  // We set plan_key + billing_cadence on subscription.metadata in
  // stripe-create-checkout-session so the webhook never has to rely on
  // Stripe price metadata being configured. Price metadata wins if present
  // (lets a Stripe-side change correct a stale subscription record);
  // otherwise we read the values we wrote at session-create time.
  const subMetadata = (subscription.metadata ?? {}) as Record<string, string>;
  const planKey = priceMetadata.plan_key ?? subMetadata.plan_key ?? 'pro';
  const cadence = priceMetadata.billing_cadence ?? subMetadata.billing_cadence ?? 'monthly';

  await admin
    .from('organizations')
    .update({
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId,
      stripe_price_id: price?.id ?? null,
      plan_key: planKey,
      billing_cadence: cadence,
      subscription_status: subscription.status,
      billing_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
      billing_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
      trial_end: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
      cancel_at_period_end: subscription.cancel_at_period_end,
    })
    .eq('id', organizationId);

  await ensureCreditBalance(
    organizationId,
    planKey,
    subscription.status,
    new Date(subscription.current_period_start * 1000),
    new Date(subscription.current_period_end * 1000),
  );

  await syncPaymentMethod(stripe, customerId, subscription);

  // Belt-and-braces: write the first invoice now rather than waiting on
  // the separate `invoice.paid` event. If the user's webhook endpoint
  // isn't subscribed to invoice.paid (an easy thing to miss in setup),
  // they'd otherwise see "No invoices yet" on the Billing screen even
  // after a successful payment. Renewals still rely on `invoice.paid`,
  // and the upsert is keyed on stripe_invoice_id so we never duplicate
  // when both paths fire.
  await persistInvoiceFromSubscription(stripe, organizationId, subscription);
}

async function persistInvoiceFromSubscription(
  stripe: Stripe,
  organizationId: string,
  subscription: Stripe.Subscription,
) {
  try {
    const latest = subscription.latest_invoice;
    let invoice: Stripe.Invoice | null = null;
    if (latest && typeof latest !== 'string' && 'id' in latest) {
      invoice = latest as Stripe.Invoice;
    } else if (typeof latest === 'string' && latest) {
      invoice = await stripe.invoices.retrieve(latest);
    }
    if (!invoice?.id) return;

    await admin.from('billing_invoices').upsert(
      {
        organization_id: organizationId,
        stripe_invoice_id: invoice.id,
        issued_at: new Date(((invoice.created ?? Date.now() / 1000)) * 1000).toISOString(),
        amount_cents: invoice.amount_paid ?? invoice.amount_due ?? 0,
        currency: invoice.currency ?? 'usd',
        status: invoice.status ?? 'paid',
        hosted_invoice_url: invoice.hosted_invoice_url ?? null,
        pdf_url: invoice.invoice_pdf ?? null,
      },
      { onConflict: 'stripe_invoice_id' },
    );
  } catch (err) {
    console.error('[stripe-webhook] persistInvoiceFromSubscription failed:', err);
  }
}

async function handleTopUpCheckout(stripe: Stripe, session: Stripe.Checkout.Session) {
  const customerId = typeof session.customer === 'string' ? session.customer : session.customer?.id;
  if (!customerId) return;

  const organizationId =
    (session.metadata?.organization_id ?? session.client_reference_id ?? null) as string | null
    ?? (await resolveOrgFromCustomer(customerId));
  if (!organizationId) return;

  // Pull the line item to read credit_amount metadata from the price. We
  // prefer the price's metadata over the session's so customers can't
  // tamper with the credit count via client-side overrides.
  const fullSession = await stripe.checkout.sessions.retrieve(session.id, {
    expand: ['line_items.data.price'],
  });
  const lineItem = fullSession.line_items?.data[0];
  const price = lineItem?.price;
  const priceMetadata = (price?.metadata ?? {}) as PriceMetadata;

  if (priceMetadata.pack_type !== 'topup') return;
  const creditAmount = parseInt(priceMetadata.credit_amount ?? '0', 10);
  if (!creditAmount || creditAmount <= 0) return;

  // Apply credits to the active period via SECURITY DEFINER RPC so we
  // don't have to replicate roll-forward logic here.
  const { error: rpcErr } = await admin.rpc('apply_topup_credits', {
    p_organization_id: organizationId,
    p_credit_amount: creditAmount,
  });
  if (rpcErr) {
    console.error('[stripe-webhook] apply_topup_credits failed:', rpcErr);
    throw rpcErr;
  }

  // Cache the receipt as an invoice row so it shows up in the table. The
  // invoice from Stripe's side may not exist for one-time payments — fake
  // a row keyed off the session ID.
  await admin
    .from('billing_invoices')
    .upsert(
      {
        organization_id: organizationId,
        stripe_invoice_id: `topup_${session.id}`,
        issued_at: new Date((session.created ?? Date.now() / 1000) * 1000).toISOString(),
        amount_cents: session.amount_total ?? 0,
        currency: session.currency ?? 'usd',
        status: 'paid',
        hosted_invoice_url: null,
        pdf_url: null,
      },
      { onConflict: 'stripe_invoice_id' },
    );
}

async function handleSubscriptionUpdated(stripe: Stripe, event: Stripe.Event) {
  const subscription = event.data.object as Stripe.Subscription;
  const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
  let organizationId = (subscription.metadata?.organization_id as string | null) ?? null;
  if (!organizationId) organizationId = await resolveOrgFromCustomer(customerId);
  if (!organizationId) return;

  const price = subscription.items.data[0]?.price;
  const priceMetadata = (price?.metadata ?? {}) as PriceMetadata;
  const subMetadata = (subscription.metadata ?? {}) as Record<string, string>;
  // Price metadata wins, then session-time subscription metadata. If neither
  // is present we leave plan_key / billing_cadence alone — never overwrite
  // with NULL, since Stripe also fires this event for plan-irrelevant
  // changes (card updates, payment_failed, period rollover) and a previous
  // checkout.session.completed has already set the correct values.
  const planKey = priceMetadata.plan_key ?? subMetadata.plan_key ?? null;
  const cadence = priceMetadata.billing_cadence ?? subMetadata.billing_cadence ?? null;

  const updates: Record<string, unknown> = {
    stripe_subscription_id: subscription.id,
    stripe_price_id: price?.id ?? null,
    subscription_status: subscription.status,
    billing_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
    billing_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
    trial_end: subscription.trial_end ? new Date(subscription.trial_end * 1000).toISOString() : null,
    cancel_at_period_end: subscription.cancel_at_period_end,
  };
  if (planKey) updates.plan_key = planKey;
  if (cadence) updates.billing_cadence = cadence;

  await admin.from('organizations').update(updates).eq('id', organizationId);

  // Re-sync PM in case the user updated their card mid-subscription.
  await syncPaymentMethod(stripe, customerId, subscription);
}

async function handleSubscriptionDeleted(event: Stripe.Event) {
  const subscription = event.data.object as Stripe.Subscription;
  const customerId = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
  const organizationId = await resolveOrgFromCustomer(customerId);
  if (!organizationId) return;

  await admin
    .from('organizations')
    .update({ subscription_status: 'canceled' })
    .eq('id', organizationId);
}

async function handleInvoicePaid(event: Stripe.Event) {
  const invoice = event.data.object as Stripe.Invoice;
  const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
  if (!customerId) return;
  const organizationId = await resolveOrgFromCustomer(customerId);
  if (!organizationId) return;

  await admin
    .from('billing_invoices')
    .upsert(
      {
        organization_id: organizationId,
        stripe_invoice_id: invoice.id,
        issued_at: new Date((invoice.created ?? Date.now() / 1000) * 1000).toISOString(),
        amount_cents: invoice.amount_paid ?? 0,
        currency: invoice.currency ?? 'usd',
        status: invoice.status ?? 'paid',
        hosted_invoice_url: invoice.hosted_invoice_url ?? null,
        pdf_url: invoice.invoice_pdf ?? null,
      },
      { onConflict: 'stripe_invoice_id' },
    );

  // If the invoice covers a new period, allocate fresh credits.
  if (invoice.period_start && invoice.period_end) {
    const { data: org } = await admin
      .from('organizations')
      .select('plan_key, subscription_status')
      .eq('id', organizationId)
      .maybeSingle();
    if (org?.plan_key) {
      await ensureCreditBalance(
        organizationId,
        org.plan_key,
        org.subscription_status ?? 'active',
        new Date(invoice.period_start * 1000),
        new Date(invoice.period_end * 1000),
      );
    }
  }
}

async function handleInvoicePaymentFailed(event: Stripe.Event) {
  const invoice = event.data.object as Stripe.Invoice;
  const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id;
  if (!customerId) return;
  const organizationId = await resolveOrgFromCustomer(customerId);
  if (!organizationId) return;

  await admin
    .from('billing_invoices')
    .upsert(
      {
        organization_id: organizationId,
        stripe_invoice_id: invoice.id,
        issued_at: new Date((invoice.created ?? Date.now() / 1000) * 1000).toISOString(),
        amount_cents: invoice.amount_due ?? 0,
        currency: invoice.currency ?? 'usd',
        status: 'open',
        hosted_invoice_url: invoice.hosted_invoice_url ?? null,
        pdf_url: invoice.invoice_pdf ?? null,
      },
      { onConflict: 'stripe_invoice_id' },
    );

  await admin
    .from('organizations')
    .update({ subscription_status: 'past_due' })
    .eq('id', organizationId);
}

async function handleCustomerUpdated(stripe: Stripe, event: Stripe.Event) {
  const customer = event.data.object as Stripe.Customer;
  await syncPaymentMethod(stripe, customer.id);
}

serve(async (req) => {
  if (!stripeSecretKey || !stripeWebhookSecret) {
    return new Response(JSON.stringify({ error: 'billing_not_configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const stripe = new Stripe(stripeSecretKey, { apiVersion: '2024-12-18.acacia' as never });
  const signature = req.headers.get('stripe-signature') ?? '';
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, stripeWebhookSecret);
  } catch (err) {
    console.error('[stripe-webhook] signature verification failed:', err);
    return new Response('signature_invalid', { status: 400 });
  }

  // Idempotency dedupe.
  const dedupe = await admin
    .from('stripe_webhook_events')
    .insert({ event_id: event.id, event_type: event.type })
    .select('event_id')
    .maybeSingle();
  if (dedupe.error) {
    // duplicate key (23505) → already processed; success-no-op
    if ((dedupe.error as { code?: string }).code === '23505') {
      return new Response('duplicate', { status: 200 });
    }
    // Other DB errors should retry — return 500 so Stripe retries.
    console.error('[stripe-webhook] idempotency insert failed:', dedupe.error);
    return new Response('db_error', { status: 500 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(stripe, event);
        break;
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(stripe, event);
        break;
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event);
        break;
      case 'invoice.paid':
        await handleInvoicePaid(event);
        break;
      case 'invoice.payment_failed':
        await handleInvoicePaymentFailed(event);
        break;
      case 'customer.updated':
        await handleCustomerUpdated(stripe, event);
        break;
      default:
        // Other events are accepted-no-op.
        break;
    }
    deriveOrgIdFromEvent; // satisfy unused-import linter; helper kept for future events
    return new Response('ok', { status: 200 });
  } catch (err) {
    console.error('[stripe-webhook] handler error:', event.type, err);
    // Roll back the dedupe row so Stripe's retry can re-run the handler.
    await admin.from('stripe_webhook_events').delete().eq('event_id', event.id);
    return new Response('handler_error', { status: 500 });
  }
});
