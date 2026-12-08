import { useQuery } from '@tanstack/react-query';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { fetchInvoices } from '@/lib/billing/client';
import type { Invoice } from '@/lib/billing/types';

export function useInvoices() {
  const { workspace } = useAppBootstrap();
  const orgId = workspace?.organization_id ?? null;

  return useQuery<Invoice[]>({
    queryKey: ['billing-invoices', orgId],
    queryFn: async () => {
      if (!orgId) return [];
      return fetchInvoices(orgId);
    },
    enabled: !!orgId,
    staleTime: 60_000,
  });
}
