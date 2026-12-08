import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Check } from '@/components/icons/ds';
import { useToast } from '@/hooks/use-toast';
import { useBillingSummary } from '@/hooks/useBillingSummary';

// Welcome screen the Stripe success_url lands on after a new subscriber
// completes checkout. Polls get_billing_summary until the webhook has
// flipped plan_key + subscription_status, then redirects to /my-agents.
//
// We deliberately don't drop the user back on /settings/billing — they
// just paid; the next thing they want is the product, not their billing
// dashboard. AdjustPlanDrawer (existing-customer flow) overrides
// success_path back to /settings/billing.
export default function CheckoutSuccess() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const checkoutFlag = searchParams.get('checkout');
  // Defensive: anyone landing here without ?checkout=success bounces.
  // Stops users from getting stuck on this page if they refresh after
  // we've cleared the param.
  const isPolling = checkoutFlag === 'success';
  const { data: summary } = useBillingSummary({ polling: isPolling });
  const [timedOut, setTimedOut] = useState(false);
  const handledRef = useRef(false);

  // Cap the wait at ~12s. Stripe webhooks usually settle in 1–3s but the
  // edge function + RPC can lag in the sandbox. After the cap we hand off
  // to /settings/billing where the existing finalising banner takes over.
  useEffect(() => {
    if (!isPolling) return;
    const timer = setTimeout(() => setTimedOut(true), 12_000);
    return () => clearTimeout(timer);
  }, [isPolling]);

  useEffect(() => {
    if (handledRef.current) return;
    if (!summary) return;
    const ready =
      !!summary.plan_key &&
      (summary.subscription_status === 'trialing' ||
        summary.subscription_status === 'active');
    if (!ready) return;
    handledRef.current = true;
    toast({
      title: `Welcome to Vee ${summary.plan_name ?? ''}`.trim() + '!',
      description: 'Your plan is active and your credits are ready.',
    });
    navigate('/my-agents', { replace: true });
  }, [summary, toast, navigate]);

  useEffect(() => {
    if (!timedOut) return;
    if (handledRef.current) return;
    handledRef.current = true;
    // Webhook is taking longer than expected. Hand off to the billing
    // page where the existing finalising banner can keep polling and the
    // user can also check their card / start over.
    navigate('/settings/billing?checkout=success', { replace: true });
  }, [timedOut, navigate]);

  if (!isPolling) return <Navigate to="/my-agents" replace />;

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{
        background:
          'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(89,76,232,0.12) 0%, transparent 65%), linear-gradient(180deg, #F5F3FF 0%, #EDEAFC 40%, #F0EEFF 100%)',
      }}
    >
      <div className="flex flex-col items-center gap-5 text-center max-w-md">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[#52c49d] shadow-[0_8px_24px_-6px_rgba(82,196,157,0.5)]">
          <Check className="h-8 w-8 text-white" />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#10141A]">
          Payment successful
        </h1>
        <p className="text-base text-[#676597]">
          Thanks for your payment. We're activating your plan and
          provisioning your credits — this usually takes a few seconds.
        </p>
        <div className="mt-2 flex items-center gap-2 text-sm text-[#594CE8]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Setting up your workspace…
        </div>
      </div>
    </div>
  );
}
