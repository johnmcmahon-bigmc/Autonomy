import { useState, useCallback } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { ensureRLSContext } from '@/lib/supabaseRLS';

interface ICPData {
  id?: string;
  product_id: string;
  updated_at?: string;
  firmographics: {
    company_sizes: string[];
    revenue_ranges: string[];
    industries: string[];
    regions: string[];
    business_models: string[];
  };
  technographics: {
    tech_stack: string[];
    maturity_level: string;
    integration_requirements: string[];
  };
  psychographics: {
    pain_points: string[];
    goals: string[];
    decision_factors: string[];
  };
  buying_process: {
    stages: Array<{
      name: string;
      description: string;
      duration?: string;
    }>;
    /** Stakeholder roles in the buying committee (PRD ICP dimension 4). */
    committee?: string[];
    /** Triggering events / signals that indicate buyer intent (PRD dimension 5). */
    triggers?: string[];
    /** Red flags / criteria that disqualify a prospect (PRD dimension 6). */
    disqualifiers?: string[];
  };
}

const defaultICPData: Omit<ICPData, 'product_id'> = {
  firmographics: {
    company_sizes: [],
    revenue_ranges: [],
    industries: [],
    regions: [],
    business_models: [],
  },
  technographics: {
    tech_stack: [],
    maturity_level: '',
    integration_requirements: [],
  },
  psychographics: {
    pain_points: [],
    goals: [],
    decision_factors: [],
  },
  buying_process: {
    stages: [],
    committee: [],
    triggers: [],
    disqualifiers: [],
  },
};

export const icpQueryKey = (productId: string | null) => ['icp', productId] as const;

export async function fetchICPData(productId: string, userId: string): Promise<ICPData | null> {
  const contextSet = await ensureRLSContext(userId);
  if (!contextSet) throw new Error('Failed to authenticate with database');
  const { data, error } = await supabase
    .from('icp_data')
    .select('*')
    .eq('product_id', productId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error && error.code !== 'PGRST116') throw error;
  if (!data) return null;
  return {
    ...data,
    firmographics: data.firmographics as ICPData['firmographics'],
    technographics: data.technographics as ICPData['technographics'],
    psychographics: data.psychographics as ICPData['psychographics'],
    buying_process: data.buying_process as ICPData['buying_process'],
  };
}

export function useICPData(productId: string | null) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);

  const enabled = !!productId && !!user?.id;

  const query = useQuery({
    queryKey: icpQueryKey(productId),
    queryFn: () => fetchICPData(productId!, user!.id),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const remoteData = query.data ?? null;
  const icpData: ICPData = remoteData ?? { ...defaultICPData, product_id: productId || '' };

  const saveICPData = useCallback(
    async (newData: Partial<ICPData>) => {
      if (!productId || !user?.id) return;
      setSaving(true);
      try {
        const contextSet = await ensureRLSContext(user.id);
        if (!contextSet) throw new Error('Failed to authenticate with database');
        const merged: ICPData = { ...icpData, ...newData, product_id: productId };
        const { id: existingId, ...writable } = merged;
        const { data, error } = await supabase
          .from('icp_data')
          .upsert(existingId ? { id: existingId, ...writable } : writable, {
            onConflict: 'id',
          })
          .select()
          .single();
        if (error) throw error;
        queryClient.setQueryData<ICPData | null>(icpQueryKey(productId), {
          ...merged,
          id: data?.id ?? existingId,
        });
        toast({ title: 'Saved', description: 'ICP data saved successfully' });
      } catch (error: unknown) {
        console.error('Error saving ICP data:', error);
        const message =
          error instanceof Error
            ? error.message
            : typeof error === 'object' && error && 'message' in error
              ? String((error as { message: unknown }).message)
              : 'Unknown error';
        toast({
          title: 'Failed to save ICP data',
          description: message,
          variant: 'destructive',
        });
      } finally {
        setSaving(false);
      }
    },
    [icpData, productId, queryClient, toast, user?.id],
  );

  const calculateProgress = () => {
    const sections = [
      icpData.firmographics.company_sizes.length > 0,
      icpData.firmographics.industries.length > 0,
      icpData.technographics.tech_stack.length > 0,
      icpData.psychographics.pain_points.length > 0,
      icpData.psychographics.goals.length > 0,
      (icpData.buying_process.committee?.length ?? 0) > 0,
    ];
    return Math.round((sections.filter(Boolean).length / sections.length) * 100);
  };

  return {
    icpData,
    loading: enabled ? query.isPending : false,
    saving,
    saveICPData,
    progress: calculateProgress(),
  };
}
