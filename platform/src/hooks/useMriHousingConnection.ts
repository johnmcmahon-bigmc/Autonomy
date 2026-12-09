
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { usePublicSectorConnectorConnection } from '@/hooks/usePublicSectorConnectorConnections';

export interface MriHousingConnectionRow {
  id: string;
  organization_id: string;
  connector_id: 'mri_housing';
  connection_name: string;
  environment: 'test' | 'staging' | 'production';
  status: 'connected' | 'error';
  last_validated_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface MriHousingConnectionInput {
  connectionName: string;
  environment: 'test' | 'staging' | 'production';
  baseUrl: string;
  authKey: string;
  username: string;
  password: string;
}

async function edgeError(error: unknown, data: unknown) {
  if (!error && !(data as { error?: string } | null)?.error) return null;
  const response = (error as { context?: Response } | null)?.context;
  if (response?.clone) {
    try {
      const text = await response.clone().text();
      if (text) {
        try {
          const parsed = JSON.parse(text) as { error?: string };
          if (parsed.error) return new Error(parsed.error);
        } catch {
          return new Error(text);
        }
      }
    } catch { /* use fallback */ }
  }
  return new Error((data as { error?: string } | null)?.error ?? (error instanceof Error ? error.message : String(error)));
}

export function useMriHousingConnection() {
  const { connection, ...rest } = usePublicSectorConnectorConnection('mri_housing');
  return { ...rest, connection: (connection ?? null) as unknown as MriHousingConnectionRow | null };
}

export function useConnectMriHousing() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: MriHousingConnectionInput) => {
      if (!userId || !workspace?.organization_id) throw new Error('Organisation context is not available.');
      const { data, error } = await supabase.functions.invoke('mri-housing-connect', {
        body: {
          organization_id: workspace.organization_id,
          user_id: userId,
          connection_name: input.connectionName,
          environment: input.environment,
          base_url: input.baseUrl,
          auth_key: input.authKey,
          username: input.username,
          password: input.password,
        },
      });
      const failure = await edgeError(error, data);
      if (failure) throw failure;
      return data as { success: true; connection_id: string; validated_at: string };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['public-sector-connector-connection'], refetchType: 'all' }),
  });
}

export function useDisconnectMriHousing() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (connectionId: string) => {
      if (!userId) throw new Error('User not authenticated.');
      await ensureRLSContext(userId);
      const { error } = await supabase
        .from('public_sector_connector_connections' as any)
        .delete()
        .eq('id', connectionId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['public-sector-connector-connection'], refetchType: 'all' }),
  });
}
