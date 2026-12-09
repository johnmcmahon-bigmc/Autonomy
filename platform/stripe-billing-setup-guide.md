# Stripe Billing Setup Guide

Step-by-step instructions for wiring the Stripe billing integration in test mode and production.
Run everything in **test mode first**; flip to live keys only once end-to-end checkout works.

---

## 1. Create the six Stripe prices

All six prices live under two products. Create the products once, then attach prices to each.

### 1a. Create the products

Go to **Stripe Dashboard → Product catalogue → + Add product** and create two products:

| Product name | Statement descriptor |
|---|---|
| **Vee Pro** | `Vee Pro` |
| **Vee Max** | `Vee Max` |

You can skip creating a Vee Ultra product for now — the Ultra CTA goes to sales (`mailto:`), not Stripe Checkout, in the MVP. Create it if you want the annual/monthly prices ready for later.

> **Test mode only**: make sure the Dashboard toggle in the top-left reads **Test mode** before creating any prices. Live-mode price IDs look identical but won't work with `sk_test_…` keys.

---

### 1b. Create each price

For **every** price below, open the product, click **+ Add price**, and fill in the fields exactly as shown. The metadata fields (`plan_key`, `billing_cadence`) are critical — the webhook handler reads them to resolve which plan was purchased without needing to reverse-look-up env vars.

---

#### Vee Pro — Monthly (`STRIPE_PRICE_PRO_MONTHLY`)

| Field | Value |
|---|---|
| Pricing model | Standard pricing |
| Price | **$189.00** |
| Billing period | Monthly |
| Trial period | **14 days** (set under *Subscription settings* within the price) |
| Currency | USD |
| **Metadata key** | **Metadata value** |
| `plan_key` | `pro` |
| `billing_cadence` | `monthly` |

After saving, copy the `price_…` ID from the price detail page.

---

#### Vee Pro — Annual (`STRIPE_PRICE_PRO_ANNUAL`)

| Field | Value |
|---|---|
| Pricing model | Standard pricing |
| Price | **$1,788.00** |
| Billing period | Yearly |
| Trial period | **14 days** |
| Currency | USD |
| **Metadata key** | **Metadata value** |
| `plan_key` | `pro` |
| `billing_cadence` | `annual` |

> The UI displays **$149/month** (1788 ÷ 12). Stripe charges the full annual amount on the first invoice and on each anniversary.

---

#### Vee Max — Monthly (`STRIPE_PRICE_MAX_MONTHLY`)

| Field | Value |
|---|---|
| Pricing model | Standard pricing |
| Price | **$499.00** |
| Billing period | Monthly |
| Trial period | None |
| Currency | USD |
| **Metadata key** | **Metadata value** |
| `plan_key` | `max` |
| `billing_cadence` | `monthly` |

---

#### Vee Max — Annual (`STRIPE_PRICE_MAX_ANNUAL`)

| Field | Value |
|---|---|
| Pricing model | Standard pricing |
| Price | **$5,988.00** |
| Billing period | Yearly |
| Trial period | None |
| Currency | USD |
| **Metadata key** | **Metadata value** |
| `plan_key` | `max` |
| `billing_cadence` | `annual` |

> Displayed as $499/month. Max has no trial — the card is charged immediately.

---

#### Vee Ultra — Monthly (`STRIPE_PRICE_ULTRA_MONTHLY`) *(optional in MVP)*

| Field | Value |
|---|---|
| Pricing model | Standard pricing |
| Price | **$1,799.00** |
| Billing period | Monthly |
| Trial period | None |
| Currency | USD |
| **Metadata key** | **Metadata value** |
| `plan_key` | `ultra` |
| `billing_cadence` | `monthly` |

> The Ultra CTA in the UI currently routes to `mailto:sales@vee.example`, bypassing Stripe Checkout. Create this price for completeness, but you don't need to set the env var until checkout is wired for Ultra.

---

#### Vee Ultra — Annual (`STRIPE_PRICE_ULTRA_ANNUAL`) *(optional in MVP)*

| Field | Value |
|---|---|
| Pricing model | Standard pricing |
| Price | **$17,988.00** |
| Billing period | Yearly |
| Trial period | None |
| Currency | USD |
| **Metadata key** | **Metadata value** |
| `plan_key` | `ultra` |
| `billing_cadence` | `annual` |

---

### 1c. Collect the price IDs

After creating all prices, you should have a list like this (IDs are examples):

```
STRIPE_PRICE_PRO_MONTHLY   = price_1QaaBBCCDDEE1234pro_m
STRIPE_PRICE_PRO_ANNUAL    = price_1QaaBBCCDDEE1234pro_a
STRIPE_PRICE_MAX_MONTHLY   = price_1QaaBBCCDDEE1234max_m
STRIPE_PRICE_MAX_ANNUAL    = price_1QaaBBCCDDEE1234max_a
STRIPE_PRICE_ULTRA_MONTHLY = price_1QaaBBCCDDEE1234ult_m  # optional
STRIPE_PRICE_ULTRA_ANNUAL  = price_1QaaBBCCDDEE1234ult_a  # optional
```

