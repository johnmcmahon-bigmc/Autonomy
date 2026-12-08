import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';

export interface PolicyGateDecisionRow {
  decision_key: string;
  source: 'published model' | 'approved control' | string;
}

/**
 * Returns the decisions that can be selected on a Policy Gate. Approved control
 * targets are available while a replacement pack is still a draft; publishing
 * the pack remains required before the procedure can execute them.
 */
export function usePolicyGateDecisions(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['policy-gate-decisions', serviceAreaId ?? 'none'],
    enabled: Boolean(userId && serviceAreaId),
    queryFn: async (): Promise<PolicyGateDecisionRow[]> => {
      if (!userId || !serviceAreaId) return [];
      const { data, error } = await (supabase as any).rpc('list_policy_gate_decisions', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (error) throw error;
      return (data ?? []) as PolicyGateDecisionRow[];
    },
    retry: 1,
  });
}
