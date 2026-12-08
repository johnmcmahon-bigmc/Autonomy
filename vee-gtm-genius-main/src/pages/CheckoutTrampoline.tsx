import { useEffect, useRef } from 'react';
import { useSearchParams, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useBillingActions } from '@/hooks/useBillingActions';
import type { BillingCadence, PlanKey } from '@/lib/billing/types';

// Bridges sign-in → Stripe Checkout. The public pricing page forwards an
// anonymous user through Clerk's modal with forceRedirectUrl=/checkout?plan=…&cadence=…;
// once Clerk lands them here we wait for AppBootstrap to settle (we need
// organization_id) and then kick off the checkout session. Without this
// page, anonymous users would briefly land on /workspace before we could
// trigger the redirect, which feels broken.
export default function CheckoutTrampoline() {
  const [searchParams] = useSearchParams();
  const { workspace, workspaceResolved } = useAppBootstrap();
  const { checkout, isReady } = useBillingActions();
  const startedRef = useRef(false);

  const plan = searchParams.get('plan') as PlanKey | null;
  const cadence = searchParams.get('cadence') as BillingCadence | null;
  const valid =
    (plan === 'pro' || plan === 'max' || plan === 'ultra') &&
    (cadence === 'monthly' || cadence === 'annual');

  useEffect(() => {
    if (!valid) return;
    if (!workspaceResolved) return;
    if (!isReady) return;
    if (!workspace?.organization_id) return;
    if (startedRef.current) return;
    startedRef.current = true;
    checkout(plan as PlanKey, cadence as BillingCadence);
  }, [valid, workspaceResolved, isReady, workspace?.organization_id, plan, cadence, checkout]);

  if (!valid) return <Navigate to="/pricing" replace />;

  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="flex flex-col items-center gap-3 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#594CE8]" />
        <p className="text-sm text-[#10141A] font-medium">Redirecting to Stripe…</p>
        <p className="text-xs text-[#676597] max-w-xs">
          We're starting your checkout session. You'll be redirected to Stripe in a moment.
        </p>
      </div>
    </div>
  );
}
