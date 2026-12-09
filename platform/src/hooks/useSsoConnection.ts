import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * RBAC Phase J — SSO / SCIM admin hooks.
 *
 * - `useSsoConnection` returns the single active connection row for an
 *   org (there's a unique partial index enforcing one active per org).
 * - `useUpsertSsoConnection` mints a SCIM bearer on first create and
 *   returns the raw token ONCE in the response.
 * - `useRotateScimToken` reissues the bearer (old one invalidated).
 */

export type SsoProtocol = 'saml' | 'oidc';

export interface SsoConnection {
  id: string;
  protocol: SsoProtocol;
  label: string;
  issuer: string | null;
  acs_url: string | null;
  metadata_url: string | null;
  clerk_connection_id: string | null;
  scim_token_prefix: string | null;
  has_scim_token: boolean;
  enforce_sso: boolean;
  created_at: string;
  updated_at: string;
  disabled_at: string | null;
}

export interface ScimGroup {
  id: string;
  external_id: string;
  display_name: string;
  member_count: number;
  updated_at: string;
}

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'guest';
export type TeamRole      = 'owner' | 'admin' | 'member' | 'guest';

export interface ScimGroupRoleMapping {
  id: string;
  scim_group_id: string;
  scim_group_name: string;
  workspace_role: WorkspaceRole | null;
  team_id: string | null;
  team_role: TeamRole | null;
  created_at: string;
}

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('manage-sso', { body });
  if (error) throw error;
  if (data && typeof data === 'object' && 'error' in data) {
    throw new Error(String((data as { error: unknown }).error));
  }
  return data as T;
}

export function useSsoConnection(organization_id: string | null | undefined) {
  const { user } = useAuth();
  return useQuery<SsoConnection | null>({
    queryKey: ['sso-connection', organization_id],
    queryFn: async () => {
      if (!organization_id) return null;
      const { connection } = await invoke<{ connection: SsoConnection | null }>({
        action: 'get', organization_id, user_id: user?.id,
      });
      return connection;
    },
    enabled: !!organization_id && !!user?.id,
    staleTime: 60_000,
  });
}

export function useUpsertSsoConnection(organization_id: string | null | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation<
    { id: string; raw_scim_token: string | null },
    Error,
    {
      id?: string | null;
      label?: string;
      protocol?: SsoProtocol;
      issuer?: string;
      acs_url?: string;
      metadata_url?: string;
      clerk_connection_id?: string;
      enforce_sso?: boolean;
    }
  >({
    mutationFn: async (args) => {
      if (!organization_id) throw new Error('Missing organization_id');
      return await invoke({ action: 'upsert', organization_id, ...args, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sso-connection', organization_id] });
    },
  });
}

export function useRotateScimToken(organization_id: string | null | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation<{ raw_scim_token: string }, Error, { id: string; enforce_sso?: boolean }>({
    mutationFn: async ({ id, enforce_sso }) => {
      if (!organization_id) throw new Error('Missing organization_id');
      return await invoke({ action: 'rotateScimToken', organization_id, id, enforce_sso, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sso-connection', organization_id] });
    },
  });
}

export function useScimGroups(organization_id: string | null | undefined) {
  const { user } = useAuth();
  return useQuery<ScimGroup[]>({
    queryKey: ['scim-groups', organization_id],
    queryFn: async () => {
      if (!organization_id) return [];
      const { groups } = await invoke<{ groups: ScimGroup[] }>({
        action: 'listScimGroups', organization_id, user_id: user?.id,
      });
      return groups ?? [];
    },
    enabled: !!organization_id && !!user?.id,
    staleTime: 60_000,
  });
}

export function useScimGroupMappings(organization_id: string | null | undefined) {
  const { user } = useAuth();
  return useQuery<ScimGroupRoleMapping[]>({
    queryKey: ['scim-mappings', organization_id],
    queryFn: async () => {
      if (!organization_id) return [];
      const { mappings } = await invoke<{ mappings: ScimGroupRoleMapping[] }>({
        action: 'listMappings', organization_id, user_id: user?.id,
      });
      return mappings ?? [];
    },
    enabled: !!organization_id && !!user?.id,
    staleTime: 60_000,
  });
}

export function useUpsertScimMapping(organization_id: string | null | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation<
    { id: string },
    Error,
    {
      scim_group_id: string;
      workspace_role?: WorkspaceRole | null;
      team_id?: string | null;
      team_role?: TeamRole | null;
    }
  >({
    mutationFn: async (args) => {
      if (!organization_id) throw new Error('Missing organization_id');
      return await invoke({ action: 'upsertMapping', organization_id, ...args, user_id: user?.id });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['scim-mappings', organization_id] });
    },
  });
}

export function useDeleteScimMapping(organization_id: string | null | undefined) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation<{ deleted: boolean }, Error, { id: string }>({
    mutationFn: async ({ id }) => invoke({ action: 'deleteMapping', id, user_id: user?.id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['scim-mappings', organization_id] });
    },
  });
}
