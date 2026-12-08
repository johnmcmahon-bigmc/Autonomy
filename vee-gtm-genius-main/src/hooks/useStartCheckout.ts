import { useUser } from '@clerk/clerk-react';
import { useToast } from '@/hooks/use-toast';
import { useBillingActions } from '@/hooks/useBillingActions';
import type { BillingCadence, PlanKey } from '@/lib/billing/types';

// Hook returns a callback the public PricingSection / PricingCards use for
// their CTAs. Signed-out users get a sign-in prompt; signed-in users go
// straight to Stripe checkout. All three plans (Pro / Max / Ultra) are
// self-serve — Ultra customers are identified through Stripe + Clerk after
// purchase rather than a separate sales-led flow.
export function useStartCheckout() {
  const { isSignedIn } = useUser();
  const { toast } = useToast();
  const { checkout } = useBillingActions();

  return async function startCheckout(planKey: PlanKey, cadence: BillingCadence) {
    if (!isSignedIn) {
      toast({
        title: 'Sign in to continue',
        description: 'Please sign in or create an account to start a subscription.',
      });
      return;
    }
    await checkout(planKey, cadence);
  };
}
