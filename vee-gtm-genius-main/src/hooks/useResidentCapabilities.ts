import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface ResidentCapability {
  procedureKey: string;
  label: string;
  description: string | null;
  iconKey: string | null;
  featured: boolean;
  sortOrder: number;
  supportedChannels: string[];
  intentExamples: string[];
  contractId: string;
  contractVersion: number;
}

export interface ResidentCapabilityScope {
  preview?: boolean;
  serviceId?: string | null;
  releaseId?: string | null;
  procedureId?: string | null;
}

type ProcedureRow = {
  procedure_key: string;
  resident_label: string | null;
  resident_description: string | null;
  icon_key: string | null;
  featured: boolean;
  sort_order: number;
  supported_channels: string[] | null;
  intent_examples: string[] | null;
  contract_id: string;
  contract_version: number;
  star_definition: { name: string; description: string | null } | null;
};

function normalise(row: ProcedureRow): ResidentCapability {
  return {
    procedureKey: row.procedure_key,
    label: row.resident_label?.trim() || row.star_definition?.name || row.procedure_key,
    description: row.resident_description?.trim() || row.star_definition?.description || null,
    iconKey: row.icon_key,
    featured: row.featured,
    sortOrder: row.sort_order,
    supportedChannels: row.supported_channels ?? ['web'],
    intentExamples: row.intent_examples ?? [],
    contractId: row.contract_id,
    contractVersion: row.contract_version,
  };
}

export function useResidentCapabilities(
  serviceAreaId: string | undefined,
  channel = 'web',
  scope: ResidentCapabilityScope = {},
) {
  const { userId } = useAuth();
  const previewScoped = scope.preview === true && Boolean(scope.serviceId && scope.releaseId);

  return useQuery({
    queryKey: [
      'resident-capabilities',
      serviceAreaId,
      channel,
      previewScoped ? 'preview' : 'live',
      scope.serviceId ?? null,
      scope.releaseId ?? null,
      scope.procedureId ?? null,
    ],
    enabled: !!userId && !!serviceAreaId,
    staleTime: previewScoped ? Infinity : 60_000,
    queryFn: async (): Promise<ResidentCapability[]> => {
      if (!userId || !serviceAreaId) return [];
      await ensureRLSContext(userId);

      const request = previewScoped
        ? (supabase as any).rpc('list_preview_resident_capabilities', {
            p_service_area_id: serviceAreaId,
            p_service_id: scope.serviceId,
            p_release_id: scope.releaseId,
            p_procedure_id: scope.procedureId || null,
            p_channel: channel,
            p_user_id: userId,
          })
        : (supabase as any).rpc('list_runnable_resident_capabilities', {
            p_service_area_id: serviceAreaId,
            p_channel: channel,
            p_user_id: userId,
          });

      const { data, error } = await request;
      if (error) throw error;
      return ((data ?? []) as ProcedureRow[]).map(normalise);
    },
  });
}
