/**
 * useRoutines — TanStack Query hooks for the routine_library + routine_versions tables.
 *
 * Provides:
 *  - routines       — all routines visible to the current user's org
 *  - publishRoutine — insert a new routine (or new version of existing)
 *  - updateRoutine  — update metadata (name, description, visibility, tags)
 *  - deleteRoutine  — remove a routine from the library
 *  - fetchVersion   — fetch a specific version snapshot
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { ensureRLSContext } from '@/lib/supabaseRLS';

// ── Types ───────────────────────────────────────────────────────────────────

export interface RoutineLibraryRow {
  id: string;
  organization_id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  routine_data: Record<string, unknown>;
  visibility: 'private' | 'team' | 'public';
  created_by: string;
  latest_version: number;
  is_locked: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface RoutineVersionRow {
  id: string;
  routine_id: string;
  version: number;
  routine_data: Record<string, unknown>;
  changelog: string;
  published_at: string;
  published_by: string;
}

export interface PublishRoutineInput {
  name: string;
  description: string;
  category: string;
  tags: string[];
  visibility: 'private' | 'team' | 'public';
  routineData: Record<string, unknown>;
  /** If set, publishes as a new version of an existing routine */
  existingRoutineId?: string;
  changelog?: string;
}

// ── Hook ────────────────────────────────────────────────────────────────────

export function useRoutines() {
  const { user } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();
  const orgId = workspace?.organization_id;

  // ── Fetch all visible routines ──────────────────────────────────────────
  const routinesQuery = useQuery({
    queryKey: ['routines', orgId],
    enabled: !!user?.id && !!orgId,
    queryFn: async () => {
      await ensureRLSContext(user?.id);
      const { data, error } = await (supabase as any)
        .from('routine_library')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as RoutineLibraryRow[];
    },
  });

  // ── Publish (create new routine or new version) ─────────────────────────
  const publishRoutine = useMutation({
    mutationFn: async (input: PublishRoutineInput) => {
      if (!user?.id || !orgId) throw new Error('Not authenticated');
      await ensureRLSContext(user.id);


      if (input.existingRoutineId) {
        // Publishing a new version of an existing routine
        const { data: existing, error: fetchErr } = await (supabase as any)
          .from('routine_library')
          .select('latest_version')
          .eq('id', input.existingRoutineId)
          .single();
        if (fetchErr) throw fetchErr;

        const newVersion = (existing?.latest_version ?? 0) + 1;

        // Insert version snapshot
        const { error: versionErr } = await (supabase as any)
          .from('routine_versions')
          .insert({
            routine_id: input.existingRoutineId,
            version: newVersion,
            routine_data: input.routineData,
            changelog: input.changelog ?? '',
            published_by: user.id,
          });
        if (versionErr) throw versionErr;

        // Update routine_library with latest version + data
        const { data: updated, error: updateErr } = await (supabase as any)
          .from('routine_library')
          .update({
            latest_version: newVersion,
            routine_data: input.routineData,
            name: input.name,
            description: input.description,
            category: input.category,
            tags: input.tags,
            visibility: input.visibility,
          })
          .eq('id', input.existingRoutineId)
          .select()
          .single();
        if (updateErr) throw updateErr;
        return updated as RoutineLibraryRow;
      } else {
        // Creating a brand-new routine
        const { data: newRoutine, error: insertErr } = await (supabase as any)
          .from('routine_library')
          .insert({
            organization_id: orgId,
            name: input.name,
            description: input.description,
            category: input.category,
            tags: input.tags,
            routine_data: input.routineData,
            visibility: input.visibility,
            created_by: user.id,
            latest_version: 1,
          })
          .select()
          .single();
        if (insertErr) throw insertErr;

        // Also create the initial version snapshot
        const { error: versionErr } = await (supabase as any)
          .from('routine_versions')
          .insert({
            routine_id: newRoutine.id,
            version: 1,
            routine_data: input.routineData,
            changelog: 'Initial publish',
            published_by: user.id,
          });
        if (versionErr) console.warn('Version snapshot failed:', versionErr);

        return newRoutine as RoutineLibraryRow;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routines'] });
    },
  });

  // ── Update metadata only ────────────────────────────────────────────────
  const updateRoutine = useMutation({
    mutationFn: async (input: { id: string; name?: string; description?: string; category?: string; tags?: string[]; visibility?: string }) => {
      await ensureRLSContext(user?.id);
      const { id, ...fields } = input;
      const { data, error } = await (supabase as any)
        .from('routine_library')
        .update(fields)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as RoutineLibraryRow;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routines'] });
    },
  });

  // ── Delete routine ──────────────────────────────────────────────────────
  const deleteRoutine = useMutation({
    mutationFn: async (id: string) => {
      await ensureRLSContext(user?.id);
      const { error } = await (supabase as any)
        .from('routine_library')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routines'] });
    },
  });

  // ── Fetch a specific version ────────────────────────────────────────────
  const fetchVersion = async (routineId: string, version: number): Promise<RoutineVersionRow | null> => {
    const { data, error } = await (supabase as any)
      .from('routine_versions')
      .select('*')
      .eq('routine_id', routineId)
      .eq('version', version)
      .single();
    if (error) {
      console.error('Failed to fetch routine version:', error);
      return null;
    }
    return data as RoutineVersionRow;
  };

  // ── Fetch latest version for a routine ──────────────────────────────────
  const fetchLatestVersion = async (routineId: string): Promise<RoutineVersionRow | null> => {
    const { data, error } = await (supabase as any)
      .from('routine_versions')
      .select('*')
      .eq('routine_id', routineId)
      .order('version', { ascending: false })
      .limit(1)
      .single();
    if (error) return null;
    return data as RoutineVersionRow;
  };

  return {
    routines: routinesQuery.data ?? [],
    routinesLoading: routinesQuery.isLoading,
    routinesError: routinesQuery.error,
    publishRoutine,
    updateRoutine,
    deleteRoutine,
    fetchVersion,
    fetchLatestVersion,
  };
}
