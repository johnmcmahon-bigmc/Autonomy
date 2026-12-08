import { useState, type ComponentType, type SVGProps } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight } from '@/components/icons/ds';
import {
  Database,
  Flag,
  GitBranch,
  LayoutGrid,
  ShieldCheck,
  Star,
  User,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PRICING_TIERS } from '@/lib/pricingData';
import type { BillingPeriod } from '@/lib/pricingData';
import { useBillingActions } from '@/hooks/useBillingActions';
import { PlanGlyph } from '@/components/billing/PlanGlyph';
import type { PlanKey } from '@/lib/billing/types';

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

interface PlanFeature {
  icon: IconComponent;
  label: string;
}

interface PlanContent {
  tagline: string;
  features: PlanFeature[];
}

const PLAN_CONTENT: Record<PlanKey, PlanContent> = {
  pro: {
    tagline: 'Best for small teams getting started',
    features: [
      { icon: LayoutGrid, label: '1 workspace' },
      { icon: User, label: 'Unlimited agents' },
      { icon: GitBranch, label: '5 Concurrent Agent Flows' },
      { icon: Database, label: '10,000 monthly credits' },
    ],
  },
  max: {
    tagline: 'Best for scaling GTM teams',
    features: [
      { icon: LayoutGrid, label: 'Up to 3 workspaces' },
      { icon: Zap, label: '25 concurrent runs' },
      { icon: Database, label: '50,000 monthly credits' },
      { icon: Flag, label: 'Product Launch Plans' },
    ],
  },
  ultra: {
    tagline: 'Best for larger organisations',
    features: [
      { icon: LayoutGrid, label: 'Unlimited workspaces' },
      { icon: ShieldCheck, label: 'SSO / SAML & SCIM' },
      { icon: GitBranch, label: 'Unlimited Concurrent Agent Flows' },
      { icon: Database, label: '250,000+ monthly credits' },
    ],
  },
};

