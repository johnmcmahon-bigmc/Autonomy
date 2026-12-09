import { useCallback } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { setRLSContext as setRLSContextShared, ensureRLSContext } from '@/lib/supabaseRLS';

export interface ValueProposition {
  id: string;
  product_id: string;
  name: string;
  tagline: string | null;
  description: string | null;
  customer_pains: string[] | null;
  customer_gains: string[] | null;
  gain_creators: string[] | null;
  pain_relievers: string[] | null;
  product_features: string[] | null;
  created_at: string;
  updated_at: string;
}

export const valuePropositionQueryKey = (productId: string | null) =>
  ['value-propositions', productId] as const;

export async function fetchValuePropositions(
  productId: string,
  userId: string,
): Promise<ValueProposition[]> {
  const contextSet = await ensureRLSContext(userId);
  if (!contextSet) throw new Error('Failed to establish database connection');
  const { data, error } = await supabase
    .from('value_propositions')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ValueProposition[];
}

export function useValueProposition(productId: string | null) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const enabled = !!productId && !!user?.id;

  const query = useQuery({
    queryKey: valuePropositionQueryKey(productId),
    queryFn: () => fetchValuePropositions(productId!, user!.id),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    meta: {
      onError: (err: unknown) => {
        const message = err instanceof Error ? err.message : 'Failed to fetch.';
        toast({
          title: 'Error loading value proposition',
          description: message,
          variant: 'destructive',
        });
      },
    },
  });

  const setRLSContextNoArg = useCallback(async () => {
    return await setRLSContextShared(user?.id);
  }, [user?.id]);

  const setValuePropositions = useCallback(
    (
      updater:
        | ValueProposition[]
        | ((prev: ValueProposition[]) => ValueProposition[]),
    ) => {
      queryClient.setQueryData<ValueProposition[]>(
        valuePropositionQueryKey(productId),
        (prev) => {
          const current = prev ?? [];
          return typeof updater === 'function' ? (updater as (p: ValueProposition[]) => ValueProposition[])(current) : updater;
        },
      );
    },
    [productId, queryClient],
  );

  const refetch = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: valuePropositionQueryKey(productId) });
  }, [productId, queryClient]);

  const valuePropositions = query.data ?? [];

  return {
    valuePropositions,
    activeValueProposition: valuePropositions[0] ?? null,
    setValuePropositions,
    loading: enabled ? query.isPending : false,
    error: query.error ? (query.error as Error).message : null,
    refetch,
    setRLSContext: setRLSContextNoArg,
  };
}
