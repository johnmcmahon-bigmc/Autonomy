import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';

export type PolicyControlStatementType = 'must' | 'must_not' | 'requires_review';
export type PolicyControlSeverity = 'advisory' | 'blocking' | 'critical';
export type PolicyControlViolation = 'halt' | 'human_review' | 'redact_and_continue';
export type PolicyControlStatus = 'draft' | 'review' | 'approved' | 'retired';
export type PolicyControlOrigin = 'human_authored' | 'ai_proposed' | 'compiler_amendment' | 'legacy_migration';

export interface PolicyPackControlRow {
  id: string;
  policy_pack_id: string;
  control_key: string;
  statement_type: PolicyControlStatementType;
  statement: string;
  target_decisions: string[];
  conditions: unknown[];
  required_facts: string[];
  result: Record<string, unknown>;
  severity: PolicyControlSeverity;
  on_violation: PolicyControlViolation;
  source_refs: Array<Record<string, unknown>>;
  rationale: string | null;
  owner_role: string | null;
  effective_from: string | null;
  effective_to: string | null;
  status: PolicyControlStatus;
  origin: PolicyControlOrigin;
  approved_by: string | null;
  approved_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PolicyPackControlDraft {
  id?: string;
  controlKey?: string;
  statementType: PolicyControlStatementType;
  statement: string;
  targetDecisions: string[];
  conditions?: unknown[];
  requiredFacts?: string[];
  result?: Record<string, unknown>;
  severity: PolicyControlSeverity;
  onViolation: PolicyControlViolation;
  sourceRefs?: Array<Record<string, unknown>>;
  rationale?: string;
  ownerRole?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  status: PolicyControlStatus;
}

const key = (packId: string | null | undefined) => ['policy-pack-controls', packId ?? 'none'];

export function usePolicyPackControls(packId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: key(packId),
    queryFn: async (): Promise<PolicyPackControlRow[]> => {
      if (!userId || !packId) return [];
      const { data, error } = await (supabase as any).rpc('list_policy_pack_controls', {
        p_policy_pack_id: packId,
        p_user_id: userId,
      });
      if (error) throw error;
      return (data ?? []) as PolicyPackControlRow[];
    },
    enabled: !!userId && !!packId,
  });
}

export function useSavePolicyPackControl(packId: string | null | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (draft: PolicyPackControlDraft): Promise<string> => {
      if (!userId || !packId) throw new Error('Missing user or policy pack');
      const { data, error } = await (supabase as any).rpc('save_policy_pack_control', {
        p_policy_pack_id: packId,
        p_user_id: userId,
        p_control_id: draft.id ?? null,
        p_control_key: draft.controlKey ?? null,
        p_statement_type: draft.statementType,
        p_statement: draft.statement,
        p_target_decisions: draft.targetDecisions,
        p_conditions: draft.conditions ?? [],
        p_required_facts: draft.requiredFacts ?? [],
        p_result: draft.result ?? {},
        p_severity: draft.severity,
        p_on_violation: draft.onViolation,
        p_source_refs: draft.sourceRefs ?? [],
        p_rationale: draft.rationale?.trim() || null,
        p_owner_role: draft.ownerRole?.trim() || null,
        p_effective_from: draft.effectiveFrom || null,
        p_effective_to: draft.effectiveTo || null,
        p_status: draft.status,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key(packId), refetchType: 'all' });
      await queryClient.refetchQueries({ queryKey: key(packId), type: 'all' });
    },
  });
}

export function useDeletePolicyPackControl(packId: string | null | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (controlId: string) => {
      if (!userId) throw new Error('Missing user');
      const { error } = await (supabase as any).rpc('delete_policy_pack_control', {
        p_control_id: controlId,
        p_user_id: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key(packId) }),
  });
}
