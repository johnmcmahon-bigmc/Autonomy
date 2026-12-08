import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface ProdPadInitiative {
  id: string;
  integration_id: string;
  prodpad_id: string;
  name: string;
  description: string | null;
  status: string | null;
  start_date: string | null;
  end_date: string | null;
  properties: any;
  created_at: string;
  updated_at: string;
}

export interface ProdPadIdea {
  id: string;
  integration_id: string;
  prodpad_id: string;
  title: string;
  description: string | null;
  status: string | null;
  priority: string | null;
  initiative_id: string | null;
  created_date: string | null;
  last_modified_date: string | null;
  properties: any;
  created_at: string;
  updated_at: string;
}

export function useProdPadInitiatives(productId?: string) {
  const { user } = useUser();

  return useQuery({
    queryKey: ['prodpad-initiatives', productId],
    queryFn: async (): Promise<ProdPadInitiative[]> => {
      if (!productId || !user?.id) return [];

      await ensureRLSContext(user.id);

      const { data: integration } = await supabase
        .from('integrations')
        .select('id')
        .eq('product_id', productId)
        .eq('integration_type', 'prodpad')
        .single();

      if (!integration) return [];

      const { data, error } = await supabase
        .from('prodpad_initiatives')
        .select('*')
        .eq('integration_id', integration.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching ProdPad initiatives:', error);
        throw error;
      }

      return data || [];
    },
    enabled: !!(productId && user?.id),
    staleTime: 30000,
  });
}

export function useProdPadIdeas(productId?: string, initiativeId?: string) {
  const { user } = useUser();

  return useQuery({
    queryKey: ['prodpad-ideas', productId, initiativeId],
    queryFn: async (): Promise<ProdPadIdea[]> => {
      if (!productId || !user?.id) return [];

      await ensureRLSContext(user.id);

      const { data: integration } = await supabase
        .from('integrations')
        .select('id')
        .eq('product_id', productId)
        .eq('integration_type', 'prodpad')
        .single();

      if (!integration) return [];

      let query = supabase
        .from('prodpad_ideas')
        .select('*')
        .eq('integration_id', integration.id);

      if (initiativeId) {
        query = query.eq('initiative_id', initiativeId);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching ProdPad ideas:', error);
        throw error;
      }

      return data || [];
    },
    enabled: !!(productId && user?.id),
    staleTime: 30000,
  });
}

export function useProdPadIntegration(productId?: string) {
  const { user } = useUser();

  return useQuery({
    queryKey: ['prodpad-integration', productId],
    queryFn: async () => {
      if (!productId || !user?.id) return null;

      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('integrations')
        .select('*')
        .eq('product_id', productId)
        .eq('integration_type', 'prodpad')
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching ProdPad integration:', error);
        throw error;
      }

      return data;
    },
    enabled: !!(productId && user?.id),
    staleTime: 30000,
  });
}