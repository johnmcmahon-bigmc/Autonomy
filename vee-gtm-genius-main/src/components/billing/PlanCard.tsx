import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  PLAN_CATALOGUE,
  formatPlanPrice,
  formatOverage,
} from '@/lib/billing/planCatalogue';
import type { BillingCadence, PlanKey } from '@/lib/billing/types';
import { PlanGlyph } from './PlanGlyph';

interface PlanCardProps {
  planKey: PlanKey;
  cadence: BillingCadence;
  isCurrent: boolean;
  isCurrentCadence?: boolean; // current plan AND current cadence — disables CTA
  onSelect: (planKey: PlanKey, cadence: BillingCadence) => void;
}

export function PlanCard({ planKey, cadence, isCurrent, isCurrentCadence, onSelect }: PlanCardProps) {
  const plan = PLAN_CATALOGUE[planKey];
  const facet = plan[cadence];
  const priceLabel = formatPlanPrice(plan, cadence);

  const ctaLabel = (() => {
    if (isCurrentCadence) return 'Current plan';
    if (isCurrent) return cadence === 'annual' ? 'Switch to annual' : 'Switch to monthly';
    return `Choose ${plan.name}`;
  })();

  function handleClick() {
    if (isCurrentCadence) return;
    onSelect(planKey, cadence);
  }

  return (
    <Card
      className={cn(
        'p-5 transition-all',
        plan.badge?.tone === 'recommended' && !isCurrent && 'ring-2 ring-[#594CE8]/40',
        isCurrent && 'ring-2 ring-[#594CE8]',
      )}
    >
      <div className="flex flex-wrap items-start gap-4">
        <PlanGlyph plan={planKey} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-[#10141A]">{plan.name}</h3>
            {plan.badge ? (
              <Badge
                className={cn(
                  'border-0',
                  plan.badge.tone === 'recommended' && 'bg-[#594CE8] text-white',
                  plan.badge.tone === 'enterprise' && 'bg-[#E1DBFF] text-[#594CE8]',
                )}
              >
                {plan.badge.label}
              </Badge>
            ) : null}
          </div>
          <div className="mt-0.5 text-xs text-[#676597]">
            {plan.creditsPerMonthDisplay} credits / month
          </div>
        </div>

        <div className="text-right">
          <div className="text-2xl font-extrabold tracking-tight text-[#10141A]">
            {priceLabel}
            <span className="text-sm font-medium text-[#676597]"> / month</span>
          </div>
          <div className="text-xs text-[#676597]">{facet.billingNote}</div>
          {cadence === 'annual' && plan.annual.savingsPerMonth ? (
            <div className="mt-1">
              <Badge className="border-0 bg-[#E0F4EA] text-[#1F7A4D]">
                Save ${plan.annual.savingsPerMonth}/month
              </Badge>
            </div>
          ) : null}
        </div>
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
        <PlanFeature label={`${plan.creditsPerMonthDisplay} credits / month`} />
        <PlanFeature label={`Overage ${formatOverage(plan)}`} />
        <PlanFeature label={plan.workspaceLabel} />
        <PlanFeature label={plan.supportLabel} />
      </ul>

      <div className="mt-5">
        <Button
          variant={isCurrentCadence ? 'outline' : plan.badge?.tone === 'recommended' ? 'default' : 'outline'}
          className="w-full"
          disabled={isCurrentCadence}
          onClick={handleClick}
        >
          {ctaLabel}
        </Button>
      </div>
    </Card>
  );
}

function PlanFeature({ label }: { label: string }) {
  return (
    <li className="flex items-center gap-2 text-[#10141A]">
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E0F4EA] text-[#1F7A4D]">
        <Check className="h-2.5 w-2.5" />
      </span>
      <span className="truncate">{label}</span>
    </li>
  );
}
