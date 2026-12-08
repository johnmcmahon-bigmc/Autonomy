// ─────────────────────────────────────────────────────────────────────────────
// useVeeSuggestions — read + mutate generic GTM HQ suggestions.
//
// For versioned artefacts (positioning, messaging) suggestions live in their
// purpose-built tables; this hook covers the rest via vee_suggestions.
// ─────────────────────────────────────────────────────────────────────────────
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type { VeeObjectKey } from '@/lib/veeObjects';

export interface VeeSuggestion {
  id: string;
  product_id: string;
  organization_id: string;
  object_key: VeeObjectKey;
  record_selector: Record<string, unknown>;
  target_path: string | null;
  proposed_value: unknown;
  current_value: unknown;
  rationale: string | null;
  sources: unknown[];
  confidence: number | null;
  status: 'pending' | 'accepted' | 'rejected' | 'superseded' | string;
  created_by: string;
  created_at: string;
  applied_by: string | null;
  applied_at: string | null;
  dismissed_reason: string | null;
  dismissed_at: string | null;
  execution_id: string | null;
  node_id: string | null;
  brief_snapshot: string | null;
}

export function useVeeSuggestions(objectKey: VeeObjectKey | null | undefined) {
  const { workspace } = useAppBootstrap();
  const productId = workspace?.current_product_id ?? null;

  return useQuery({
    queryKey: ['veeSuggestions', objectKey, productId],
    enabled: Boolean(objectKey && productId),
    queryFn: async (): Promise<VeeSuggestion[]> => {
      if (!objectKey || !productId) return [];
      // Cast to any — vee_suggestions table not yet in generated types
      const client = supabase as unknown as {
        from(table: string): {
          select(cols: string): {
            eq(col: string, val: unknown): {
              eq(col: string, val: unknown): {
                order(col: string, opts: { ascending: boolean }): Promise<{ data: VeeSuggestion[] | null; error: unknown }>;
              };
            };
          };
        };
      };
      const { data, error } = await client
        .from('vee_suggestions')
        .select('*')
        .eq('product_id', productId)
        .eq('object_key', objectKey)
        .order('created_at', { ascending: false });
      if (error) {
        console.warn(`[useVeeSuggestions] query failed:`, error);
        return [];
      }
      return data ?? [];
    },
    staleTime: 15_000,
  });
}

export function useResolveVeeSuggestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: { id: string; status: 'accepted' | 'rejected'; reason?: string }) => {
      const client = supabase as unknown as {
        from(table: string): {
          update(payload: Record<string, unknown>): {
            eq(col: string, val: unknown): Promise<{ error: unknown }>;
          };
        };
      };
      const update: Record<string, unknown> = {
        status: params.status,
        dismissed_reason: params.status === 'rejected' ? params.reason ?? null : null,
      };
      if (params.status === 'accepted') {
        update.applied_at = new Date().toISOString();
      } else {
        update.dismissed_at = new Date().toISOString();
      }
      const { error } = await client.from('vee_suggestions').update(update).eq('id', params.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['veeSuggestions'] });
    },
  });
}
