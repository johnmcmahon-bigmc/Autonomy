import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAuth as useClerkAuth } from '@clerk/clerk-react';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { withRLSContext } from '@/lib/supabaseRLS';

// ── Types ─────────────────────────────────────────────────────────────────────

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface ReviewItem {
  id: string;
  agentName: string;
  agentId: string;
  surface: 'slack' | 'teams' | 'email' | 'vee';
  channel: string;
  status: ReviewStatus;
  priority: 'high' | 'medium' | 'low';
  briefSummary: string;
  originalBrief: string;
  generatedOutput: string;
  model: string;
  nodeLabel: string;
  reviewCriteria?: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionNote?: string;
  // Internal: used to decide whether to resume the executor on approval
  hasAwaitingNode: boolean;
  awaitingAsyncNode: string | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function derivePriority(createdAt: string): 'high' | 'medium' | 'low' {
  const ageMs = Date.now() - new Date(createdAt).getTime();
  if (ageMs > 2 * 60 * 60 * 1000) return 'high';  // waiting > 2 hours
  if (ageMs > 30 * 60 * 1000) return 'medium';      // waiting > 30 min
  return 'low';
}

function deriveSurface(deliveryChannels: string[]): 'slack' | 'teams' | 'email' | 'vee' {
  if (deliveryChannels.includes('teams')) return 'teams';
  if (deliveryChannels.includes('slack')) return 'slack';
  if (deliveryChannels.includes('email')) return 'email';
  return 'vee';
}

/** Extract generated output + review criteria + model from the star_executions.outputs JSON */
function extractFromOutputs(outputs: Record<string, unknown> | null): {
  generatedOutput: string;
  reviewCriteria: string;
  model: string;
  nodeLabel: string;
} {
  if (!outputs) return { generatedOutput: '(No output recorded)', reviewCriteria: '', model: '', nodeLabel: '' };
  const entries = Object.entries(outputs);
  // Find gatekeeper entry for reviewCriteria
  const gatekeeperEntry = entries
    .map(([, v]) => v as Record<string, unknown>)
    .find(v => v?.status === 'awaiting_approval' || typeof v?.autonomyLevel !== 'undefined');
  const reviewCriteria = (gatekeeperEntry?.reviewCriteria as string) ?? '';
  // Find last node output with content
  const contentOuts = entries
    .filter(([, v]) => typeof v === 'object' && v !== null && 'content' in (v as object))
    .map(([, v]) => v as Record<string, unknown>);
  if (!contentOuts.length) return { generatedOutput: '(No output recorded)', reviewCriteria, model: '', nodeLabel: '' };
  const last = contentOuts[contentOuts.length - 1];
  return {
    generatedOutput: (last.content as string) ?? '(No output recorded)',
    reviewCriteria,
    model: (last.model as string) ?? '',
    nodeLabel: (last.label as string) ?? '',
  };
}

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useHITLQueue() {
  const { user } = useAuth();
  const { getToken } = useClerkAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['hitl-queue', workspace?.organization_id],
    enabled: !!user?.id && !!workspace?.organization_id,
    refetchInterval: 15_000, // poll every 15 s for new items
    queryFn: async () => {
      // 1. Fetch all HITL-relevant executions via SECURITY DEFINER RPC
      // (avoids RLS context reset between transactions)
      const { data: rawExecs, error: execErr } = await supabase.rpc('get_star_executions_for_user' as any, {
        p_user_id: user!.id,
      });
      if (execErr) throw execErr;

      // Filter for HITL-relevant statuses (include awaiting_async as safety net for gatekeeper)
      const executions = ((rawExecs as any[]) ?? []).filter((e: any) =>
        ['awaiting_approval', 'awaiting_async', 'approved', 'failed', 'completed'].includes(e.status)
      );
      if (!executions.length) return { queue: [], audit: [] };

      // Build star info map from the RPC result (which already includes star_name)
      // and optionally enrich with direction/delivery_channels from star_definitions.
      const starIds = [...new Set(executions.map((e: any) => e.star_id as string))];
      let starDefs: any[] = [];
      try {
        starDefs = await withRLSContext(user!.id, async () => {
          const { data } = await supabase
            .from('star_definitions')
            .select('id, name, direction, delivery_channels')
            .in('id', starIds);
          return data ?? [];
        });
      } catch {
        // If the secondary query fails, we still have star_name from the RPC
        console.warn('star_definitions lookup failed; using RPC star_name fallback');
      }
      const starMap = new Map((starDefs as any[]).map((s: any) => [s.id, s]));

      // 2. Shape into ReviewItem[]
      const items: ReviewItem[] = executions.map((exec) => {
        const star = starMap.get(exec.star_id) as { name: string; direction: string; delivery_channels: string[] } | undefined ?? null;
        const deliveryChannels = (star?.delivery_channels ?? []) as string[];
        const { generatedOutput, reviewCriteria, model, nodeLabel } = extractFromOutputs((exec as any).outputs);
        // star_name comes from the SECURITY DEFINER RPC directly — always available
        const resolvedName = star?.name ?? (exec as any).star_name ?? 'Unknown Star';

        const statusMap: Record<string, ReviewStatus> = {
          awaiting_approval: 'pending',
          awaiting_async: exec.awaiting_async_node ? 'pending' : 'approved',
          approved: 'approved',
          completed: 'approved',
          failed: (exec as any).approval_decision === 'rejected' ? 'rejected' : 'approved',
        };

        return {
          id: exec.id,
          agentName: resolvedName,
          agentId: exec.star_id,
          surface: deriveSurface(deliveryChannels),
          channel: deliveryChannels[0] ?? 'vee',
          status: statusMap[exec.status] ?? 'pending',
          priority: derivePriority(exec.created_at),
          briefSummary: exec.status === 'awaiting_approval'
            ? `${resolvedName} output awaiting review`
            : exec.status === 'completed'
            ? `${resolvedName} completed (auto-approved)`
            : `${resolvedName} execution ${exec.status}`,
          originalBrief: '(See execution trace for full context)',
          generatedOutput,
          model,
          nodeLabel,
          reviewCriteria,
          createdAt: exec.created_at,
          approvedBy: (exec as any).approved_by ?? undefined,
          approvedAt: exec.completed_at ?? undefined,
          rejectionNote: (exec as any).rejection_reason ?? undefined,
          hasAwaitingNode: !!(exec as any).awaiting_async_node,
          awaitingAsyncNode: (exec as any).awaiting_async_node ?? null,
        };
      });

      return {
        queue: items.filter(i => i.status === 'pending'),
        audit: items.filter(i => i.status !== 'pending'),
      };
    },
  });

  // ── Approve ───────────────────────────────────────────────────────────────
  const approve = useMutation({
    mutationFn: async (executionId: string) => {
      const item = query.data?.queue.find(i => i.id === executionId);

      // Resolve the paused node. `star_executions.awaiting_async_node` can be
      // missing if the pause write on the execution row failed while the node
      // row was persisted, so fall back to the node that is actually parked.
      let resumeNodeId: string | null = item?.awaitingAsyncNode ?? null;
      if (!resumeNodeId) {
        const parked = await withRLSContext(user!.id, async () => {
          const { data } = await supabase
            .from('node_executions')
            .select('node_id, node_type, created_at')
            .eq('execution_id', executionId)
            .eq('status', 'awaiting_async')
            .order('created_at', { ascending: false })
            .limit(1);
          return data ?? [];
        });
        resumeNodeId = (parked[0] as any)?.node_id ?? null;
      }

      await withRLSContext(user!.id, async () => {
        const { error } = await supabase
          .from('star_executions')
          .update(
            resumeNodeId
              ? {
                  // Flow continues downstream — record the decision but do not
                  // terminate the run, otherwise the remaining nodes never fire.
                  approval_decision: 'approved',
                  approved_by: user!.id,
                }
              : {
                  status: 'approved',
                  approval_decision: 'approved',
                  approved_by: user!.id,
                  completed_at: new Date().toISOString(),
                },
          )
          .eq('id', executionId);
        if (error) throw error;
      });

      // If the executor was suspended mid-flow (gatekeeper node pattern), resume it.
      if (resumeNodeId) {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
        const clerkToken = await getToken();
        const starId = item?.agentId ?? (await withRLSContext(user!.id, async () => {
          const { data } = await supabase.from('star_executions').select('star_id').eq('id', executionId).maybeSingle();
          return (data as any)?.star_id as string | undefined;
        }));
        const res = await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
          method: 'POST',
          headers: {
            'apikey': ANON_KEY,
            'Authorization': `Bearer ${clerkToken ?? ANON_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            star_id: starId,
            execution_id: executionId,
            resume_from_node: resumeNodeId,
          }),
        });
        if (!res.ok) {
          throw new Error(`Approved, but the flow could not be resumed (${res.status}). ${await res.text()}`);
        }
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['hitl-queue'] }),
  });

  // ── Reject with feedback ──────────────────────────────────────────────────
  // Records rejection reason, then re-invokes star-executor which prepends
  // the correction instruction to all AI system prompts on the re-run.
  const reject = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const item = query.data?.queue.find(i => i.id === id);

      await withRLSContext(user!.id, async () => {
        const { error: updateErr } = await supabase
          .from('star_executions')
          .update({
            approval_decision: 'rejected',
            rejection_reason: reason,
            approved_by: user!.id,
          } as any)
          .eq('id', id);
        if (updateErr) throw updateErr;
      });

      if (!item) throw new Error('Execution not found in queue');

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const clerkToken = await getToken();

      await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
        method: 'POST',
        headers: {
          'apikey': ANON_KEY,
          'Authorization': `Bearer ${clerkToken ?? ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          star_id: item.agentId,
          execution_id: id,
          resume_from_node: item.awaitingAsyncNode ?? null,
          rejection_reason: reason,
        }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['hitl-queue'] }),
  });

  return {
    queue: query.data?.queue ?? [],
    audit: query.data?.audit ?? [],
    isLoading: query.isLoading,
    error: query.error,
    approve,
    reject,
  };
}
