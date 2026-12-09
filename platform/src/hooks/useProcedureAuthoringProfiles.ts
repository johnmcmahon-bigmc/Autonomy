import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type {
  CreateProcedureInput,
  ProcedureAuthoringProfile,
  UpdateProcedureAuthoringInput,
} from '@/lib/procedureAuthoring';
import type { ServiceAreaProcedureRow } from '@/hooks/useServiceAreaProcedures';

export function useProcedureAuthoringProfiles(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['procedure-authoring-profiles', serviceAreaId],
    queryFn: async (): Promise<ProcedureAuthoringProfile[]> => {
      if (!userId || !serviceAreaId) return [];
      await ensureRLSContext(userId);
      const { data, error } = await (supabase as any).rpc('list_procedure_authoring_profiles', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (error) throw error;
      return (data ?? []) as ProcedureAuthoringProfile[];
    },
    enabled: Boolean(userId && serviceAreaId),
  });
}

export function useCreateConfiguredProcedure(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateProcedureInput): Promise<ServiceAreaProcedureRow> => {
      if (!userId) throw new Error('User not authenticated');
      if (!serviceAreaId) throw new Error('No Service Area selected');
      if (!workspace?.organization_id) throw new Error('Organisation context is not available');
      await ensureRLSContext(userId);

      const { data, error } = await (supabase as any).rpc('create_configured_service_area_procedure', {
        p_service_area_id: serviceAreaId,
        p_organization_id: workspace.organization_id,
        p_name: input.name.trim(),
        p_intent: input.intent.trim(),
        p_user_id: userId,
        p_relationship: input.relationship,
        p_service_id: input.relationship === 'service_linked' ? input.serviceId : null,
        p_trigger_type: input.triggerType,
        p_trigger_config: input.triggerConfig,
      });
      if (error) {
        const message = error.message?.trim();
        throw new Error(message || 'Could not create the Procedure.');
      }
      return data as ServiceAreaProcedureRow;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['procedure-authoring-profiles', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedure-counts'] });
      queryClient.invalidateQueries({ queryKey: ['autonomy-services', serviceAreaId] });
    },
  });
}

export function useUpdateProcedureAuthoringProfile(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: UpdateProcedureAuthoringInput): Promise<ProcedureAuthoringProfile> => {
      if (!userId) throw new Error('User not authenticated');
      if (!serviceAreaId) throw new Error('No Service Area selected');
      await ensureRLSContext(userId);

      const { data, error } = await (supabase as any).rpc('update_procedure_authoring_profile', {
        p_procedure_id: input.procedureId,
        p_user_id: userId,
        p_relationship: input.relationship,
        p_service_id: input.relationship === 'service_linked' ? input.serviceId : null,
        p_trigger_type: input.triggerType,
        p_trigger_config: input.triggerConfig,
      });
      if (error) {
        const message = error.message?.trim();
        throw new Error(message || 'Could not update the Procedure setup.');
      }
      return data as ProcedureAuthoringProfile;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['procedure-authoring-profiles', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['autonomy-services', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedure-counts'] });
    },
  });
}
