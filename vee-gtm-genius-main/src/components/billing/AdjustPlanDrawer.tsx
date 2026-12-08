import { useState, useEffect } from 'react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { useBillingActions } from '@/hooks/useBillingActions';
import type {
  BillingCadence,
  BillingSummary,
  PlanKey,
} from '@/lib/billing/types';
import { PLAN_KEYS } from '@/lib/billing/planCatalogue';
import { PlanCard } from './PlanCard';
import { CancelPlanArea } from './CancelPlanArea';

interface AdjustPlanDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: BillingSummary | null;
}

export function AdjustPlanDrawer({ open, onOpenChange, summary }: AdjustPlanDrawerProps) {
  const [cadence, setCadence] = useState<BillingCadence>(
    summary?.billing_cadence ?? 'annual',
  );
  const { openPortal, checkout } = useBillingActions();

  // Sync the toggle to the user's current cadence whenever the drawer opens.
  useEffect(() => {
    if (open) {
      setCadence(summary?.billing_cadence ?? 'annual');
    }
  }, [open, summary?.billing_cadence]);

  async function handleSelect(planKey: PlanKey, nextCadence: BillingCadence) {
    // Existing subscriber → portal subscription_update flow (Stripe handles
    // proration). New subscribers → checkout.
    if (summary?.plan_key) {
      await openPortal('subscription_update');
    } else {
      await checkout(planKey, nextCadence);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto p-0 sm:max-w-2xl"
      >
        <div className="px-6 py-6 sm:px-8 sm:py-8">
          <div className="mb-6 text-center">
            <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#E1DBFF] to-[#F5F3FF]">
              <img src="/lovable-uploads/Vee_symbol-color.svg" alt="Vee" className="h-6 w-6" />
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#10141A]">
              Adjust your plan
            </h2>
            <p className="mt-1 text-sm text-[#676597]">
              Choose the plan that fits your team's stage and scale.
            </p>
          </div>

          <CadenceToggle value={cadence} onChange={setCadence} />

          <div className="mt-6 space-y-4">
            {PLAN_KEYS.map((key) => (
              <PlanCard
                key={key}
                planKey={key}
                cadence={cadence}
                isCurrent={summary?.plan_key === key}
                isCurrentCadence={summary?.plan_key === key && summary?.billing_cadence === cadence}
                onSelect={handleSelect}
              />
            ))}
          </div>

          {summary?.plan_key ? (
            <div className="mt-8">
              <CancelPlanArea periodEndIso={summary.billing_period_end} />
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

interface CadenceToggleProps {
  value: BillingCadence;
  onChange: (cadence: BillingCadence) => void;
}

function CadenceToggle({ value, onChange }: CadenceToggleProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <div className="inline-flex rounded-full border border-[#E1DBFF] bg-white/70 p-1">
        <button
          type="button"
          onClick={() => onChange('monthly')}
          className={
            'rounded-full px-4 py-1.5 text-sm font-medium transition-colors ' +
            (value === 'monthly'
              ? 'bg-[#594CE8] text-white shadow-sm'
              : 'text-[#676597] hover:text-[#10141A]')
          }
        >
          Billed monthly
        </button>
        <button
          type="button"
          onClick={() => onChange('annual')}
          className={
            'rounded-full px-4 py-1.5 text-sm font-medium transition-colors ' +
            (value === 'annual'
              ? 'bg-[#594CE8] text-white shadow-sm'
              : 'text-[#676597] hover:text-[#10141A]')
          }
        >
          Billed annually
        </button>
      </div>
      {value === 'annual' ? (
        <Badge className="border-0 bg-[#E0F4EA] text-[#1F7A4D]">Save up to 20%</Badge>
      ) : null}
    </div>
  );
}