You can find them at **Dashboard → Product catalogue → [Product] → Prices tab** or via the Stripe CLI:

```bash
stripe prices list --limit 20 --api-key sk_test_…
```

---

## 2. Get your Stripe API keys

Go to **Dashboard → Developers → API keys**:

- **Secret key** (`sk_test_…`) — click *Reveal test key*. This is `STRIPE_SECRET_KEY`.
- You do **not** need the publishable key on the server side.

Keep the Dashboard open — you'll come back for the webhook secret in step 3.

---

## 3. Configure the Stripe webhook endpoint

The webhook handler lives at:

```
https://<project-ref>.supabase.co/functions/v1/stripe-webhook
```

Replace `<project-ref>` with your Supabase project ID (visible in the Supabase Dashboard URL or in `supabase/config.toml` as `project_id`). For the project in this repo it is `yehjduqagfajkpawevta`, so the full URL is:

```
https://yehjduqagfajkpawevta.supabase.co/functions/v1/stripe-webhook
```

### 3a. Create the endpoint in Stripe

1. Go to **Dashboard → Developers → Webhooks → + Add endpoint**.
2. Paste the URL above into the **Endpoint URL** field.
3. Under **Events to send**, click **+ Select events** and enable exactly these seven:

   | Event | Why |
   |---|---|
   | `checkout.session.completed` | Provisions the subscription after a user completes checkout |
   | `customer.subscription.created` | Alias — fired alongside `completed` in some flows; handler is idempotent |
   | `customer.subscription.updated` | Plan changes, cancellations, trial conversions |
   | `customer.subscription.deleted` | Hard cancellation — sets `subscription_status = 'canceled'` |
   | `invoice.paid` | Allocates fresh monthly credits; caches invoice for the Billing page |
   | `invoice.payment_failed` | Sets `subscription_status = 'past_due'` |
   | `customer.updated` | Syncs the cached payment method brand/last4/expiry |

4. Click **Add endpoint**.

### 3b. Copy the signing secret

After the endpoint is created, click into it and reveal the **Signing secret** — it looks like `whsec_…`. This is `STRIPE_WEBHOOK_SECRET`. Keep it secure; anyone with this secret can forge webhook events.

### 3c. Local testing with the Stripe CLI

To test webhooks against a local dev server (`http://localhost:8080`):

```bash
# Install once
brew install stripe/stripe-cli/stripe

# Log in
stripe login

# Forward to the local Supabase functions server
stripe listen \
  --forward-to http://localhost:54321/functions/v1/stripe-webhook \
  --events checkout.session.completed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.paid,invoice.payment_failed,customer.updated
```

The CLI will print a *local* `whsec_…` key — use that as `STRIPE_WEBHOOK_SECRET` for local dev. The production endpoint uses a different secret from step 3b.

---

## 4. Set the Supabase secrets

Supabase edge functions read secrets via `Deno.env.get(...)`. They are **never bundled with the client** — set them server-side only. Never commit real keys to the repo.

### 4a. Set all nine secrets at once

```bash
supabase secrets set \
  STRIPE_SECRET_KEY="sk_test_REPLACE_ME" \
  STRIPE_WEBHOOK_SECRET="whsec_REPLACE_ME" \
  STRIPE_PRICE_PRO_MONTHLY="price_REPLACE_ME" \
  STRIPE_PRICE_PRO_ANNUAL="price_REPLACE_ME" \
  STRIPE_PRICE_MAX_MONTHLY="price_REPLACE_ME" \
  STRIPE_PRICE_MAX_ANNUAL="price_REPLACE_ME" \
  STRIPE_PRICE_ULTRA_MONTHLY="price_REPLACE_ME" \
  STRIPE_PRICE_ULTRA_ANNUAL="price_REPLACE_ME" \
  APP_URL="https://REPLACE_WITH_PRODUCTION_URL"
```

For local dev, set `APP_URL=http://localhost:8080`. For production, use the actual domain (e.g. `https://app.vee.com`). The checkout `success_url` and `cancel_url` are built from this value — a wrong `APP_URL` will send the user back to the wrong origin after Stripe checkout.

### 4b. Verify the secrets are set

```bash
supabase secrets list
```

You should see all nine names listed (values are redacted). If any are missing, re-run `supabase secrets set` for just those keys — it only updates the ones you pass.

### 4c. What happens if a secret is missing

| Missing secret | Symptom |
|---|---|
| `STRIPE_SECRET_KEY` | `stripe-create-checkout-session` returns `{"error":"billing_not_configured"}` |
| `STRIPE_WEBHOOK_SECRET` | `stripe-webhook` returns `{"error":"billing_not_configured"}` and refuses all events |
| Any `STRIPE_PRICE_*` | Checkout returns `{"error":"price_not_configured","priceEnvKey":"STRIPE_PRICE_PRO_MONTHLY"}` (exact key named) |
| `APP_URL` | Defaults to `http://localhost:8080`; works for local dev, will break in production |

---

## 5. Apply the database migration

The migration file is:

