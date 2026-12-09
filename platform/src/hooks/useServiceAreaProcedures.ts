import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type { CanvasData } from '@/lib/procedureCanvas';

/**
 * Real backing for Procedure Studio (PRD-05/06) — a join of the governance
 * overlay (service_area_procedures) with its underlying star_definitions
 * row, which carries the actual name/description/canvas_data/version.
 * See supabase/migrations/20260718120000_service_areas_and_procedures.sql.
 */
export interface ServiceAreaProcedureRow {
  id: string;
  service_area_id: string;
  star_definition_id: string;
  procedure_key: string;
  intent: string;
  status: 'draft' | 'staged' | 'live';
  owner_role: string;
  sla_hours: number | null;
  policy_bindings: { id: string; title: string; ref: string }[];
  signals: { label: string; value: string; hint?: string }[];
  evidence_kinds: string[];
  // Nullable: the embedded star_definitions comes back null for anon unless an
  // anon SELECT policy exposes it (see 20260720130000_star_definitions_anon_select.sql).
  star_definitions: {
    id: string;
    name: string;
    description: string | null;
    canvas_data: CanvasData | null;
    latest_version: number;
    enabled: boolean;
  } | null;
}

export function useServiceAreaProcedures(serviceAreaId: string | undefined) {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ['service-area-procedures-detail', serviceAreaId],
    queryFn: async (): Promise<ServiceAreaProcedureRow[]> => {
      if (!userId) throw new Error('User not authenticated');
      if (!serviceAreaId) return [];

      // Single-call read avoids the cross-request RLS context race that made
      // existing procedures intermittently render as an empty list.
      const { data, error } = await (supabase as any).rpc('list_service_area_procedures', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });

      if (error) {
        console.error('Error fetching service area procedures:', error);
        throw error;
      }
      return (data ?? []) as unknown as ServiceAreaProcedureRow[];
    },
    enabled: !!userId && !!serviceAreaId,
  });
}

/**
 * Creates a blank draft procedure (star_definitions canvas + service_area_procedures
 * overlay) for a service area via the create_service_area_procedure RPC — the
 * "Add procedure" affordance in Procedure Studio. Uses the SECURITY DEFINER RPC
 * (single call) so it isn't affected by the cross-request Clerk-context race.
 */
export function useCreateServiceAreaProcedure(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ name, intent }: { name: string; intent?: string }): Promise<ServiceAreaProcedureRow> => {
      if (!userId) throw new Error('User not authenticated');
      if (!serviceAreaId) throw new Error('No service area selected');
      if (!workspace?.organization_id) throw new Error('Organization context not available');

      await ensureRLSContext(userId);

      const { data, error } = await supabase.rpc('create_service_area_procedure' as any, {
        p_service_area_id: serviceAreaId,
        p_organization_id: workspace.organization_id,
        p_name: name,
        p_intent: intent ?? '',
        p_user_id: userId,
      });

      if (error) {
        console.error('Error creating procedure:', error);
        const message = error.message?.trim();
        throw new Error(message ? `${message}${error.code ? ` (${error.code})` : ''}` : 'Could not create the procedure.');
      }
      return data as unknown as ServiceAreaProcedureRow;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedure-counts'] });
    },
  });
}

/**
 * Update a procedure's name/description/canvas via the update_procedure_meta
 * SECURITY DEFINER RPC (20260721120000_update_procedure_meta_rpc.sql).
 *
 * A plain anon UPDATE on star_definitions is subject to the cross-request
 * Clerk-GUC race — the UPDATE can match 0 rows and "succeed" with no error, so
 * the rename looked like it saved but silently reverted. The RPC does the
 * membership check + UPDATE in one call and RETURNs the row, so a no-op is a
 * real error. The Procedure Studio rename and the canvas Save both use this, so
 * they have identical effect.
 */
export async function updateProcedureMeta(
  userId: string,
  starDefinitionId: string,
  patch: { name?: string; description?: string; canvas_data?: unknown },
): Promise<void> {
  await ensureRLSContext(userId);
  const { error } = await supabase.rpc('update_procedure_meta' as any, {
    p_star_definition_id: starDefinitionId,
    p_name: patch.name ?? null,
    p_description: patch.description ?? null,
    p_canvas_data: patch.canvas_data ?? null,
    p_user_id: userId,
  });
  if (error) {
    const message = error.message?.trim();
    throw new Error(message ? `${message}${error.code ? ` (${error.code})` : ''}` : 'Could not save the procedure.');
  }
}

export function useRenameProcedure(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ starDefinitionId, name }: { starDefinitionId: string; name: string }) => {
      if (!userId) throw new Error('User not authenticated');
      await updateProcedureMeta(userId, starDefinitionId, { name });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] }),
  });
}

/**
 * Set a procedure's status (draft / staged / live) via the
 * set_service_area_procedure_status SECURITY DEFINER RPC. This is the reliable
 * way to publish or retire a procedure; the Procedure Studio status badge and
 * resident capability catalogue both read this column.
 */
export function useSetProcedureStatus(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ procedureId, status }: { procedureId: string; status: 'draft' | 'staged' | 'live' }) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);

      const { data, error } = await supabase.rpc('set_service_area_procedure_status' as any, {
        p_procedure_id: procedureId,
        p_status: status,
        p_user_id: userId,
      });

      if (error) {
        const message = error.message?.trim();
        throw new Error(message ? `${message}${error.code ? ` (${error.code})` : ''}` : 'Could not change procedure status.');
      }
      return data as unknown as ServiceAreaProcedureRow;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedure-counts'] });
      queryClient.invalidateQueries({ queryKey: ['resident-capabilities'] });
    },
  });
}

/**
 * Delete a procedure and its underlying canvas via the delete_service_area_procedure
 * RPC — single SECURITY DEFINER call keeps it consistent with create/rename and
 * avoids the anon-DELETE + Clerk-GUC race that would silently match zero rows.
 */
export function useDeleteServiceAreaProcedure(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (procedureId: string) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      const { error } = await supabase.rpc('delete_service_area_procedure' as any, {
        p_procedure_id: procedureId,
        p_user_id: userId,
      });
      if (error) {
        const message = error.message?.trim();
        throw new Error(message ? `${message}${error.code ? ` (${error.code})` : ''}` : 'Could not delete the procedure.');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedure-counts'] });
    },
  });
}
