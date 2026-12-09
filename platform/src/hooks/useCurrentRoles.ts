import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type { WorkspaceRole, TeamRoleAssignment } from '@/hooks/useBootstrapWorkspace';

/**
 * RBAC Phase A — compact accessor for the current user's role landscape.
 *
 * Returns:
 *   - `workspaceRole` for the active organization (defaults to `'member'`
 *     when the bootstrap hasn't landed yet — callers should treat that as
 *     the least-privileged fallback).
 *   - `teamRoles[]` for every team the user is a member of inside the
 *     active organization.
 *
 * Both fields are snapshots from bootstrap; call sites that need freshness
 * should re-bootstrap rather than re-querying this hook.
 */
export function useCurrentRoles(): {
  workspaceRole: WorkspaceRole;
  teamRoles: TeamRoleAssignment[];
  /** Helper: is the current user the workspace owner? */
  isWorkspaceOwner: boolean;
  /** Helper: is the current user a workspace admin (owner OR admin)? */
  isWorkspaceAdmin: boolean;
  /** Helper: get the role on a given team, or null if not a member. */
  getTeamRole: (teamId: string) => TeamRoleAssignment['role'] | null;
} {
  const { workspaceRole, teamRoles } = useAppBootstrap();
  const effective: WorkspaceRole = workspaceRole ?? 'member';
  return {
    workspaceRole: effective,
    teamRoles,
    isWorkspaceOwner: effective === 'owner',
    isWorkspaceAdmin: effective === 'owner' || effective === 'admin',
    getTeamRole: (teamId) => teamRoles.find((t) => t.team_id === teamId)?.role ?? null,
  };
}
