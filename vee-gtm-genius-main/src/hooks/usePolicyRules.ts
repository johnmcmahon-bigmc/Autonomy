import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

/**
 * Real backing for the policy rule engine (Autonomy platform, Phase 8) —
 * replaces src/data/publicSectorPolicies.ts's localStorage-only central
 * repo + per-service-area bindings. See
 * supabase/migrations/20260719140000_policy_rules_engine.sql.
 */

export type PolicyCategory = 'statutory' | 'data_protection' | 'safeguarding' | 'financial' | 'accessibility';
export type PolicySeverity = 'advisory' | 'blocking' | 'critical';
export type OnViolationBehaviour = 'halt' | 'human_review' | 'redact_and_continue';

export interface PolicyRuleRow {
  id: string;
  organization_id: string;
  policy_key: string;
  name: string;
  source: string;
  category: PolicyCategory;
  applies_to_domains: string[];
  rules: string[];
  severity: PolicySeverity;
  on_violation: OnViolationBehaviour;
  created_at: string;
  updated_at: string;
}

export interface PolicyRuleDraft {
  name: string;
  source: string;
  category: PolicyCategory;
  applies_to_domains: string[];
  rules: string[];
  severity: PolicySeverity;
  on_violation: OnViolationBehaviour;
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `pol-${base || 'policy'}-${suffix}`;
}

export function usePolicyRules() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const orgId = workspace?.organization_id;

  return useQuery({
    queryKey: ['policy-rules', orgId],
    queryFn: async (): Promise<PolicyRuleRow[]> => {
      if (!userId) throw new Error('User not authenticated');
      if (!orgId) throw new Error('Organization context not available');

      await ensureRLSContext(userId);

      const { data, error } = await supabase
        .from('policy_rules' as any)
        .select('*')
        .eq('organization_id', orgId)
        .order('name');

      if (error) {
        console.error('Error fetching policy rules:', error);
        throw error;
      }
      return (data ?? []) as unknown as PolicyRuleRow[];
    },
    enabled: !!userId && !!orgId,
  });
}

/** Central-repo policies applicable to a domain (incl. cross-cutting 'civic'). */
export function usePoliciesForDomain(domain: string | undefined) {
  const query = usePolicyRules();
  const filtered = useMemo(() => {
    if (!domain || !query.data) return [];
    return query.data.filter((p) => p.applies_to_domains.includes(domain) || p.applies_to_domains.includes('civic'));
  }, [query.data, domain]);
  return { ...query, data: filtered };
}

export function useCreatePolicyRule() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (draft: PolicyRuleDraft) => {
      if (!userId) throw new Error('User not authenticated');
      if (!workspace?.organization_id) throw new Error('Organization context not available');

      await ensureRLSContext(userId);

      const { data, error } = await supabase
        .from('policy_rules' as any)
        .insert({
          organization_id: workspace.organization_id,
          policy_key: slugify(draft.name),
          name: draft.name,
          source: draft.source,
          category: draft.category,
          applies_to_domains: draft.applies_to_domains,
          rules: draft.rules,
          severity: draft.severity,
          on_violation: draft.on_violation,
          created_by: userId,
        })
        .select()
        .single();

      if (error) throw error;
      return data as unknown as PolicyRuleRow;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['policy-rules'] }),
  });
}

export function useUpdatePolicyRule() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<PolicyRuleDraft> }) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);

      const { error } = await supabase
        .from('policy_rules' as any)
        .update(patch)
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['policy-rules'] }),
  });
}

export function useDeletePolicyRule() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);

      const { error } = await supabase
        .from('policy_rules' as any)
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['policy-rules'] }),
  });
}

// ── Per-service-area bindings ────────────────────────────────────────────

interface PolicyBindingRow {
  id: string;
  service_area_id: string;
  policy_rule_id: string;
  policy_rules: PolicyRuleRow | PolicyRuleRow[] | null;
}

function normaliseBoundPolicy(row: PolicyBindingRow): PolicyRuleRow | null {
  const p = Array.isArray(row.policy_rules) ? row.policy_rules[0] : row.policy_rules;
  return p ?? null;
}

export function useServiceAreaPolicyBindings(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['service-area-policy-bindings', serviceAreaId],
    queryFn: async (): Promise<{ bindingId: string; policy: PolicyRuleRow }[]> => {
      if (!userId) throw new Error('User not authenticated');
      if (!serviceAreaId) return [];

      await ensureRLSContext(userId);

      const { data, error } = await supabase
        .from('service_area_policy_bindings' as any)
        .select('id, service_area_id, policy_rule_id, policy_rules(*)')
        .eq('service_area_id', serviceAreaId);

      if (error) throw error;

      return ((data ?? []) as unknown as PolicyBindingRow[])
        .map((row) => {
          const policy = normaliseBoundPolicy(row);
          return policy ? { bindingId: row.id, policy } : null;
        })
        .filter((x): x is { bindingId: string; policy: PolicyRuleRow } => x !== null);
    },
    enabled: !!userId && !!serviceAreaId,
  });

  const addBinding = useMutation({
    mutationFn: async (policyRuleId: string) => {
      if (!userId) throw new Error('User not authenticated');
      if (!serviceAreaId) throw new Error('Service area not available');
      await ensureRLSContext(userId);

      const { error } = await supabase
        .from('service_area_policy_bindings' as any)
        .insert({ service_area_id: serviceAreaId, policy_rule_id: policyRuleId });

      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['service-area-policy-bindings', serviceAreaId] }),
  });

  const removeBinding = useMutation({
    mutationFn: async (bindingId: string) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);

      const { error } = await supabase
        .from('service_area_policy_bindings' as any)
        .delete()
        .eq('id', bindingId);

      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['service-area-policy-bindings', serviceAreaId] }),
  });

  return { ...query, addBinding, removeBinding };
}
