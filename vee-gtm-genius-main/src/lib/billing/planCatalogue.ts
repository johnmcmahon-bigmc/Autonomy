// Plan catalogue — display strings + entitlement labels per plan/cadence.
// Source of truth for prices is src/lib/pricingData.ts. We re-shape into
// the structure the Billing page + Adjust Plan drawer want, keeping a
// single price source so pricing edits flow through both places.

import { PRICING_TIERS } from '@/lib/pricingData';
import type { PlanCatalogueEntry, PlanKey } from './types';

function findTier(id: PlanKey) {
  const t = PRICING_TIERS.find((tier) => tier.id === id);
  if (!t) throw new Error(`Pricing tier not found: ${id}`);
  return t;
}

const pro = findTier('pro');
const max = findTier('max');
const ultra = findTier('ultra');

const proSavings = (pro.priceMonthly ?? 0) - (pro.priceAnnual ?? 0);
const maxSavings = (max.priceMonthly ?? 0) - (max.priceAnnual ?? 0);
const ultraSavings = (ultra.priceMonthly ?? 0) - (ultra.priceAnnual ?? 0);

export const PLAN_CATALOGUE: Record<PlanKey, PlanCatalogueEntry> = {
  pro: {
    key: 'pro',
    name: pro.name,
    tagline: pro.tagline,
    monthly: {
      price: pro.priceMonthly ?? 189,
      billingNote: 'billed monthly',
    },
    annual: {
      price: pro.priceAnnual ?? 149,
      billingNote: 'billed annually',
      savingsPerMonth: proSavings > 0 ? proSavings : undefined,
    },
    creditsPerMonth: 10000,
    creditsPerMonthDisplay: pro.creditsPerMonth,
    overageRatePer1000Cents: 1500,
    workspaceLimit: 1,
    workspaceLabel: 'Up to 1 workspace',
    workflowConcurrency: 5,
    workflowConcurrencyLabel: '5 concurrent runs',
    supportLevel: 'standard',
    supportLabel: 'Standard support',
    isSalesLed: false,
  },
  max: {
    key: 'max',
    name: max.name,
    tagline: max.tagline,
    monthly: {
      price: max.priceMonthly ?? 499,
      billingNote: 'billed monthly',
    },
    annual: {
      price: max.priceAnnual ?? 499,
      billingNote: 'billed annually',
      savingsPerMonth: maxSavings > 0 ? maxSavings : undefined,
    },
    creditsPerMonth: 50000,
    creditsPerMonthDisplay: max.creditsPerMonth,
    overageRatePer1000Cents: 1200,
    workspaceLimit: 3,
    workspaceLabel: 'Up to 3 workspaces',
    workflowConcurrency: 25,
    workflowConcurrencyLabel: '25 concurrent runs',
    supportLevel: 'priority',
    supportLabel: 'Priority support',
    badge: { label: 'Recommended', tone: 'recommended' },
    isSalesLed: false,
  },
  ultra: {
    key: 'ultra',
    name: ultra.name,
    tagline: ultra.tagline,
    monthly: {
      price: ultra.priceMonthly ?? 1799,
      priceSuffix: '+',
      billingNote: 'billed monthly',
    },
    annual: {
      price: ultra.priceAnnual ?? 1499,
      priceSuffix: '+',
      billingNote: 'billed annually',
      savingsPerMonth: ultraSavings > 0 ? ultraSavings : undefined,
    },
    creditsPerMonth: 250000,
    creditsPerMonthDisplay: ultra.creditsPerMonth,
    overageRatePer1000Cents: 1000,
    workspaceLimit: null,
    workspaceLabel: 'Unlimited workspaces',
    workflowConcurrency: null,
    workflowConcurrencyLabel: 'Custom / unlimited',
    supportLevel: 'dedicated_csm',
    supportLabel: 'Dedicated support',
    badge: { label: 'Enterprise', tone: 'enterprise' },
    isSalesLed: false,
  },
};

export const PLAN_KEYS: readonly PlanKey[] = ['pro', 'max', 'ultra'] as const;

export function formatPlanPrice(plan: PlanCatalogueEntry, cadence: 'monthly' | 'annual'): string {
  const facet = plan[cadence];
  return `$${facet.price.toLocaleString('en-US')}${facet.priceSuffix ?? ''}`;
}

export function formatOverage(plan: PlanCatalogueEntry): string {
  return `$${(plan.overageRatePer1000Cents / 100).toFixed(0)} per 1,000 credits`;
}

export function formatCurrencyCents(amountCents: number, currency = 'usd'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountCents / 100);
}

export function formatCreditsCount(n: number): string {
  return n.toLocaleString('en-US');
}
