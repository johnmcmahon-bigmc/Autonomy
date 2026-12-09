import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { MOCK_ICP_FIT_ENGINE } from '@/data/icpFitEngineMock';
import type { ICPFitEngine } from '@/types/icpFitEngine';

export const icpFitEngineQueryKey = (productId: string | null) =>
  ['icp-fit-engine', productId] as const;

async function fetchEngine(productId: string, userId: string): Promise<ICPFitEngine | null> {
  const ok = await ensureRLSContext(userId);
  if (!ok) throw new Error('Failed to authenticate with database');
  const { data, error } = await (supabase as any).rpc('get_icp_fit_engine_for_product', {
    p_product_id: productId,
  });
  if (error) throw error;
  return (data as unknown as ICPFitEngine | null) ?? null;
}

interface UseICPFitEngineResult {
  engine: ICPFitEngine;
  isMock: boolean;
  loading: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
  productId: string | null;
}

/**
 * Loads the ICP Fit Engine snapshot for the current product. Falls back to the
 * seeded mock when no engine row exists yet (lets the new screens render before
 * the AI generation pipeline has populated real data).
 */
export function useICPFitEngine(): UseICPFitEngineResult {
  const { user } = useAuth();
  const { productId } = useCurrentProduct();
  const queryClient = useQueryClient();

  const enabled = !!productId && !!user?.id;

  const query = useQuery({
    queryKey: icpFitEngineQueryKey(productId),
    queryFn: () => fetchEngine(productId!, user!.id),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const refreshMutation = useMutation({
    mutationFn: async () => {
      if (!productId) return null;
      const { data, error } = await supabase.functions.invoke('icp-fit-engine-recompute', {
        body: { product_id: productId },
      });
      if (error) throw error;
      return (data as { engine: ICPFitEngine | null })?.engine ?? null;
    },
    onSuccess: (engine) => {
      queryClient.setQueryData<ICPFitEngine | null>(icpFitEngineQueryKey(productId), engine);
    },
  });

  const refresh = useCallback(async () => {
    await refreshMutation.mutateAsync();
  }, [refreshMutation]);

  const remote = query.data ?? null;
  const engine = remote ?? MOCK_ICP_FIT_ENGINE;
  const isMock = !remote;

  return {
    engine,
    isMock,
    loading: enabled ? query.isPending : false,
    refreshing: refreshMutation.isPending,
    refresh,
    productId,
  };
}
