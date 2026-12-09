import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { fetchICPData, icpQueryKey } from '@/hooks/useICPData';
import { fetchPersonas, personasQueryKey } from '@/hooks/usePersonas';
import {
  fetchValuePropositions,
  valuePropositionQueryKey,
} from '@/hooks/useValueProposition';
import {
  fetchCompetitorsBundle,
  competitorsQueryKey,
} from '@/hooks/useCompetitors';
import { fetchLaunches, launchesQueryKey } from '@/hooks/useLaunches';
import { prefetchPositioningCanvas } from '@/hooks/usePositioningCanvas';
import { prefetchMessagingHouse } from '@/hooks/useMessagingHouse';

/**
 * Eager prefetch for every GTM HQ pillar.
 *
 * Called once from `<GTMHQLayout>` on mount. By the time the user clicks
 * any tab, the data is already in the TanStack Query cache, so the page
 * renders instantly with no skeleton flash. Subsequent re-visits are also
 * instant — `placeholderData: keepPreviousData` keeps the cached data on
 * screen while a quiet revalidation happens in the background.
 *
 * Safe to call when `productId` or `userId` is null — it just no-ops.
 */
export function useGTMHQPrefetch() {
  const { user } = useAuth();
  const { productId } = useCurrentProduct();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!productId || !user?.id) return;
    const userId = user.id;
    const STALE = 30_000;

    // Fire all seven prefetches in parallel. Errors are swallowed — if a
    // single artefact fails to load eagerly, the user just sees its normal
    // skeleton when they click into that tab.
    Promise.allSettled([
      queryClient.prefetchQuery({
        queryKey: icpQueryKey(productId),
        queryFn: () => fetchICPData(productId, userId),
        staleTime: STALE,
      }),
      queryClient.prefetchQuery({
        queryKey: personasQueryKey(productId),
        queryFn: () => fetchPersonas(productId, userId),
        staleTime: STALE,
      }),
      queryClient.prefetchQuery({
        queryKey: valuePropositionQueryKey(productId),
        queryFn: () => fetchValuePropositions(productId, userId),
        staleTime: STALE,
      }),
      queryClient.prefetchQuery({
        queryKey: competitorsQueryKey(productId),
        queryFn: () => fetchCompetitorsBundle(productId, userId),
        staleTime: STALE,
      }),
      queryClient.prefetchQuery({
        queryKey: launchesQueryKey(productId),
        queryFn: () => fetchLaunches(productId, userId),
        staleTime: STALE,
      }),
      prefetchPositioningCanvas(queryClient, productId, userId),
      prefetchMessagingHouse(queryClient, productId, userId),
    ]);
  }, [productId, user?.id, queryClient]);
}
