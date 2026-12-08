import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * RBAC Phase F — API keys management hooks.
 *
 * The only action that returns a raw token is `create` — the full secret
 * is shown to the user once and never stored client-side. Everything else
 * works off the safe projection from `list_api_keys`.
 */

export type ApiKeyState = 'active' | 'expired' | 'revoked';
export type ApiKeyScope = 'api:read' | 'api:write';

export interface ApiKey {
  id: string;
  label: string;
  prefix: string;
  scopes: ApiKeyScope[];
  created_by: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  last_used_ip: string | null;
  revoked_at: string | null;
  state: ApiKeyState;
}

export interface NewApiKey {
  id: string;
  prefix: string;
  raw_token: string;          // shown ONCE
  label: string;
  scopes: ApiKeyScope[];
  expires_at: string | null;
}

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('manage-api-keys', { body });
  if (error) throw error;
  if (data && typeof data === 'object' && 'error' in data) {
    throw new Error(String((data as { error: unknown }).error));
  }
  return data as T;
}

export function useApiKeys(organization_id: string | undefined) {
  const { user } = useAuth();
  return useQuery<ApiKey[]>({
    queryKey: ['api-keys', organization_id],
    queryFn: async () => {
      if (!organization_id) return [];
      const { keys } = await invoke<{ keys: ApiKey[] }>({
        action: 'list',
        organization_id,
        user_id: user?.id,
      });
      return keys ?? [];
    },
    enabled: !!organization_id && !!user?.id,
    staleTime: 30_000,
  });
}

export function useCreateApiKey(organization_id: string | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation<
    NewApiKey,
    Error,
    { label: string; scopes: ApiKeyScope[]; expires_at?: string | null }
  >({
    mutationFn: async ({ label, scopes, expires_at }) => {
      if (!organization_id) throw new Error('Missing organization_id');
      return await invoke<NewApiKey>({
        action: 'create',
        organization_id,
        label,
        scopes,
        expires_at: expires_at ?? null,
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api-keys', organization_id] });
    },
  });
}

export function useRevokeApiKey(organization_id: string | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation<{ revoked: boolean }, Error, { id: string }>({
    mutationFn: async ({ id }) => invoke<{ revoked: boolean }>({ action: 'revoke', id, user_id: user?.id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api-keys', organization_id] });
    },
  });
}
