-- Clear the dev-seed fake card (VISA •••• 1000, 04/2028) from any org that
-- still has it, including orgs with a real stripe_customer_id that were
-- not touched by the earlier 20260515000002_clear_dev_billing_seed migration.
-- The real card will be written back by the stripe-webhook on the next
-- customer.updated / checkout.session.completed / customer_portal interaction.
UPDATE public.organizations
   SET payment_method_brand    = NULL,
       payment_method_last4    = NULL,
       payment_method_exp_month = NULL,
       payment_method_exp_year  = NULL
 WHERE payment_method_last4 = '1000'
   AND payment_method_brand = 'visa'
   AND payment_method_exp_month = 4
   AND payment_method_exp_year  = 2028;

NOTIFY pgrst, 'reload schema';