```
supabase/migrations/20260515000001_billing_foundation.sql
```

It adds billing columns to `organizations`, creates five new tables (`plan_entitlements`, `subscription_credit_balances`, `subscription_credit_ledger`, `billing_invoices`, `stripe_webhook_events`), seeds plan entitlement rows for Pro/Max/Ultra, and creates the `get_billing_summary` RPC.

### 5a. Local development

If you use a local Supabase stack:

```bash
supabase db reset
```

This replays all migrations from scratch. Your local data will be cleared. If you want to preserve local data and only apply the new migration:

```bash
supabase migration up
```

### 5b. Against the shared/staging Supabase project

**Confirm before running** — this modifies the shared database. The migration uses `ADD COLUMN IF NOT EXISTS` and `CREATE TABLE IF NOT EXISTS` throughout, so re-running it is safe (idempotent), but applying it the first time irreversibly adds columns and tables.

```bash
# Point the CLI at the remote project (runs against the project in config.toml)
supabase db push
```

Or, if you prefer an explicit connection:

```bash
supabase migration up --db-url "postgresql://postgres:<password>@db.yehjduqagfajkpawevta.supabase.co:5432/postgres"
```

The DB password is in **Supabase Dashboard → Settings → Database → Connection string**.

### 5c. Against production

Only apply to production after:
1. The migration has run successfully on staging.
2. You've verified end-to-end checkout in staging (test mode with test card `4242 4242 4242 4242`).
3. You've swapped the Stripe keys to **live mode** (`sk_live_…`, `whsec_…` from the live webhook endpoint, live `price_…` IDs).

Then run:

```bash
supabase db push --linked
```

Or apply the SQL directly via the Supabase Dashboard SQL editor if you don't want the CLI touching production.

### 5d. What the migration creates (summary)

| Object | Notes |
|---|---|
| `organizations` — 12 new columns | `stripe_customer_id`, `stripe_subscription_id`, `stripe_price_id`, `plan_key`, `billing_cadence`, `subscription_status`, `billing_period_start/end`, `trial_end`, `cancel_at_period_end`, `payment_method_brand/last4/exp_month/exp_year` |
| `plan_entitlements` | 3 seeded rows (Pro: 10k credits, $15 overage; Max: 50k, $12; Ultra: 250k, $10) |
| `subscription_credit_balances` | One row per org per credit period; `get_billing_summary` lazily inserts the next period's row for annual subscribers whose period has rolled over |
| `subscription_credit_ledger` | Append-only usage log (schema ready; runtime debit from Stars/chat is a follow-up task) |
| `billing_invoices` | Stripe invoice cache — populated by `invoice.paid` / `invoice.payment_failed` webhook events |
| `stripe_webhook_events` | Idempotency log — the webhook handler upserts on `event_id` and short-circuits if the row already exists |
| `get_billing_summary(p_organization_id)` | SECURITY DEFINER RPC used by the Billing page; returns a single JSON row with plan info, credit usage, and entitlements |

RLS policies on all new tables mirror the existing pattern: access is gated to members of the organization via the `teams → team_members → get_current_clerk_user_id()` chain.

---

## 6. Deploy the edge functions

After secrets are set, deploy the three billing functions:

```bash
supabase functions deploy stripe-create-checkout-session
supabase functions deploy stripe-customer-portal
supabase functions deploy stripe-webhook
```

Or deploy all functions at once:

```bash
supabase functions deploy
```

`verify_jwt = false` is already set for all three in `supabase/config.toml`, so no JWT token is required in the request headers — the functions authenticate callers themselves (via org membership check or Stripe webhook signature).

---

## 7. Smoke test

Once everything is deployed:

1. Navigate to `/pricing` in your app.
2. Select **Annual**, click **Start Free Trial** on the Pro plan.
3. Complete checkout with Stripe test card `4242 4242 4242 4242` (any future expiry, any CVC).
4. You should land on `/settings/billing?checkout=success`. The page polls until the webhook fires and flips `subscription_status` to `trialing`, then shows a "Welcome to Vee Pro!" toast.
5. Check **Supabase Dashboard → Table editor → organizations** — the row for your org should now have `plan_key = 'pro'`, `subscription_status = 'trialing'`, a valid `stripe_customer_id`, and `trial_end` set 14 days out.
6. Check **billing_invoices** — it will be empty until the trial ends (no invoice is generated at trial start on Pro).

To trigger a paid invoice immediately (skip the trial clock), use the Stripe Dashboard test clock or run:

```bash
stripe subscriptions update <sub_id> --trial-end=now --api-key sk_test_…
```

---

## Appendix: test cards

| Card number | Scenario |
|---|---|
| `4242 4242 4242 4242` | Successful payment |
| `4000 0025 6000 0006` | Payment declined |
| `4000 0027 6000 3184` | Requires 3DS authentication |
| `4000 0000 0000 9995` | Charge succeeds, then next renewal fails (useful for testing `past_due`) |

Use any future expiry and any 3-digit CVC. For 3DS cards, complete the authentication challenge that appears in the Stripe-hosted page.
