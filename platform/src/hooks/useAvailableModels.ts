/**
 * useAvailableModels
 *
 * Live text-model catalogue used by both the Intelligence settings screen and
 * the THINK node modal.
 *
 * OpenAI and Google are discovered from the Lovable AI gateway because those
 * providers execute through it. Claude is discovered from Anthropic's direct
 * model catalogue because Claude THINK nodes bypass the Lovable gateway.
 *
 * The live result is overlaid on PROVIDER_MODELS, which remains a complete
 * last-known-good fallback if either provider catalogue is unavailable.
 */

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PROVIDER_MODELS, type ModelOption } from '@/types/thinkNode';

type Tier = 'fast' | 'balanced' | 'smart';

interface LiveModelEntry {
  id: string;
  displayName: string;
  tier: Tier;
}

interface AiModelsResponse {
  source: 'live' | 'gateway' | 'fallback';
  providers: Record<string, LiveModelEntry[]>;
  fetchedAt?: string;
  warnings?: string[];
  reason?: string;
}

const TIER_ORDER: Tier[] = ['fast', 'balanced', 'smart'];

function friendlyLabel(tier: Tier): ModelOption['friendlyLabel'] {
  return (tier.charAt(0).toUpperCase() + tier.slice(1)) as ModelOption['friendlyLabel'];
}

/**
 * Merge live per-provider/per-tier entries over the static catalogue. Any tier
 * a live provider did not report keeps its static entry, so all three tier
 * cards remain available during a transient catalogue failure.
 */
function mergeWithStatic(
  live: Record<string, LiveModelEntry[]> | undefined,
): Record<string, ModelOption[]> {
  const merged: Record<string, ModelOption[]> = {};

  for (const [provider, staticModels] of Object.entries(PROVIDER_MODELS)) {
    const liveForProvider = live?.[provider] ?? [];
    const liveByTier = new Map<Tier, LiveModelEntry>();
    for (const entry of liveForProvider) liveByTier.set(entry.tier, entry);

    merged[provider] = TIER_ORDER.map((tier) => {
      const staticEntry = staticModels.find((model) => model.tier === tier);
      const liveEntry = liveByTier.get(tier);
      if (liveEntry) {
        return {
          id: liveEntry.id,
          displayName: liveEntry.displayName,
          tier,
          friendlyLabel: friendlyLabel(tier),
        };
      }
      return staticEntry ?? null;
    }).filter((model): model is ModelOption => model !== null);
  }

  return merged;
}

export function useAvailableModels() {
  const query = useQuery({
    queryKey: ['ai-models'],
    queryFn: async (): Promise<AiModelsResponse> => {
      const { data, error } = await supabase.functions.invoke('ai-models');
      if (error) throw error;
      return data as AiModelsResponse;
    },
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60,
    retry: 1,
  });

  const providerModels = mergeWithStatic(query.data?.providers);

  return {
    providerModels,
    source: query.data?.source ?? 'fallback',
    fetchedAt: query.data?.fetchedAt,
    warnings: query.data?.warnings ?? [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
