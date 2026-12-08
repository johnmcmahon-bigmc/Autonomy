import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { fetchBillingSummary } from '@/lib/billing/client';
import type { BillingSummary } from '@/lib/billing/types';

export function useBillingSummary(opts?: { polling?: boolean }) {
  const { workspace } = useAppBootstrap();
  const { user } = useUser();
  const orgId = workspace?.organization_id ?? null;
  const userId = user?.id ?? null;

  return useQuery<BillingSummary | null>({
    queryKey: ['billing-summary', orgId, userId],
    queryFn: async () => {
      if (!orgId || !userId) return null;
      return fetchBillingSummary(orgId, userId);
    },
    enabled: !!orgId && !!userId,
    staleTime: 30_000,
    refetchInterval: opts?.polling ? 1_000 : false,
  });
}
