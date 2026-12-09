/**
 * useStarVersions — TanStack Query hooks for star_versions.
 *
 * Mirrors the useRoutines pattern. Provides:
 *  - versions       — all versions for a given star
 *  - publishVersion — autosave or manual snapshot via RPC (atomic, deduped)
 *  - restoreVersion — fetch a snapshot to apply back to the canvas
 *  - lockVersion    — toggle the lock flag (locked versions can't be deleted/pruned)
 *  - compareVersions — node-level diff helper
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import type { Node } from '@xyflow/react';

export interface StarVersionRow {
  id: string;
  star_definition_id: string;
  version: number;
  canvas_data: { nodes?: Node[]; edges?: unknown[] } | Record<string, unknown>;
  name_snapshot: string | null;
  description_snapshot: string | null;
  action_chain_snapshot: unknown;
  changelog: string;
  is_autosave: boolean;
  is_locked: boolean;
  content_hash: string | null;
  published_at: string;
  published_by: string | null;
}

export interface PublishStarVersionInput {
  starId: string;
  canvasData: { nodes: Node[]; edges: unknown[] };
  name: string;
  description: string | null;
  actionChain?: unknown;
  changelog?: string;
  isAutosave: boolean;
}

// Cheap content hash for dedup. Length + first/last chunk of JSON is good
// enough — collisions don't matter (worst case = an extra duplicate row).
function hashCanvas(canvasData: unknown): string {
  try {
    const s = JSON.stringify(canvasData);
    const head = s.slice(0, 64);
    const tail = s.slice(-64);
    return `${s.length}-${head}-${tail}`;
  } catch {
    return `${Date.now()}`;
  }
}

export function useStarVersions(starId: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const versionsQuery = useQuery({
    queryKey: ['star-versions', starId],
    enabled: !!user?.id && !!starId,
    queryFn: async () => {
      if (!starId) return [];
      await ensureRLSContext(user?.id);
      const { data, error } = await (supabase as any)
        .from('star_versions')
        .select('*')
        .eq('star_definition_id', starId)
        .order('version', { ascending: false });
      if (error) throw error;
      return (data ?? []) as StarVersionRow[];
    },
  });

  const publishVersion = useMutation({
    mutationFn: async (input: PublishStarVersionInput): Promise<StarVersionRow | null> => {
      if (!user?.id) throw new Error('Not authenticated');
      await ensureRLSContext(user.id);
      const contentHash = hashCanvas(input.canvasData);
      const { data, error } = await (supabase as any).rpc('publish_star_version', {
        p_star_id: input.starId,
        p_canvas_data: input.canvasData,
        p_name: input.name,
        p_description: input.description,
        p_action_chain: input.actionChain ?? null,
        p_changelog: input.changelog ?? '',
        p_is_autosave: input.isAutosave,
        p_content_hash: contentHash,
        p_published_by: user.id,
      });
      if (error) throw error;
      return (data ?? null) as StarVersionRow | null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['star-versions', starId] });
    },
  });

  const restoreVersion = useMutation({
    mutationFn: async (versionId: string): Promise<StarVersionRow> => {
      await ensureRLSContext(user?.id);
      const { data, error } = await (supabase as any)
        .from('star_versions')
        .select('*')
        .eq('id', versionId)
        .single();
      if (error) throw error;
      return data as StarVersionRow;
    },
  });

  const lockVersion = useMutation({
    mutationFn: async ({ versionId, locked }: { versionId: string; locked: boolean }) => {
      await ensureRLSContext(user?.id);
      const { error } = await (supabase as any)
        .from('star_versions')
        .update({ is_locked: locked })
        .eq('id', versionId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['star-versions', starId] });
    },
  });

  return {
    versions: versionsQuery.data ?? [],
    isLoading: versionsQuery.isLoading,
    publishVersion,
    restoreVersion,
    lockVersion,
  };
}

export interface CanvasDiff {
  added: Node[];
  removed: Node[];
  modified: Array<{ id: string; before: Node; after: Node }>;
}

/** Simple node-level diff between two canvas snapshots. */
export function compareCanvases(
  before: { nodes?: Node[] } | null,
  after: { nodes?: Node[] } | null,
): CanvasDiff {
  const beforeNodes = before?.nodes ?? [];
  const afterNodes = after?.nodes ?? [];
  const beforeMap = new Map(beforeNodes.map((n) => [n.id, n]));
  const afterMap = new Map(afterNodes.map((n) => [n.id, n]));

  const added: Node[] = [];
  const removed: Node[] = [];
  const modified: CanvasDiff['modified'] = [];

  for (const [id, node] of afterMap) {
    if (!beforeMap.has(id)) {
      added.push(node);
    } else {
      const prev = beforeMap.get(id)!;
      if (JSON.stringify(prev.data) !== JSON.stringify(node.data)) {
        modified.push({ id, before: prev, after: node });
      }
    }
  }
  for (const [id, node] of beforeMap) {
    if (!afterMap.has(id)) removed.push(node);
  }
  return { added, removed, modified };
}
