import { useMemo, useState, useEffect } from 'react';
import SEO from '@/components/SEO';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import {
  useTeamMembers,
  useInviteTeamMember,
  useSetTeamRole,
  useRemoveTeamMember,
  useCreateTeam,
  useRenameTeam,
  useDeleteTeam,
  type TeamMember,
} from '@/hooks/useTeamMembers';
import { useHasPermission } from '@/hooks/useHasPermission';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Tabs, TabsList, TabsTrigger,
} from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { MoreHorizontal, Trash2, Users, Plus, Pencil } from "@/components/icons/ds";
import { UserPlus, ShieldCheck } from "lucide-react";
import type { TeamRole } from '@/hooks/useBootstrapWorkspace';

/**
 * RBAC Phase D — Teams settings page.
 *
 * Lets Team Owners (and Workspace Admins) manage membership on any team
 * they have `team:members:manage` on. Everything here is team-scoped:
 * role changes and removals affect a single team, not the workspace.
 *
 * The list of teams comes from the Phase A bootstrap `teamRoles` snapshot
 * — no extra RPC. A workspace admin implicitly has permission on every
 * team (has_permission walks workspace scope first on the server side).
 */

// Owner gets the canonical glassmorphic surface (DS §8.7); others keep
// their pastel tonals so the table still reads at a glance.
const TEAM_ROLE_BADGE: Record<TeamRole, string> = {
  owner:  'ds-liquid-glass text-[#594CE8]',
  admin:  'bg-[#ECF5FF] text-[#0D4BA8] hover:bg-[#ECF5FF]',
  member: 'bg-[#F5F3FF] text-[#46446C] hover:bg-[#F5F3FF]',
  guest:  'bg-[#F5F3FF] text-[#594CE8] hover:bg-[#F5F3FF]',
};

const TEAM_ROLE_LABEL: Record<TeamRole, string> = {
  owner:  'Owner',
  admin:  'Admin',
  member: 'Member',
  guest:  'Guest',
};

