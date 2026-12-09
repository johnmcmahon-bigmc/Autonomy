import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useBillingActions } from '@/hooks/useBillingActions';
import type { BillingSummary } from '@/lib/billing/types';
import { PlanGlyph } from './PlanGlyph';
import { BillingMetricsRow } from './BillingMetricsRow';
import { CreditUsageBar } from './CreditUsageBar';

interface CurrentPlanHeroProps {
  summary: BillingSummary;
  onAdjustPlan: () => void;
}

function statusBadge(status: BillingSummary['subscription_status'], cancelAtEnd: boolean) {
  if (status === 'active' && cancelAtEnd) {
    return <Badge variant="warning">Cancels at period end</Badge>;
  }
  switch (status) {
    case 'active':
      return <Badge className="border-0 bg-[#E0F4EA] text-[#1F7A4D]">Active</Badge>;
    case 'trialing':
      return <Badge className="border-0 bg-[#E1DBFF] text-[#594CE8]">Trialing</Badge>;
    case 'past_due':
      return <Badge variant="warning">Past due</Badge>;
    case 'canceled':
      return <Badge variant="destructive">Canceled</Badge>;
    case 'unpaid':
      return <Badge variant="destructive">Unpaid</Badge>;
    case 'incomplete':
    case 'incomplete_expired':
      return <Badge variant="warning">Incomplete</Badge>;
    default:
      return null;
  }
}

function formatRenewal(summary: BillingSummary): string | null {
  if (summary.subscription_status === 'trialing' && summary.trial_end) {
    try {
      return `Trial ends on ${new Date(summary.trial_end).toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })}`;
    } catch {
      return null;
    }
  }
  if (!summary.billing_period_end) return null;
  try {
    const date = new Date(summary.billing_period_end).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return summary.cancel_at_period_end ? `Cancels on ${date}` : `Renews on ${date}`;
  } catch {
    return null;
  }
}

export function CurrentPlanHero({ summary, onAdjustPlan }: CurrentPlanHeroProps) {
  const { openPortal } = useBillingActions();
  if (!summary.plan_key) return null;

  const renewal = formatRenewal(summary);
  const totalAvailable = (summary.included_credits ?? 0) + (summary.trial_credits ?? 0);

  return (
    <Card variant="lg" className="overflow-hidden">
      <div
        className="relative px-6 py-6 sm:px-8 sm:py-7"
        style={{
          background:
            'radial-gradient(at 0% 0%, rgba(89, 76, 232, 0.10), transparent 55%), ' +
            'radial-gradient(at 100% 0%, rgba(225, 219, 255, 0.7), transparent 55%), ' +
            'linear-gradient(180deg, rgba(247, 246, 254, 0.9) 0%, rgba(255, 255, 255, 0.9) 100%)',
        }}
      >
        <div className="flex flex-wrap items-start gap-5">
          <PlanGlyph plan={summary.plan_key} size="lg" className="rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#676597]">
              Current plan
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h2 className="text-3xl font-extrabold tracking-tight text-[#10141A] sm:text-4xl">
                {summary.plan_name ?? summary.plan_key}
              </h2>
              {statusBadge(summary.subscription_status, summary.cancel_at_period_end)}
            </div>
            {renewal ? (
              <div className="mt-1 text-sm text-[#676597]">{renewal}</div>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            <Button onClick={onAdjustPlan}>Adjust plan</Button>
            <Button variant="outline" onClick={() => openPortal()}>
              Manage subscription
            </Button>
          </div>
        </div>

        <div className="mt-6">
          <BillingMetricsRow summary={summary} />
        </div>

        <div className="mt-5">
          <CreditUsageBar used={summary.credits_used} total={totalAvailable} />
        </div>
      </div>
    </Card>
  );
}
