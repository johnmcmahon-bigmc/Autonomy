import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { VEE_OBJECTS, COMPLETENESS_SCORERS, type VeeObjectKey } from '@/lib/veeObjects';

/**
 * ArtefactKey enumerates the GTM HQ Overview artefacts. These are the
 * subset of VEE_OBJECTS that GTM HQ tracks for health/completeness.
 * Enablement + market_overview are valid Vee objects but not "tracked"
 * artefacts on the HQ dashboard.
 */
export type ArtefactKey =
  | 'icp'
  | 'personas'
  | 'positioning'
  | 'value_proposition'
  | 'messaging'
  | 'battlecards'
  | 'launch_plans';

export type ArtefactStatus = 'healthy' | 'needs_review' | 'stale' | 'missing';

export interface ArtefactHealth {
  key: ArtefactKey;
  label: string;
  /** 0–100. */
  completeness: number;
  status: ArtefactStatus;
  itemCount: number;
  /** ISO string. Null if no record. */
  lastUpdated: string | null;
  /** Path in /gtm-hq tab nav for the "Open" link. */
  href: string;
  /** Headline metric for cards (e.g. "3 personas", "v4 active"). */
  summary: string;
}

export interface GTMStrategyHealth {
  loading: boolean;
  error: string | null;
  artefacts: ArtefactHealth[];
  /** Average of all artefact completeness scores. */
  overallCompleteness: number;
  /** Latest update across any artefact. */
  lastUpdated: string | null;
  status: ArtefactStatus;
  refetch: () => Promise<void>;
}

// Labels and hrefs are derived from the canonical VEE_OBJECTS registry to
// guarantee consistency with the agent canvas node pickers.
const ARTEFACT_LABELS: Record<ArtefactKey, string> = {
  icp: VEE_OBJECTS.icp.shortLabel,
  personas: VEE_OBJECTS.personas.shortLabel,
  positioning: 'Positioning',
  value_proposition: VEE_OBJECTS.value_proposition.label,
  messaging: 'Messaging',
  battlecards: VEE_OBJECTS.battlecards.shortLabel + 's',
  launch_plans: 'Launch Plans',
};

const ARTEFACT_HREFS: Record<ArtefactKey, string> = {
  icp: VEE_OBJECTS.icp.href,
  personas: VEE_OBJECTS.personas.href,
  positioning: VEE_OBJECTS.positioning.href,
  value_proposition: VEE_OBJECTS.value_proposition.href,
  messaging: VEE_OBJECTS.messaging.href,
  battlecards: VEE_OBJECTS.battlecards.href,
  launch_plans: VEE_OBJECTS.launch_plans.href,
};

const STALE_DAYS = 30;
const NEEDS_REVIEW_DAYS = 14;

function daysSince(iso: string | null): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  return Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
}

function deriveStatus(itemCount: number, lastUpdated: string | null, completeness: number): ArtefactStatus {
  if (itemCount === 0 || completeness === 0) return 'missing';
  const age = daysSince(lastUpdated);
  if (completeness < 50 || age > STALE_DAYS) return 'stale';
  if (completeness < 80 || age > NEEDS_REVIEW_DAYS) return 'needs_review';
  return 'healthy';
}

/** Average across artefacts, weighted equally. */
function average(scores: number[]): number {
  if (scores.length === 0) return 0;
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
}

function maxIso(values: (string | null | undefined)[]): string | null {
  const filtered = values.filter((v): v is string => Boolean(v));
  if (filtered.length === 0) return null;
  return filtered.reduce((acc, v) => (acc && new Date(acc) >= new Date(v) ? acc : v));
}

/**
 * GTM Strategy Health — computes completeness and freshness across all
 * seven strategic artefacts for the current product. Used by the GTM HQ
 * Overview page (hero, completeness pack, recommendations, risks).
 */
