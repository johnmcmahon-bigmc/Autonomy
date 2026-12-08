import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { withRLSContext } from '@/lib/supabaseRLS';
import type { TokenUsageLog } from '@/types/stars';

export interface ExecutionCostSummary {
  execution_id: string;
  star_name: string;
  star_id: string;
  total_cost_usd: number;
  budget_usd: number;
  input_tokens: number;
  output_tokens: number;
  node_count: number;
  models: string[];
  started_at: string | null;
  status: string;
}

export interface ModelBreakdown {
  model_id: string;
  input_tokens: number;
  output_tokens: number;
  total_cost_usd: number;
  call_count: number;
}

export function useTokenUsage(limit = 50) {
  const { user } = useAuth();
  const { workspace } = useAppBootstrap();
  const orgId = workspace?.organization_id;

  // Raw token logs with execution + star metadata
  const logsQuery = useQuery({
    queryKey: ['token-usage-logs', orgId, limit],
    enabled: !!user?.id && !!orgId,
    queryFn: async () => {
      return withRLSContext(user!.id, async () => {
        const { data, error } = await supabase
          .from('token_usage_logs' as any)
          .select(`
            *,
            star_executions (
              id, status, started_at, total_cost_usd, budget_usd,
              star_definitions ( id, name )
            )
          `)
          .order('created_at', { ascending: false })
          .limit(limit * 10); // Fetch more rows to aggregate

        if (error) throw error;
        return (data ?? []) as unknown as Array<TokenUsageLog & {
          star_executions: {
            id: string; status: string; started_at: string | null;
            total_cost_usd: number; budget_usd: number;
            star_definitions: { id: string; name: string };
          } | null;
        }>;
      });
    },
  });

  // Aggregate into per-execution summaries
  const executionCosts: ExecutionCostSummary[] = [];
  if (logsQuery.data) {
    const execMap = new Map<string, ExecutionCostSummary>();
    for (const log of logsQuery.data) {
      const execId = log.execution_id;
      const execRow = log.star_executions;
      if (!execRow) continue;

      if (!execMap.has(execId)) {
        execMap.set(execId, {
          execution_id: execId,
          star_name: execRow.star_definitions?.name ?? 'Unknown STAR',
          star_id: execRow.star_definitions?.id ?? '',
          total_cost_usd: 0,
          budget_usd: execRow.budget_usd ?? 10,
          input_tokens: 0,
          output_tokens: 0,
          node_count: 0,
          models: [],
          started_at: execRow.started_at,
          status: execRow.status,
        });
      }
      const entry = execMap.get(execId)!;
      entry.total_cost_usd += log.total_cost_usd ?? 0;
      entry.input_tokens += log.input_tokens ?? 0;
      entry.output_tokens += log.output_tokens ?? 0;
      entry.node_count += 1;
      if (log.model_id && !entry.models.includes(log.model_id)) {
        entry.models.push(log.model_id);
      }
    }
    // Sort by cost descending, limit to requested amount
    executionCosts.push(
      ...Array.from(execMap.values())
        .sort((a, b) => b.total_cost_usd - a.total_cost_usd)
        .slice(0, limit),
    );
  }

  // Aggregate model breakdown across all executions
  const modelBreakdown: ModelBreakdown[] = [];
  if (logsQuery.data) {
    const modelMap = new Map<string, ModelBreakdown>();
    for (const log of logsQuery.data) {
      const modelId = log.model_id ?? 'unknown';
      if (!modelMap.has(modelId)) {
        modelMap.set(modelId, { model_id: modelId, input_tokens: 0, output_tokens: 0, total_cost_usd: 0, call_count: 0 });
      }
      const m = modelMap.get(modelId)!;
      m.input_tokens += log.input_tokens ?? 0;
      m.output_tokens += log.output_tokens ?? 0;
      m.total_cost_usd += log.total_cost_usd ?? 0;
      m.call_count += 1;
    }
    modelBreakdown.push(...Array.from(modelMap.values()).sort((a, b) => b.total_cost_usd - a.total_cost_usd));
  }

  const totalSpend = executionCosts.reduce((sum, e) => sum + e.total_cost_usd, 0);

  return {
    executionCosts,
    modelBreakdown,
    totalSpend,
    isLoading: logsQuery.isLoading,
    error: logsQuery.error,
    rawLogs: logsQuery.data ?? [],
  };
}
