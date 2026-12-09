import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SEO from '@/components/SEO';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useBillingSummary } from '@/hooks/useBillingSummary';
import { useInvoices } from '@/hooks/useInvoices';
import { paymentMethodFromSummary } from '@/lib/billing/client';
import { CurrentPlanHero } from '@/components/billing/CurrentPlanHero';
import { PaymentMethodCard } from '@/components/billing/PaymentMethodCard';
import { ExtraCreditsCard } from '@/components/billing/ExtraCreditsCard';
import { BillingCycleCard } from '@/components/billing/BillingCycleCard';
import { InvoicesCard } from '@/components/billing/InvoicesCard';
import { AdjustPlanDrawer } from '@/components/billing/AdjustPlanDrawer';
import { StatusBanners } from '@/components/billing/StatusBanners';

export default function PlansBilling() {
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const checkoutFlag = searchParams.get('checkout');
  // Poll the summary for up to ~10s after returning from Stripe checkout so
  // the webhook race (PRD §17.6) doesn't show the user a "no plan" empty state.
  const isPolling = checkoutFlag === 'success';
  const { data: summary, isLoading } = useBillingSummary({ polling: isPolling });
  const { data: invoices, isLoading: invoicesLoading } = useInvoices();

  // Stop polling after 10 seconds regardless — avoids an infinite flash loop
  // when the webhook is delayed or the RPC hasn't propagated yet.
  useEffect(() => {
    if (!isPolling) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      next.delete('checkout');
      next.delete('session_id');
      setSearchParams(next, { replace: true });
    }, 10_000);
    return () => clearTimeout(timer);
  }, [isPolling]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the subscription is provisioned, drop the polling flag immediately
  // and surface a welcome toast.
  useEffect(() => {
    if (!isPolling) return;
    if (!summary) return;
    if (summary.subscription_status === 'trialing' || summary.subscription_status === 'active') {
      toast({
        title: `Welcome to Vee ${summary.plan_name ?? ''}`.trim() + '!',
        description: 'Your plan is active and your credits are ready to use.',
      });
      const next = new URLSearchParams(searchParams);
      next.delete('checkout');
      next.delete('session_id');
      setSearchParams(next, { replace: true });
    }
  }, [isPolling, summary, toast, searchParams, setSearchParams]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SEO title="Billing" description="Manage your subscription, credits, payment methods, and invoices." />
        <SettingsPageHeader
          title="Billing"
          subtitle="Manage your subscription, credits, payment methods, and invoices."
        />
        <Card className="p-10 text-center text-sm text-[#676597]">Loading billing…</Card>
      </div>
    );
  }

  const hasPlan = !!summary?.plan_key;
  const paymentMethod = summary ? paymentMethodFromSummary(summary) : null;

  return (
    <div className="space-y-6">
      <SEO title="Billing" description="Manage your subscription, credits, payment methods, and invoices." />
      <SettingsPageHeader
        title="Billing"
        subtitle="Manage your subscription, credits, payment methods, and invoices."
      />

      {hasPlan && summary ? (
        <>
          <StatusBanners summary={summary} />
          <CurrentPlanHero summary={summary} onAdjustPlan={() => setAdjustOpen(true)} />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <PaymentMethodCard paymentMethod={paymentMethod} />
            <ExtraCreditsCard summary={summary} />
            <BillingCycleCard summary={summary} />
          </div>

          <InvoicesCard invoices={invoices ?? []} loading={invoicesLoading} />
        </>
      ) : (
        <EmptyState
          isPolling={isPolling}
          onChoosePlan={() => setAdjustOpen(true)}
        />
      )}

      <AdjustPlanDrawer
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
        summary={summary ?? null}
      />
    </div>
  );
}

interface EmptyStateProps {
  isPolling: boolean;
  onChoosePlan: () => void;
}

function EmptyState({ isPolling, onChoosePlan }: EmptyStateProps) {
  return (
    <Card variant="lg" className="overflow-hidden">
      <div
        className="flex flex-col items-center gap-4 px-6 py-12 text-center sm:px-12 sm:py-16"
        style={{
          background:
            'radial-gradient(at 50% 0%, rgba(89, 76, 232, 0.10), transparent 55%), ' +
            'linear-gradient(180deg, rgba(247, 246, 254, 0.9) 0%, rgba(255, 255, 255, 0.9) 100%)',
        }}
      >
        <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#594CE8]">
          {isPolling ? 'Activating your plan…' : 'No active subscription'}
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight text-[#10141A]">
          {isPolling ? "We're finalising your subscription" : 'Choose a plan to get started'}
        </h2>
        <p className="max-w-md text-sm text-[#676597]">
          {isPolling
            ? "This usually takes a few seconds. We'll refresh this page automatically as soon as Stripe confirms your payment."
            : 'Unlock credits, additional workspaces, and priority support. Start with a 14-day free trial of Pro or jump straight into Max.'}
        </p>
        {!isPolling ? (
          <Button onClick={onChoosePlan}>Choose a plan</Button>
        ) : null}
      </div>
    </Card>
  );
}
