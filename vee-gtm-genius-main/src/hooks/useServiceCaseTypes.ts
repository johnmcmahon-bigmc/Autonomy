import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import type { PublishedCaseProperty } from '@/lib/autonomyCaseNode';

export interface PublishedServiceCaseType {
  case_type_id: string;
  case_type_key: string;
  name: string;
  description: string;
  case_type_version_id: string;
  version: number;
  schema: { properties?: PublishedCaseProperty[] };
  status_model: {
    initialStatus?: string;
    statuses?: Array<{ key: string; label: string; category?: string; closed?: boolean }>;
  };
  schema_hash: string | null;
}

function rpcError(error: any) {
  const message = [error?.message, error?.details, error?.hint]
    .filter((value) => typeof value === 'string' && value.trim())
    .join(' · ');
  return new Error(message || 'Published case types could not be loaded.');
}

/**
 * Always pulls the compact case-type catalogue for the current procedure's
 * service area. The database performs the service-area filter before returning
 * schemas, so Housing never downloads case types belonging to another service.
 */
export function usePublishedServiceCaseTypes(
  serviceAreaId: string | undefined,
  enabled = true,
) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['published-service-case-types', serviceAreaId, userId],
    enabled: Boolean(enabled && serviceAreaId && userId),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<PublishedServiceCaseType[]> => {
      if (!serviceAreaId || !userId) return [];
      const { data, error } = await (supabase as any).rpc('list_published_case_types_for_service', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (error) throw rpcError(error);
      return (data ?? []) as PublishedServiceCaseType[];
    },
  });
}
