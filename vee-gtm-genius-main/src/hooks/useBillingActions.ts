import { useUser } from '@clerk/clerk-react';
import { useToast } from '@/hooks/use-toast';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import {
  BillingNotImplementedError,
  type BillingCadence,
  type PlanKey,
  type TopUpPack,
} from '@/lib/billing/types';
import {
  cancelSubscription as clientCancel,
  createCheckoutSession as clientCheckout,
  createTopUpSession as clientTopUp,
  openCustomerPortal as clientPortal,
} from '@/lib/billing/client';

// Bound billing actions — pulls orgId from useAppBootstrap + userId from
// Clerk so components don't repeat the wiring. Each action shows a
// "Stripe not configured" toast when BillingNotImplementedError is thrown
// (e.g. local dev with no Stripe keys).
export function useBillingActions() {
  const { workspace } = useAppBootstrap();
  const { user } = useUser();
  const { toast } = useToast();

  const orgId = workspace?.organization_id ?? null;
  const userId = user?.id ?? null;

  function handleStripeError(err: unknown, fallbackTitle: string) {
    if (err instanceof BillingNotImplementedError) {
      toast({
        title: 'Stripe not configured',
        description:
          'This action will work once Stripe keys are set in this environment. Please contact support.',
        variant: 'destructive',
      });
      return;
    }
    toast({
      title: fallbackTitle,
      description: err instanceof Error ? err.message : 'Unknown error',
      variant: 'destructive',
    });
  }

  function ensureContext(): { orgId: string; userId: string } | null {
    if (!orgId || !userId) {
      toast({
        title: 'Workspace still loading',
        description: 'Try again in a moment.',
      });
      return null;
    }
    return { orgId, userId };
  }

  return {
    isReady: !!(orgId && userId),

    async openPortal(flow?: 'payment_method' | 'subscription_update' | 'cancel') {
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const { url } = await clientPortal({ ...ctx, flow });
        window.open(url, '_blank', 'noopener');
      } catch (err) {
        handleStripeError(err, 'Could not open billing portal');
      }
    },

    async cancel() {
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const { url } = await clientCancel(ctx);
        window.open(url, '_blank', 'noopener');
      } catch (err) {
        handleStripeError(err, 'Could not start cancellation');
      }
    },

    async checkout(
      planKey: PlanKey,
      cadence: BillingCadence,
      opts?: { successPath?: string },
    ) {
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const { url } = await clientCheckout({
          ...ctx,
          planKey,
          cadence,
          successPath: opts?.successPath,
        });
        window.location.href = url;
      } catch (err) {
        handleStripeError(err, 'Checkout failed');
      }
    },

    async buyTopUp(pack: TopUpPack) {
      const ctx = ensureContext();
      if (!ctx) return;
      try {
        const { url } = await clientTopUp({ ...ctx, pack });
        window.location.href = url;
      } catch (err) {
        handleStripeError(err, 'Top-up checkout failed');
      }
    },
  };
}
