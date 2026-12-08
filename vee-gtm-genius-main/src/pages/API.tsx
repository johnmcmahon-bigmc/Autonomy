import { useMemo, useState } from 'react';
import SEO from '@/components/SEO';
import { LiquidGlassSection, LiquidGlassCard } from '@/components/ui/liquid-glass-card';
import { SettingsPageHeader } from '@/components/ui/settings-page-header';
import {
  useApiKeys,
  useCreateApiKey,
  useRevokeApiKey,
  type ApiKey,
  type ApiKeyScope,
  type NewApiKey,
} from '@/hooks/useApiKeys';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useHasPermission } from '@/hooks/useHasPermission';
import { PermissionGate } from '@/components/permissions/PermissionGate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { Plus, Copy, Check, MoreHorizontal } from "@/components/icons/ds";
import { Key, ShieldAlert } from "lucide-react";

/**
 * RBAC Phase F — API keys settings.
 *
 * Replaces the "Coming Soon" placeholder. Supports the three actions the
 * edge function exposes: list, create (token shown ONCE), revoke. All
 * mutations are gated on `settings:api_keys:manage` on the server side
 * — the PermissionGate wrappers are UX only.
 *
 * Security notes:
 *   • The raw token is only in memory of the browser that created it.
 *     Once the user closes the "token created" dialog, it's gone forever
 *     — they must create a new key.
 *   • The prefix (first 8 chars) is stored in plain text so operators can
 *     identify keys in logs without being able to forge them.
 *   • Revocation is soft (sets `revoked_at`) to keep the audit trail.
 */

const ALL_SCOPES: ApiKeyScope[] = ['api:read', 'api:write'];
const SCOPE_LABEL: Record<ApiKeyScope, string> = {
  'api:read':  'Read — list resources, fetch detail views.',
  'api:write': 'Write — create, update, and delete resources.',
};

const STATE_BADGE: Record<string, string> = {
  active:  'bg-[#F5F3FF] text-[#52c49d] border-[#E1DBFF]',
  expired: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]',
  revoked: 'bg-[#E1DBFF] text-[#676597] border-[#C7C7DF]',
};

function formatDate(iso: string | null | undefined, fallback = '—') {
  if (!iso) return fallback;
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return iso;
  }
}

function formatRelative(iso: string | null | undefined) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  const diffMs = Date.now() - d.getTime();
  const diffDays = Math.floor(diffMs / 86_400_000);
  if (diffDays < 1) return 'Today';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return formatDate(iso);
}

