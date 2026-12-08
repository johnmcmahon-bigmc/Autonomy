// ─────────────────────────────────────────────────────────────────────────────
// useStarsByVeeObject — reverse-lookup hook for the "Used by Agents" panel.
//
// Calls the `stars_referencing_object` RPC (see migration
// 20260519000003_stars_referencing_object.sql) and returns a typed list of
// stars in the caller's organisation that read or write the given Vee object.
// ─────────────────────────────────────────────────────────────────────────────
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type { VeeObjectKey } from '@/lib/veeObjects';

export interface StarReferencingObject {
  star_id: string;
  star_name: string;
  organization_id: string;
  product_id: string | null;
  enabled: boolean;
  trigger_type: string;
  reads: boolean;
  writes: boolean;
  last_execution_at: string | null;
  last_execution_status: string | null;
}

export function useStarsByVeeObject(objectKey: VeeObjectKey | null | undefined) {
  const { workspace } = useAppBootstrap();
  const productId = workspace?.current_product_id ?? null;

  return useQuery({
    queryKey: ['starsByVeeObject', objectKey, productId],
    enabled: Boolean(objectKey),
    queryFn: async (): Promise<StarReferencingObject[]> => {
      if (!objectKey) return [];
      const { data, error } = await (supabase.rpc as unknown as (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: StarReferencingObject[] | null; error: unknown }>)(
        'stars_referencing_object',
        { p_object_key: objectKey, p_product_id: productId },
      );
      if (error) {
        const message = (error as { message?: string })?.message ?? 'unknown';
        console.warn(`[useStarsByVeeObject] RPC failed: ${message}`);
        return [];
      }
      return data ?? [];
    },
    staleTime: 30_000,
  });
}
