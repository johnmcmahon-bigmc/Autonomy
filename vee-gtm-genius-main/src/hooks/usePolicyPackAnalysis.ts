import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import type {
  PolicyControlSeverity,
  PolicyControlStatementType,
  PolicyControlViolation,
} from '@/hooks/usePolicyPackControls';

export type PolicyAnalysisStatus = 'queued' | 'running' | 'completed' | 'failed' | 'superseded';
export type PolicyProposalReviewStatus = 'pending' | 'accepted' | 'rejected' | 'merged' | 'superseded';

export interface PolicyAnalysisRun {
  id: string;
  policy_pack_id: string;
  source_manifest_hash: string;
  status: PolicyAnalysisStatus;
  model: string | null;
  prompt_version: string;
  progress: {
    stage?: string;
    completedSources?: number;
    totalSources?: number;
    currentSource?: string;
  };
  blueprint: {
    summary?: string;
    residentFacts?: Array<Record<string, unknown>>;
    integrationRequirements?: Array<Record<string, unknown>>;
    procedureStages?: Array<Record<string, unknown>>;
    suggestedResidentExperience?: Record<string, unknown>;
    unresolvedQuestions?: unknown[];
    architecture?: {
      principle?: string;
      runtimeSequence?: string[];
    };
  };
  source_count: number;
  proposal_count: number;
  conflict_count: number;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface PolicyControlProposal {
  id: string;
  analysis_run_id: string;
  policy_pack_id: string;
  proposal_key: string;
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
  suggested_owner_role: string | null;
  confidence: number;
  confidence_rationale: string | null;
  duplicate_of_proposal_id: string | null;
  conflicts: unknown[];
  review_status: PolicyProposalReviewStatus;
  accepted_control_id: string | null;
  rejection_reason: string | null;
}

export interface PolicyPackAnalysisPayload {
  run: PolicyAnalysisRun;
  proposals: PolicyControlProposal[];
}

const analysisKey = (packId?: string | null) => ['policy-pack-analysis', packId ?? 'none'];
const controlsKey = (packId?: string | null) => ['policy-pack-controls', packId ?? 'none'];

function errorMessage(error: unknown, fallback: string) {
  if (error && typeof error === 'object') {
    const candidate = error as { message?: unknown; details?: unknown; hint?: unknown };
    const parts = [candidate.message, candidate.details, candidate.hint]
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
    if (parts.length) return parts.join(' · ');
  }
  return fallback;
}

export function usePolicyPackAnalysis(packId?: string | null) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: analysisKey(packId),
    enabled: Boolean(userId && packId),
    queryFn: async (): Promise<PolicyPackAnalysisPayload | null> => {
      if (!userId || !packId) return null;
      const { data, error } = await (supabase as any).rpc('get_policy_pack_analysis', {
        p_policy_pack_id: packId,
        p_user_id: userId,
      });
      if (error) throw new Error(errorMessage(error, 'Policy analysis could not be loaded.'));
      return data as PolicyPackAnalysisPayload | null;
    },
    refetchInterval: (query) => {
      const status = (query.state.data as PolicyPackAnalysisPayload | null | undefined)?.run?.status;
      return status === 'queued' || status === 'running' ? 1800 : false;
    },
    refetchOnWindowFocus: true,
  });
}

export function useStartPolicyPackAnalysis(packId?: string | null) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<any, Error, boolean>({
    mutationFn: async (force = false) => {
      if (!userId || !packId) throw new Error('Missing user or policy pack.');
      const { data, error } = await supabase.functions.invoke('analyze-policy-pack', {
        body: { policy_pack_id: packId, user_id: userId, force },
      });
      if (error) throw new Error(errorMessage(error, 'Policy analysis could not be started.'));
      if (data?.error) throw new Error(String(data.error));
      return data as { run_id: string; status: PolicyAnalysisStatus };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: analysisKey(packId) }),
  });
}

export function useAcceptPolicyControlProposal(packId?: string | null) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ proposalId, overrides }: { proposalId: string; overrides?: Record<string, unknown> }) => {
      if (!userId) throw new Error('You must be signed in.');
      const { data, error } = await (supabase as any).rpc('accept_policy_control_proposal', {
        p_proposal_id: proposalId,
        p_user_id: userId,
        p_overrides: overrides ?? {},
      });
      if (error) throw new Error(errorMessage(error, 'The proposed control could not be accepted.'));
      return data as string;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: analysisKey(packId) }),
        queryClient.invalidateQueries({ queryKey: controlsKey(packId) }),
      ]);
    },
  });
}

export function useAcceptRecommendedPolicyControls(packId?: string | null) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<any, Error, number>({
    mutationFn: async (minimumConfidence = 0.8) => {
      if (!userId || !packId) throw new Error('Missing user or policy pack.');
      const { data, error } = await (supabase as any).rpc('accept_recommended_policy_controls', {
        p_policy_pack_id: packId,
        p_user_id: userId,
        p_min_confidence: minimumConfidence,
      });
      if (error) throw new Error(errorMessage(error, 'Recommended controls could not be accepted.'));
      return Number(data ?? 0);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: analysisKey(packId) }),
        queryClient.invalidateQueries({ queryKey: controlsKey(packId) }),
      ]);
    },
  });
}

export function useRejectPolicyControlProposal(packId?: string | null) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ proposalId, reason }: { proposalId: string; reason?: string }) => {
      if (!userId) throw new Error('You must be signed in.');
      const { error } = await (supabase as any).rpc('reject_policy_control_proposal', {
        p_proposal_id: proposalId,
        p_user_id: userId,
        p_reason: reason ?? null,
      });
      if (error) throw new Error(errorMessage(error, 'The proposed control could not be rejected.'));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: analysisKey(packId) }),
  });
}
