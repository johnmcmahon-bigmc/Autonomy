import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type { TeamRole } from '@/hooks/useBootstrapWorkspace';
import { extractEdgeFunctionError } from '@/lib/edgeFunctionError';

/**
 * RBAC Phase D — team-level delegated member management.
 *
 * Wraps the `manage-team-members` edge function. The function enforces
 * `team:members:manage` / `team:members:invite` server-side via
 * `has_permission(..., p_team_id)`. Workspace admins also satisfy the
 * check because has_permission walks the workspace scope first.
 *
 * The client-side `PermissionGate` / `useHasPermission(key, { teamId })`
 * helpers in the Teams page are UX only — the server is the authority.
 */

export interface TeamMember {
  user_id: string;
  role: TeamRole;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  joined_at: string;
}

async function invokeTeamMembers<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('manage-team-members', {
    body,
  });
  if (error) throw await extractEdgeFunctionError(error, data);
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as T;
}

export function useTeamMembers(team_id: string | null) {
  const { user } = useAuth();
  return useQuery<TeamMember[]>({
    queryKey: ['team-members', team_id],
    queryFn: async () => {
      if (!team_id) return [];
      const res = await invokeTeamMembers<{ members: TeamMember[] }>({
        action: 'list',
        team_id,
        user_id: user?.id,
      });
      return res.members ?? [];
    },
    enabled: !!team_id && !!user?.id,
    staleTime: 30 * 1000,
  });
}

export function useInviteTeamMember() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (args: { team_id: string; email: string; team_role: TeamRole }) => {
      return invokeTeamMembers<{ added?: boolean; pending?: boolean; message?: string; user_id?: string }>({
        action: 'invite',
        team_id: args.team_id,
        email: args.email,
        team_role: args.team_role,
        user_id: user?.id,
      });
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['team-members', vars.team_id] });
    },
  });
}

export function useSetTeamRole() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (args: { team_id: string; target_user_id: string; role: TeamRole }) => {
      return invokeTeamMembers<{ updated: boolean }>({
        action: 'setTeamRole',
        team_id: args.team_id,
        target_user_id: args.target_user_id,
        role: args.role,
        user_id: user?.id,
      });
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['team-members', vars.team_id] });
    },
  });
}

export function useRemoveTeamMember() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (args: { team_id: string; target_user_id: string }) => {
      return invokeTeamMembers<{ removed: boolean }>({
        action: 'remove',
        team_id: args.team_id,
        target_user_id: args.target_user_id,
        user_id: user?.id,
      });
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['team-members', vars.team_id] });
    },
  });
}

// ── Team lifecycle: create / rename / delete ────────────────────────────
// All three map to SECURITY DEFINER RPCs that enforce
// `settings:team:manage` (workspace Owner/Admin). The edge function
// surfaces 403 on denial.

export function useCreateTeam() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { refreshRoles, mutateTeamRoles } = useAppBootstrap();
  return useMutation({
    mutationFn: async (args: { organization_id: string; name: string }) => {
      return invokeTeamMembers<{ team_id: string; name: string }>({
        action: 'createTeam',
        organization_id: args.organization_id,
        name: args.name,
        user_id: user?.id,
      });
    },
    onSuccess: async (data) => {
      // `teamRoles` lives in AppBootstrapContext state (not React Query),
      // so invalidateQueries alone does not update the Teams page list.
      // Optimistic path: splice the new team into context immediately so
      // the UI switches to it without waiting for a round trip. The
      // server is still canonical — refreshRoles() runs right after and
      // overwrites with whatever get_user_roles returns.
      mutateTeamRoles((prev) => {
        if (prev.some((t) => t.team_id === data.team_id)) return prev;
        return [...prev, { team_id: data.team_id, team_name: data.name, role: 'owner' }];
      });
      await refreshRoles();
      qc.invalidateQueries({ queryKey: ['bootstrap-workspace'] });
      qc.invalidateQueries({ queryKey: ['teams'] });
      qc.invalidateQueries({ queryKey: ['workspace-members'] });
    },
  });
}

export function useRenameTeam() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { refreshRoles, mutateTeamRoles } = useAppBootstrap();
  return useMutation({
    mutationFn: async (args: { team_id: string; name: string }) => {
      return invokeTeamMembers<{ renamed: boolean; team_id: string; name: string }>({
        action: 'renameTeam',
        team_id: args.team_id,
        name: args.name,
        user_id: user?.id,
      });
    },
    onSuccess: async (data) => {
      // Optimistic: patch the new name into the existing assignment so
      // the tab label updates this render, even if refreshRoles is slow.
      mutateTeamRoles((prev) =>
        prev.map((t) => (t.team_id === data.team_id ? { ...t, team_name: data.name } : t)),
      );
      await refreshRoles();
      qc.invalidateQueries({ queryKey: ['bootstrap-workspace'] });
      qc.invalidateQueries({ queryKey: ['teams'] });
      qc.invalidateQueries({ queryKey: ['workspace-members'] });
    },
  });
}

export function useDeleteTeam() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { refreshRoles, mutateTeamRoles } = useAppBootstrap();
  return useMutation({
    mutationFn: async (args: { team_id: string }) => {
      return invokeTeamMembers<{ deleted: boolean; team_id: string }>({
        action: 'deleteTeam',
        team_id: args.team_id,
        user_id: user?.id,
      });
    },
    onSuccess: async (data) => {
      // Optimistic: drop the deleted team from the in-memory list so
      // the tab strip + active-team selector update without a flash.
      mutateTeamRoles((prev) => prev.filter((t) => t.team_id !== data.team_id));
      await refreshRoles();
      qc.invalidateQueries({ queryKey: ['bootstrap-workspace'] });
      qc.invalidateQueries({ queryKey: ['teams'] });
      qc.invalidateQueries({ queryKey: ['workspace-members'] });
    },
  });
}
