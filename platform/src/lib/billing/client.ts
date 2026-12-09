// Typed billing client. Reads go through the Supabase JS client (RPC /
// SELECT). Mutating actions (checkout, customer portal, cancellation)
// invoke Supabase Edge Functions that call Stripe server-side. The
// frontend never holds the Stripe secret key.
//
// orgId + userId are always passed explicitly to the mutating helpers so
// callers can source them from useAppBootstrap + Clerk's useUser without
// the client module reaching into React state.

import { supabase } from '@/integrations/supabase/client';
import {
  BillingNotImplementedError,
  type BillingSummary,
  type CheckoutSessionRequest,
  type CheckoutSessionResponse,
  type CustomerPortalResponse,
  type Invoice,
  type PaymentMethod,
  type TopUpSessionRequest,
} from './types';

export async function fetchBillingSummary(orgId: string, userId: string): Promise<BillingSummary | null> {
  const { data, error } = await supabase.rpc(
    'get_billing_summary' as never,
    { p_organization_id: orgId, p_user_id: userId } as never,
  );
  if (error) {
    console.error('[fetchBillingSummary]', error.message);
    return null;
  }
  return (data as unknown as BillingSummary) ?? null;
}

export async function fetchInvoices(orgId: string): Promise<Invoice[]> {
  const { data, error } = await supabase
    .from('billing_invoices' as never)
    .select('id, stripe_invoice_id, issued_at, amount_cents, currency, status, hosted_invoice_url, pdf_url')
    .eq('organization_id', orgId)
    .order('issued_at', { ascending: false })
    .limit(24);
  if (error) throw new Error(`fetchInvoices: ${error.message}`);
  return (data ?? []) as unknown as Invoice[];
}

export function paymentMethodFromSummary(summary: BillingSummary): PaymentMethod | null {
  if (!summary.payment_method_brand || !summary.payment_method_last4) return null;
  return {
    brand: summary.payment_method_brand,
    last4: summary.payment_method_last4,
    expMonth: summary.payment_method_exp_month ?? 0,
    expYear: summary.payment_method_exp_year ?? 0,
  };
}

// ── Mutating actions (invoke Stripe edge functions) ───────────────────────

interface MutatingArgs {
  orgId: string;
  userId: string;
}

function mapInvokeError(error: { message?: string } | null | undefined, label: string): Error {
  const msg = error?.message ?? 'unknown';
  if (
    msg.includes('billing_not_configured') ||
    msg.includes('price_not_configured') ||
    msg.includes('billing_not_implemented')
  ) {
    return new BillingNotImplementedError('stripe_not_configured');
  }
  return new Error(`${label}: ${msg}`);
}

export async function createCheckoutSession(
  args: MutatingArgs & CheckoutSessionRequest,
): Promise<CheckoutSessionResponse> {
  const { data, error } = await supabase.functions.invoke('stripe-create-checkout-session', {
    body: {
      planKey: args.planKey,
      cadence: args.cadence,
      organization_id: args.orgId,
      user_id: args.userId,
      ...(args.successPath ? { success_path: args.successPath } : {}),
    },
  });
  if (error) throw mapInvokeError(error, 'createCheckoutSession');
  if (!data?.url) {
    if (data?.error) throw mapInvokeError(data, 'createCheckoutSession');
    throw new Error('createCheckoutSession: no url returned');
  }
  return data as CheckoutSessionResponse;
}

export async function openCustomerPortal(
  args: MutatingArgs & { flow?: 'cancel' | 'payment_method' | 'subscription_update' },
): Promise<CustomerPortalResponse> {
  const { data, error } = await supabase.functions.invoke('stripe-customer-portal', {
    body: {
      organization_id: args.orgId,
      user_id: args.userId,
      ...(args.flow ? { flow: args.flow } : {}),
    },
  });
  if (error) throw mapInvokeError(error, 'openCustomerPortal');
  if (!data?.url) {
    if (data?.error) throw mapInvokeError(data, 'openCustomerPortal');
    throw new Error('openCustomerPortal: no url returned');
  }
  return data as CustomerPortalResponse;
}

export async function cancelSubscription(args: MutatingArgs): Promise<CustomerPortalResponse> {
  return openCustomerPortal({ ...args, flow: 'cancel' });
}

export async function createTopUpSession(
  args: MutatingArgs & TopUpSessionRequest,
): Promise<CheckoutSessionResponse> {
  const { data, error } = await supabase.functions.invoke('stripe-create-topup-session', {
    body: {
      pack: args.pack,
      organization_id: args.orgId,
      user_id: args.userId,
    },
  });
  if (error) throw mapInvokeError(error, 'createTopUpSession');
  if (!data?.url) {
    if (data?.error) throw mapInvokeError(data, 'createTopUpSession');
    throw new Error('createTopUpSession: no url returned');
  }
  return data as CheckoutSessionResponse;
}