export function useGTMStrategyHealth(productId: string | null): GTMStrategyHealth {
  const { user } = useAuth();
  const [artefacts, setArtefacts] = useState<ArtefactHealth[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = useCallback(async () => {
    if (!productId || !user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const ok = await ensureRLSContext(user.id);
      if (!ok) throw new Error('Failed to establish database connection');

      const [
        icpRes,
        personasRes,
        positioningRes,
        vpRes,
        messagingRes,
        battlecardsRes,
        launchesRes,
      ] = await Promise.all([
        supabase
          .from('icp_data')
          .select('id, firmographics, technographics, buying_process, psychographics, updated_at')
          .eq('product_id', productId)
          .order('updated_at', { ascending: false })
          .limit(1),
        supabase
          .from('personas')
          .select('id, updated_at, goals, pain_points, responsibilities')
          .eq('product_id', productId),
        supabase
          .from('positioning_canvas_versions')
          .select('id, status, updated_at, version, data')
          .eq('product_id', productId)
          .eq('status', 'active')
          .order('updated_at', { ascending: false })
          .limit(1),
        supabase
          .from('value_propositions')
          .select('id, updated_at, customer_pains, customer_gains, gain_creators, pain_relievers, product_features, description')
          .eq('product_id', productId)
          .order('updated_at', { ascending: false })
          .limit(1),
        (supabase as any)
          .from('messaging_house_versions')
          .select('id, status, updated_at, version, data')
          .eq('product_id', productId)
          .eq('status', 'active')
          .order('updated_at', { ascending: false })
          .limit(1),
        supabase
          .from('competitors')
          .select('id, updated_at, threat_score')
          .eq('product_id', productId),
        supabase
          .from('launches')
          .select('id, updated_at, status' as any)
          .eq('product_id', productId),
      ]);

      const next: ArtefactHealth[] = [];

      // ICP — completeness based on which sub-objects are populated
      const icp = icpRes.data?.[0] as any;
      const icpFilled = icp
        ? ['firmographics', 'technographics', 'buying_process', 'psychographics'].filter(
            (k) => icp[k] && Object.keys(icp[k] || {}).length > 0,
          ).length
        : 0;
      const icpCompleteness = icp ? COMPLETENESS_SCORERS.scoreIcp(icp) : 0;
      next.push({
        key: 'icp',
        label: ARTEFACT_LABELS.icp,
        completeness: icpCompleteness,
        status: deriveStatus(icp ? 1 : 0, icp?.updated_at ?? null, icpCompleteness),
        itemCount: icp ? 1 : 0,
        lastUpdated: icp?.updated_at ?? null,
        href: ARTEFACT_HREFS.icp,
        summary: icp ? `${icpFilled}/4 dimensions filled` : 'Not started',
      });

      // Personas
      const personas = (personasRes.data ?? []) as any[];
      const personasCompleteness = COMPLETENESS_SCORERS.scoreByCount(personas.length);
      const personasLatest = maxIso(personas.map((p) => p.updated_at));
      next.push({
        key: 'personas',
        label: ARTEFACT_LABELS.personas,
        completeness: personasCompleteness,
        status: deriveStatus(personas.length, personasLatest, personasCompleteness),
        itemCount: personas.length,
        lastUpdated: personasLatest,
        href: ARTEFACT_HREFS.personas,
        summary: personas.length === 0 ? 'None defined' : `${personas.length} persona${personas.length === 1 ? '' : 's'}`,
      });

      // Positioning canvas — completeness from data field count
      const positioning = positioningRes.data?.[0] as any;
      const positioningCompleteness = positioning ? COMPLETENESS_SCORERS.scorePositioning(positioning) : 0;
      next.push({
        key: 'positioning',
        label: ARTEFACT_LABELS.positioning,
        completeness: positioningCompleteness,
        status: deriveStatus(positioning ? 1 : 0, positioning?.updated_at ?? null, positioningCompleteness),
        itemCount: positioning ? 1 : 0,
        lastUpdated: positioning?.updated_at ?? null,
        href: ARTEFACT_HREFS.positioning,
        summary: positioning ? `Active v${positioning.version}` : 'Not started',
      });

      // Value Proposition
      const vp = vpRes.data?.[0] as any;
      const vpCompleteness = vp ? COMPLETENESS_SCORERS.scoreValueProposition(vp) : 0;
      next.push({
        key: 'value_proposition',
        label: ARTEFACT_LABELS.value_proposition,
        completeness: vpCompleteness,
        status: deriveStatus(vp ? 1 : 0, vp?.updated_at ?? null, vpCompleteness),
        itemCount: vp ? 1 : 0,
        lastUpdated: vp?.updated_at ?? null,
        href: ARTEFACT_HREFS.value_proposition,
        summary: vp ? vp.name ?? 'Active' : 'Not started',
      });

      // Messaging house
      const messaging = messagingRes.data?.[0] as any;
      const messagingCompleteness = messaging ? COMPLETENESS_SCORERS.scoreMessaging(messaging) : 0;
      next.push({
        key: 'messaging',
        label: ARTEFACT_LABELS.messaging,
        completeness: messagingCompleteness,
        status: deriveStatus(messaging ? 1 : 0, messaging?.updated_at ?? null, messagingCompleteness),
        itemCount: messaging ? 1 : 0,
        lastUpdated: messaging?.updated_at ?? null,
        href: ARTEFACT_HREFS.messaging,
        summary: messaging ? `Active v${messaging.version}` : 'Not started',
      });

      // Battlecards / competitors
      const competitors = (battlecardsRes.data ?? []) as any[];
      const battlecardsCompleteness = COMPLETENESS_SCORERS.scoreByCount(competitors.length);
      const battlecardsLatest = maxIso(competitors.map((c) => c.updated_at));
      next.push({
        key: 'battlecards',
        label: ARTEFACT_LABELS.battlecards,
        completeness: battlecardsCompleteness,
        status: deriveStatus(competitors.length, battlecardsLatest, battlecardsCompleteness),
        itemCount: competitors.length,
        lastUpdated: battlecardsLatest,
        href: ARTEFACT_HREFS.battlecards,
        summary:
          competitors.length === 0
            ? 'None defined'
            : `${competitors.length} competitor${competitors.length === 1 ? '' : 's'}`,
      });

      // Launches
      const launches = (launchesRes.data ?? []) as any[];
      const launchesCompleteness =
        launches.length === 0 ? 0 : launches.length >= 2 ? 100 : 60;
      const launchesLatest = maxIso(launches.map((l) => l.updated_at));
      next.push({
        key: 'launch_plans',
        label: ARTEFACT_LABELS.launch_plans,
        completeness: launchesCompleteness,
        status: deriveStatus(launches.length, launchesLatest, launchesCompleteness),
        itemCount: launches.length,
        lastUpdated: launchesLatest,
        href: ARTEFACT_HREFS.launch_plans,
        summary:
          launches.length === 0 ? 'No launches' : `${launches.length} launch${launches.length === 1 ? '' : 'es'}`,
      });

      setArtefacts(next);
    } catch (err: any) {
      console.error('Error computing GTM strategy health:', err);
      setError(err.message || 'Failed to load GTM strategy health');
    } finally {
      setLoading(false);
    }
  }, [productId, user?.id]);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  const overallCompleteness = average(artefacts.map((a) => a.completeness));
  const lastUpdated = maxIso(artefacts.map((a) => a.lastUpdated));
  const statusOrder: ArtefactStatus[] = ['missing', 'stale', 'needs_review', 'healthy'];
  const status = artefacts.length === 0
    ? 'missing'
    : artefacts.reduce<ArtefactStatus>((acc, a) => {
        return statusOrder.indexOf(a.status) < statusOrder.indexOf(acc) ? a.status : acc;
      }, 'healthy');

  return {
    loading,
    error,
    artefacts,
    overallCompleteness,
    lastUpdated,
    status,
    refetch: fetchHealth,
  };
}

export const STATUS_LABEL: Record<ArtefactStatus, string> = {
  healthy: 'Healthy',
  needs_review: 'Needs review',
  stale: 'Stale data',
  missing: 'Not started',
};

export const STATUS_COLOR: Record<ArtefactStatus, string> = {
  healthy: 'text-emerald-600 bg-emerald-100/60 border-emerald-200',
  needs_review: 'text-amber-700 bg-amber-100/60 border-amber-200',
  stale: 'text-orange-700 bg-orange-100/60 border-orange-200',
  missing: 'text-rose-700 bg-rose-100/60 border-rose-200',
};
