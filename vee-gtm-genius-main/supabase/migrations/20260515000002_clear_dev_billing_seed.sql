-- Clear the dev seed data planted by 20260515000001_billing_foundation.sql.
--
-- The original seed populated every org without a plan_key with a fake
-- "Vee Max annual" subscription (including a VISA •••• 1000 card, fake
-- invoices, and 31,240 credits used). The intent was local-dev preview;
-- in practice it leaked into production and showed real signups fake
-- billing data. This migration nullifies the fake plan/payment-method
-- columns and deletes the seeded credit-balance + invoice rows on any
-- org whose stripe_customer_id is still NULL — i.e. any org that has
-- never been linked to a real Stripe customer. Orgs that completed
-- real Stripe checkout (webhook populated stripe_customer_id) are left
-- untouched.
--
-- After this runs, affected users see the honest "Choose a plan to
-- get started" empty state until they complete real Stripe checkout.

UPDATE public.organizations
   SET plan_key                 = NULL,
       billing_cadence          = NULL,
       subscription_status      = NULL,
       billing_period_start     = NULL,
       billing_period_end       = NULL,
       trial_end                = NULL,
       cancel_at_period_end     = false,
       payment_method_brand     = NULL,
       payment_method_last4     = NULL,
       payment_method_exp_month = NULL,
       payment_method_exp_year  = NULL
 WHERE stripe_customer_id IS NULL;

DELETE FROM public.subscription_credit_balances scb
 USING public.organizations o
 WHERE scb.organization_id = o.id
   AND o.stripe_customer_id IS NULL;

-- Real invoices have a stripe_invoice_id (set by the webhook on
-- invoice.paid / invoice.payment_failed). The seed inserts left it null,
-- so this clause spares any real invoices that happen to be on an org
-- without a stripe_customer_id (shouldn't exist, but belt-and-braces).
DELETE FROM public.billing_invoices bi
 USING public.organizations o
 WHERE bi.organization_id = o.id
   AND o.stripe_customer_id IS NULL
   AND bi.stripe_invoice_id IS NULL;

NOTIFY pgrst, 'reload schema';
