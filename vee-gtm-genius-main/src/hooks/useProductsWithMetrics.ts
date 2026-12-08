import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface ProductMetrics {
  personasCount: number;
  messagingReadiness: number;
  hasAnyArtefact: boolean;
}

const EMPTY: ProductMetrics = { personasCount: 0, messagingReadiness: 0, hasAnyArtefact: false };

const MESSAGING_KEYS = [
  'propositions',
  'value_pillars',
  'competitive_positioning',
  'channel_adaptations',
] as const;

function messagingReadinessFromData(data: unknown): number {
  if (!data || typeof data !== 'object') return 0;
  const filled = MESSAGING_KEYS.filter((k) => {
    const v = (data as Record<string, unknown>)[k];
    if (!v) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.values(v).some((x) => Boolean(x));
    return Boolean(v);
  }).length;
  return Math.round((filled / MESSAGING_KEYS.length) * 100);
}

/**
 * Batched per-product metrics for the Products & Services list page.
 *
 * `useGTMStrategyHealth` is the right shape for the single-product GTM HQ
 * Overview, but doing N×7 round-trips for the list page is too slow. This
 * hook runs ONE query per artefact table with `.in('product_id', ids)`
 * and groups in memory.
 */
export function useProductsWithMetrics(productIds: string[]): {
  metrics: Map<string, ProductMetrics>;
  loading: boolean;
} {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<Map<string, ProductMetrics>>(new Map());
  const [loading, setLoading] = useState(false);

  // Stable key so we re-run only when the set of ids actually changes.
  const idsKey = [...productIds].sort().join(',');

  useEffect(() => {
    let cancelled = false;
    if (!user?.id || productIds.length === 0) {
      setMetrics(new Map());
      return;
    }
    setLoading(true);
    (async () => {
      try {
        const ok = await ensureRLSContext(user.id);
        if (!ok) throw new Error('RLS context failed');

        const [personasRes, messagingRes, icpRes, positioningRes, vpRes] = await Promise.all([
          supabase.from('personas').select('id, product_id').in('product_id', productIds),
          (supabase as any)
            .from('messaging_house_versions')
            .select('id, product_id, status, data')
            .in('product_id', productIds)
            .eq('status', 'active'),
          supabase.from('icp_data').select('id, product_id').in('product_id', productIds),
          supabase
            .from('positioning_canvas_versions')
            .select('id, product_id')
            .in('product_id', productIds),
          supabase.from('value_propositions').select('id, product_id').in('product_id', productIds),
        ]);

        const next = new Map<string, ProductMetrics>();
        for (const id of productIds) next.set(id, { ...EMPTY });

        for (const row of personasRes.data ?? []) {
          const m = next.get((row as any).product_id);
          if (m) m.personasCount += 1;
        }

        // Messaging readiness — pick highest if multiple "active" rows somehow exist.
        for (const row of messagingRes.data ?? []) {
          const pid = (row as any).product_id as string;
          const score = messagingReadinessFromData((row as any).data);
          const m = next.get(pid);
          if (m) m.messagingReadiness = Math.max(m.messagingReadiness, score);
        }

        const markAny = (pid: string) => {
          const m = next.get(pid);
          if (m) m.hasAnyArtefact = true;
        };
        for (const row of personasRes.data ?? []) markAny((row as any).product_id);
        for (const row of messagingRes.data ?? []) markAny((row as any).product_id);
        for (const row of icpRes.data ?? []) markAny((row as any).product_id);
        for (const row of positioningRes.data ?? []) markAny((row as any).product_id);
        for (const row of vpRes.data ?? []) markAny((row as any).product_id);

        if (!cancelled) setMetrics(next);
      } catch (err) {
        console.error('useProductsWithMetrics error:', err);
        if (!cancelled) setMetrics(new Map());
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, idsKey]);

  return { metrics, loading };
}
