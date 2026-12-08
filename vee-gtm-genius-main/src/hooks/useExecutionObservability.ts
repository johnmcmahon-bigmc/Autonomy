import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface ExecutionObservabilityContext {
  execution: {
    id: string;
    star_id: string;
    status: string;
    outputs: Record<string, unknown>;
    awaiting_async_node: string | null;
    created_at: string;
    started_at: string | null;
    completed_at: string | null;
    service_area_id: string | null;
    primary_case_id: string | null;
    procedure_version: string | null;
  };
  star: { id: string; name: string; description?: string | null };
  serviceArea: { id: string; slug: string; name: string } | null;
  procedure: { id: string; procedure_key: string; status: string } | null;
  case: { id: string; reference: string; title: string; status_key: string } | null;
  caseLink: { relationship: string } | null;
}

export function useExecutionObservability(executionId?: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['execution-observability', executionId],
    enabled: Boolean(executionId && user?.id),
    refetchInterval: 5_000,
    queryFn: async (): Promise<ExecutionObservabilityContext | null> => {
      const { data, error } = await (supabase as any).rpc('get_execution_observability_context', {
        p_user_id: user!.id,
        p_execution_id: executionId,
      });
      if (error) throw error;
      return (data ?? null) as ExecutionObservabilityContext | null;
    },
  });
}
