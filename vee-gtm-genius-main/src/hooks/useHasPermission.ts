import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type { TeamRole, WorkspaceRole } from '@/hooks/useBootstrapWorkspace';

/**
 * RBAC Phase A — synchronous permission check backed by the seed snapshot
 * taken at bootstrap.
 *
 * Usage:
 *   const canInvite = useHasPermission('workspace:admin:manage');
 *   const canSync   = useHasPermission('app:connection:sync', { teamId });
 *
 * The check evaluates two layers:
 *   1. Workspace scope — does the user's `workspace_role` have the
 *      permission via `role_permissions`?
 *   2. Team scope — does the user's role in the given team have it via
 *      the team-scoped `role_permissions` rows?
 *
 * Returns `false` until bootstrap completes (safer default than `true`).
 *
 * IMPORTANT: this is a client-side UX helper only. Every permission-
 * sensitive action MUST also be enforced server-side (the canonical check
 * is the `public.has_permission(user, key, org, team?)` RPC). Do not trust
 * this hook as a security boundary.
 */
export function useHasPermission(
  permissionKey: string,
  opts?: { teamId?: string },
): boolean {
  const { workspaceRole, teamRoles, rolePermissions, workspaceResolved } = useAppBootstrap();

  // The permission snapshot is a client-side UX helper. If it could not be
  // loaded (RLS/grants, offline, pre-migration workspace) every gate would
  // otherwise read as denied — including for owners. Fail open in that case
  // and rely on the canonical server-side check.
  if (Object.keys(rolePermissions).length === 0) return true;

  // Bootstrap hasn't finished yet → default to denying. Prevents a
  // flashed "allow" state that later flips to deny when bootstrap lands.
  if (!workspaceResolved) return false;

  // Workspace-scope check.
  if (workspaceRole) {
    const wsKey = `${workspaceRole as WorkspaceRole}:workspace`;
    if (rolePermissions[wsKey]?.has(permissionKey)) return true;
  }

  // Team-scope check (if a team was supplied).
  if (opts?.teamId) {
    const tr = teamRoles.find((t) => t.team_id === opts.teamId);
    if (tr) {
      const teamKey = `${tr.role as TeamRole}:team`;
      if (rolePermissions[teamKey]?.has(permissionKey)) return true;
    }
  }

  return false;
}
