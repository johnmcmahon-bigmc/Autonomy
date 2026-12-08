import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

// Vee corp palette — used as the fallback when a product has no brand override.
// Mirrored from src/index.css (--corp-accent / --corp-violet-black).
export const VEE_DEFAULT_BRAND = {
  primary_hex: '#594CE8',
  secondary_hex: '#323052',
  logo_url: null as string | null,
};

export interface WorkspaceBrand {
  primary_hex: string;
  secondary_hex: string;
  logo_url: string | null;
}

/**
 * Fetches the active product's brand overrides (primary/secondary hex, logo URL).
 * Falls back to the Vee corp palette if the product has no overrides set.
 *
 * Backed by the brand_* columns added in migration 20260417000001_workspace_branding.sql.
 */
export function useWorkspaceBrand() {
  const { workspace } = useAppBootstrap();
  const productId = workspace?.current_product_id;

  return useQuery({
    queryKey: ['workspace-brand', productId],
    queryFn: async (): Promise<WorkspaceBrand> => {
      if (!productId) return { ...VEE_DEFAULT_BRAND };
      const { data, error } = await supabase
        .from('products')
        .select('brand_primary_hex, brand_secondary_hex, brand_logo_url')
        .eq('id', productId)
        .maybeSingle();
      if (error || !data) return { ...VEE_DEFAULT_BRAND };
      return {
        primary_hex: (data.brand_primary_hex as string | null) ?? VEE_DEFAULT_BRAND.primary_hex,
        secondary_hex: (data.brand_secondary_hex as string | null) ?? VEE_DEFAULT_BRAND.secondary_hex,
        logo_url: (data.brand_logo_url as string | null) ?? VEE_DEFAULT_BRAND.logo_url,
      };
    },
    enabled: !!productId,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
}
