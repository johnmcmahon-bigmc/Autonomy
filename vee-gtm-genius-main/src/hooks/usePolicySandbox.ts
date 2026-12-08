/* eslint-disable @typescript-eslint/no-explicit-any -- policy_sandboxes and
   create_policy_sandbox are new and not yet in the generated Supabase types. */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

// Demonstration sandbox (Add Source PRD Phase 5). Edit an isolated copy of a
// source and simulate the resident-experience change — never touches production.

export interface SimTurn { role: 'assistant' | 'resident'; text: string }
export interface SimChange { type: string; before: string; after: string; reason: string }
export interface Simulation {
  available?: boolean;
  diff_summary?: string;
  changes?: SimChange[];
  resident_before?: SimTurn[];
  resident_after?: SimTurn[];
  simulated_at?: string;
}

export interface PolicySandboxRow {
  id: string;
  organization_id: string;
  service_area_id: string | null;
  name: string;
  base_knowledge_document_id: string | null;
  base_title: string | null;
  original_text: string;
  sandbox_text: string;
  last_simulation: Simulation;
  created_at: string;
  updated_at: string;
}

export function usePolicySandboxes(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['policy-sandboxes', serviceAreaId],
    queryFn: async (): Promise<PolicySandboxRow[]> => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      const { data, error } = await (supabase.from('policy_sandboxes' as any) as any)
        .select('*').eq('service_area_id', serviceAreaId).order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as PolicySandboxRow[];
    },
    enabled: !!userId && !!serviceAreaId,
  });
}

export function useCreatePolicySandbox() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ serviceAreaId, knowledgeDocumentId, name }: { serviceAreaId: string; knowledgeDocumentId: string; name?: string }) => {
      const orgId = workspace?.organization_id;
      if (!userId || !orgId) throw new Error('Not authenticated');
      await ensureRLSContext(userId);
      const { data, error } = await supabase.rpc('create_policy_sandbox' as any, {
        p_organization_id: orgId, p_service_area_id: serviceAreaId,
        p_base_knowledge_document_id: knowledgeDocumentId, p_name: name ?? null, p_user_id: userId,
      });
      if (error) throw new Error(error.message ?? 'Could not create sandbox.');
      return data as PolicySandboxRow;
    },
    onSuccess: (_row, vars) => queryClient.invalidateQueries({ queryKey: ['policy-sandboxes', vars.serviceAreaId] }),
  });
}

export function useUpdateSandboxText(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, sandboxText }: { id: string; sandboxText: string }) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      const { error } = await (supabase.from('policy_sandboxes' as any) as any)
        .update({ sandbox_text: sandboxText }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['policy-sandboxes', serviceAreaId] }),
  });
}

/** Reset either the whole sandbox (delete) or just its text back to the original. */
export function useResetSandbox(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, toOriginal }: { id: string; toOriginal?: string }) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      if (toOriginal !== undefined) {
        const { error } = await (supabase.from('policy_sandboxes' as any) as any)
          .update({ sandbox_text: toOriginal, last_simulation: {} }).eq('id', id);
        if (error) throw error;
      } else {
        const { error } = await (supabase.from('policy_sandboxes' as any) as any).delete().eq('id', id);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['policy-sandboxes', serviceAreaId] }),
  });
}

export function useSimulatePolicyChange(serviceAreaId: string | null | undefined) {
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sandboxId: string): Promise<Simulation> => {
      const orgId = workspace?.organization_id;
      if (!orgId) throw new Error('Organization context not available');
      const { data, error } = await supabase.functions.invoke('simulate-policy-change', {
        body: { organization_id: orgId, service_area_id: serviceAreaId, sandbox_id: sandboxId },
      });
      if (error) throw new Error(error.message ?? 'Simulation failed.');
      const res = data as Simulation & { error?: string };
      if (res.error) throw new Error(res.error);
      return res;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['policy-sandboxes', serviceAreaId] }),
  });
}
