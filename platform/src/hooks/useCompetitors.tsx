import { useState, useCallback } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface Competitor {
  id: string;
  name: string;
  description?: string;
  logo_url?: string;
  website_url?: string;
  threat_score?: number;
  market_penetration?: number;
  functional_breadth?: number;
  ability_to_execute?: number;
  innovation_pace?: number;
  brand_strength?: number;
  tags?: string[];
  category?: string;
  created_at: string;
  updated_at: string;
}

export interface CompetitorAnalysis {
  id: string;
  name: string;
  description?: string;
  analysis_content?: string;
  generated_at?: string;
  properties?: any;
}

interface CompetitorsBundle {
  competitors: Competitor[];
  competitorAnalyses: CompetitorAnalysis[];
}

export const competitorsQueryKey = (productId: string | null) =>
  ['competitors', productId] as const;

export async function fetchCompetitorsBundle(
  productId: string,
  userId: string,
): Promise<CompetitorsBundle> {
  const contextSet = await ensureRLSContext(userId);
  if (!contextSet) {
    throw new Error('Failed to establish database connection');
  }

  const [competitorsRes, analysesRes] = await Promise.all([
    supabase
      .from('competitors')
      .select('*')
      .eq('product_id', productId)
      .order('threat_score', { ascending: false, nullsFirst: false }),
    supabase
      .from('knowledge_entities')
      .select('*')
      .eq('product_id', productId)
      .eq('entity_type', 'competitor_analysis')
      .order('created_at', { ascending: false }),
  ]);

  if (competitorsRes.error) throw competitorsRes.error;
  if (analysesRes.error) throw analysesRes.error;

  return {
    competitors: (competitorsRes.data ?? []) as Competitor[],
    competitorAnalyses: (analysesRes.data ?? []) as CompetitorAnalysis[],
  };
}

export function useCompetitors(productId: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [generating, setGenerating] = useState(false);

  const enabled = !!productId && !!user?.id;

  const query = useQuery({
    queryKey: competitorsQueryKey(productId),
    queryFn: () => fetchCompetitorsBundle(productId!, user!.id),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const refetch = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: competitorsQueryKey(productId) });
  }, [productId, queryClient]);

  const generateCompetitorAnalysis = useCallback(
    async (productData: {
      name: string;
      description?: string;
      targetAudience?: string;
      keyFeatures?: string;
      businessStage?: string;
      geographicFocus?: string;
      knownCompetitors?: string;
    }) => {
      if (!productId || !user?.id) return;
      setGenerating(true);
      try {
        const { data, error } = await supabase.functions.invoke('gtm-competitor-analysis', {
          body: {
            productId,
            productName: productData.name,
            productDescription: productData.description,
            targetAudience: productData.targetAudience,
            keyFeatures: productData.keyFeatures,
            businessStage: productData.businessStage,
            geographicFocus: productData.geographicFocus,
            knownCompetitors: productData.knownCompetitors,
          },
        });
        if (error) throw error;
        await refetch();
        return data;
      } catch (error) {
        console.error('Error generating competitor analysis:', error);
        throw error;
      } finally {
        setGenerating(false);
      }
    },
    [productId, refetch, user?.id],
  );

  const bundle = query.data ?? { competitors: [], competitorAnalyses: [] };

  return {
    competitors: bundle.competitors,
    competitorAnalyses: bundle.competitorAnalyses,
    loading: enabled ? query.isPending : false,
    generating,
    generateCompetitorAnalysis,
    refetch,
  };
}
