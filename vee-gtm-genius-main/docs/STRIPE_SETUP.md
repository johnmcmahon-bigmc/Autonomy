# Stripe Setup — Vee Billing

This guide takes a fresh Supabase project from zero to live Stripe billing for Vee. The codebase is plumbed end-to-end: pricing page, checkout, webhook, customer portal, and Billing settings all work once Stripe secrets and price metadata are in place.

---

## 1. Prerequisites

- Supabase project deployed (with edge functions runtime enabled).
- Stripe account in **test mode**. Switch to live only after Section 8.
- Supabase CLI logged in (`supabase login`) and project linked (`supabase link --project-ref <ref>`).
- Stripe CLI installed and logged in (`stripe login`).

---

## 2. Create products and prices in Stripe

Create **two products** in the Stripe Dashboard → Products:

### Product: Vee Pro

Two recurring prices, both with metadata that the webhook reads.

| Price            | Amount         | Interval | Metadata |
|------------------|---------------:|----------|----------|
| Vee Pro Monthly  | $189.00 USD    | month    | `plan_key=pro`, `billing_cadence=monthly` |
| Vee Pro Annual   | $1,788.00 USD  | year     | `plan_key=pro`, `billing_cadence=annual` |

### Product: Vee Max

| Price            | Amount         | Interval | Metadata |
|------------------|---------------:|----------|----------|
| Vee Max Monthly  | $499.00 USD    | month    | `plan_key=max`, `billing_cadence=monthly` |
| Vee Max Annual   | $5,988.00 USD  | year     | `plan_key=max`, `billing_cadence=annual` |

### Product: Vee Ultra (optional)

Sales-led in the MVP — the public pricing page CTAs route to the in-app contact form (`UltraContactDialog`). You can still create Ultra prices for sales-assisted billing.

| Price              | Amount             | Interval | Metadata |
|--------------------|-------------------:|----------|----------|
| Vee Ultra Monthly  | $1,799.00 USD      | month    | `plan_key=ultra`, `billing_cadence=monthly` |
| Vee Ultra Annual   | $17,988.00 USD     | year     | `plan_key=ultra`, `billing_cadence=annual` |

### Product: Vee Credit Pack

Three **one-time** prices (not recurring) for top-up purchases. Customers buy these from the Billing page → Extra credits → Buy credits popover. The webhook reads `credit_amount` from price metadata and applies it to the org's active credit period via `apply_topup_credits()`.

| Price            | Amount         | Type      | Metadata |
|------------------|---------------:|-----------|----------|
| 1,000 credits    | $15.00 USD     | one-time  | `pack_type=topup`, `credit_amount=1000` |
| 10,000 credits   | $130.00 USD    | one-time  | `pack_type=topup`, `credit_amount=10000` |
| 100,000 credits  | $1,000.00 USD  | one-time  | `pack_type=topup`, `credit_amount=100000` |

Pricing rationale: $15/1k matches Pro's overage rate as the floor, ~13% bulk discount at 10k, ~33% bulk discount at 100k. Ultra's plan rate ($10/1k) still beats the small/medium pack effective rate.

> **Why metadata matters.** The Stripe webhook reads `price.metadata.plan_key` and `price.metadata.billing_cadence` to set `organizations.plan_key` and `organizations.billing_cadence`. For top-ups it reads `price.metadata.credit_amount`. Without metadata, plan rows arrive as NULL and top-up purchases are silently dropped.

> **Trial credits.** The Pro 14-day trial is configured in code (`stripe-create-checkout-session` sets `trial_period_days: 14`). The 2,500 trial credits are allocated by the webhook based on `subscription.status === 'trialing'` — no Stripe configuration needed.

After creation, copy each **price ID** (`price_…`) — you'll set them as Supabase secrets next.

---

## 3. Set Supabase secrets

```bash
supabase secrets set STRIPE_SECRET_KEY=sk_test_…
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_…   # see Section 4
supabase secrets set STRIPE_PRICE_PRO_MONTHLY=price_…
supabase secrets set STRIPE_PRICE_PRO_ANNUAL=price_…
supabase secrets set STRIPE_PRICE_MAX_MONTHLY=price_…
supabase secrets set STRIPE_PRICE_MAX_ANNUAL=price_…
supabase secrets set STRIPE_PRICE_ULTRA_MONTHLY=price_…   # optional
supabase secrets set STRIPE_PRICE_ULTRA_ANNUAL=price_…    # optional
supabase secrets set STRIPE_PRICE_TOPUP_SMALL=price_…     # 1,000 credits
supabase secrets set STRIPE_PRICE_TOPUP_MEDIUM=price_…    # 10,000 credits
supabase secrets set STRIPE_PRICE_TOPUP_LARGE=price_…     # 100,000 credits
supabase secrets set APP_URL=https://app.vee.com           # or http://localhost:8080 for local
```

`APP_URL` is used as the base for Stripe Checkout `success_url` and `cancel_url`.

---

## 4. Register the webhook endpoint

In Stripe Dashboard → Developers → Webhooks → **Add endpoint**:

