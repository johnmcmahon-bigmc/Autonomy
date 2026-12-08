/* eslint-disable @typescript-eslint/no-explicit-any -- knowledge_change_impacts,
   service_decision_models and the policy runtime RPCs are not yet in the generated types. */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

// Policy impact + deterministic decision-model compilation.

export type ImpactType =
  | 'new_question' | 'removed_question' | 'changed_deadline' | 'changed_decision'
  | 'new_evidence' | 'new_exception' | 'human_review' | 'communication' | 'other';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface ChangeImpactRow {
  id: string;
  organization_id: string;
  service_area_id: string | null;
  knowledge_document_id: string | null;
  service_decision_model_id: string | null;
  service_area_procedure_id: string | null;
  procedure_key: string | null;
  procedure_name: string | null;
  impact_type: ImpactType;
  severity: Severity;
  summary: string;
  before_text: string | null;
  after_text: string | null;
  source_ref: string | null;
  review_status: ReviewStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface DecisionModelRow {
  id: string;
  service_area_id: string;
  policy_pack_id: string | null;
  model_key: string;
  name: string;
  status: 'draft' | 'review' | 'published' | 'retired';
  version: number;
  model: Record<string, unknown>;
  compilation_report: Record<string, unknown>;
  compiled_at: string | null;
  created_at: string;
}

export interface DraftCompilationResult {
  policy_pack_id: string;
  policy_pack_name: string;
  decision_model: DecisionModelRow & { model_hash?: string; validation_status?: string };
  compilation_report: Record<string, unknown>;
  validation_report: Record<string, unknown>;
}

export function useChangeImpacts(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['change-impacts', serviceAreaId],
    queryFn: async (): Promise<ChangeImpactRow[]> => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      const { data, error } = await (supabase.from('knowledge_change_impacts' as any) as any)
        .select('*').eq('service_area_id', serviceAreaId).order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as ChangeImpactRow[];
    },
    enabled: !!userId && !!serviceAreaId,
  });
}

export function useServiceDecisionModel(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['service-decision-model', serviceAreaId],
    queryFn: async (): Promise<DecisionModelRow | null> => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      const { data, error } = await (supabase.from('service_decision_models' as any) as any)
        .select('*').eq('service_area_id', serviceAreaId)
        .order('version', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return (data ?? null) as DecisionModelRow | null;
    },
    enabled: !!userId && !!serviceAreaId,
  });
}

export function useAnalyzeSourceImpact() {
  const { workspace } = useAppBootstrap();
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ serviceAreaId, knowledgeDocumentId }: { serviceAreaId: string; knowledgeDocumentId: string }) => {
      const orgId = workspace?.organization_id;
      if (!orgId) throw new Error('Organization context not available');
      const { data, error } = await supabase.functions.invoke('analyze-source-impact', {
        body: { organization_id: orgId, service_area_id: serviceAreaId, knowledge_document_id: knowledgeDocumentId, created_by: userId },
      });
      if (error) throw new Error(error.message ?? 'Impact analysis failed.');
      const res = data as { impacts?: unknown[]; count?: number; error?: string };
      if (res.error) throw new Error(res.error);
      return res;
    },
    onSuccess: (_res, vars) => queryClient.invalidateQueries({ queryKey: ['change-impacts', vars.serviceAreaId] }),
  });
}

export function useSetImpactReview(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ impactId, status }: { impactId: string; status: ReviewStatus }) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      const { error } = await supabase.rpc('set_change_impact_review' as any, {
        p_impact_id: impactId, p_status: status, p_user_id: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['change-impacts', serviceAreaId] }),
  });
}

/**
 * Compile the most recently edited non-default draft/review pack for the area.
 * Compilation is a bounded database operation: approved controls become exact
 * executable rules and governed sources become the provenance manifest. It
 * does not call an LLM or an Edge Function.
 */
export function useCompileDecisionModel() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (serviceAreaId: string): Promise<DraftCompilationResult> => {
      if (!userId) throw new Error('User not authenticated');
      const { data, error } = await (supabase as any).rpc('compile_service_area_draft_model', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (error) throw new Error(error.message ?? 'Compilation failed.');
      return data as DraftCompilationResult;
    },
    onSuccess: (_res, serviceAreaId) => {
      queryClient.invalidateQueries({ queryKey: ['service-decision-model', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['policy-pack-active-model', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['policy-packs', serviceAreaId] });
    },
  });
}
