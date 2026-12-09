import { Link } from 'react-router-dom';
import { AlertTriangle, Clock, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useBillingActions } from '@/hooks/useBillingActions';
import type { BillingSummary } from '@/lib/billing/types';

interface StatusBannersProps {
  summary: BillingSummary | null;
  /** Hide a banner type by passing it here (e.g. when the Billing page already shows the same info inline). */
  hide?: Array<'past_due' | 'trial_ending' | 'low_credit' | 'over_limit'>;
}

// Persistent in-app banners driven by subscription state and credit usage.
// Renders at most one banner at a time, picked by severity:
//   1. past_due (highest)              — red, blocks paid actions soon
//   2. over_limit (100% credits used)  — red, paid actions blocked
//   3. trial_ending (≤ 3 days)         — amber, prompt to confirm subscription
//   4. low_credit (90% used)           — amber, suggest top-up/upgrade
//   5. low_credit (70% used)           — neutral awareness, smaller weight
export function StatusBanners({ summary, hide = [] }: StatusBannersProps) {
  const { openPortal } = useBillingActions();
  if (!summary) return null;

  const hidden = new Set(hide);

  if (!hidden.has('past_due') && summary.subscription_status === 'past_due') {
    return (
      <Banner
        tone="red"
        icon={<AlertTriangle className="h-4 w-4" />}
        title="Your last payment failed"
        body="Update your payment method to keep your subscription and credits active."
        action={
          <Button size="sm" variant="outline" onClick={() => openPortal('payment_method')}>
            Update payment
          </Button>
        }
      />
    );
  }

  if (!hidden.has('over_limit') && summary.percent_used >= 100) {
    const overageRateLabel =
      summary.overage_rate_per_1000_cents != null
        ? `$${(summary.overage_rate_per_1000_cents / 100).toFixed(0)} per 1,000 credits`
        : 'overage';
    return (
      <Banner
        tone="red"
        icon={<AlertTriangle className="h-4 w-4" />}
        title="You've used all of this period's plan credits"
        body={`Continued use is recorded as overage and billed at ${overageRateLabel}. Upgrade or top up to lock in your plan rate.`}
        action={
          <Button size="sm" asChild>
            <Link to="/settings/billing">Manage credits</Link>
          </Button>
        }
      />
    );
  }

  const trialEndsInDays = daysUntil(summary.trial_end);
  if (
    !hidden.has('trial_ending') &&
    summary.subscription_status === 'trialing' &&
    trialEndsInDays !== null &&
    trialEndsInDays <= 3
  ) {
    return (
      <Banner
        tone="amber"
        icon={<Clock className="h-4 w-4" />}
        title={trialEndsInDays <= 0 ? 'Your trial ends today' : `Your trial ends in ${trialEndsInDays} day${trialEndsInDays === 1 ? '' : 's'}`}
        body="Add a payment method now to keep working without interruption."
        action={
          <Button size="sm" variant="outline" onClick={() => openPortal('payment_method')}>
            Add payment method
          </Button>
        }
      />
    );
  }

  if (!hidden.has('low_credit') && summary.percent_used >= 90) {
    return (
      <Banner
        tone="amber"
        icon={<Zap className="h-4 w-4" />}
        title={`${summary.percent_used}% of credits used this period`}
        body="You're approaching your plan limit. Upgrade or add credits to avoid interruption."
        action={
          <Button size="sm" asChild>
            <Link to="/settings/billing">Manage credits</Link>
          </Button>
        }
      />
    );
  }

  if (!hidden.has('low_credit') && summary.percent_used >= 70) {
    return (
      <Banner
        tone="neutral"
        icon={<Zap className="h-4 w-4" />}
        title={`${summary.percent_used}% of credits used this period`}
        body="Heads up — you're past 70% of your plan allowance."
      />
    );
  }

  return null;
}

interface BannerProps {
  tone: 'red' | 'amber' | 'neutral';
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}

function Banner({ tone, icon, title, body, action }: BannerProps) {
  const palette = TONE[tone];
  return (
    <div
      role="status"
      className={`flex flex-col gap-3 rounded-[12px] border p-4 sm:flex-row sm:items-center sm:justify-between ${palette}`}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <div>
          <div className="text-sm font-semibold">{title}</div>
          <div className="text-xs opacity-90">{body}</div>
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

const TONE: Record<'red' | 'amber' | 'neutral', string> = {
  red: 'border-[#F4C5C5] bg-[#FDECEC] text-[#7A1F1F]',
  amber: 'border-[#F4D9A8] bg-[#FDF4E5] text-[#7A4A0F]',
  neutral: 'border-[#E1DBFF] bg-[#F5F3FF] text-[#3F35B7]',
};

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return null;
  const ms = target - Date.now();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}
