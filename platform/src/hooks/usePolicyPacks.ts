import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Versioned policy packs backed by governed knowledge documents. Compilation
 * and activation are performed atomically by publish_policy_pack_runtime.
 */
export type PolicyPackStatus = 'draft' | 'review' | 'published' | 'retired';
export type PolicyPackDocPurpose = 'authority' | 'interpretation' | 'evidence' | 'procedure' | 'communication';

export interface PolicyPackRow {
  id: string;
  service_area_id: string;
  pack_key: string;
  name: string;
  description: string | null;
  status: PolicyPackStatus;
  version: number;
  is_active: boolean;
  approved_by: string | null;
  approved_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  document_count: number;
}

export interface PolicyPackDocumentRow {
  binding_id: string;
  precedence: number;
  purpose: PolicyPackDocPurpose;
  document_id: string;
  title: string;
  document_type: string;
  authority_level: number;
  binding_status: 'binding' | 'advisory' | 'informative';
  source_url: string | null;
  indexing_status: string;
  chunk_count: number;
}

export interface ActivePolicyPackRow {
  pack_id: string;
  pack_key: string;
  name: string;
  version: number;
  approved_at: string | null;
  document_id: string | null;
  document_title: string | null;
  document_type: string | null;
  authority_level: number | null;
  binding_status: string | null;
  source_url: string | null;
  purpose: PolicyPackDocPurpose | null;
  precedence: number | null;
}

export interface ActivePolicyDecisionModelRow {
  policy_pack_id: string;
  pack_key: string;
  pack_name: string;
  pack_version: number;
  approved_at: string | null;
  decision_model_id: string;
  model_key: string;
  model_name: string;
  model_version: number;
  model_hash: string;
  schema_version: string;
  model: {
    facts?: unknown[];
    rules?: Array<Record<string, unknown>>;
    decisions?: Array<Record<string, unknown> | string>;
    outcomes?: unknown[];
    humanReviewConditions?: unknown[];
    unresolvedQuestions?: unknown[];
  };
  validation_report: Record<string, unknown>;
}

export interface PublishPolicyPackResult {
  policy_pack_id: string;
  decision_model_id: string;
  model_hash: string;
  validation_report?: Record<string, unknown>;
  compilation_report?: Record<string, unknown>;
}

const KEY_LIST = (areaId: string | null | undefined) => ['policy-packs', areaId ?? 'none'];
const KEY_DOCS = (packId: string | null | undefined) => ['policy-pack-documents', packId ?? 'none'];
const KEY_ACTIVE = (areaId: string | null | undefined) => ['policy-pack-active', areaId ?? 'none'];
const KEY_ACTIVE_MODEL = (areaId: string | null | undefined) => ['policy-pack-active-model', areaId ?? 'none'];

function rpcError(error: any, fallback: string) {
  const message = [error?.message, error?.details, error?.hint]
    .filter((value) => typeof value === 'string' && value.trim())
    .join(' · ');
  return new Error(message || fallback);
}

export function usePolicyPacks(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: KEY_LIST(serviceAreaId),
    queryFn: async (): Promise<PolicyPackRow[]> => {
      if (!userId || !serviceAreaId) return [];
      const { data, error } = await (supabase as any).rpc('list_policy_packs', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'Policy packs could not be loaded.');
      return (data ?? []) as PolicyPackRow[];
    },
    enabled: !!userId && !!serviceAreaId,
  });
}

export function usePolicyPackDocuments(packId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: KEY_DOCS(packId),
    queryFn: async (): Promise<PolicyPackDocumentRow[]> => {
      if (!userId || !packId) return [];
      const { data, error } = await (supabase as any).rpc('list_policy_pack_documents', {
        p_policy_pack_id: packId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'Policy-pack sources could not be loaded.');
      return (data ?? []) as PolicyPackDocumentRow[];
    },
    enabled: !!userId && !!packId,
  });
}

export function useActivePolicyPack(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: KEY_ACTIVE(serviceAreaId),
    queryFn: async (): Promise<ActivePolicyPackRow[]> => {
      if (!userId || !serviceAreaId) return [];
      const { data, error } = await (supabase as any).rpc('get_active_policy_pack', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'The active policy pack could not be loaded.');
      return (data ?? []) as ActivePolicyPackRow[];
    },
    enabled: !!userId && !!serviceAreaId,
  });
}

