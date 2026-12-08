// Billing layer types — shared between the Billing page, the Adjust Plan
// drawer, and the typed client that hits Supabase RPCs + Stripe edge
// functions. Keep this in sync with supabase/migrations/…_billing_foundation.sql.

export type PlanKey = 'pro' | 'max' | 'ultra';

export type BillingCadence = 'monthly' | 'annual';

export type SubscriptionStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'incomplete'
  | 'incomplete_expired';

export interface BillingSummary {
  plan_key: PlanKey | null;
  plan_name: string | null;
  billing_cadence: BillingCadence | null;
  subscription_status: SubscriptionStatus | null;
  billing_period_end: string | null;
  trial_end: string | null;
  cancel_at_period_end: boolean;
  included_credits: number;
  trial_credits: number;
  topup_credits: number;
  credits_used: number;
  credits_remaining: number;
  overage_credits: number;
  percent_used: number;
  overage_rate_per_1000_cents: number | null;
  workspace_limit: number | null;
  workflow_concurrency_limit: number | null;
  agent_interaction_concurrency_limit: number | null;
  support_level: string | null;
  payment_method_brand: string | null;
  payment_method_last4: string | null;
  payment_method_exp_month: number | null;
  payment_method_exp_year: number | null;
}

export interface PaymentMethod {
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

export interface Invoice {
  id: string;
  stripe_invoice_id: string | null;
  issued_at: string;
  amount_cents: number;
  currency: string;
  status: 'paid' | 'open' | 'uncollectible' | 'void' | 'draft' | string;
  hosted_invoice_url: string | null;
  pdf_url: string | null;
}

export interface PlanCadenceFacet {
  price: number;
  priceSuffix?: string;
  billingNote: string;
  savingsPerMonth?: number;
}

export interface PlanCatalogueEntry {
  key: PlanKey;
  name: string;
  tagline: string;
  monthly: PlanCadenceFacet;
  annual: PlanCadenceFacet;
  creditsPerMonth: number;
  creditsPerMonthDisplay: string;
  overageRatePer1000Cents: number;
  workspaceLimit: number | null;
  workspaceLabel: string;
  workflowConcurrency: number | null;
  workflowConcurrencyLabel: string;
  supportLevel: 'standard' | 'priority' | 'dedicated_csm';
  supportLabel: string;
  badge?: { label: string; tone: 'recommended' | 'enterprise' };
  isSalesLed: boolean;
}

export class BillingNotImplementedError extends Error {
  constructor(public readonly reason: string) {
    super(`billing_not_implemented:${reason}`);
    this.name = 'BillingNotImplementedError';
  }
}

export interface CheckoutSessionRequest {
  planKey: PlanKey;
  cadence: BillingCadence;
  // App-relative path Stripe sends the user to after a successful
  // checkout. Defaults to '/checkout/success' on the edge function.
  successPath?: string;
}

export interface CheckoutSessionResponse {
  url: string;
}

export interface CustomerPortalResponse {
  url: string;
}

// ── Top-up credit packs ──────────────────────────────────────────────────
// One-time Stripe one-time products purchased through stripe-create-topup-
// session. Pack sizing/pricing must match Stripe price metadata
// (credit_amount field). Source of truth lives in Stripe; this constant
// is for UI display only.
export type TopUpPack = 'small' | 'medium' | 'large';

export interface TopUpPackEntry {
  key: TopUpPack;
  credits: number;
  priceCents: number;
  perThousandCents: number;
  badge?: string;
}

export const TOPUP_PACKS: Record<TopUpPack, TopUpPackEntry> = {
  small:  { key: 'small',  credits: 1_000,   priceCents: 1500,    perThousandCents: 1500 },
  medium: { key: 'medium', credits: 10_000,  priceCents: 13000,   perThousandCents: 1300, badge: 'Popular' },
  large:  { key: 'large',  credits: 100_000, priceCents: 100000,  perThousandCents: 1000, badge: 'Best value' },
};

export interface TopUpSessionRequest {
  pack: TopUpPack;
}
