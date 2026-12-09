import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type ProductItemType = 'product' | 'service';
export type ProductItemStatus = 'active' | 'draft';

export interface ProductOwner {
  id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
}

export interface ProductSummary {
  id: string;
  name: string;
  description: string | null;
  team_id: string | null;
  type: ProductItemType;
  category: string | null;
  status: ProductItemStatus;
  gtm_hq_enabled: boolean;
  owner_id: string | null;
  owner: ProductOwner | null;
  created_at: string;
}

interface RpcResult {
  teams: { id: string; name: string | null }[];
  products: Array<{
    id: string;
    name: string;
    description: string | null;
    team_id: string | null;
    portfolio_id: string | null;
    type: string | null;
    category: string | null;
    status: string | null;
    gtm_hq_enabled: boolean | null;
    owner_id: string | null;
    created_at: string;
    owner: ProductOwner | null;
  }>;
}

export function useProducts() {
  const { user } = useAuth();
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [teams, setTeams] = useState<{ id: string; name: string | null }[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      // SECURITY DEFINER RPC: takes the Clerk user id as a parameter so we
      // don't depend on the per-connection RLS GUC, which would otherwise
      // make this list flaky depending on which pooled connection the SELECT
      // happens to land on. Same pattern as get_integrations_for_product.
      const { data, error } = await supabase.rpc(
        'list_products_for_user' as any,
        { p_user_id: user.id },
      );

      if (error) throw error;

      const result = (data ?? { teams: [], products: [] }) as RpcResult;

      setTeams(result.teams ?? []);
      setProducts(
        (result.products ?? []).map((p): ProductSummary => ({
          id: p.id,
          name: p.name,
          description: p.description,
          team_id: p.team_id,
          type: ((p.type ?? 'product') as ProductItemType),
          category: p.category ?? null,
          status: ((p.status ?? 'active') as ProductItemStatus),
          gtm_hq_enabled: p.gtm_hq_enabled ?? true,
          owner_id: p.owner_id ?? null,
          owner: p.owner ?? null,
          created_at: p.created_at,
        })),
      );
    } catch (err) {
      console.error('useProducts error:', err);
      setTeams([]);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { products, teams, loading, reload };
}
