import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { withRLSContext } from '@/lib/supabaseRLS';
import type { ProductItemStatus, ProductItemType } from './useProducts';

export interface ProductCreateInput {
  name: string;
  description?: string | null;
  team_id: string;
  type: ProductItemType;
  category?: string | null;
  owner_id?: string | null;
  status?: ProductItemStatus;
  gtm_hq_enabled?: boolean;
}

export interface ProductUpdateInput {
  name?: string;
  description?: string | null;
  type?: ProductItemType;
  category?: string | null;
  owner_id?: string | null;
  status?: ProductItemStatus;
  gtm_hq_enabled?: boolean;
}

export function useProductMutations() {
  const { user } = useAuth();

  const create = useCallback(async (input: ProductCreateInput) => {
    if (!user?.id) throw new Error('Not authenticated');
    // SECURITY DEFINER RPC: avoids the setRLSContext + direct-write transaction
    // boundary problem that breaks Clerk-based RLS on separate HTTP requests
    // (set_config('app.current_user_id', …, true) is transaction-local, so it's
    // gone by the time the .insert() runs and the RLS WITH CHECK fails).
    const { data, error } = await supabase.rpc('create_product_for_team' as any, {
      p_user_id: user.id,
      p_team_id: input.team_id,
      p_name: input.name,
      p_description: input.description ?? null,
      p_type: input.type,
      p_category: input.category ?? null,
      p_owner_id: input.owner_id ?? null,
      p_status: input.status ?? 'active',
      p_gtm_hq_enabled: input.gtm_hq_enabled ?? true,
    });
    if (error) throw error;
    return data;
  }, [user?.id]);

  const update = useCallback(async (id: string, patch: ProductUpdateInput) => {
    return withRLSContext(user?.id, async () => {
      const { data, error } = await supabase
        .from('products')
        .update(patch as any)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    });
  }, [user?.id]);

  const remove = useCallback(async (id: string) => {
    return withRLSContext(user?.id, async () => {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
    });
  }, [user?.id]);

  return { create, update, remove };
}
