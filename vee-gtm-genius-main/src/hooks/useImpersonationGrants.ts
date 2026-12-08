import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * RBAC Phase I — support impersonation grants.
 *
 * Wraps the `manage-impersonation-grants` edge function, which enforces:
 *   - `grant`   → caller must be the workspace primary_owner_id.
 *   - `list` / `revoke` → caller must have `workspace:admin:manage`.
 *
 * Client-side gating in the Security page is UX only; the RPCs behind the
 * edge function are the security boundary.
 */

export type ImpersonationGrantState = 'active' | 'expired' | 'revoked';

export interface ImpersonationGrant {
  id: string;
  support_agent_email: string;
  reason: string;
  granted_by: string;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  revoked_by: string | null;
  state: ImpersonationGrantState;
}

async function invokeGrants<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('manage-impersonation-grants', {
    body,
  });
  if (error) {
    const msg = (data as any)?.error ?? error.message ?? 'Request failed';
    throw new Error(msg);
  }
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as T;
}

export function useImpersonationGrants(organization_id: string | null) {
  const { user } = useAuth();
  return useQuery<ImpersonationGrant[]>({
    queryKey: ['impersonation-grants', organization_id],
    queryFn: async () => {
      if (!organization_id) return [];
      const res = await invokeGrants<{ grants: ImpersonationGrant[] }>({
        action: 'list',
        organization_id,
        user_id: user?.id,
      });
      return res.grants ?? [];
    },
    enabled: !!organization_id && !!user?.id,
    staleTime: 15 * 1000,
    // Grants transition from 'active' → 'expired' on their own — refetch
    // so the UI reflects expiry without a manual reload.
    refetchInterval: 60 * 1000,
  });
}

export function useCreateImpersonationGrant() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (args: {
      organization_id: string;
      support_agent_email: string;
      reason: string;
      duration_minutes: number;
    }) => {
      return invokeGrants<{ granted: boolean; grant_id: string }>({
        action: 'grant',
        ...args,
        user_id: user?.id,
      });
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['impersonation-grants', vars.organization_id] });
    },
  });
}

export function useRevokeImpersonationGrant(organization_id: string | null) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (args: { grant_id: string }) => {
      return invokeGrants<{ revoked: boolean }>({
        action: 'revoke',
        grant_id: args.grant_id,
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['impersonation-grants', organization_id] });
    },
  });
}
