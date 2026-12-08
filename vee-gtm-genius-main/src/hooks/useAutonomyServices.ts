import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';

export interface AutonomyServiceProcedureSummary {
  id: string;
  name: string;
  description: string | null;
  purpose: string;
  status: 'draft' | 'staged' | 'live';
  is_primary: boolean;
  display_order: number;
  canvas_node_count: number;
}

export interface AutonomyServiceRow {
  id: string;
  organization_id: string;
  service_area_id: string;
  slug: string;
  name: string;
  description: string;
  outcome: string;
  audience: string;
  owner_role: string;
  status: 'draft' | 'review' | 'live' | 'retired';
  channels: string[];
  setup_state: Record<string, unknown>;
  readiness: Record<string, unknown>;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  procedures: AutonomyServiceProcedureSummary[];
  source_count: number;
  system_count: number;
  unresolved_decision_count: number;
}

export interface CreateAutonomyServiceDraft {
  name: string;
  outcome: string;
  description?: string;
  audience?: string;
  ownerRole?: string;
  channels?: string[];
}

export function useAutonomyServices(serviceAreaId: string | undefined) {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ['autonomy-services', serviceAreaId],
    queryFn: async (): Promise<AutonomyServiceRow[]> => {
      if (!userId || !serviceAreaId) return [];
      const { data, error } = await (supabase as any).rpc('list_autonomy_services', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (error) throw error;
      return ((data ?? []) as unknown as AutonomyServiceRow[]).map((service) => ({
        ...service,
        procedures: Array.isArray(service.procedures) ? service.procedures : [],
        source_count: Number(service.source_count ?? 0),
        system_count: Number(service.system_count ?? 0),
        unresolved_decision_count: Number(service.unresolved_decision_count ?? 0),
      }));
    },
    enabled: Boolean(userId && serviceAreaId),
  });
}

export function useCreateAutonomyService(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (draft: CreateAutonomyServiceDraft): Promise<AutonomyServiceRow> => {
      if (!userId) throw new Error('User not authenticated');
      if (!serviceAreaId) throw new Error('No service area selected');

      const { data, error } = await (supabase as any).rpc('create_autonomy_service', {
        p_service_area_id: serviceAreaId,
        p_name: draft.name.trim(),
        p_outcome: draft.outcome.trim(),
        p_description: draft.description?.trim() ?? '',
        p_audience: draft.audience?.trim() ?? '',
        p_owner_role: draft.ownerRole?.trim() ?? '',
        p_channels: draft.channels ?? [],
        p_user_id: userId,
      });
      if (error) {
        if (error.code === '23505') throw new Error('A service with this name already exists in this service area.');
        throw error;
      }
      return data as unknown as AutonomyServiceRow;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['autonomy-services', serviceAreaId] }),
  });
}

export function useUpdateAutonomyService(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ serviceId, patch }: { serviceId: string; patch: Record<string, unknown> }) => {
      if (!userId) throw new Error('User not authenticated');
      const { data, error } = await (supabase as any).rpc('update_autonomy_service', {
        p_service_id: serviceId,
        p_patch: patch,
        p_user_id: userId,
      });
      if (error) throw error;
      return data as unknown as AutonomyServiceRow;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['autonomy-services', serviceAreaId] }),
  });
}

export function useDeleteAutonomyService(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (serviceId: string) => {
      if (!userId) throw new Error('User not authenticated');
      const { error } = await (supabase as any).rpc('delete_autonomy_service', {
        p_service_id: serviceId,
        p_user_id: userId,
      });
      if (error) throw error;
      return serviceId;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['autonomy-services', serviceAreaId] }),
  });
}


export function useAttachProcedureToService(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      serviceId,
      procedureId,
      purpose,
      isPrimary,
    }: {
      serviceId: string;
      procedureId: string;
      purpose?: string;
      isPrimary?: boolean;
    }) => {
      if (!userId) throw new Error('User not authenticated');
      const { error } = await (supabase as any).rpc('attach_procedure_to_autonomy_service', {
        p_service_id: serviceId,
        p_procedure_id: procedureId,
        p_purpose: purpose ?? '',
        p_is_primary: isPrimary ?? false,
        p_user_id: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['autonomy-services', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
    },
  });
}
