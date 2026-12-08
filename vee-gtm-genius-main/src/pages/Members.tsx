import { useEffect, useMemo, useRef, useState } from 'react';
import SEO from '@/components/SEO';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import {
  useWorkspaceMembers,
  useSetWorkspaceRole,
  useRemoveMember,
  useUpdateMemberProfile,
  useSetMemberSuspended,
  useSetMemberTeams,
  useWorkspaceTeams,
  type WorkspaceMember,
} from '@/hooks/useWorkspaceMembers';
import { InviteMemberDialog } from '@/components/members/InviteMemberDialog';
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
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent,
  DropdownMenuSubTrigger, DropdownMenuTrigger,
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
import { useToast } from '@/hooks/use-toast';
import { MoreHorizontal, Trash2, Search, X, Check } from "@/components/icons/ds";
import { UserPlus, ShieldCheck, PauseCircle, PlayCircle } from "lucide-react";
import type { WorkspaceRole } from '@/hooks/useBootstrapWorkspace';

// Owner gets the canonical glassmorphic surface (DS §8.7) so it reads as
// the highest-trust role in the table; the others keep the pastel tonals.
const ROLE_BADGE_TONE: Record<WorkspaceRole, string> = {
  owner: 'ds-liquid-glass text-[#594CE8]',
  admin: 'bg-[#ECF5FF] text-[#0D4BA8] hover:bg-[#ECF5FF]',
  member: 'bg-[#F5F3FF] text-[#46446C] hover:bg-[#F5F3FF]',
  guest: 'bg-[#F5F3FF] text-[#594CE8] hover:bg-[#F5F3FF]',
};

function roleLabel(r: WorkspaceRole): string {
  return r.charAt(0).toUpperCase() + r.slice(1);
}

