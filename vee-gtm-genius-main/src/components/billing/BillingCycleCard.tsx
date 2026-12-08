import { Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useBillingActions } from '@/hooks/useBillingActions';
import { PLAN_CATALOGUE, formatPlanPrice } from '@/lib/billing/planCatalogue';
import type { BillingSummary } from '@/lib/billing/types';

interface BillingCycleCardProps {
  summary: BillingSummary;
}

export function BillingCycleCard({ summary }: BillingCycleCardProps) {
  const { openPortal } = useBillingActions();

  if (!summary.plan_key || !summary.billing_cadence) {
    return (
      <Card className="flex h-full flex-col gap-4 p-5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F3FF] text-[#594CE8]">
            <Calendar className="h-3.5 w-3.5" />
          </span>
          <h3 className="text-sm font-semibold text-[#10141A]">Billing cycle</h3>
        </div>
        <div className="text-sm text-[#676597]">No active subscription.</div>
      </Card>
    );
  }

  const plan = PLAN_CATALOGUE[summary.plan_key];
  const current = summary.billing_cadence;
  const alt: 'monthly' | 'annual' = current === 'annual' ? 'monthly' : 'annual';
  const currentPrice = formatPlanPrice(plan, current);
  const altPrice = formatPlanPrice(plan, alt);
  const cadenceLabel = current === 'annual' ? 'Billed annually' : 'Billed monthly';
  const altCadenceLabel = alt === 'annual' ? 'annually' : 'monthly';

  return (
    <Card className="flex h-full flex-col gap-4 p-5">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F3FF] text-[#594CE8]">
          <Calendar className="h-3.5 w-3.5" />
        </span>
        <h3 className="text-sm font-semibold text-[#10141A]">Billing cycle</h3>
      </div>

      <div className="space-y-1">
        <div className="text-[11px] uppercase tracking-[0.08em] text-[#676597]">{cadenceLabel}</div>
        <div className="text-2xl font-extrabold tracking-tight text-[#10141A]">
          {currentPrice} <span className="text-sm font-medium text-[#676597]">/ month</span>
        </div>
        <div className="text-xs text-[#676597]">
          {current === 'annual'
            ? `billed annually${plan.annual.savingsPerMonth ? `, save $${plan.annual.savingsPerMonth}/month` : ''}`
            : 'billed monthly'}
        </div>
      </div>

      <div className="rounded-[12px] border border-[#E1DBFF] bg-white/40 px-3 py-2 text-xs leading-relaxed text-[#676597]">
        {alt === 'annual' ? 'Annual' : 'Monthly'} pricing also available
        <div className="mt-0.5 text-sm font-semibold text-[#10141A]">
          {altPrice} / month
          <span className="ml-1 text-xs font-normal text-[#676597]">
            billed {altCadenceLabel}
          </span>
        </div>
      </div>

      <Button variant="outline" size="sm" className="mt-auto w-full" onClick={() => openPortal()}>
        Open billing portal
      </Button>
    </Card>
  );
}
