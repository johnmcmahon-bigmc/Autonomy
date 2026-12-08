import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * RBAC Phase K — SIEM audit-log exports.
 *
 * Wraps the `manage-siem-exports` edge function. All server-side
 * enforcement is `workspace:admin:manage`. `signing_secret` is write-only
 * from the UI — the list RPC never returns it. Leave `signing_secret`
 * undefined on update to keep the existing secret.
 */

export type SiemFormat = 'splunk_hec' | 'generic_json' | 'datadog';

export interface SiemConfig {
  id: string;
  label: string;
  endpoint_url: string;
  format: SiemFormat;
  event_filter: string[] | null;
  is_active: boolean;
  last_success_at: string | null;
  last_failure_at: string | null;
  last_error: string | null;
  failure_count: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

async function invokeExports<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('manage-siem-exports', { body });
  if (error) {
    const msg = (data as any)?.error ?? error.message ?? 'Request failed';
    throw new Error(msg);
  }
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as T;
}

export function useSiemConfigs(organization_id: string | null) {
  const { user } = useAuth();
  return useQuery<SiemConfig[]>({
    queryKey: ['siem-configs', organization_id],
    queryFn: async () => {
      if (!organization_id) return [];
      const res = await invokeExports<{ configs: SiemConfig[] }>({
        action: 'list',
        organization_id,
        user_id: user?.id,
      });
      return res.configs ?? [];
    },
    enabled: !!organization_id && !!user?.id,
    staleTime: 30 * 1000,
  });
}

export interface UpsertSiemConfigArgs {
  organization_id: string;
  id?: string | null;
  label: string;
  endpoint_url: string;
  format: SiemFormat;
  /** Required on create; omit to keep existing on update. */
  signing_secret?: string;
  event_filter: string[] | null;
  is_active: boolean;
}

export function useUpsertSiemConfig() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (args: UpsertSiemConfigArgs) => {
      return invokeExports<{ id: string }>({ action: 'upsert', ...args, user_id: user?.id });
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['siem-configs', vars.organization_id] });
    },
  });
}

export function useDeleteSiemConfig(organization_id: string | null) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (args: { id: string }) => {
      return invokeExports<{ deleted: boolean }>({ action: 'delete', id: args.id, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['siem-configs', organization_id] });
    },
  });
}

export function useTestSiemConfig() {
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (args: { id: string }) => {
      return invokeExports<{ ok: boolean; status?: number; error?: string }>({
        action: 'test',
        id: args.id,
        user_id: user?.id,
      });
    },
  });
}
