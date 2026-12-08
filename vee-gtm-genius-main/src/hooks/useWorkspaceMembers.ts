import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useAuth } from '@/contexts/AuthContext';
import type { WorkspaceRole, TeamRole } from '@/hooks/useBootstrapWorkspace';
import { extractEdgeFunctionError } from '@/lib/edgeFunctionError';

/**
 * RBAC Phase B — members management surface.
 *
 * Wraps the `manage-workspace-members` edge function. The function
 * enforces `workspace:admin:manage` on the server side for every
 * mutation and writes an `audit_logs` row via `log_audit_event`.
 *
 * The client-side `PermissionGate` / `useHasPermission` helpers in the
 * Members page are UX only — they keep the invite/promote/remove
 * controls disabled for non-admins but the server is the authority.
 */

export interface WorkspaceMember {
  user_id: string;
  workspace_role: WorkspaceRole;
  granted_at: string;
  granted_by: string | null;
  suspended: boolean;
  suspended_at: string | null;
  email: string | null;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  last_seen_at: string | null;
  team_roles: Array<{ team_id: string; team_name: string; role: TeamRole }>;
}

async function invokeMembers<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('manage-workspace-members', {
    body,
  });
  if (error) throw await extractEdgeFunctionError(error, data);
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as T;
}

export interface WorkspaceTeamSummary {
  id: string;
  name: string;
}

/** All teams inside the caller's current workspace — used by the
 * Members "Manage teams" dialog so an admin can assign any team, not just
 * the teams they happen to sit in. */
export function useWorkspaceTeams() {
  const { workspace, workspaceResolved } = useAppBootstrap();
  const { user } = useAuth();
  const organization_id = workspace?.organization_id ?? null;

  return useQuery<WorkspaceTeamSummary[]>({
    queryKey: ['workspace-teams', organization_id],
    queryFn: async () => {
      if (!organization_id) return [];
      const res = await invokeMembers<{ teams: WorkspaceTeamSummary[] }>({
        action: 'listTeams',
        organization_id,
        user_id: user?.id,
      });
      return res.teams ?? [];
    },
    enabled: workspaceResolved && !!organization_id && !!user?.id,
    staleTime: 60 * 1000,
  });
}

export function useWorkspaceMembers() {
  const { workspace, workspaceResolved } = useAppBootstrap();
  const { user } = useAuth();
  const organization_id = workspace?.organization_id ?? null;

  return useQuery<WorkspaceMember[]>({
    queryKey: ['workspace-members', organization_id],
    queryFn: async () => {
      if (!organization_id) return [];
      const res = await invokeMembers<{ members: WorkspaceMember[] }>({
        action: 'list',
        organization_id,
        user_id: user?.id,
      });
      return res.members ?? [];
    },
    enabled: workspaceResolved && !!organization_id && !!user?.id,
    staleTime: 30 * 1000,
  });
}

export interface InviteResult {
  email: string;
  status: 'added' | 'invited' | 'error';
  user_id?: string;
  invitation_id?: string;
  message?: string;
}

export function useInviteMember() {
  const qc = useQueryClient();
  const { workspace } = useAppBootstrap();
  const { user } = useAuth();
  const organization_id = workspace?.organization_id ?? null;

  return useMutation({
    mutationFn: async (args: { emails: string[]; workspace_role: WorkspaceRole }) => {
      if (!organization_id) throw new Error('No active workspace');
      return invokeMembers<{ results: InviteResult[] }>({
        action: 'invite',
        organization_id,
        emails: args.emails,
        workspace_role: args.workspace_role,
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace-members', organization_id] });
    },
  });
}

export function useSetWorkspaceRole() {
  const qc = useQueryClient();
  const { workspace } = useAppBootstrap();
  const { user } = useAuth();
  const organization_id = workspace?.organization_id ?? null;

  return useMutation({
    mutationFn: async (args: { target_user_id: string; role: WorkspaceRole }) => {
      if (!organization_id) throw new Error('No active workspace');
      return invokeMembers<{ updated: boolean }>({
        action: 'setWorkspaceRole',
        organization_id,
        target_user_id: args.target_user_id,
        role: args.role,
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace-members', organization_id] });
    },
  });
}

export function useRemoveMember() {
  const qc = useQueryClient();
  const { workspace } = useAppBootstrap();
  const { user } = useAuth();
  const organization_id = workspace?.organization_id ?? null;

  return useMutation({
    mutationFn: async (args: { target_user_id: string }) => {
      if (!organization_id) throw new Error('No active workspace');
      return invokeMembers<{ removed: boolean }>({
        action: 'remove',
        organization_id,
        target_user_id: args.target_user_id,
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace-members', organization_id] });
    },
  });
}

// ── Profile / suspension / teams editors ─────────────────────────────────

export function useUpdateMemberProfile() {
  const qc = useQueryClient();
  const { workspace } = useAppBootstrap();
  const { user } = useAuth();
  const organization_id = workspace?.organization_id ?? null;

  return useMutation({
    mutationFn: async (args: {
      target_user_id: string;
      full_name?: string | null;
      username?: string | null;
      email?: string | null;
    }) => {
      if (!organization_id) throw new Error('No active workspace');
      return invokeMembers<{ updated: boolean; profile: unknown }>({
        action: 'updateProfile',
        organization_id,
        target_user_id: args.target_user_id,
        full_name: args.full_name ?? null,
        username: args.username ?? null,
        email: args.email ?? null,
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace-members', organization_id] });
    },
  });
}

export function useSetMemberSuspended() {
  const qc = useQueryClient();
  const { workspace } = useAppBootstrap();
  const { user } = useAuth();
  const organization_id = workspace?.organization_id ?? null;

  return useMutation({
    mutationFn: async (args: { target_user_id: string; suspended: boolean }) => {
      if (!organization_id) throw new Error('No active workspace');
      return invokeMembers<{ suspended: boolean }>({
        action: 'setSuspended',
        organization_id,
        target_user_id: args.target_user_id,
        suspended: args.suspended,
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workspace-members', organization_id] });
    },
  });
}

export function useSetMemberTeams() {
  const qc = useQueryClient();
  const { workspace } = useAppBootstrap();
  const { user } = useAuth();
  const organization_id = workspace?.organization_id ?? null;

  return useMutation({
    mutationFn: async (args: {
      target_user_id: string;
      team_ids: string[];
      default_role?: WorkspaceRole;
    }) => {
      if (!organization_id) throw new Error('No active workspace');
      return invokeMembers<{ updated: boolean; count: number }>({
        action: 'setMemberTeams',
        organization_id,
        target_user_id: args.target_user_id,
        team_ids: args.team_ids,
        default_role: args.default_role ?? 'member',
        user_id: user?.id,
      });
    },
    onSuccess: () => {
      // Teams live in the bootstrap payload too, so refresh that.
      qc.invalidateQueries({ queryKey: ['workspace-members', organization_id] });
      qc.invalidateQueries({ queryKey: ['bootstrap-workspace'] });
    },
  });
}
