import { useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

/**
 * Real backing for the "Public Services"/"Autonomy" service area registry
 * (Phase 1/2 of the Autonomy backend build-out — see supabase/migrations/
 * 20260718120000_service_areas_and_procedures.sql). Replaces the static
 * getters in src/data/serviceAreaRegistry.ts.
 */
export interface ServiceAreaRow {
  id: string;
  organization_id: string;
  slug: string;
  name: string;
  description: string;
  organisation_label: string | null;
  domain: string;
  domain_pack: string;
  tenant_overlay: string;
  accent: string;
  channels: string[];
  connected_systems: string[];
  guidance: { tone?: string; readingAge?: string; answerLength?: string };
  escalation_routes: string[];
  deployment_posture: string;
  outcome_metrics: string[];
  ready: boolean;
  created_at: string;
  updated_at: string;
}

export function useServiceAreas() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const orgId = workspace?.organization_id;

  return useQuery({
    queryKey: ['service-areas', orgId],
    queryFn: async (): Promise<ServiceAreaRow[]> => {
      if (!userId) throw new Error('User not authenticated');
      if (!orgId) throw new Error('Organization context not available');

      // Read through one SECURITY DEFINER call. Direct table reads depend on a
      // Clerk user GUC set by a separate request; with pooled PostgREST
      // connections that can return a false empty list and poison React Query's
      // cache until refresh.
      const { data, error } = await (supabase as any).rpc('list_service_areas', {
        p_organization_id: orgId,
        p_user_id: userId,
      });

      if (error) {
        console.error('Error fetching service areas:', error);
        throw error;
      }
      return (data ?? []) as unknown as ServiceAreaRow[];
    },
    enabled: !!userId && !!orgId,
  });
}

/** Find one service area by slug from the org's list (no extra round trip). */
export function useServiceArea(slugOrId: string | undefined) {
  const query = useServiceAreas();
  // Callers pass either the human-readable slug (routing) or the area id
  // (deep links generated from data), so resolve both.
  const area = slugOrId
    ? query.data?.find((a) => a.slug === slugOrId || a.id === slugOrId)
    : undefined;
  return { ...query, data: area };
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

export interface ServiceAreaDraft {
  name: string;
  domain: string;
  description?: string;
  organisationLabel?: string;
  channels?: string[];
}

/**
 * Real admin affordance for Settings → Services: creates a new Service Area
 * for the current organisation via a direct RLS insert (service_areas_anon_insert
 * already scopes this to the caller's own org — no new RPC/migration needed).
 * This is the actual fix for "no mechanism to add Services" — previously the
 * only way a service area came into existence was the one-time demo seed RPC.
 */
export function useCreateServiceArea() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (draft: ServiceAreaDraft): Promise<ServiceAreaRow> => {
      if (!userId) throw new Error('User not authenticated');
      if (!workspace?.organization_id) throw new Error('Organization context not available');

      await ensureRLSContext(userId);

      // Create via a SECURITY DEFINER RPC rather than a direct anon INSERT.
      // The anon INSERT path depends on the Clerk session GUC surviving from
      // the separate set_clerk_user_context request onto the INSERT's pooled
      // connection, which is not guaranteed and produced intermittent
      // "something went wrong" (RLS 42501) failures. The RPC does the whole
      // write in one call — see 20260719210000_create_service_area_rpc.sql.
      const { data, error } = await supabase.rpc('create_service_area' as any, {
        p_organization_id: workspace.organization_id,
        p_slug: slugify(draft.name),
        p_name: draft.name,
        p_domain: draft.domain,
        p_description: draft.description ?? '',
        p_organisation_label: draft.organisationLabel || null,
        p_channels: draft.channels ?? [],
        p_user_id: userId,
      });

      if (error) {
        if (error.code === '23505') {
          throw new Error('A service area with this name already exists for your organisation.');
        }
        console.error('Error creating service area:', error);
        // Surface the real Postgres/PostgREST error (message + code) instead of
        // a generic fallback, so failures are diagnosable without a console —
        // e.g. on mobile the toast now shows the actual cause.
        const message = error.message?.trim();
        throw new Error(
          message
            ? `${message}${error.code ? ` (${error.code})` : ''}`
            : 'Could not create the service area. Please try again.',
        );
      }
      return data as unknown as ServiceAreaRow;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-areas'] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedure-counts'] });
    },
  });
}