function initials(name: string | null, email: string | null) {
  const src = (name ?? email ?? '?').trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

function formatJoined(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

function formatLastSeen(iso: string | null | undefined) {
  if (!iso) return '—';
  const d = new Date(iso);
  const diffMs = Date.now() - d.getTime();
  if (Number.isNaN(d.getTime())) return '—';
  // Online if active within the last 2 minutes.
  if (diffMs < 2 * 60 * 1000) return 'Online';
  if (diffMs < 24 * 60 * 60 * 1000) return 'Today';
  if (diffMs < 7 * 24 * 60 * 60 * 1000) return `${Math.floor(diffMs / (24 * 60 * 60 * 1000))}d ago`;
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export default function Members() {
  // Header inlined via SettingsPageHeader per Settings UI Standardisation PRD §1.

  const { data: members = [], isLoading, error } = useWorkspaceMembers();
  const { data: workspaceTeams = [] } = useWorkspaceTeams();
  const setRole = useSetWorkspaceRole();
  const remove = useRemoveMember();
  const updateProfile = useUpdateMemberProfile();
  const setSuspended = useSetMemberSuspended();
  const setMemberTeams = useSetMemberTeams();
  const canManage = useHasPermission('workspace:admin:manage');
  const canManageTeams = useHasPermission('settings:team:manage');
  const { workspace } = useAppBootstrap();
  const currentUserId = (window as any)?.Clerk?.user?.id as string | undefined;
  const { toast } = useToast();

  // Filters + search
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | WorkspaceRole>('all');

  // Dialogs
  const [inviteOpen, setInviteOpen] = useState(false);

  const [removeTarget, setRemoveTarget] = useState<WorkspaceMember | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<WorkspaceMember | null>(null);

  // Single profile-edit dialog, with a field selector so we don't ship
  // three near-identical dialogs for name / username / email.
  const [editTarget, setEditTarget] = useState<WorkspaceMember | null>(null);
  const [editField, setEditField] = useState<'name' | 'username' | 'email'>('name');
  const [editValue, setEditValue] = useState('');

  const [teamsTarget, setTeamsTarget] = useState<WorkspaceMember | null>(null);
  const [teamsValue, setTeamsValue] = useState<string[]>([]);

  // ⌘K shortcut — focuses the inline member search.
  // Mirrors DiscoverTab.tsx: document-level capture listener (bypasses any
  // downstream `stopPropagation` in the header), scrollIntoView before
  // focus, and rAF-defer the focus so Safari doesn't drop it mid-scroll.
  const searchInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        (e as unknown as { stopImmediatePropagation?: () => void }).stopImmediatePropagation?.();
        const el = searchInputRef.current;
        if (!el) return;
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        requestAnimationFrame(() => { el.focus(); el.select(); });
      }
    };
    document.addEventListener('keydown', handler, { capture: true });
    return () => document.removeEventListener('keydown', handler, { capture: true });
  }, []);

  // ── Filtered + grouped ──────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== 'all' && m.workspace_role !== roleFilter) return false;
      if (!q) return true;
      const hay = `${m.full_name ?? ''} ${m.email ?? ''} ${m.username ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [members, search, roleFilter]);

  const active = filtered.filter((m) => !m.suspended);
  const suspended = filtered.filter((m) => m.suspended);

  // ── Handlers ────────────────────────────────────────────────────────────
  const handleSetRole = async (m: WorkspaceMember, role: WorkspaceRole) => {
    if (m.workspace_role === role) return;
    try {
      await setRole.mutateAsync({ target_user_id: m.user_id, role });
      toast({
        title: 'Role updated',
        description: `${m.full_name ?? m.email ?? m.user_id} is now ${roleLabel(role)}.`,
      });
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' });
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;
    try {
      await remove.mutateAsync({ target_user_id: removeTarget.user_id });
      toast({
        title: 'Member removed',
        description: `${removeTarget.full_name ?? removeTarget.email ?? removeTarget.user_id} no longer has access.`,
      });
      setRemoveTarget(null);
    } catch (err: any) {
      toast({ title: 'Removal failed', description: err.message, variant: 'destructive' });
    }
  };

  const openEdit = (m: WorkspaceMember, field: 'name' | 'username' | 'email') => {
    setEditTarget(m);
    setEditField(field);
    setEditValue(
      field === 'name' ? m.full_name ?? '' :
      field === 'username' ? m.username ?? '' :
      m.email ?? '',
    );
  };

  const submitEdit = async () => {
    if (!editTarget) return;
    const value = editValue.trim();
    if (!value) {
      toast({ title: 'Value required', description: 'Please enter a value.', variant: 'destructive' });
      return;
    }
    try {
      await updateProfile.mutateAsync({
        target_user_id: editTarget.user_id,
        full_name: editField === 'name' ? value : null,
        username: editField === 'username' ? value : null,
        email: editField === 'email' ? value : null,
      });
      toast({
        title: 'Profile updated',
        description:
          editField === 'name'     ? `Name changed to ${value}.` :
          editField === 'username' ? `Username changed to ${value}.` :
                                     `Email changed to ${value}.`,
      });
      setEditTarget(null);
      setEditValue('');
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' });
    }
  };

  const confirmSuspend = async () => {
    if (!suspendTarget) return;
    const next = !suspendTarget.suspended;
    try {
      await setSuspended.mutateAsync({ target_user_id: suspendTarget.user_id, suspended: next });
      toast({
        title: next ? 'Member suspended' : 'Member reactivated',
        description: next
          ? `${suspendTarget.full_name ?? suspendTarget.email ?? suspendTarget.user_id} can no longer sign in.`
          : `${suspendTarget.full_name ?? suspendTarget.email ?? suspendTarget.user_id} regained access.`,
      });
      setSuspendTarget(null);
    } catch (err: any) {
      toast({ title: 'Action failed', description: err.message, variant: 'destructive' });
    }
  };

  const openManageTeams = (m: WorkspaceMember) => {
    setTeamsTarget(m);
    setTeamsValue(m.team_roles.map((t) => t.team_id));
  };

  const submitTeams = async () => {
    if (!teamsTarget) return;
    try {
      await setMemberTeams.mutateAsync({
        target_user_id: teamsTarget.user_id,
        team_ids: teamsValue,
      });
      toast({
        title: 'Teams updated',
        description: `${teamsTarget.full_name ?? teamsTarget.email ?? teamsTarget.user_id} now belongs to ${teamsValue.length} team${teamsValue.length === 1 ? '' : 's'}.`,
      });
      setTeamsTarget(null);
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' });
    }
  };

  const toggleTeam = (id: string) => {
    setTeamsValue((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <SEO title="Members" description="Manage team members and user access." />

      <div className="flex items-end justify-between gap-4">
        <SettingsPageHeader
          title="Members"
          subtitle={`${workspace?.organization_name ?? 'Workspace'} · ${members.length} member${members.length === 1 ? '' : 's'}. Invite teammates and manage their access.`}
        />
        <PermissionGate
          perm="workspace:admin:manage"
          deniedLabel="Only Workspace Owners and Admins can invite members."
        >
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Invite member
          </Button>
        </PermissionGate>
      </div>

      {/* Search + role filter — pill search mirrors StarRegistry / Discover
          (same bg-card/45 pill, same ⌘K kbd hint). Role Select is pushed to
          the right edge via ml-auto so it doesn't float next to the search. */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-card/45 hover:bg-card/60 transition-all w-full sm:w-[320px] focus-within:bg-card/60">
          <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent outline-none text-xs text-foreground placeholder:text-muted-foreground min-w-0"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="text-muted-foreground hover:text-foreground shrink-0"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex h-5 items-center gap-0.5 rounded border border-border/50 bg-muted/50 px-1.5 text-xs font-medium text-muted-foreground shrink-0">
              ⌘K
            </kbd>
          )}
        </div>
        <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v as 'all' | WorkspaceRole)}>
          <SelectTrigger className="w-[140px] ml-auto">
            <SelectValue placeholder="All" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="owner">Owner</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="member">Member</SelectItem>
            <SelectItem value="guest">Guest</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {(error as Error).message}
        </div>
      ) : null}

      {/* Table */}
      <div className="rounded-ds-8 border bg-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Teams</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Last seen</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  Loading members…
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  {members.length === 0
                    ? 'No members yet. Invite someone to get started.'
                    : 'No members match your filters.'}
                </TableCell>
              </TableRow>
            ) : (
              <>
                <MemberGroup
                  label="Active"
                  rows={active}
                  workspaceTeams={workspaceTeams}
                  currentUserId={currentUserId}
                  canManage={canManage}
                  canManageTeams={canManageTeams}
                  onSetRole={handleSetRole}
                  onEdit={openEdit}
                  onSuspend={setSuspendTarget}
                  onManageTeams={openManageTeams}
                  onRemove={setRemoveTarget}
                />
                <MemberGroup
                  label="Suspended"
                  rows={suspended}
                  workspaceTeams={workspaceTeams}
                  currentUserId={currentUserId}
                  canManage={canManage}
                  canManageTeams={canManageTeams}
                  onSetRole={handleSetRole}
                  onEdit={openEdit}
                  onSuspend={setSuspendTarget}
                  onManageTeams={openManageTeams}
                  onRemove={setRemoveTarget}
                />
              </>
            )}
          </TableBody>
        </Table>
      </div>

      {/* ── Invite dialog ───────────────────────────────────────────────── */}
      <InviteMemberDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        currentMemberCount={members.length}
      />

      {/* ── Edit profile dialog ─────────────────────────────────────────── */}
      <Dialog open={!!editTarget} onOpenChange={(open) => { if (!open) setEditTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editField === 'name'     ? 'Update name'
                : editField === 'username' ? 'Update username'
                :                            'Update email'}
            </DialogTitle>
            <DialogDescription>
              {editField === 'email'
                ? 'Changing the email means this member will need to sign in with the new address.'
                : editField === 'username'
                ? 'Usernames are unique across the workspace and can be used in @ mentions.'
                : 'Updates how this member\'s display name appears across the app.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="edit-value">
              {editField === 'name' ? 'Full name' : editField === 'username' ? 'Username' : 'Email'}
            </Label>
            <Input
              id="edit-value"
              type={editField === 'email' ? 'email' : 'text'}
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button
              onClick={submitEdit}
              disabled={updateProfile.isPending || !editValue.trim()}
            >
              {updateProfile.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Manage teams dialog ─────────────────────────────────────────── */}
      <Dialog open={!!teamsTarget} onOpenChange={(open) => { if (!open) setTeamsTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage teams</DialogTitle>
            <DialogDescription>
              {teamsTarget?.full_name ?? teamsTarget?.email ?? 'This member'} will have access
              to the teams you select here. New memberships default to Member — change the role
              on each team's page if they need more.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2 space-y-2 max-h-[300px] overflow-y-auto">
            {workspaceTeams.length === 0 ? (
              <p className="text-sm text-muted-foreground">No teams in this workspace yet.</p>
            ) : (
              workspaceTeams.map((t) => {
                const checked = teamsValue.includes(t.id);
                return (
                  <button
                    key={t.id}
                    onClick={() => toggleTeam(t.id)}
                    className={`flex items-center justify-between w-full rounded-md border px-3 py-2 text-sm transition-colors ${
                      checked
                        ? 'border-primary bg-primary/5 text-foreground'
                        : 'border-border bg-background hover:bg-muted/50 text-foreground'
                    }`}
                  >
                    <span>{t.name}</span>
                    {checked ? <Check className="h-4 w-4 text-primary" /> : null}
                  </button>
                );
              })
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTeamsTarget(null)}>Cancel</Button>
            <Button onClick={submitTeams} disabled={setMemberTeams.isPending}>
              {setMemberTeams.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Suspend confirmation ────────────────────────────────────────── */}
      <AlertDialog open={!!suspendTarget} onOpenChange={(open) => { if (!open) setSuspendTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {suspendTarget?.suspended ? 'Reactivate this member?' : 'Suspend this member?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {suspendTarget?.suspended
                ? `${suspendTarget?.full_name ?? suspendTarget?.email ?? 'This member'} will regain workspace access immediately.`
                : `${suspendTarget?.full_name ?? suspendTarget?.email ?? 'This member'} will lose workspace access immediately but their team memberships and owned assets stay in place. You can reactivate them at any time.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmSuspend}
              className={suspendTarget?.suspended ? '' : 'bg-destructive hover:bg-destructive/90'}
            >
              {suspendTarget?.suspended ? 'Reactivate' : 'Suspend'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Remove confirmation ─────────────────────────────────────────── */}
      <AlertDialog open={!!removeTarget} onOpenChange={(open) => { if (!open) setRemoveTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove member?</AlertDialogTitle>
            <AlertDialogDescription>
              {removeTarget?.full_name ?? removeTarget?.email ?? removeTarget?.user_id} will
              immediately lose access to this workspace and all of its teams. Owned assets are
              reassigned to the workspace primary owner (Phase G).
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

// ─────────────────────────────────────────────────────────────────────────
// A single group ("Active" / "Suspended") with its section header row.
// ─────────────────────────────────────────────────────────────────────────

interface GroupProps {
  label: string;
  rows: WorkspaceMember[];
  workspaceTeams: Array<{ id: string; name: string }>;
  currentUserId: string | undefined;
  canManage: boolean;
  canManageTeams: boolean;
  onSetRole: (m: WorkspaceMember, role: WorkspaceRole) => void;
  onEdit: (m: WorkspaceMember, field: 'name' | 'username' | 'email') => void;
  onSuspend: (m: WorkspaceMember) => void;
  onManageTeams: (m: WorkspaceMember) => void;
  onRemove: (m: WorkspaceMember) => void;
}

function MemberGroup({
  label, rows, currentUserId,
  canManage, canManageTeams,
  onSetRole, onEdit, onSuspend, onManageTeams, onRemove,
}: GroupProps) {
  if (rows.length === 0) return null;
  return (
    <>
      <TableRow className="bg-muted/30 hover:bg-muted/30">
        <TableCell
          colSpan={7}
          className="py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {label}{' '}<span className="ml-1 text-muted-foreground/70">{rows.length}</span>
        </TableCell>
      </TableRow>
      {rows.map((m) => {
        const isSelf = m.user_id === currentUserId;
        return (
          <TableRow key={m.user_id} className={m.suspended ? 'opacity-60' : ''}>
            <TableCell>
              <div className="flex items-center gap-3">
                <Avatar className="h-8 w-8">
                  {m.avatar_url ? <AvatarImage src={m.avatar_url} alt={m.full_name ?? ''} /> : null}
                  <AvatarFallback className="text-xs">
                    {initials(m.full_name, m.email)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">
                    {m.full_name ?? m.email ?? m.user_id}
                    {isSelf ? <span className="ml-2 text-xs text-muted-foreground">(you)</span> : null}
                  </span>
                  {m.username ? (
                    <span className="text-xs text-muted-foreground">{m.username}</span>
                  ) : null}
                </div>
              </div>
            </TableCell>
            <TableCell>
              <span className="text-sm text-muted-foreground">{m.email ?? '—'}</span>
            </TableCell>
            <TableCell>
              <Badge variant="secondary" className={ROLE_BADGE_TONE[m.workspace_role]}>
                {roleLabel(m.workspace_role)}
              </Badge>
            </TableCell>
            <TableCell>
              <span className="text-sm text-muted-foreground">
                {m.team_roles.length === 0
                  ? '—'
                  : `${m.team_roles.length} team${m.team_roles.length === 1 ? '' : 's'}`}
              </span>
            </TableCell>
            <TableCell>
              <span className="text-xs text-muted-foreground">{formatJoined(m.granted_at)}</span>
            </TableCell>
            <TableCell>
              {formatLastSeen(m.last_seen_at) === 'Online' ? (
                <span className="inline-flex items-center gap-1.5 text-xs">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#52c49d]" />
                  Online
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">{formatLastSeen(m.last_seen_at)}</span>
              )}
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    disabled={!canManage || isSelf}
                    aria-label="Member actions"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onClick={() => onEdit(m, 'name')}>
                    Update name…
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onEdit(m, 'username')}>
                    Update username…
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onEdit(m, 'email')}>
                    Update email…
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Set workspace role
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-44">
                      {(['owner', 'admin', 'member', 'guest'] as WorkspaceRole[]).map((r) => (
                        <DropdownMenuItem
                          key={r}
                          disabled={m.workspace_role === r}
                          onClick={() => onSetRole(m, r)}
                        >
                          {roleLabel(r)}
                          {m.workspace_role === r ? (
                            <span className="ml-auto text-xs text-muted-foreground">current</span>
                          ) : null}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  <DropdownMenuItem
                    disabled={!canManageTeams}
                    onClick={() => onManageTeams(m)}
                  >
                    Manage teams…
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onSuspend(m)}>
                    {m.suspended ? (
                      <><PlayCircle className="mr-2 h-4 w-4" /> Reactivate user…</>
                    ) : (
                      <><PauseCircle className="mr-2 h-4 w-4" /> Suspend user…</>
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => onRemove(m)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Remove from workspace
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[10px] font-normal uppercase tracking-wider text-muted-foreground">
                    ID: {m.user_id.slice(0, 12)}…
                  </DropdownMenuLabel>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        );
      })}
    </>
  );
}