function initials(name: string | null, email: string | null) {
  const src = (name ?? email ?? '?').trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export default function Teams() {
  // Header inlined via SettingsPageHeader per Settings UI Standardisation PRD §1.

  const { teamRoles, workspaceRole, workspace } = useAppBootstrap();
  const currentUserId = (window as any)?.Clerk?.user?.id as string | undefined;
  const { toast } = useToast();
  const canManageTeams = useHasPermission('settings:team:manage')
    || workspaceRole === 'owner' || workspaceRole === 'admin';

  const teams = useMemo(() => teamRoles ?? [], [teamRoles]);
  const [activeTeamId, setActiveTeamId] = useState<string | null>(null);

  // Seed activeTeamId once teams resolve.
  useEffect(() => {
    if (activeTeamId === null && teams.length > 0) {
      setActiveTeamId(teams[0].team_id);
    }
  }, [teams, activeTeamId]);

  const activeTeam = teams.find((t) => t.team_id === activeTeamId) ?? null;

  const { data: members = [], isLoading, error } = useTeamMembers(activeTeamId);
  const invite = useInviteTeamMember();
  const setRole = useSetTeamRole();
  const remove = useRemoveTeamMember();
  const createTeam = useCreateTeam();
  const renameTeam = useRenameTeam();
  const deleteTeam = useDeleteTeam();

  // Server-side is the canonical check; this is UX gating. Workspace
  // admins/owners implicitly satisfy team permissions on the server via
  // has_permission's workspace-scope walk — mirror that here.
  const teamScopeManage = useHasPermission('team:members:manage', { teamId: activeTeamId ?? undefined });
  const teamScopeInvite = useHasPermission('team:members:invite', { teamId: activeTeamId ?? undefined });
  const canManage = teamScopeManage || workspaceRole === 'owner' || workspaceRole === 'admin';
  const canInvite = teamScopeInvite || workspaceRole === 'owner' || workspaceRole === 'admin';

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamRole>('member');
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null);

  // Team CRUD state
  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [createTeamName, setCreateTeamName] = useState('');
  const [renameTeamOpen, setRenameTeamOpen] = useState(false);
  const [renameTeamValue, setRenameTeamValue] = useState('');
  const [deleteTeamOpen, setDeleteTeamOpen] = useState(false);

  const handleCreateTeam = async () => {
    if (!workspace?.organization_id || !createTeamName.trim()) return;
    try {
      const res = await createTeam.mutateAsync({
        organization_id: workspace.organization_id,
        name: createTeamName.trim(),
      });
      toast({
        title: 'Team created',
        description: `"${res.name}" is ready. You were added as the team owner.`,
      });
      setCreateTeamOpen(false);
      setCreateTeamName('');
      setActiveTeamId(res.team_id);
    } catch (err: any) {
      toast({ title: 'Create failed', description: err.message, variant: 'destructive' });
    }
  };

  const handleRenameTeam = async () => {
    if (!activeTeamId || !renameTeamValue.trim()) return;
    try {
      await renameTeam.mutateAsync({ team_id: activeTeamId, name: renameTeamValue.trim() });
      toast({ title: 'Team renamed', description: `Now called "${renameTeamValue.trim()}".` });
      setRenameTeamOpen(false);
      setRenameTeamValue('');
    } catch (err: any) {
      toast({ title: 'Rename failed', description: err.message, variant: 'destructive' });
    }
  };

  const handleDeleteTeam = async () => {
    if (!activeTeamId) return;
    try {
      await deleteTeam.mutateAsync({ team_id: activeTeamId });
      toast({
        title: 'Team deleted',
        description: `"${activeTeam?.team_name ?? 'Team'}" was removed from this workspace.`,
      });
      setDeleteTeamOpen(false);
      setActiveTeamId(null);
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err.message, variant: 'destructive' });
    }
  };

  const handleInvite = async () => {
    if (!activeTeamId) return;
    try {
      const res = await invite.mutateAsync({
        team_id: activeTeamId,
        email: inviteEmail,
        team_role: inviteRole,
      });
      toast({
        title: res.pending ? 'Invite logged' : 'Member added',
        description:
          res.message ??
          (res.pending
            ? 'They will be added when they sign up.'
            : `${inviteEmail} is now a ${inviteRole} of ${activeTeam?.team_name ?? 'this team'}.`),
      });
      setInviteOpen(false);
      setInviteEmail('');
      setInviteRole('member');
    } catch (err: any) {
      toast({ title: 'Invite failed', description: err.message, variant: 'destructive' });
    }
  };

  const handleSetRole = async (m: TeamMember, role: TeamRole) => {
    if (!activeTeamId || m.role === role) return;
    try {
      await setRole.mutateAsync({ team_id: activeTeamId, target_user_id: m.user_id, role });
      toast({
        title: 'Role updated',
        description: `${m.display_name ?? m.email ?? m.user_id} is now ${role}.`,
      });
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' });
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget || !activeTeamId) return;
    try {
      await remove.mutateAsync({ team_id: activeTeamId, target_user_id: removeTarget.user_id });
      toast({
        title: 'Member removed',
        description: `${removeTarget.display_name ?? removeTarget.email ?? removeTarget.user_id} was removed from ${activeTeam?.team_name ?? 'the team'}.`,
      });
      setRemoveTarget(null);
    } catch (err: any) {
      toast({ title: 'Removal failed', description: err.message, variant: 'destructive' });
    }
  };

  if (teams.length === 0) {
    return (
      <div className="space-y-6">
        <SEO title="Teams" description="Manage members and roles within each of your teams." />
        <SettingsPageHeader
          title="Teams"
          subtitle="Manage members and roles within each of your teams."
        />
        <div className="flex flex-col items-center gap-3 rounded-ds-8 border border-dashed bg-card py-16 text-center">
          <Users className="h-10 w-10 text-muted-foreground" />
          <div className="text-sm font-medium">You don't belong to any teams yet</div>
          <p className="max-w-sm text-xs text-muted-foreground">
            {canManageTeams
              ? 'Create your first team to start organising members, portfolios, and products.'
              : 'A Workspace Admin can add you to a team from the Members page.'}
          </p>
          {canManageTeams ? (
            <Button className="mt-2" onClick={() => setCreateTeamOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create team
            </Button>
          ) : null}
        </div>

        {/* Create Team dialog (available from empty state too) */}
        <Dialog open={createTeamOpen} onOpenChange={setCreateTeamOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a new team</DialogTitle>
              <DialogDescription>
                Teams group members, portfolios, and products. You'll be added as the team owner.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2 py-2">
              <Label htmlFor="create-team-name">Team name</Label>
              <Input
                id="create-team-name"
                placeholder="e.g. Growth, EMEA, Platform"
                value={createTeamName}
                onChange={(e) => setCreateTeamName(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setCreateTeamOpen(false)}>Cancel</Button>
              <Button
                onClick={handleCreateTeam}
                disabled={createTeam.isPending || !createTeamName.trim()}
              >
                {createTeam.isPending ? 'Creating…' : 'Create team'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SEO title="Teams" description="Manage members and roles within each of your teams." />

      <SettingsPageHeader
        title="Teams"
        subtitle="Manage members and roles within each of your teams."
      />

      {/* Team switcher */}
      {teams.length > 1 ? (
        <Tabs
          value={activeTeamId ?? teams[0].team_id}
          onValueChange={setActiveTeamId}
        >
          <TabsList>
            {teams.map((t) => (
              <TabsTrigger key={t.team_id} value={t.team_id}>
                {t.team_name}
                <Badge
                  variant="secondary"
                  className={`ml-2 text-[10px] ${TEAM_ROLE_BADGE[t.role]}`}
                >
                  {TEAM_ROLE_LABEL[t.role]}
                </Badge>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : null}

      <div className="flex items-start justify-between">
        <div>
          <div className="text-base font-semibold">{activeTeam?.team_name ?? 'Team'}</div>
          <div className="text-sm text-muted-foreground">
            {members.length} member{members.length === 1 ? '' : 's'}
            {activeTeam ? ` · You are ${TEAM_ROLE_LABEL[activeTeam.role]}` : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canManageTeams ? (
            <>
              <Button variant="outline" onClick={() => setCreateTeamOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                New team
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setRenameTeamValue(activeTeam?.team_name ?? '');
                  setRenameTeamOpen(true);
                }}
                disabled={!activeTeam}
                aria-label="Rename team"
              >
                <Pencil className="mr-2 h-4 w-4" />
                Rename
              </Button>
              {/* Delete moved below the table — see footer row. Keeping it
                  next to Rename was a repeat footgun: users aiming for
                  Rename occasionally clicked Delete and had to cancel the
                  confirmation dialog. Separating physically + vertically
                  eliminates that adjacency error. */}
            </>
          ) : null}
          <PermissionGate
            perm="team:members:invite"
            teamId={activeTeamId ?? undefined}
            deniedLabel="Only Team Owners, Team Admins, and Workspace Admins can invite to this team."
          >
            <Button onClick={() => setInviteOpen(true)} disabled={!canInvite}>
              <UserPlus className="mr-2 h-4 w-4" />
              Invite to team
            </Button>
          </PermissionGate>
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {(error as Error).message}
        </div>
      ) : null}

      <div className="rounded-ds-8 border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Member</TableHead>
              <TableHead>Team role</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                  Loading members…
                </TableCell>
              </TableRow>
            ) : members.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                  No members in this team yet.
                </TableCell>
              </TableRow>
            ) : (
              members.map((m) => {
                const isSelf = m.user_id === currentUserId;
                return (
                  <TableRow key={m.user_id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          {m.avatar_url ? <AvatarImage src={m.avatar_url} alt={m.display_name ?? ''} /> : null}
                          <AvatarFallback className="text-xs">
                            {initials(m.display_name, m.email)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium">
                            {m.display_name ?? m.email ?? m.user_id}
                            {isSelf ? <span className="ml-2 text-xs text-muted-foreground">(you)</span> : null}
                          </span>
                          {m.email && m.display_name ? (
                            <span className="text-xs text-muted-foreground">{m.email}</span>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={TEAM_ROLE_BADGE[m.role]}>
                        {TEAM_ROLE_LABEL[m.role]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-muted-foreground">
                        {new Date(m.joined_at).toLocaleDateString()}
                      </span>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            disabled={!canManage}
                            aria-label="Team member actions"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <div className="px-2 py-1.5 text-xs font-semibold uppercase text-muted-foreground">
                            <ShieldCheck className="mr-1 inline h-3 w-3" />
                            Set team role
                          </div>
                          {(['owner', 'admin', 'member', 'guest'] as TeamRole[]).map((r) => (
                            <DropdownMenuItem
                              key={r}
                              disabled={m.role === r}
                              onClick={() => handleSetRole(m, r)}
                            >
                              <span className="capitalize">{r}</span>
                              {m.role === r ? (
                                <span className="ml-auto text-xs text-muted-foreground">current</span>
                              ) : null}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setRemoveTarget(m)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Remove from team
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Danger-zone footer — mirrors the My Agents Delete placement.
          Outline glass button; at rest the destructive intent reads via
          `text-destructive`. On hover we intentionally flip to the
          shared purple-glass + white-text state (see button outline
          variant) — destructive confirmation happens in the AlertDialog
          one click later, so the hover doesn't need to scream "danger".
          Disabled on the last remaining team to preserve the "at least
          one team per workspace" invariant. */}
      {canManageTeams ? (
        <div className="flex justify-end pt-2">
          <Button
            variant="outline"
            className="text-corp-violet-dark3"
            onClick={() => setDeleteTeamOpen(true)}
            disabled={!activeTeam || teams.length <= 1}
            aria-label="Delete team"
            title={teams.length <= 1 ? 'You cannot delete the last team in a workspace.' : undefined}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete team
          </Button>
        </div>
      ) : null}

      {/* Invite dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite to {activeTeam?.team_name ?? 'team'}</DialogTitle>
            <DialogDescription>
              We'll add them to this team immediately if they already have a workspace account.
              If not, we'll log the invite and add them when they sign up.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="team-invite-email">Email</Label>
              <Input
                id="team-invite-email"
                type="email"
                placeholder="teammate@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="team-invite-role">Team role</Label>
              <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as TeamRole)}>
                <SelectTrigger id="team-invite-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">Owner — full team admin</SelectItem>
                  <SelectItem value="admin">Admin — manage members (not team settings)</SelectItem>
                  <SelectItem value="member">Member — standard team member</SelectItem>
                  <SelectItem value="guest">Guest — limited access</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button onClick={handleInvite} disabled={invite.isPending || !inviteEmail.includes('@')}>
              {invite.isPending ? 'Inviting…' : 'Send invite'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Team dialog */}
      <Dialog open={createTeamOpen} onOpenChange={setCreateTeamOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new team</DialogTitle>
            <DialogDescription>
              Teams group members, portfolios, and products. You'll be added as the team owner.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="create-team-name">Team name</Label>
            <Input
              id="create-team-name"
              placeholder="e.g. Growth, EMEA, Platform"
              value={createTeamName}
              onChange={(e) => setCreateTeamName(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCreateTeamOpen(false)}>Cancel</Button>
            <Button
              onClick={handleCreateTeam}
              disabled={createTeam.isPending || !createTeamName.trim()}
            >
              {createTeam.isPending ? 'Creating…' : 'Create team'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename Team dialog */}
      <Dialog open={renameTeamOpen} onOpenChange={setRenameTeamOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename team</DialogTitle>
            <DialogDescription>
              Change the display name for <span className="font-medium">{activeTeam?.team_name}</span>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="rename-team-name">New name</Label>
            <Input
              id="rename-team-name"
              value={renameTeamValue}
              onChange={(e) => setRenameTeamValue(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRenameTeamOpen(false)}>Cancel</Button>
            <Button
              onClick={handleRenameTeam}
              disabled={
                renameTeam.isPending ||
                !renameTeamValue.trim() ||
                renameTeamValue.trim() === activeTeam?.team_name
              }
            >
              {renameTeam.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Team confirmation */}
      <AlertDialog open={deleteTeamOpen} onOpenChange={setDeleteTeamOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this team?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium">{activeTeam?.team_name}</span> will be permanently removed.
              All team memberships for this team are dropped. Portfolios and products owned by this
              team may lose their anchor — reassign them first if you want them preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteTeam}
              className="bg-destructive hover:bg-destructive/90"
              disabled={deleteTeam.isPending}
            >
              {deleteTeam.isPending ? 'Deleting…' : 'Delete team'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove confirmation */}
      <AlertDialog open={!!removeTarget} onOpenChange={(open) => { if (!open) setRemoveTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from team?</AlertDialogTitle>
            <AlertDialogDescription>
              {removeTarget?.display_name ?? removeTarget?.email ?? removeTarget?.user_id} will
              be removed from <span className="font-medium">{activeTeam?.team_name}</span>. They'll
              keep their workspace access unless this was their only team — in which case their
              owned assets roll up to the workspace owner (Phase G).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRemove} className="bg-destructive hover:bg-destructive/90">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