export default function API() {
  const { workspace } = useAppBootstrap();
  const organization_id = workspace?.organization_id ?? null;
  const { toast } = useToast();

  const canManage = useHasPermission('settings:api_keys:manage');

  const { data: keys = [], isLoading } = useApiKeys(organization_id ?? undefined);
  const create = useCreateApiKey(organization_id ?? undefined);
  const revoke = useRevokeApiKey(organization_id ?? undefined);

  // ── Dialog state ────────────────────────────────────────────────────────
  const [createOpen, setCreateOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [scopes, setScopes] = useState<ApiKeyScope[]>(['api:read']);
  const [expiresInDays, setExpiresInDays] = useState<string>('never');

  const [createdKey, setCreatedKey] = useState<NewApiKey | null>(null);
  const [copied, setCopied] = useState(false);

  const [confirmRevoke, setConfirmRevoke] = useState<ApiKey | null>(null);

  // ── Groupings ───────────────────────────────────────────────────────────
  const active = useMemo(() => keys.filter((k) => k.state === 'active'), [keys]);
  const archived = useMemo(() => keys.filter((k) => k.state !== 'active'), [keys]);

  // ── Handlers ────────────────────────────────────────────────────────────
  const resetForm = () => {
    setLabel('');
    setScopes(['api:read']);
    setExpiresInDays('never');
  };

  const toggleScope = (s: ApiKeyScope) => {
    setScopes((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  };

  const computeExpiresAt = () => {
    if (expiresInDays === 'never') return null;
    const days = parseInt(expiresInDays, 10);
    if (!Number.isFinite(days) || days <= 0) return null;
    return new Date(Date.now() + days * 86_400_000).toISOString();
  };

  const submitCreate = async () => {
    if (!label.trim()) {
      toast({ title: 'Label required', description: 'Give the key a short descriptive name.', variant: 'destructive' });
      return;
    }
    if (scopes.length === 0) {
      toast({ title: 'Pick at least one scope', variant: 'destructive' });
      return;
    }
    try {
      const res = await create.mutateAsync({
        label: label.trim(),
        scopes,
        expires_at: computeExpiresAt(),
      });
      setCreateOpen(false);
      setCreatedKey(res);
      setCopied(false);
      resetForm();
    } catch (err: any) {
      toast({ title: 'Create failed', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const submitRevoke = async () => {
    if (!confirmRevoke) return;
    try {
      await revoke.mutateAsync({ id: confirmRevoke.id });
      toast({ title: 'Key revoked', description: `"${confirmRevoke.label}" can no longer be used.` });
      setConfirmRevoke(null);
    } catch (err: any) {
      toast({ title: 'Revoke failed', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const copyToken = async () => {
    if (!createdKey) return;
    try {
      await navigator.clipboard.writeText(createdKey.raw_token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: 'Copy failed', description: 'Your browser blocked clipboard access.', variant: 'destructive' });
    }
  };

  // ── Render helpers ──────────────────────────────────────────────────────
  const renderRow = (k: ApiKey) => (
    <TableRow key={k.id}>
      <TableCell>
        <div className="font-medium">{k.label}</div>
        <div className="font-mono text-xs text-muted-foreground">{k.prefix}…</div>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          {k.scopes.map((s) => (
            <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
          ))}
        </div>
      </TableCell>
      <TableCell>
        <Badge className={`text-xs border ${STATE_BADGE[k.state] ?? ''}`} variant="outline">
          {k.state}
        </Badge>
      </TableCell>
      <TableCell className="text-sm">{formatRelative(k.last_used_at)}</TableCell>
      <TableCell className="text-sm">{formatDate(k.created_at)}</TableCell>
      <TableCell className="text-sm">{k.expires_at ? formatDate(k.expires_at) : 'Never'}</TableCell>
      <TableCell className="text-right">
        {k.state === 'active' ? (
          <PermissionGate perm="settings:api_keys:manage" deniedLabel="Only Workspace Admins can revoke API keys.">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                  <span className="sr-only">Actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => setConfirmRevoke(k)}
                >
                  Revoke key…
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </PermissionGate>
        ) : null}
      </TableCell>
    </TableRow>
  );

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <SEO title="API" description="Create and revoke API keys for programmatic access." />

      {/* Page header per Settings UI Standardisation PRD §1 — replaces the
          prior 40px extra-bold heading with the unified 24px semibold. */}
      <div className="flex items-end justify-between gap-4">
        <SettingsPageHeader
          title="API"
          subtitle="Create keys for programmatic access. Tokens are shown once on creation — store them securely."
        />
        <PermissionGate
          perm="settings:api_keys:manage"
          deniedLabel="Only Workspace Owners and Admins can create API keys."
        >
          <Button onClick={() => { resetForm(); setCreateOpen(true); }}>
            <Plus className="mr-2 h-4 w-4" />
            New API key
          </Button>
        </PermissionGate>
      </div>

      {/* Empty state */}
      {!isLoading && keys.length === 0 ? (
        <LiquidGlassCard>
          <div className="py-16 text-center px-5">
            <Key className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-base font-medium mb-1">No API keys yet</h3>
            <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
              Create a key to call the Vee API from scripts, integrations, or the CLI.
            </p>
            {canManage ? (
              <Button onClick={() => { resetForm(); setCreateOpen(true); }}>
                <Plus className="mr-2 h-4 w-4" />
                Create your first key
              </Button>
            ) : null}
          </div>
        </LiquidGlassCard>
      ) : null}

      {/* Active keys — H2 group header per PRD §4, no subtitle per §5. */}
      {active.length > 0 ? (
        <LiquidGlassSection title="Active">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Scopes</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last used</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>{active.map(renderRow)}</TableBody>
            </Table>
          </div>
        </LiquidGlassSection>
      ) : null}

      {/* Archived keys */}
      {archived.length > 0 ? (
        <LiquidGlassSection title="Revoked & expired">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Scopes</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last used</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>{archived.map(renderRow)}</TableBody>
            </Table>
          </div>
        </LiquidGlassSection>
      ) : null}

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={(o) => { setCreateOpen(o); if (!o) resetForm(); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create API key</DialogTitle>
            <DialogDescription>
              Give the key a descriptive label and choose the scopes it needs. The raw token will only be shown once.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="api-key-label">Label</Label>
              <Input
                id="api-key-label"
                placeholder="e.g. CI pipeline, Zapier, internal dashboard"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>Scopes</Label>
              <div className="space-y-2 rounded-md border p-3">
                {ALL_SCOPES.map((s) => (
                  <label key={s} className="flex items-start gap-3 cursor-pointer">
                    <Checkbox
                      checked={scopes.includes(s)}
                      onCheckedChange={() => toggleScope(s)}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-mono text-xs">{s}</div>
                      <div className="text-xs text-muted-foreground">{SCOPE_LABEL[s]}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="api-key-expires">Expires</Label>
              <select
                id="api-key-expires"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
              >
                <option value="never">Never</option>
                <option value="30">30 days</option>
                <option value="90">90 days</option>
                <option value="180">6 months</option>
                <option value="365">1 year</option>
              </select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={submitCreate} disabled={create.isPending}>
              {create.isPending ? 'Creating…' : 'Create key'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Token-shown-once dialog */}
      <Dialog open={!!createdKey} onOpenChange={(o) => { if (!o) setCreatedKey(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#594CE8]" />
              Copy your new API key now
            </DialogTitle>
            <DialogDescription>
              This is the only time the full token will be shown. If you lose it you'll need to create a new key.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="rounded-md border bg-muted/50 p-3 font-mono text-sm break-all">
              {createdKey?.raw_token}
            </div>
            <Button onClick={copyToken} variant="outline" className="w-full">
              {copied ? (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  Copied to clipboard
                </>
              ) : (
                <>
                  <Copy className="mr-2 h-4 w-4" />
                  Copy token
                </>
              )}
            </Button>
          </div>

          <DialogFooter>
            <Button onClick={() => setCreatedKey(null)}>I've stored it — close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke confirm */}
      <AlertDialog open={!!confirmRevoke} onOpenChange={(o) => { if (!o) setConfirmRevoke(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke this API key?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium">"{confirmRevoke?.label}"</span> will stop working immediately.
              Any scripts or integrations still using it will start receiving 401 Unauthorized. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={submitRevoke}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Revoke key
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
