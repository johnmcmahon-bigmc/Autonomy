import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useHasPermission } from '@/hooks/useHasPermission';

/**
 * RBAC Phase C — node-tier entitlements.
 *
 * Loads the `node_catalogue` seed once per session and returns a synchronous
 * tier-resolver + permission helper. Mirrors the SQL `resolve_node_tier`
 * fallback order:
 *
 *   1. "{nodeType}:{data.channel OR data.tool}"  — channel-qualified key
 *   2. "{nodeType}"                               — bare type
 *   3. 'standard'                                 — permissive default
 *
 * Every permission check answers locally off the Phase A `rolePermissions`
 * snapshot, so the palette can gate without a round-trip. The save path
 * still revalidates server-side via `update_star_definition`, which is
 * the canonical boundary.
 */

export type NodeTier = 'standard' | 'premium' | 'restricted';

export interface NodeCatalogueRow {
  node_key: string;
  tier: NodeTier;
  label: string | null;
  category: string | null;
}

export interface ResolvedTier {
  node_key: string;
  tier: NodeTier;
  required_permission: string;
}

function permForTier(tier: NodeTier): string {
  return `node:${tier}:execute`;
}

export function useNodeCatalogue() {
  const query = useQuery<NodeCatalogueRow[]>({
    queryKey: ['node-catalogue'],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('node_catalogue')
        .select('node_key, tier, label, category');
      if (error) {
        // Catalogue not yet deployed → treat everything as standard so the
        // old (pre-migration) behaviour survives. Don't throw and break
        // the canvas.
        console.warn('[node_catalogue] fetch failed, defaulting to standard:', error.message);
        return [];
      }
      return (data as NodeCatalogueRow[]) ?? [];
    },
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  // Map keyed "node_key" → tier for O(1) lookup.
  const byKey = new Map<string, NodeTier>();
  for (const row of query.data ?? []) byKey.set(row.node_key, row.tier);

  const resolveTier = (nodeType: string, data?: Record<string, unknown>): ResolvedTier => {
    const channel = (data?.channel as string | undefined) || undefined;
    const tool = (data?.tool as string | undefined) || undefined;
    const qualifiedChannel = channel ? `${nodeType}:${channel}` : undefined;
    const qualifiedTool = tool ? `${nodeType}:${tool}` : undefined;

    let key = nodeType;
    let tier: NodeTier = 'standard';
    if (qualifiedChannel && byKey.has(qualifiedChannel)) {
      key = qualifiedChannel;
      tier = byKey.get(qualifiedChannel)!;
    } else if (qualifiedTool && byKey.has(qualifiedTool)) {
      key = qualifiedTool;
      tier = byKey.get(qualifiedTool)!;
    } else if (byKey.has(nodeType)) {
      tier = byKey.get(nodeType)!;
    }

    return { node_key: key, tier, required_permission: permForTier(tier) };
  };

  return {
    ...query,
    resolveTier,
  };
}

/**
 * Return a function that answers "can the current user execute this node?".
 * Call this at the top of a palette component; the returned callback is
 * synchronous and safe to use inside the per-item map.
 *
 * Note: because `useHasPermission` is a hook we can't call it lazily per
 * node, so we pre-resolve all three tier booleans once and branch on them.
 */
export function useCanExecuteNode() {
  const catalogue = useNodeCatalogue();
  const canStandard = useHasPermission('node:standard:execute');
  const canPremium = useHasPermission('node:premium:execute');
  const canRestricted = useHasPermission('node:restricted:execute');

  const canExecute = (nodeType: string, data?: Record<string, unknown>): { allowed: boolean; tier: NodeTier; required_permission: string } => {
    const resolved = catalogue.resolveTier(nodeType, data);
    const allowed =
      resolved.tier === 'standard' ? canStandard :
      resolved.tier === 'premium' ? canPremium :
      canRestricted;
    return { allowed, tier: resolved.tier, required_permission: resolved.required_permission };
  };

  return {
    canExecute,
    resolveTier: catalogue.resolveTier,
    isLoading: catalogue.isLoading,
  };
}