export function useActivePolicyDecisionModel(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: KEY_ACTIVE_MODEL(serviceAreaId),
    queryFn: async (): Promise<ActivePolicyDecisionModelRow | null> => {
      if (!userId || !serviceAreaId) return null;
      const { data, error } = await (supabase as any).rpc('get_active_policy_decision_model', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'The active policy decision model could not be loaded.');
      const rows = (data ?? []) as ActivePolicyDecisionModelRow[];
      return rows[0] ?? null;
    },
    enabled: !!userId && !!serviceAreaId,
    retry: 1,
  });
}

export function useCreatePolicyPack(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; description?: string; packKey?: string }) => {
      if (!userId || !serviceAreaId) throw new Error('Missing user or service area');
      const { data, error } = await (supabase as any).rpc('create_policy_pack', {
        p_service_area_id: serviceAreaId,
        p_name: input.name,
        p_description: input.description ?? null,
        p_pack_key: input.packKey ?? null,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'Policy pack could not be created.');
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY_LIST(serviceAreaId) }),
  });
}

export function useClonePolicyPackVersion(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (packId: string) => {
      if (!userId) throw new Error('Missing user');
      const { data, error } = await (supabase as any).rpc('clone_policy_pack_version', {
        p_policy_pack_id: packId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'A new policy-pack version could not be created.');
      return data as string;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY_LIST(serviceAreaId) });
      qc.invalidateQueries({ queryKey: KEY_ACTIVE(serviceAreaId) });
    },
  });
}

export function useAddPolicyPackDocument(packId: string | null | undefined, serviceAreaId?: string | null) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { documentId: string; purpose?: PolicyPackDocPurpose; precedence?: number }) => {
      if (!userId || !packId) throw new Error('Missing user or pack');
      const { error } = await (supabase as any).rpc('add_policy_pack_document', {
        p_policy_pack_id: packId,
        p_knowledge_document_id: input.documentId,
        p_purpose: input.purpose ?? 'evidence',
        p_precedence: input.precedence ?? 100,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'The source could not be added to the policy pack.');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY_DOCS(packId) });
      qc.invalidateQueries({ queryKey: KEY_LIST(serviceAreaId) });
      qc.invalidateQueries({ queryKey: KEY_ACTIVE(serviceAreaId) });
    },
  });
}

export function useRemovePolicyPackDocument(packId: string | null | undefined, serviceAreaId?: string | null) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (documentId: string) => {
      if (!userId || !packId) throw new Error('Missing user or pack');
      const { error } = await (supabase as any).rpc('remove_policy_pack_document', {
        p_policy_pack_id: packId,
        p_knowledge_document_id: documentId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'The source could not be removed from the policy pack.');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY_DOCS(packId) });
      qc.invalidateQueries({ queryKey: KEY_LIST(serviceAreaId) });
      qc.invalidateQueries({ queryKey: KEY_ACTIVE(serviceAreaId) });
    },
  });
}

export function usePublishPolicyPack(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (packId: string): Promise<PublishPolicyPackResult> => {
      if (!userId) throw new Error('Missing user');
      const { data, error } = await (supabase as any).rpc('publish_policy_pack_runtime', {
        p_policy_pack_id: packId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'Policy pack publication failed.');
      return data as PublishPolicyPackResult;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY_LIST(serviceAreaId) });
      qc.invalidateQueries({ queryKey: KEY_ACTIVE(serviceAreaId) });
      qc.invalidateQueries({ queryKey: KEY_ACTIVE_MODEL(serviceAreaId) });
      qc.invalidateQueries({ queryKey: ['service-decision-model', serviceAreaId] });
      qc.invalidateQueries({ queryKey: ['policy-gate-decisions', serviceAreaId] });
    },
  });
}

export function useDeletePolicyPack(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (packId: string) => {
      if (!userId) throw new Error('Missing user');
      const { error } = await (supabase as any).rpc('delete_policy_pack', {
        p_policy_pack_id: packId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'Policy pack could not be deleted.');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY_LIST(serviceAreaId) }),
  });
}

export function useRetirePolicyPack(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (packId: string) => {
      if (!userId) throw new Error('Missing user');
      const { error } = await (supabase as any).rpc('retire_policy_pack', {
        p_policy_pack_id: packId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error, 'Policy pack could not be retired.');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY_LIST(serviceAreaId) });
      qc.invalidateQueries({ queryKey: KEY_ACTIVE(serviceAreaId) });
      qc.invalidateQueries({ queryKey: KEY_ACTIVE_MODEL(serviceAreaId) });
    },
  });
}
