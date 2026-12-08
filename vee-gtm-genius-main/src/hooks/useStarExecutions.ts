import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { withRLSContext } from '@/lib/supabaseRLS';
import type { StarExecution } from '@/types/stars';

export function useStarExecutions(starId?: string) {
  const { user } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();
  const orgId = workspace?.organization_id;

  const query = useQuery({
    queryKey: ['star-executions', orgId, starId],
    enabled: !!user?.id && !!orgId,
    refetchInterval: 10_000,     // poll every 10 s so Trace + execution log stay live
    staleTime: 0,                // always refetch on mount so new runs appear immediately
    queryFn: async () => {
      // Use SECURITY DEFINER RPC: sets RLS context + queries in the SAME DB transaction,
      // avoiding the transaction-boundary problem that makes withRLSContext unreliable.
      const { data, error } = await supabase.rpc('get_star_executions_for_user' as any, {
        p_user_id: user!.id,
        ...(starId ? { p_star_id: starId } : {}),
      });
      if (error) throw error;
      // Map flat RPC columns to the shape the UI expects
      return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
        ...row,
        credits_used: (row.credits_used as number | null) ?? 0,
        star_definitions: { name: row.star_name, direction: row.star_direction },
      })) as unknown as StarExecution[];
    },
  });

  const approveExecution = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: 'approved' | 'rejected' }) => {
      return withRLSContext(user!.id, async () => {
        const { error } = await supabase
          .from('star_executions')
          .update({
            status: decision === 'approved' ? 'approved' : 'failed',
            approval_decision: decision,
            approved_by: user!.id,
            completed_at: new Date().toISOString(),
          } as any)
          .eq('id', id);
        if (error) throw error;
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['star-executions'] }),
  });

  // HITL critique loop: reject with feedback → re-runs upstream intelligence node
  const rejectWithFeedback = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      return withRLSContext(user!.id, async () => {
        // 1. Record rejection + reason
        const { error: updateErr } = await supabase
          .from('star_executions')
          .update({
            approval_decision: 'rejected',
            rejection_reason: reason,
            approved_by: user!.id,
          } as any)
          .eq('id', id);
        if (updateErr) throw updateErr;

        // 2. Fetch the star_id to re-invoke the executor
        const { data: execRow, error: fetchErr } = await supabase
          .from('star_executions')
          .select('star_id, awaiting_async_node')
          .eq('id', id)
          .single();
        if (fetchErr || !execRow) throw new Error('Execution not found');

        // 3. Re-invoke executor with rejection_reason — it will prepend correction to prompts
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
        const session = await supabase.auth.getSession();
        const token = session.data.session?.access_token ?? anonKey;

        const resumeNodeId = (execRow as any).awaiting_async_node ?? null;

        await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            star_id: (execRow as any).star_id,
            execution_id: id,
            resume_from_node: resumeNodeId,
            rejection_reason: reason,
          }),
        });
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['star-executions'] }),
  });

  // Step-level retry: re-run from a specific failed node (and all downstream)
  const retryFromNode = useMutation({
    mutationFn: async ({ executionId, starId, nodeId }: { executionId: string; starId: string; nodeId: string }) => {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token ?? anonKey;

      const response = await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          star_id: starId,
          execution_id: executionId,
          retry_from_node: nodeId,
        }),
      });
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Retry failed (${response.status}): ${errText}`);
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['star-executions'] }),
  });

  return {
    executions: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    approveExecution,
    rejectWithFeedback,
    retryFromNode,
  };
}