export function useUpdateServiceArea() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<ServiceAreaDraft> }) => {
      if (!userId) throw new Error('User not authenticated');

      // A direct anon UPDATE relies on the Clerk GUC surviving to PostgREST's
      // pooled connection — it's not guaranteed, so the request "succeeds" but
      // affects 0 rows: toast fires, tile never changes. Route through a
      // SECURITY DEFINER RPC (same pattern as create_service_area).
      const { data, error } = await supabase.rpc('update_service_area' as any, {
        p_id: id,
        p_name: patch.name ?? null,
        p_domain: patch.domain ?? null,
        p_description: patch.description ?? null,
        p_organisation_label: patch.organisationLabel ?? null,
        p_channels: patch.channels ?? null,
        p_set_organisation_label: patch.organisationLabel !== undefined,
        p_user_id: userId,
      });

      if (error) {
        console.error('Error updating service area:', error);
        throw error;
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-areas'] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedure-counts'] });
    },
  });
}

/** Deleting a service area cascades to its procedures overlay (ON DELETE CASCADE). */
export function useDeleteServiceArea() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);

      const { error } = await supabase
        .from('service_areas' as any)
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['service-areas'] }),
  });
}

/** Live count of procedures per service area, by status. */
export function useServiceAreaProcedureCounts() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const orgId = workspace?.organization_id;

  return useQuery({
    queryKey: ['service-area-procedure-counts', orgId],
    queryFn: async (): Promise<Record<string, { live: number; total: number }>> => {
      if (!userId) throw new Error('User not authenticated');
      if (!orgId) throw new Error('Organization context not available');

      const { data, error } = await (supabase as any).rpc('list_service_area_procedure_counts', {
        p_organization_id: orgId,
        p_user_id: userId,
      });

      if (error) throw error;

      const counts: Record<string, { live: number; total: number }> = {};
      for (const row of (data ?? []) as unknown as { service_area_id: string; status: string }[]) {
        const bucket = (counts[row.service_area_id] ??= { live: 0, total: 0 });
        bucket.total += 1;
        if (row.status === 'live') bucket.live += 1;
      }
      return counts;
    },
    enabled: !!userId && !!orgId,
  });
}

/** Seeds Housing + Victims of Crime Support demo content for the current org (idempotent). */
export function useSeedAutonomyDemo() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error('User not authenticated');
      if (!workspace?.organization_id) throw new Error('Organization context not available');

      await ensureRLSContext(userId);

      const { data, error } = await supabase.rpc('seed_autonomy_demo_content' as any, {
        p_organization_id: workspace.organization_id,
        p_user_id: userId,
      });

      if (error) {
        console.error('Error seeding Autonomy demo content:', error);
        throw error;
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-areas'] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedure-counts'] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures'] });
    },
  });
}

/**
 * Auto-provisions the demo content the first time an organisation visits
 * the Public Services home with an empty service-area list, so the real
 * backend "just works" without a manual setup step.
 */
export function useAutoSeedServiceAreas() {
  const query = useServiceAreas();
  const seed = useSeedAutonomyDemo();
  const attempted = useRef(false);

  useEffect(() => {
    if (
      query.isSuccess &&
      query.data &&
      query.data.length === 0 &&
      !attempted.current &&
      !seed.isPending
    ) {
      attempted.current = true;
      seed.mutate();
    }
  }, [query.isSuccess, query.data, seed]);

  return { ...query, isSeeding: seed.isPending };
}