export default function OnboardingChoosePlan() {
  const [cadence, setCadence] = useState<BillingPeriod>('annual');
  const [loadingPlan, setLoadingPlan] = useState<PlanKey | null>(null);
  const { checkout, isReady } = useBillingActions();

  async function handleChoose(planKey: PlanKey) {
    if (!isReady) return;
    setLoadingPlan(planKey);
    try {
      await checkout(planKey, cadence as 'monthly' | 'annual');
    } finally {
      setLoadingPlan(null);
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        background:
          'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(89,76,232,0.12) 0%, transparent 65%), linear-gradient(180deg, #F5F3FF 0%, #EDEAFC 40%, #F0EEFF 100%)',
      }}
    >
      {/* Top bar */}
      <div className="flex justify-end px-6 pt-5 pb-2">
        <Link
          to="/settings/billing"
          className="text-sm text-[#594CE8] hover:text-[#3F35B7] font-medium transition-colors flex items-center gap-1"
        >
          Already on a plan? Go to billing <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col items-center px-4 pb-16 pt-4">
        {/* Logo */}
        <img
          src="/lovable-uploads/Vee_logo-color.svg"
          alt="Vee"
          className="h-9 mb-8"
          onError={(e) => {
            e.currentTarget.src = '/lovable-uploads/Vee_logo-color-2.svg';
          }}
        />

        {/* Heading */}
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#10141A] text-center mb-3">
          Choose your Vee plan
        </h1>
        <p className="text-[#676597] text-center max-w-lg mb-8 text-base">
          Start with the plan that fits your team. You can change anytime.
        </p>

        {/* Cadence toggle */}
        <div className="flex flex-col items-center gap-3 mb-12">
          <div className="inline-flex rounded-full border border-[#D8D3F8] bg-white/80 backdrop-blur-sm p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setCadence('monthly')}
              className={
                'rounded-full px-7 py-2 text-sm font-medium transition-colors ' +
                (cadence === 'monthly'
                  ? 'bg-white text-[#10141A] shadow-sm'
                  : 'text-[#676597] hover:text-[#10141A]')
              }
            >
              Pay monthly
            </button>
            <button
              type="button"
              onClick={() => setCadence('annual')}
              className={
                'rounded-full px-7 py-2 text-sm font-medium transition-colors ' +
                (cadence === 'annual'
                  ? 'bg-[#594CE8] text-white shadow-sm'
                  : 'text-[#676597] hover:text-[#10141A]')
              }
            >
              Pay annually
            </button>
          </div>
          <p className="text-sm font-semibold text-[#594CE8]">
            Save 20% by paying annually
          </p>
        </div>

        {/* Plan cards */}
        <div className="w-full max-w-6xl grid grid-cols-1 gap-6 md:grid-cols-3">
          {PRICING_TIERS.map((tier) => {
            const isMax = tier.id === 'max';
            const isPro = tier.id === 'pro';
            const isUltra = tier.id === 'ultra';
            const isLoading = loadingPlan === tier.id;
            const content = PLAN_CONTENT[tier.id as PlanKey];
            const price =
              cadence === 'annual' ? tier.priceAnnual : tier.priceMonthly;

            return (
              <div
                key={tier.id}
                className={
                  'relative flex flex-col rounded-[20px] bg-white/95 backdrop-blur-sm transition-shadow ' +
                  (isMax
                    ? 'ring-2 ring-[#594CE8] shadow-[0_12px_40px_-12px_rgba(89,76,232,0.30)]'
                    : 'ring-1 ring-[#E1DBFF] shadow-[0_4px_20px_-6px_rgba(89,76,232,0.10)] hover:shadow-[0_8px_28px_-8px_rgba(89,76,232,0.18)]')
                }
              >
                {/* Recommended ribbon (top-right) */}
                {isMax && (
                  <div className="absolute -top-px right-6 flex items-center gap-1.5 rounded-b-[12px] bg-[#594CE8] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-sm">
                    <Star className="h-3.5 w-3.5 fill-white text-white" />
                    Recommended
                  </div>
                )}

                {/* Header: glyph + name + tagline */}
                <div className="flex items-center gap-4 px-6 pt-7 pb-6">
                  <PlanGlyph plan={tier.id as PlanKey} size="lg" />
                  <div>
                    <h3 className="text-2xl font-bold text-[#10141A] leading-none">
                      {tier.name}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#676597] leading-snug">
                      {content.tagline}
                    </p>
                  </div>
                </div>

                <div className="border-t border-[#E1DBFF]" />

                {/* Features */}
                <ul className="flex-1 px-6 py-5 space-y-3">
                  {content.features.map((f) => {
                    const Icon = f.icon;
                    return (
                      <li
                        key={f.label}
                        className="flex items-center gap-3 text-sm text-[#3A3A5C]"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EDEAFC]">
                          <Icon className="h-4 w-4 text-[#594CE8]" />
                        </span>
                        {f.label}
                      </li>
                    );
                  })}
                </ul>

                <div className="border-t border-[#E1DBFF]" />

                {/* Price */}
                <div className="px-6 pt-6 pb-2 text-center">
                  <div className="flex items-baseline justify-center gap-1">
                    <span className="text-4xl font-extrabold text-[#10141A]">
                      ${price?.toLocaleString() ?? '—'}
                      {tier.priceSuffix || ''}
                    </span>
                    <span className="text-sm text-[#676597]">/month</span>
                  </div>
                  <p className="mt-1 text-xs text-[#9A96BB]">
                    {cadence === 'annual' ? 'billed annually' : 'billed monthly'}
                  </p>
                </div>

                {/* CTA */}
                <div className="px-6 pt-4 pb-6 flex flex-col items-center gap-2">
                  <Button
                    onClick={() => handleChoose(tier.id as PlanKey)}
                    disabled={!isReady || isLoading}
                    className="w-full h-12 rounded-full bg-[#594CE8] hover:bg-[#3F35B7] text-white font-semibold text-base"
                  >
                    {isLoading
                      ? 'Redirecting…'
                      : isPro
                      ? 'Start Pro free trial'
                      : isUltra
                      ? 'Choose Ultra'
                      : `Choose ${tier.name}`}
                  </Button>
                  <Link
                    to="/pricing#compare-plans"
                    className="flex items-center gap-0.5 text-sm text-[#594CE8] hover:underline"
                  >
                    See what's included
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="mt-12 flex flex-col items-center gap-4">
          <p className="flex items-center gap-1.5 text-sm text-[#676597]">
            You'll complete payment on
            <span className="font-bold italic text-[#635BFF] tracking-tight">
              stripe
            </span>
          </p>
          <div className="flex items-center gap-8 text-sm">
            <Link
              to="/pricing#compare-plans"
              className="text-[#594CE8] hover:underline"
            >
              Compare plans
            </Link>
            <Link
              to="/pricing/how-credits-work"
              className="text-[#594CE8] hover:underline"
            >
              How credits work
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
