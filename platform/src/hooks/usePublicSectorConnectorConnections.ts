import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

export interface PublicSectorConnectorConnectionRow {
  id: string;
  organization_id: string;
  connector_id: string;
  connection_name: string;
  environment: 'test' | 'staging' | 'production';
  status: 'connected' | 'error';
  is_default: boolean;
  last_validated_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Credential-backed connectors that live in `public_sector_connector_connections`
 * (as opposed to the GOV.UK Notify/Pay rows in `public_sector_integrations`).
 * Their card/detail status must come from the organisation's real connection.
 */
export const CONNECTION_TABLE_CONNECTORS = new Set<string>(['mri_housing']);

/**
 * Read through a SECURITY DEFINER RPC rather than the table directly: the
 * `app.current_user_id` GUC can be lost across pooled connections, which made
 * a freshly created connection appear only after a hard refresh.
 */
export function usePublicSectorConnectorConnections() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const organizationId = workspace?.organization_id;

  const query = useQuery({
    queryKey: ['public-sector-connector-connection', organizationId],
    queryFn: async (): Promise<PublicSectorConnectorConnectionRow[]> => {
      if (!userId || !organizationId) return [];
      const { data, error } = await (supabase as any).rpc('list_public_sector_connector_connections', {
        p_organization_id: organizationId,
        p_user_id: userId,
      });
      if (error) throw error;
      return (data ?? []) as PublicSectorConnectorConnectionRow[];
    },
    enabled: Boolean(userId && organizationId),
    staleTime: 15_000,
    placeholderData: (previous) => previous,
  });

  const connectedConnectorIds = useMemo(
    () => new Set((query.data ?? []).filter((row) => row.status === 'connected').map((row) => row.connector_id)),
    [query.data],
  );

  return { ...query, connections: query.data ?? [], connectedConnectorIds };
}

/** Default connection for a single connector id, derived from the org-wide list. */
export function usePublicSectorConnectorConnection(connectorId: string) {
  const { connections, ...rest } = usePublicSectorConnectorConnections();
  const connection = connections.find((row) => row.connector_id === connectorId && row.is_default)
    ?? connections.find((row) => row.connector_id === connectorId)
    ?? null;
  return { ...rest, connections, connection };
}