- **Endpoint URL:** `https://<project-ref>.supabase.co/functions/v1/stripe-webhook`
- **Listen to:** Events on your account
- **Events:** subscribe to exactly these seven —
  - `checkout.session.completed`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.paid`
  - `invoice.payment_failed`
  - `customer.updated`

After saving, copy the **Signing secret** (`whsec_…`) and set it as `STRIPE_WEBHOOK_SECRET`.

---

## 5. Configure the customer portal

Stripe Dashboard → Settings → Billing → **Customer portal**:

- Enable **cancellation** (immediately or at period end — choose at period end).
- Enable **payment method update**.
- Enable **invoice history** (24 months).
- Optional: enable **subscription update** (plan switching). The Adjust-plan drawer routes existing subscribers here for proration handling.
- Set **return URL** to `https://app.vee.com/settings/billing` (or local equivalent).

---

## 6. Deploy the edge functions

The codebase ships four Stripe functions plus the Ultra contact form:

```bash
supabase functions deploy stripe-create-checkout-session
supabase functions deploy stripe-create-topup-session
supabase functions deploy stripe-customer-portal
supabase functions deploy stripe-webhook
supabase functions deploy contact-sales
```

`config.toml` already sets `verify_jwt = false` for all five (Stripe verifies its own signature on the webhook; the others verify org membership via Clerk user_id + DB lookup).

---

## 7. End-to-end test (Stripe test mode)

### Test cards (PRD §15.1)

| Scenario               | Number              |
|------------------------|---------------------|
| Successful payment     | `4242 4242 4242 4242` |
| 3D Secure required     | `4000 0027 6000 3184` |
| Declined               | `4000 0000 0000 9995` |
| Trial → fail at end    | `4000 0000 0000 0341` |

Use any future expiry, any 3-digit CVC, any ZIP.

### Required test runs

1. **Pro Annual sign-up.** Sign out → `/pricing` → set toggle to Annual → click "Start Free Trial" on Pro → Clerk modal → sign up → land on Stripe checkout → use 4242 → return to `/settings/billing?checkout=success` → polling state → Welcome toast → CurrentPlanHero shows Pro Annual, **trialing**, 14 days left, 2,500 trial credits.
2. **Pro Monthly sign-up.** Same as above with Monthly toggle.
3. **Max Annual sign-up.** Same flow, picks Max card.
4. **Max Monthly sign-up.** Same flow.
5. **Ultra contact form.** `/pricing` → Ultra Contact Sales → fill the dialog → submit → toast confirmation → row in `public.sales_enquiries`.
6. **Webhook idempotency.** `stripe trigger checkout.session.completed` twice → only one row gets processed (second short-circuits via `stripe_webhook_events`).
7. **Failed payment.** `stripe trigger invoice.payment_failed --override invoice:customer=cus_xxx` → org goes `past_due` → past-due banner appears (Phase 2.3).
8. **Cancellation.** Customer portal → Cancel subscription → return → CurrentPlanHero shows "cancels on …".
9. **Manage subscription.** Customer portal opens in new browser tab → cancel / update payment method / view invoices all work.

### Local webhook forwarding

```bash
stripe listen --forward-to http://localhost:54321/functions/v1/stripe-webhook
```

Copy the `whsec_…` printed by `stripe listen` and set as the **local** `STRIPE_WEBHOOK_SECRET` for `supabase functions serve`.

---

## 8. Go live

After every test in Section 7 passes:

1. Toggle Stripe to **live mode** in the dashboard.
2. Re-create Vee Pro and Vee Max products + prices in live mode (Stripe doesn't copy from test).
3. Re-run Section 3 with live keys (`STRIPE_SECRET_KEY=sk_live_…`, fresh price IDs).
4. Re-register the webhook endpoint in live mode → fresh `whsec_…`.
5. Update `APP_URL` if the production domain differs.
6. Smoke test one Pro Monthly subscription with a real card you control, then immediately cancel and refund.

---

## 9. Lovable variant (alternative)

If the project is hosted on Lovable and you'd rather use Lovable's built-in payments helper instead of configuring Stripe directly:

1. Run the Lovable prompt from PRD §14.3.
2. Lovable creates the products + prices and registers the webhook automatically.
3. Skip Sections 2 and 4 here — Sections 3, 5, 6, 7 still apply to the Stripe Dashboard side (customer portal config, secrets, function deploys, testing).

The codebase doesn't care which path you took — it only reads price IDs from env and validates webhooks via the standard Stripe signature.

---

## 10. Operational reference

- **Customer-facing billing page:** `/settings/billing` (component: `src/pages/PlansBilling.tsx`).
- **Webhook idempotency log:** `public.stripe_webhook_events` (`event_id` PK).
- **Per-org subscription state:** `public.organizations` columns (`stripe_customer_id`, `plan_key`, `subscription_status`, etc.).
- **Per-period credit allocation:** `public.subscription_credit_balances` (one row per org per period, lazy roll-forward in `get_billing_summary()`).
- **Per-action credit usage:** `public.subscription_credit_ledger` (append-only).
- **Sales leads:** `public.sales_enquiries`.

For diagrams + full data model, see `supabase/migrations/20260515000001_billing_foundation.sql`.
