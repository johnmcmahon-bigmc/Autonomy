import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * RBAC Phase H — workspace credit pool hooks.
 *
 * Reads: status + ledger (workspace:credits:view — admin sees, owner
 * sees + tops up).
 * Writes: topup (owner-only), setThreshold (admin).
 */

export type CreditState = 'healthy' | 'low' | 'exhausted' | 'uninitialised';

export interface CreditsStatus {
  balance_usd: number;
  lifetime_topup_usd: number;
  lifetime_spend_usd: number;
  low_threshold_usd: number;
  state: CreditState;
  low_alert_sent_at: string | null;
  exhausted_at: string | null;
  last_topup_at: string | null;
  last_spend_at: string | null;
}

export type LedgerKind = 'debit' | 'topup' | 'adjustment';

export interface LedgerEntry {
  id: string;
  kind: LedgerKind;
  amount_usd: number;
  balance_after_usd: number;
  source_execution_id: string | null;
  note: string | null;
  actor_user_id: string | null;
  created_at: string;
}

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('manage-workspace-credits', { body });
  if (error) throw error;
  if (data && typeof data === 'object' && 'error' in data) {
    throw new Error(String((data as { error: unknown }).error));
  }
  return data as T;
}

export function useWorkspaceCreditsStatus(organization_id: string | null | undefined) {
  const { user } = useAuth();
  return useQuery<CreditsStatus | null>({
    queryKey: ['workspace-credits-status', organization_id],
    queryFn: async () => {
      if (!organization_id) return null;
      const { status } = await invoke<{ status: CreditsStatus | null }>({
        action: 'status',
        organization_id,
        user_id: user?.id,
      });
      return status ?? null;
    },
    enabled: !!organization_id && !!user?.id,
    staleTime: 30_000,
    // Status can tip from healthy → low → exhausted between page loads as
    // background executions drain the pool; poll gently while open.
    refetchInterval: 60_000,
  });
}

export function useCreditLedger(organization_id: string | null | undefined, limit = 25) {
  const { user } = useAuth();
  return useQuery<LedgerEntry[]>({
    queryKey: ['workspace-credit-ledger', organization_id, limit],
    queryFn: async () => {
      if (!organization_id) return [];
      const { entries } = await invoke<{ entries: LedgerEntry[] }>({
        action: 'ledger',
        organization_id,
        limit,
        user_id: user?.id,
      });
      return entries ?? [];
    },
    enabled: !!organization_id && !!user?.id,
    staleTime: 30_000,
  });
}

export function useTopUpCredits(organization_id: string | null | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation<unknown, Error, { amount_usd: number; note?: string | null }>({
    mutationFn: async ({ amount_usd, note }) => {
      if (!organization_id) throw new Error('Missing organization_id');
      return await invoke({ action: 'topup', organization_id, amount_usd, note: note ?? null, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace-credits-status', organization_id] });
      qc.invalidateQueries({ queryKey: ['workspace-credit-ledger', organization_id] });
    },
  });
}

export function useSetCreditsThreshold(organization_id: string | null | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation<unknown, Error, { threshold_usd: number }>({
    mutationFn: async ({ threshold_usd }) => {
      if (!organization_id) throw new Error('Missing organization_id');
      return await invoke({ action: 'setThreshold', organization_id, threshold_usd, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace-credits-status', organization_id] });
    },
  });
}
