import { useCallback } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import type { Database } from '@/integrations/supabase/types';

// Use the exact Supabase types for consistency
export type Launch = Database['public']['Tables']['launches']['Row'];
export type LaunchInsert = Database['public']['Tables']['launches']['Insert'];
export type LaunchUpdate = Database['public']['Tables']['launches']['Update'];

// Re-export LaunchTask from the proper hook
export type { LaunchTask } from './useLaunchTasks';

export const launchesQueryKey = (productId?: string) => ['launches', productId ?? null] as const;

export async function fetchLaunches(productId: string, userId: string): Promise<Launch[]> {
  await ensureRLSContext(userId);
  const { data, error } = await supabase.rpc('get_launches_by_product', {
    p_user_id: userId,
    p_product_id: productId,
  });
  if (error) throw error;
  return (data ?? []) as Launch[];
}

export function useLaunches(productId?: string) {
  const { user } = useUser();
  const queryClient = useQueryClient();

  const enabled = !!user?.id && !!productId;

  const query = useQuery({
    queryKey: launchesQueryKey(productId),
    queryFn: () => fetchLaunches(productId!, user!.id),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const refetch = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: launchesQueryKey(productId) });
  }, [productId, queryClient]);

  const createLaunch = useCallback(
    async (launchData: LaunchInsert) => {
      if (!user?.id) throw new Error('User not authenticated');
      if (!productId) throw new Error('Product ID is required');
      await ensureRLSContext(user.id);
      const insertData: LaunchInsert = {
        ...launchData,
        product_id: productId,
        status: launchData.status || 'planning',
        source_system: launchData.source_system || 'vee_platform',
      };
      const { data, error } = await supabase
        .from('launches')
        .insert(insertData)
        .select()
        .single();
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: launchesQueryKey(productId) });
      return data;
    },
    [productId, queryClient, user?.id],
  );

  const updateLaunch = useCallback(
    async (launchId: string, updates: LaunchUpdate) => {
      if (!user?.id) throw new Error('User not authenticated');
      await ensureRLSContext(user.id);
      const { data, error } = await supabase
        .from('launches')
        .update(updates)
        .eq('id', launchId)
        .select()
        .single();
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: launchesQueryKey(productId) });
      return data;
    },
    [productId, queryClient, user?.id],
  );

  const deleteLaunch = useCallback(
    async (launchId: string) => {
      if (!user?.id) throw new Error('User not authenticated');
      await ensureRLSContext(user.id);
      const { error } = await supabase.from('launches').delete().eq('id', launchId);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: launchesQueryKey(productId) });
    },
    [productId, queryClient, user?.id],
  );

  return {
    launches: query.data ?? [],
    isLoading: enabled ? query.isPending : false,
    error: query.error ? (query.error as Error).message : null,
    refetch,
    createLaunch,
    updateLaunch,
    deleteLaunch,
  };
}
