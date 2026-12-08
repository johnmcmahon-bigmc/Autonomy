import { useCallback } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { setRLSContext as setRLSContextShared, ensureRLSContext } from '@/lib/supabaseRLS';

type Persona = Record<string, unknown>;

export const personasQueryKey = (productId: string | null) =>
  ['personas', productId] as const;

export async function fetchPersonas(productId: string, userId: string): Promise<Persona[]> {
  const contextSet = await ensureRLSContext(userId);
  if (!contextSet) throw new Error('Failed to establish database connection');
  const { data, error } = await supabase
    .from('personas')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Persona[];
}

export function usePersonas(productId: string | null) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const enabled = !!productId && !!user?.id;

  const query = useQuery({
    queryKey: personasQueryKey(productId),
    queryFn: () => fetchPersonas(productId!, user!.id),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    meta: {
      onError: (err: unknown) => {
        const message = err instanceof Error ? err.message : 'Failed to fetch personas.';
        toast({
          title: 'Error loading personas',
          description: message,
          variant: 'destructive',
        });
      },
    },
  });

  const setRLSContextNoArg = useCallback(async () => {
    return await setRLSContextShared(user?.id);
  }, [user?.id]);

  const setPersonas = useCallback(
    (updater: Persona[] | ((prev: Persona[]) => Persona[])) => {
      queryClient.setQueryData<Persona[]>(personasQueryKey(productId), (prev) => {
        const current = prev ?? [];
        return typeof updater === 'function'
          ? (updater as (p: Persona[]) => Persona[])(current)
          : updater;
      });
    },
    [productId, queryClient],
  );

  const refetch = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: personasQueryKey(productId) });
  }, [productId, queryClient]);

  return {
    personas: query.data ?? [],
    setPersonas,
    loading: enabled ? query.isPending : false,
    error: query.error ? (query.error as Error).message : null,
    refetch,
    retry: refetch,
    setRLSContext: setRLSContextNoArg,
  };
}
