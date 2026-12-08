import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * RBAC Phase E — read the rate-limit policy catalogue.
 *
 * Exposing the policies themselves (name, capacity, refill) is safe for
 * any authenticated user — callers use this to render "X allowed per
 * minute" hints next to actions they can take. Actual bucket state is
 * admin-only and fetched through `inspect_rate_limit_buckets`.
 */

export type RateLimitScope = 'user' | 'workspace';

export interface RateLimitPolicy {
  key: string;
  description: string | null;
  scope: RateLimitScope;
  capacity: number;
  refill_per_minute: number;
}

export function useRateLimitPolicies() {
  return useQuery<RateLimitPolicy[]>({
    queryKey: ['rate-limit-policies'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('list_rate_limit_policies');
      if (error) throw error;
      return (data ?? []) as RateLimitPolicy[];
    },
    staleTime: 5 * 60 * 1000,
  });
}
