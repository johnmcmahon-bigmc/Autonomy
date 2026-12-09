import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useToast } from '@/hooks/use-toast';
import type { Json } from '@/integrations/supabase/types';

export interface LaunchTactic {
  id: string;
  launch_id: string;
  channel_id: string;
  tactic_type: string;
  objective: string;
  flight_start?: string;
  flight_end?: string;
  budget_planned_gbp: number;
  budget_spent_gbp: number;
  mql_target: number;
  sql_target: number;
  pipeline_target_gbp: number;
  kpis_json: Json;
  platform_ref_json: Json;
  status: string;
  progress_pct: number;
  unified_campaign_spec: Json;
  created_at: string;
  updated_at: string;
}

export function useLaunchTactics(launchId?: string) {
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: tactics = [], isLoading, error } = useQuery({
    queryKey: ['launch-tactics', launchId],
    queryFn: async (): Promise<LaunchTactic[]> => {
      if (!user || !launchId) return [];

      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_tactics')
        .select('*')
        .eq('launch_id', launchId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as LaunchTactic[];
    },
    enabled: !!user && !!launchId,
  });

  const createTacticMutation = useMutation({
    mutationFn: async (tactic: any): Promise<LaunchTactic> => {
      if (!user) throw new Error('User not authenticated');

      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_tactics')
        .insert(tactic)
        .select()
        .single();

      if (error) throw error;
      return data as LaunchTactic;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['launch-tactics', launchId] });
      toast({
        title: 'Tactic created',
        description: 'Launch tactic has been created successfully.',
      });
    },
    onError: (error: any) => {
      console.error('Error creating tactic:', error);
      toast({
        title: 'Failed to create tactic',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const updateTacticMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<LaunchTactic> }): Promise<LaunchTactic> => {
      if (!user) throw new Error('User not authenticated');

      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('launch_tactics')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as LaunchTactic;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['launch-tactics', launchId] });
      toast({
        title: 'Tactic updated',
        description: 'Launch tactic has been updated successfully.',
      });
    },
    onError: (error: any) => {
      console.error('Error updating tactic:', error);
      toast({
        title: 'Failed to update tactic',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const deleteTacticMutation = useMutation({
    mutationFn: async (tacticId: string): Promise<void> => {
      if (!user) throw new Error('User not authenticated');

      await ensureRLSContext(user.id);

      const { error } = await supabase
        .from('launch_tactics')
        .delete()
        .eq('id', tacticId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['launch-tactics', launchId] });
      toast({
        title: 'Tactic deleted',
        description: 'Launch tactic has been deleted successfully.',
      });
    },
    onError: (error: any) => {
      console.error('Error deleting tactic:', error);
      toast({
        title: 'Failed to delete tactic',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return {
    tactics,
    isLoading,
    error,
    createTactic: createTacticMutation.mutate,
    updateTactic: updateTacticMutation.mutate,
    deleteTactic: deleteTacticMutation.mutate,
    isCreating: createTacticMutation.isPending,
    isUpdating: updateTacticMutation.isPending,
    isDeleting: deleteTacticMutation.isPending,
  };
}