import { useMemo, useState } from 'react';
import SEO from '@/components/SEO';
import { usePageHeader } from '@/components/ui/page-header';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useHasPermission } from '@/hooks/useHasPermission';
import {
  useImpersonationGrants,
  useCreateImpersonationGrant,
  useRevokeImpersonationGrant,
  type ImpersonationGrant,
  type ImpersonationGrantState,
} from '@/hooks/useImpersonationGrants';
import {
  useSiemConfigs,
  useUpsertSiemConfig,
  useDeleteSiemConfig,
  useTestSiemConfig,
  type SiemConfig,
  type SiemFormat,
} from '@/hooks/useSiemExports';
import { useRateLimitPolicies } from '@/hooks/useRateLimitPolicies';
import {
  useApiKeys,
  useCreateApiKey,
  useRevokeApiKey,
  type ApiKey,
  type ApiKeyScope,
  type NewApiKey,
} from '@/hooks/useApiKeys';
import {
  useWorkspaceCreditsStatus,
  useCreditLedger,
  useTopUpCredits,
  useSetCreditsThreshold,
} from '@/hooks/useWorkspaceCredits';
import {
  useSsoConnection,
  useUpsertSsoConnection,
  useRotateScimToken,
  useScimGroups,
  useScimGroupMappings,
  useUpsertScimMapping,
  useDeleteScimMapping,
  type ScimGroupRoleMapping,
  type WorkspaceRole,
} from '@/hooks/useSsoConnection';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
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
import { useToast } from '@/hooks/use-toast';
import { Clock, Plus, Trash2, RefreshCw, XCircle, Copy, AlertTriangle, TrendingDown } from "@/components/icons/ds";
import { ShieldAlert, ShieldCheck, Ban, UserCheck, KeyRound, Plug, CheckCircle2, Gauge, Key, Wallet, TrendingUp, Network } from "lucide-react";

/**
 * Security settings — two independent admin surfaces:
 *
 * Phase I — Support impersonation: only the workspace primary owner can
 *   CREATE a grant (enforced server-side). Workspace admins can VIEW and
 *   REVOKE. Every action taken under a grant stamps both the real support
 *   agent and the impersonated customer onto each audit row.
 *
 * Phase K — SIEM audit-log export: workspace admins register HTTPS
 *   endpoints that every audit_logs row is streamed to with an HMAC-SHA256
 *   signature. The signing secret is entered on create and is write-only
 *   thereafter; the list endpoint never returns it.
 */

// ─── Phase I helpers ──────────────────────────────────────────────────────
const STATE_BADGE: Record<ImpersonationGrantState, string> = {
  active:  'bg-[#F5F3FF] text-[#52c49d] hover:bg-[#F5F3FF]',
  expired: 'bg-[#F5F3FF] text-[#676597] hover:bg-[#F5F3FF]',
  revoked: 'bg-[#F5F3FF] text-[#c9201d] hover:bg-[#F5F3FF]',
};

function formatExpiry(expires_at: string, state: ImpersonationGrantState): string {
  if (state === 'revoked') return 'Revoked';
  const ms = new Date(expires_at).getTime() - Date.now();
  if (ms <= 0) return 'Expired';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `Expires in ${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `Expires in ${hrs}h` : `Expires in ${hrs}h ${rem}m`;
}

function DurationPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const presets = [
    { label: '15 min',  v: 15 },
    { label: '1 hour',  v: 60 },
    { label: '4 hours', v: 240 },
    { label: '24 hours', v: 1440 },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {presets.map(p => (
        <Button
          key={p.v}
          type="button"
          size="sm"
          variant={value === p.v ? 'default' : 'outline'}
          onClick={() => onChange(p.v)}
        >
          {p.label}
        </Button>
      ))}
    </div>
  );
}

// ─── Phase K helpers ──────────────────────────────────────────────────────
const FORMAT_LABEL: Record<SiemFormat, string> = {
  splunk_hec: 'Splunk HEC',
  generic_json: 'Generic JSON',
  datadog: 'Datadog',
};

function formatRelative(iso: string | null): string {
  if (!iso) return '—';
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60_000) return 'just now';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

// ──────────────────────────────────────────────────────────────────────────
export default function Security() {
  usePageHeader('Security', 'Security configurations and access controls.');
  const { workspace } = useAppBootstrap();
  const organization_id = workspace?.organization_id ?? null;

  const canManage = useHasPermission('workspace:admin:manage');
  const { toast } = useToast();

  // ── Phase E — rate-limit policy catalogue ────────────────────────────
  const { data: policies = [] } = useRateLimitPolicies();

  // ── Phase I — impersonation grants ───────────────────────────────────
  const { data: grants = [], isLoading: grantsLoading } = useImpersonationGrants(
    canManage ? organization_id : null,
  );
  const createGrant = useCreateImpersonationGrant();
  const revokeGrant = useRevokeImpersonationGrant(organization_id);

  const [grantOpen, setGrantOpen] = useState(false);
  const [grantEmail, setGrantEmail] = useState('');
  const [grantReason, setGrantReason] = useState('');
  const [grantDuration, setGrantDuration] = useState(60);
  const [revokeTarget, setRevokeTarget] = useState<ImpersonationGrant | null>(null);

  const activeGrants = useMemo(() => grants.filter(g => g.state === 'active'), [grants]);
  const historicalGrants = useMemo(() => grants.filter(g => g.state !== 'active'), [grants]);

  const resetGrantForm = () => {
    setGrantEmail('');
    setGrantReason('');
    setGrantDuration(60);
  };

  const handleCreateGrant = async () => {
    if (!organization_id) return;
    const email = grantEmail.trim().toLowerCase();
    const reason = grantReason.trim();
    if (!email.includes('@')) {
      toast({ title: 'Invalid email', description: 'Please enter a valid support-agent email.', variant: 'destructive' });
      return;
    }
    if (reason.length < 8 || reason.length > 500) {
      toast({ title: 'Reason required', description: 'Reason must be 8–500 characters.', variant: 'destructive' });
      return;
    }
    try {
      await createGrant.mutateAsync({
        organization_id,
        support_agent_email: email,
        reason,
        duration_minutes: grantDuration,
      });
      toast({
        title: 'Impersonation grant created',
        description: `${email} can impersonate your workspace for the next ${grantDuration} minutes.`,
      });
      setGrantOpen(false);
      resetGrantForm();
    } catch (err: any) {
      toast({ title: 'Could not create grant', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const handleRevokeGrant = async () => {
    if (!revokeTarget) return;
    try {
      await revokeGrant.mutateAsync({ grant_id: revokeTarget.id });
      toast({ title: 'Grant revoked', description: 'Any active session was terminated.' });
      setRevokeTarget(null);
    } catch (err: any) {
      toast({ title: 'Could not revoke grant', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  // ── Phase K — SIEM exports ───────────────────────────────────────────
  const { data: configs = [], isLoading: configsLoading } = useSiemConfigs(
    canManage ? organization_id : null,
  );
  const upsertConfig = useUpsertSiemConfig();
  const deleteConfig = useDeleteSiemConfig(organization_id);
  const testConfig = useTestSiemConfig();

  const [editing, setEditing] = useState<SiemConfig | null>(null);
  const [isCreatingSiem, setIsCreatingSiem] = useState(false);
  const [siemForm, setSiemForm] = useState({
    label: '',
    endpoint_url: '',
    format: 'generic_json' as SiemFormat,
    signing_secret: '',
    event_filter_text: '',
    is_active: true,
  });
  const [deleteTarget, setDeleteTarget] = useState<SiemConfig | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  const openSiemCreate = () => {
    setEditing(null);
    setIsCreatingSiem(true);
    setSiemForm({
      label: '',
      endpoint_url: '',
      format: 'generic_json',
      signing_secret: '',
      event_filter_text: '',
      is_active: true,
    });
  };

  const openSiemEdit = (c: SiemConfig) => {
    setEditing(c);
    setIsCreatingSiem(true);
    setSiemForm({
      label: c.label,
      endpoint_url: c.endpoint_url,
      format: c.format,
      signing_secret: '',  // blank = keep existing
      event_filter_text: (c.event_filter ?? []).join(', '),
      is_active: c.is_active,
    });
  };

  const closeSiemDialog = () => {
    setIsCreatingSiem(false);
    setEditing(null);
  };

  const handleSiemSubmit = async () => {
    if (!organization_id) return;
    const label = siemForm.label.trim();
    const endpoint_url = siemForm.endpoint_url.trim();
    if (!label) { toast({ title: 'Label required', variant: 'destructive' }); return; }
    if (!/^https?:\/\//.test(endpoint_url)) {
      toast({ title: 'Endpoint must start with http(s)://', variant: 'destructive' });
      return;
    }
    if (!editing && siemForm.signing_secret.trim().length < 16) {
      toast({ title: 'Signing secret too short', description: 'Minimum 16 characters.', variant: 'destructive' });
      return;
    }

    const event_filter = siemForm.event_filter_text
      .split(',').map(s => s.trim()).filter(Boolean);

    try {
      await upsertConfig.mutateAsync({
        organization_id,
        id: editing?.id ?? null,
        label,
        endpoint_url,
        format: siemForm.format,
        signing_secret: siemForm.signing_secret.trim() || undefined,
        event_filter: event_filter.length ? event_filter : null,
        is_active: siemForm.is_active,
      });
      toast({
        title: editing ? 'SIEM endpoint updated' : 'SIEM endpoint added',
        description: `${label} → ${endpoint_url}`,
      });
      closeSiemDialog();
    } catch (err: any) {
      toast({ title: 'Could not save endpoint', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const handleSiemDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteConfig.mutateAsync({ id: deleteTarget.id });
      toast({ title: 'SIEM endpoint removed', description: deleteTarget.label });
      setDeleteTarget(null);
    } catch (err: any) {
      toast({ title: 'Could not remove endpoint', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const handleSiemTest = async (c: SiemConfig) => {
    setTestingId(c.id);
    try {
      const res = await testConfig.mutateAsync({ id: c.id });
      if (res.ok) {
        toast({ title: 'Test event delivered', description: `${c.endpoint_url} responded ${res.status}` });
      } else {
        toast({ title: 'Test delivery failed', description: res.error ?? 'Endpoint did not respond 2xx', variant: 'destructive' });
      }
    } catch (err: any) {
      toast({ title: 'Test failed', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    } finally {
      setTestingId(null);
    }
  };

  const healthySummary = useMemo(
    () => ({ total: configs.length, active: configs.filter(c => c.is_active).length }),
    [configs],
  );

  // ── Phase F — API keys ───────────────────────────────────────────────
  const { data: apiKeys = [], isLoading: apiKeysLoading } = useApiKeys(
    canManage ? organization_id ?? undefined : undefined,
  );
  const createApiKey = useCreateApiKey(organization_id ?? undefined);
  const revokeApiKey = useRevokeApiKey(organization_id ?? undefined);

  const [apiKeyOpen, setApiKeyOpen] = useState(false);
  const [apiKeyForm, setApiKeyForm] = useState({
    label: '',
    read: true,
    write: false,
    expiresDays: '' as '' | '30' | '90' | '365',
  });
  const [revealedKey, setRevealedKey] = useState<NewApiKey | null>(null);
  const [apiKeyRevokeTarget, setApiKeyRevokeTarget] = useState<ApiKey | null>(null);

  const resetApiKeyForm = () => {
    setApiKeyForm({ label: '', read: true, write: false, expiresDays: '' });
  };

  const handleCreateApiKey = async () => {
    if (!organization_id) return;
    const label = apiKeyForm.label.trim();
    if (!label) {
      toast({ title: 'Label required', variant: 'destructive' });
      return;
    }
    const scopes: ApiKeyScope[] = [];
    if (apiKeyForm.read) scopes.push('api:read');
    if (apiKeyForm.write) scopes.push('api:write');
    if (scopes.length === 0) {
      toast({ title: 'Pick at least one scope', variant: 'destructive' });
      return;
    }
    const expires_at = apiKeyForm.expiresDays
      ? new Date(Date.now() + Number(apiKeyForm.expiresDays) * 86_400_000).toISOString()
      : null;

    try {
      const created = await createApiKey.mutateAsync({ label, scopes, expires_at });
      setRevealedKey(created);
      setApiKeyOpen(false);
      resetApiKeyForm();
    } catch (err: any) {
      toast({ title: 'Could not create API key', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const handleRevokeApiKey = async () => {
    if (!apiKeyRevokeTarget) return;
    try {
      await revokeApiKey.mutateAsync({ id: apiKeyRevokeTarget.id });
      toast({ title: 'API key revoked', description: apiKeyRevokeTarget.label });
      setApiKeyRevokeTarget(null);
    } catch (err: any) {
      toast({ title: 'Could not revoke key', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const copyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      toast({ title: 'Copied to clipboard' });
    } catch {
      toast({ title: 'Copy failed — select and copy manually', variant: 'destructive' });
    }
  };

  const apiKeyStateBadge = (k: ApiKey) => {
    if (k.state === 'active')  return 'bg-[#F5F3FF] text-[#52c49d] hover:bg-[#F5F3FF]';
    if (k.state === 'expired') return 'bg-[#F5F3FF] text-[#676597] hover:bg-[#F5F3FF]';
    return 'bg-[#F5F3FF] text-[#c9201d] hover:bg-[#F5F3FF]';
  };

  // ── Phase H — workspace credits ──────────────────────────────────────
  const canViewCredits = useHasPermission('workspace:credits:view');
  const canTopUp       = useHasPermission('workspace:credits:topup');
  const { data: credits, isLoading: creditsLoading } = useWorkspaceCreditsStatus(
    canViewCredits ? organization_id : null,
  );
  const { data: ledger = [] } = useCreditLedger(
    canViewCredits ? organization_id : null,
  );
  const topUp = useTopUpCredits(organization_id);
  const setThreshold = useSetCreditsThreshold(organization_id);

  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState('');
  const [topupNote, setTopupNote] = useState('');
  const [thresholdOpen, setThresholdOpen] = useState(false);
  const [thresholdValue, setThresholdValue] = useState('');

  const handleTopUp = async () => {
    const amount = Number(topupAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast({ title: 'Enter a positive amount', variant: 'destructive' });
      return;
    }
    try {
      await topUp.mutateAsync({ amount_usd: amount, note: topupNote.trim() || null });
      toast({
        title: 'Credits added',
        description: `$${amount.toFixed(2)} applied to the workspace pool.`,
      });
      setTopupOpen(false);
      setTopupAmount('');
      setTopupNote('');
    } catch (err: any) {
      toast({ title: 'Top-up failed', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const handleSetThreshold = async () => {
    const v = Number(thresholdValue);
    if (!Number.isFinite(v) || v < 0) {
      toast({ title: 'Enter a non-negative amount', variant: 'destructive' });
      return;
    }
    try {
      await setThreshold.mutateAsync({ threshold_usd: v });
      toast({ title: 'Threshold updated', description: `Low-balance alert at $${v.toFixed(2)}` });
      setThresholdOpen(false);
      setThresholdValue('');
    } catch (err: any) {
      toast({ title: 'Could not update threshold', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  // ── Phase J — SSO / SCIM ─────────────────────────────────────────────
  const canManageSso  = useHasPermission('settings:sso:manage');
  const canManageScim = useHasPermission('settings:scim:manage');
  const { data: ssoConn } = useSsoConnection(canManageSso ? organization_id : null);
  const upsertSso       = useUpsertSsoConnection(organization_id);
  const rotateScimToken = useRotateScimToken(organization_id);
  const { data: scimGroups = [] } = useScimGroups(canManageScim ? organization_id : null);
  const { data: scimMappings = [] } = useScimGroupMappings(canManageScim ? organization_id : null);
  const upsertMapping = useUpsertScimMapping(organization_id);
  const deleteMapping = useDeleteScimMapping(organization_id);

  const [ssoDialogOpen, setSsoDialogOpen] = useState(false);
  const [ssoForm, setSsoForm] = useState({
    label: 'Primary IdP',
    issuer: '',
    metadata_url: '',
    clerk_connection_id: '',
    enforce_sso: false,
  });
  const [revealedScimToken, setRevealedScimToken] = useState<string | null>(null);
  const [mappingDialogOpen, setMappingDialogOpen] = useState(false);
  const [mappingForm, setMappingForm] = useState({
    scim_group_id: '',
    workspace_role: 'member' as WorkspaceRole,
  });
  const [deleteMappingTarget, setDeleteMappingTarget] = useState<ScimGroupRoleMapping | null>(null);

  const openSsoDialog = () => {
    setSsoForm({
      label: ssoConn?.label ?? 'Primary IdP',
      issuer: ssoConn?.issuer ?? '',
      metadata_url: ssoConn?.metadata_url ?? '',
      clerk_connection_id: ssoConn?.clerk_connection_id ?? '',
      enforce_sso: ssoConn?.enforce_sso ?? false,
    });
    setSsoDialogOpen(true);
  };

  const handleSaveSso = async () => {
    if (!organization_id) return;
    try {
      const res = await upsertSso.mutateAsync({
        id: ssoConn?.id ?? null,
        label: ssoForm.label.trim() || 'Primary IdP',
        issuer: ssoForm.issuer.trim() || undefined,
        metadata_url: ssoForm.metadata_url.trim() || undefined,
        clerk_connection_id: ssoForm.clerk_connection_id.trim() || undefined,
        enforce_sso: ssoForm.enforce_sso,
      });
      if (res.raw_scim_token) setRevealedScimToken(res.raw_scim_token);
      toast({ title: ssoConn ? 'SSO connection updated' : 'SSO connection created' });
      setSsoDialogOpen(false);
    } catch (err: any) {
      toast({ title: 'Could not save', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const handleRotateScim = async () => {
    if (!ssoConn?.id) return;
    try {
      const res = await rotateScimToken.mutateAsync({ id: ssoConn.id, enforce_sso: ssoConn.enforce_sso });
      setRevealedScimToken(res.raw_scim_token);
      toast({ title: 'SCIM bearer rotated', description: 'Update your IdP now — the old token is invalid.' });
    } catch (err: any) {
      toast({ title: 'Rotate failed', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const handleSaveMapping = async () => {
    if (!mappingForm.scim_group_id) {
      toast({ title: 'Pick a SCIM group', variant: 'destructive' });
      return;
    }
    try {
      await upsertMapping.mutateAsync({
        scim_group_id: mappingForm.scim_group_id,
        workspace_role: mappingForm.workspace_role,
      });
      toast({ title: 'Mapping saved' });
      setMappingDialogOpen(false);
      setMappingForm({ scim_group_id: '', workspace_role: 'member' });
    } catch (err: any) {
      toast({ title: 'Save failed', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const handleDeleteMapping = async () => {
    if (!deleteMappingTarget) return;
    try {
      await deleteMapping.mutateAsync({ id: deleteMappingTarget.id });
      toast({ title: 'Mapping removed' });
      setDeleteMappingTarget(null);
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err?.message ?? 'Unknown error', variant: 'destructive' });
    }
  };

  const scimEndpointUrl = useMemo(() => {
    const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
    return base ? `${base.replace(/\/$/, '')}/functions/v1/scim-bridge` : '';
  }, []);

  // ──────────────────────────────────────────────────────────────────────
  return (
    <div className="flex-1 space-y-6 p-8 pt-6">
      <SEO title="Security" description="Security configurations and access controls." />

      {/* ── Support impersonation ──────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-ds-8 bg-[#F5F3FF]">
                <ShieldCheck className="h-5 w-5 text-[#594CE8]" />
              </div>
              <div>
                <CardTitle className="text-lg">Support impersonation</CardTitle>
                <CardDescription className="mt-1 max-w-2xl">
                  Grant a named Vee support engineer time-bound access to your workspace.
                  Grants are auditable, revocable at any time, and expire automatically.
                  Only the workspace primary owner can create a grant.
                </CardDescription>
              </div>
            </div>
            {canManage && (
              <Button onClick={() => setGrantOpen(true)}>
                <KeyRound className="mr-2 h-4 w-4" />
                New grant
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {!canManage ? (
            <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              <ShieldAlert className="mx-auto mb-2 h-5 w-5" />
              Only workspace admins can view or manage support impersonation grants.
            </div>
          ) : grantsLoading ? (
            <div className="text-sm text-muted-foreground">Loading grants…</div>
          ) : (
            <>
              <section>
                <div className="mb-2 flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-[#52c49d]" />
                  <h3 className="text-sm font-semibold">Active grants</h3>
                  <Badge variant="secondary">{activeGrants.length}</Badge>
                </div>
                {activeGrants.length === 0 ? (
                  <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                    No active impersonation grants.
                  </div>
                ) : (
                  <GrantTable grants={activeGrants} onRevoke={g => setRevokeTarget(g)} canRevoke />
                )}
              </section>

              <section>
                <div className="mb-2 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <h3 className="text-sm font-semibold">History</h3>
                  <Badge variant="secondary">{historicalGrants.length}</Badge>
                </div>
                {historicalGrants.length === 0 ? (
                  <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                    No expired or revoked grants yet.
                  </div>
                ) : (
                  <GrantTable grants={historicalGrants} />
                )}
              </section>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── SIEM export ────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-ds-8 bg-[#ECF5FF]">
                <Plug className="h-5 w-5 text-[#0D4BA8]" />
              </div>
              <div>
                <CardTitle className="text-lg">SIEM audit-log export</CardTitle>
                <CardDescription className="mt-1 max-w-2xl">
                  Stream every audit event to your SIEM (Splunk, Datadog, or any HTTPS endpoint).
                  Each request is signed with an HMAC-SHA256 header so you can verify authenticity
                  at your collector. {healthySummary.active} of {healthySummary.total} configured
                  endpoints active.
                </CardDescription>
              </div>
            </div>
            {canManage && (
              <Button onClick={openSiemCreate}>
                <Plus className="mr-2 h-4 w-4" />
                Add endpoint
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {!canManage ? (
            <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              <ShieldAlert className="mx-auto mb-2 h-5 w-5" />
              Only workspace admins can view or manage SIEM exports.
            </div>
          ) : configsLoading ? (
            <div className="text-sm text-muted-foreground">Loading endpoints…</div>
          ) : configs.length === 0 ? (
            <div className="rounded-md border border-dashed p-8 text-center">
              <Plug className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">No SIEM endpoints configured</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Add your first endpoint to start streaming audit events.
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Label</TableHead>
                    <TableHead>Endpoint</TableHead>
                    <TableHead>Format</TableHead>
                    <TableHead>Health</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[1%] whitespace-nowrap text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {configs.map(c => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.label}</TableCell>
                      <TableCell className="max-w-[20rem] truncate text-sm text-muted-foreground">
                        {c.endpoint_url}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{FORMAT_LABEL[c.format]}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5 text-xs">
                          <span className="flex items-center gap-1 text-[#52c49d]">
                            <CheckCircle2 className="h-3 w-3" />
                            last ok: {formatRelative(c.last_success_at)}
                          </span>
                          {c.failure_count > 0 && (
                            <span className="flex items-center gap-1 text-[#c9201d]">
                              <XCircle className="h-3 w-3" />
                              {c.failure_count} fail · {formatRelative(c.last_failure_at)}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={c.is_active
                            ? 'bg-[#F5F3FF] text-[#52c49d] hover:bg-[#F5F3FF]'
                            : 'bg-[#F5F3FF] text-[#676597] hover:bg-[#F5F3FF]'}
                        >
                          {c.is_active ? 'Active' : 'Paused'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleSiemTest(c)}
                            disabled={testingId === c.id}
                          >
                            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${testingId === c.id ? 'animate-spin' : ''}`} />
                            Test
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => openSiemEdit(c)}>Edit</Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-[#c9201d] hover:text-[#c9201d]"
                            onClick={() => setDeleteTarget(c)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Rate limits ────────────────────────────────────────────── */}
      {canManage && (
        <Card>
          <CardHeader>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-ds-8 bg-[#F5F3FF]">
                <Gauge className="h-5 w-5 text-[#594CE8]" />
              </div>
              <div>
                <CardTitle className="text-lg">Rate limits</CardTitle>
                <CardDescription className="mt-1 max-w-2xl">
                  Token-bucket caps applied to abuse-prone surfaces. Exceeding a cap returns HTTP 429
                  with a <code className="text-xs">Retry-After</code> header. Policies are read live
                  from the database, so ops can raise or lower a bucket without a redeploy.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Policy</TableHead>
                    <TableHead>Scope</TableHead>
                    <TableHead className="text-right">Capacity</TableHead>
                    <TableHead className="text-right">Refill / min</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {policies.map(p => (
                    <TableRow key={p.key}>
                      <TableCell>
                        <div className="font-mono text-xs">{p.key}</div>
                        {p.description && (
                          <div className="text-xs text-muted-foreground">{p.description}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{p.scope}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">{p.capacity}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{p.refill_per_minute}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}


      {/* ── Workspace credits (Phase H) ───────────────────────────── */}
      {canViewCredits && (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-ds-8 bg-[#F5F3FF]">
                  <Wallet className="h-5 w-5 text-[#52c49d]" />
                </div>
                <div>
                  <CardTitle className="text-lg">Workspace credits</CardTitle>
                  <CardDescription className="mt-1 max-w-2xl">
                    The workspace credit pool debits on every LLM call. When the
                    balance hits zero, new executions are blocked until an owner
                    tops up — runaway cost cannot exceed the current pool.
                  </CardDescription>
                </div>
              </div>
              <div className="flex gap-2">
                {canViewCredits && (
                  <Button variant="outline" onClick={() => {
                    setThresholdValue(String(credits?.low_threshold_usd ?? 5));
                    setThresholdOpen(true);
                  }}>
                    Set threshold
                  </Button>
                )}
                {canTopUp && (
                  <Button onClick={() => setTopupOpen(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Top up
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {creditsLoading ? (
              <div className="text-sm text-muted-foreground">Loading balance…</div>
            ) : credits ? (
              <>
                {credits.state === 'exhausted' && (
                  <div className="flex items-start gap-2 rounded-md border border-[#c9201d] bg-[#F5F3FF] p-3 text-sm text-[#c9201d]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <div className="font-medium">Credits exhausted</div>
                      <div className="text-xs">
                        New executions are being rejected with <code>credits_exhausted</code>.
                        {credits.exhausted_at && <> Triggered {formatRelative(credits.exhausted_at)}.</>}
                        {canTopUp ? ' Top up to restore service.' : ' Ask a workspace owner to top up.'}
                      </div>
                    </div>
                  </div>
                )}
                {credits.state === 'low' && (
                  <div className="flex items-start gap-2 rounded-md border border-[#594CE8] bg-[#F5F3FF] p-3 text-sm text-[#594CE8]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <div className="font-medium">Balance below low-water threshold</div>
                      <div className="text-xs">
                        Consider topping up to avoid interruption.
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <div className="rounded-md border p-4">
                    <div className="text-xs text-muted-foreground">Balance</div>
                    <div className="mt-1 text-2xl font-semibold">
                      ${Number(credits.balance_usd).toFixed(2)}
                    </div>
                    <div className="mt-1">
                      <Badge
                        variant="secondary"
                        className={
                          credits.state === 'healthy'
                            ? 'bg-[#F5F3FF] text-[#52c49d]'
                            : credits.state === 'low'
                              ? 'bg-[#F5F3FF] text-[#594CE8]'
                              : credits.state === 'exhausted'
                                ? 'bg-[#F5F3FF] text-[#c9201d]'
                                : 'bg-[#F5F3FF] text-[#676597]'
                        }
                      >
                        {credits.state}
                      </Badge>
                    </div>
                  </div>
                  <div className="rounded-md border p-4">
                    <div className="text-xs text-muted-foreground">Low threshold</div>
                    <div className="mt-1 text-2xl font-semibold">
                      ${Number(credits.low_threshold_usd).toFixed(2)}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">Alert at this balance</div>
                  </div>
                  <div className="rounded-md border p-4">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <TrendingUp className="h-3 w-3" /> Lifetime top-ups
                    </div>
                    <div className="mt-1 text-2xl font-semibold">
                      ${Number(credits.lifetime_topup_usd).toFixed(2)}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {credits.last_topup_at ? `last ${formatRelative(credits.last_topup_at)}` : 'none yet'}
                    </div>
                  </div>
                  <div className="rounded-md border p-4">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <TrendingDown className="h-3 w-3" /> Lifetime spend
                    </div>
                    <div className="mt-1 text-2xl font-semibold">
                      ${Number(credits.lifetime_spend_usd).toFixed(2)}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {credits.last_spend_at ? `last ${formatRelative(credits.last_spend_at)}` : 'none yet'}
                    </div>
                  </div>
                </div>

                {ledger.length > 0 && (
                  <section>
                    <h3 className="mb-2 text-sm font-semibold">Recent ledger</h3>
                    <div className="rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>When</TableHead>
                            <TableHead>Kind</TableHead>
                            <TableHead className="text-right">Amount</TableHead>
                            <TableHead className="text-right">Balance after</TableHead>
                            <TableHead>Note</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {ledger.slice(0, 10).map(e => (
                            <TableRow key={e.id}>
                              <TableCell className="text-sm text-muted-foreground">
                                {new Date(e.created_at).toLocaleString()}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className={
                                    e.kind === 'topup'
                                      ? 'border-[#E1DBFF] text-[#52c49d]'
                                      : e.kind === 'debit'
                                        ? 'border-[#E1DBFF] text-[#c9201d]'
                                        : 'border-[#E1DBFF] text-[#46446C]'
                                  }
                                >
                                  {e.kind}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right font-mono text-xs">
                                {Number(e.amount_usd) >= 0 ? '+' : ''}${Number(e.amount_usd).toFixed(4)}
                              </TableCell>
                              <TableCell className="text-right font-mono text-xs">
                                ${Number(e.balance_after_usd).toFixed(2)}
                              </TableCell>
                              <TableCell className="max-w-[14rem] truncate text-sm text-muted-foreground">
                                {e.note ?? '—'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </section>
                )}
              </>
            ) : (
              <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                Credits not yet initialised for this workspace.
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── API keys ──────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-ds-8 bg-[#F5F3FF]">
                <Key className="h-5 w-5 text-[#594CE8]" />
              </div>
              <div>
                <CardTitle className="text-lg">API keys</CardTitle>
                <CardDescription className="mt-1 max-w-2xl">
                  Programmatic access tokens scoped to this workspace. Use them from
                  CI, ETL pipelines, or your own apps. Tokens are shown once on creation
                  and stored as a SHA-256 hash thereafter — revoke and re-issue if lost.
                </CardDescription>
              </div>
            </div>
            {canManage && (
              <Button onClick={() => setApiKeyOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                New API key
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {!canManage ? (
            <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              <ShieldAlert className="mx-auto mb-2 h-5 w-5" />
              Only workspace admins can view or manage API keys.
            </div>
          ) : apiKeysLoading ? (
            <div className="text-sm text-muted-foreground">Loading keys…</div>
          ) : apiKeys.length === 0 ? (
            <div className="rounded-md border border-dashed p-8 text-center">
              <Key className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">No API keys yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create your first key to start issuing API calls against Vee.
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Label</TableHead>
                    <TableHead>Prefix</TableHead>
                    <TableHead>Scopes</TableHead>
                    <TableHead>Last used</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[1%] whitespace-nowrap text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {apiKeys.map(k => (
                    <TableRow key={k.id}>
                      <TableCell className="font-medium">{k.label}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {k.prefix}…
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {k.scopes.map(s => (
                            <Badge key={s} variant="outline" className="text-[10px]">{s}</Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatRelative(k.last_used_at)}
                        {k.last_used_ip ? <div className="text-[10px]">{k.last_used_ip}</div> : null}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <Badge variant="secondary" className={apiKeyStateBadge(k)}>
                            {k.state}
                          </Badge>
                          {k.expires_at && k.state === 'active' ? (
                            <span className="text-[10px] text-muted-foreground">
                              expires {new Date(k.expires_at).toLocaleDateString()}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {k.state === 'active' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-[#c9201d] hover:text-[#c9201d]"
                            onClick={() => setApiKeyRevokeTarget(k)}
                          >
                            <Ban className="mr-1.5 h-3.5 w-3.5" />
                            Revoke
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── API key: create dialog ────────────────────────────────── */}
      <Dialog open={apiKeyOpen} onOpenChange={o => { setApiKeyOpen(o); if (!o) resetApiKeyForm(); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create an API key</DialogTitle>
            <DialogDescription>
              Pick a descriptive label and the minimum scopes you need. The raw token
              will be shown once after creation — copy it straight into your secret
              manager. We only store a SHA-256 hash.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="apikey-label">Label</Label>
              <Input
                id="apikey-label"
                placeholder="e.g. Production CI pipeline"
                value={apiKeyForm.label}
                onChange={e => setApiKeyForm(f => ({ ...f, label: e.target.value }))}
                maxLength={100}
              />
            </div>

            <div className="space-y-2">
              <Label>Scopes</Label>
              <div className="space-y-2 rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">api:read</div>
                    <div className="text-xs text-muted-foreground">List and fetch resources.</div>
                  </div>
                  <Switch
                    checked={apiKeyForm.read}
                    onCheckedChange={v => setApiKeyForm(f => ({ ...f, read: v }))}
                  />
                </div>
                <div className="flex items-center justify-between border-t pt-2">
                  <div>
                    <div className="text-sm font-medium">api:write</div>
                    <div className="text-xs text-muted-foreground">Create, update, and delete resources.</div>
                  </div>
                  <Switch
                    checked={apiKeyForm.write}
                    onCheckedChange={v => setApiKeyForm(f => ({ ...f, write: v }))}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Expiry</Label>
              <Select
                value={apiKeyForm.expiresDays || 'never'}
                onValueChange={v => setApiKeyForm(f => ({
                  ...f,
                  expiresDays: v === 'never' ? '' : (v as '30' | '90' | '365'),
                }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="never">Never (revoke manually)</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                  <SelectItem value="365">1 year</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setApiKeyOpen(false)} disabled={createApiKey.isPending}>
              Cancel
            </Button>
            <Button onClick={handleCreateApiKey} disabled={createApiKey.isPending}>
              {createApiKey.isPending ? 'Creating…' : 'Create key'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Credits: top-up dialog ───────────────────────────────── */}
      <Dialog open={topupOpen} onOpenChange={o => { setTopupOpen(o); if (!o) { setTopupAmount(''); setTopupNote(''); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Top up workspace credits</DialogTitle>
            <DialogDescription>
              Adds funds to the workspace credit pool. The debit trigger draws
              against this as LLM usage accrues.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="topup-amount">Amount (USD)</Label>
              <Input
                id="topup-amount"
                type="number"
                min="0.01"
                step="0.01"
                max="100000"
                placeholder="e.g. 100.00"
                value={topupAmount}
                onChange={e => setTopupAmount(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Maximum $100,000 per single top-up.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="topup-note">Note (optional)</Label>
              <Input
                id="topup-note"
                placeholder="e.g. Q2 2026 budget"
                value={topupNote}
                onChange={e => setTopupNote(e.target.value)}
                maxLength={200}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTopupOpen(false)} disabled={topUp.isPending}>
              Cancel
            </Button>
            <Button onClick={handleTopUp} disabled={topUp.isPending}>
              {topUp.isPending ? 'Adding…' : 'Add credits'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── API key: one-time reveal dialog ───────────────────────── */}
      <Dialog open={!!revealedKey} onOpenChange={o => { if (!o) setRevealedKey(null); }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Save your API key now</DialogTitle>
            <DialogDescription>
              This is the only time this token will be shown in full. Store it in your
              secret manager immediately — Vee does not keep the raw value.
            </DialogDescription>
          </DialogHeader>

          {revealedKey ? (
            <div className="space-y-4 py-2">
              <div className="flex items-start gap-2 rounded-md border border-[#594CE8] bg-[#F5F3FF] p-3 text-sm text-[#594CE8]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  Losing this value means re-issuing a new key. Closing this dialog
                  without copying the token is irrecoverable.
                </div>
              </div>

              <div className="space-y-2">
                <Label>Token</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 overflow-x-auto whitespace-nowrap rounded-md bg-muted px-3 py-2 font-mono text-xs">
                    {revealedKey.raw_token}
                  </code>
                  <Button size="sm" variant="outline" onClick={() => copyToken(revealedKey.raw_token)}>
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    Copy
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">Label</div>
                  <div className="font-medium">{revealedKey.label}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Scopes</div>
                  <div className="flex flex-wrap gap-1">
                    {revealedKey.scopes.map(s => (
                      <Badge key={s} variant="outline" className="text-[10px]">{s}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button onClick={() => setRevealedKey(null)}>I've saved it — close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Credits: threshold dialog ────────────────────────────── */}
      <Dialog open={thresholdOpen} onOpenChange={o => { setThresholdOpen(o); if (!o) setThresholdValue(''); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Low-balance alert threshold</DialogTitle>
            <DialogDescription>
              When the workspace balance drops to or below this amount, a
              <code className="mx-1 text-xs">workspace_credits.low_balance</code> event fires
              to your audit log (and SIEM if configured).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="threshold">Threshold (USD)</Label>
            <Input
              id="threshold"
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 50.00"
              value={thresholdValue}
              onChange={e => setThresholdValue(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setThresholdOpen(false)} disabled={setThreshold.isPending}>
              Cancel
            </Button>
            <Button onClick={handleSetThreshold} disabled={setThreshold.isPending}>
              {setThreshold.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── API key: revoke confirm ───────────────────────────────── */}
      <AlertDialog open={!!apiKeyRevokeTarget} onOpenChange={o => { if (!o) setApiKeyRevokeTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke API key?</AlertDialogTitle>
            <AlertDialogDescription>
              {apiKeyRevokeTarget ? (
                <>
                  Any request using <span className="font-medium">{apiKeyRevokeTarget.label}</span>
                  {' '}(<code className="text-xs">{apiKeyRevokeTarget.prefix}</code>) will start
                  returning 401 immediately. This cannot be undone; you'll need to issue a new key.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeApiKey.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevokeApiKey}
              disabled={revokeApiKey.isPending}
              className="bg-[#c9201d] hover:bg-[#c9201d] focus:ring-[#c9201d]"
            >
              {revokeApiKey.isPending ? 'Revoking…' : 'Revoke key'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── SAML SSO + SCIM ───────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-ds-8 bg-[#ECF5FF]">
                <Network className="h-5 w-5 text-[#0D4BA8]" />
              </div>
              <div>
                <CardTitle className="text-lg">SAML single sign-on &amp; SCIM provisioning</CardTitle>
                <CardDescription className="mt-1 max-w-2xl">
                  Connect your identity provider (Okta, Azure AD, JumpCloud, Google) so
                  employees sign in with corporate credentials and are auto-provisioned
                  or de-provisioned as they join and leave. Group-to-role mappings keep
                  permissions in sync with your IdP.
                </CardDescription>
              </div>
            </div>
            {canManageSso && (
              <Button onClick={openSsoDialog}>
                {ssoConn ? 'Edit connection' : 'Configure SSO'}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {!canManageSso ? (
            <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              <ShieldAlert className="mx-auto mb-2 h-5 w-5" />
              Only the workspace primary owner can configure SSO.
            </div>
          ) : !ssoConn ? (
            <div className="rounded-md border border-dashed p-8 text-center">
              <Network className="mx-auto h-6 w-6 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">No SSO connection configured</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Click &quot;Configure SSO&quot; to link your IdP. You'll get a SCIM endpoint
                URL and a bearer token to plug into Okta / Azure AD.
              </p>
            </div>
          ) : (
            <>
              <section className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-md border p-4">
                  <div className="text-xs font-medium uppercase text-muted-foreground">Label</div>
                  <div className="mt-1 text-sm font-semibold">{ssoConn.label}</div>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant="outline" className="uppercase">{ssoConn.protocol}</Badge>
                    {ssoConn.enforce_sso ? (
                      <Badge className="bg-[#F5F3FF] text-[#52c49d] hover:bg-[#F5F3FF]" variant="secondary">
                        SSO enforced
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Optional</Badge>
                    )}
                  </div>
                </div>
                <div className="rounded-md border p-4">
                  <div className="text-xs font-medium uppercase text-muted-foreground">Issuer</div>
                  <div className="mt-1 truncate text-sm">{ssoConn.issuer ?? '—'}</div>
                  <div className="mt-2 text-xs font-medium uppercase text-muted-foreground">Metadata URL</div>
                  <div className="truncate text-xs text-muted-foreground">{ssoConn.metadata_url ?? '—'}</div>
                </div>
              </section>

              <section className="rounded-md border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">SCIM endpoint</h3>
                  {canManageScim && (
                    <Button size="sm" variant="outline" onClick={handleRotateScim} disabled={rotateScimToken.isPending}>
                      <RefreshCw className={`mr-2 h-3.5 w-3.5 ${rotateScimToken.isPending ? 'animate-spin' : ''}`} />
                      Rotate token
                    </Button>
                  )}
                </div>
                <div>
                  <Label className="text-xs uppercase text-muted-foreground">Endpoint URL</Label>
                  <div className="mt-1 flex items-center gap-2">
                    <Input readOnly value={scimEndpointUrl} className="font-mono text-xs" />
                    <Button size="icon" variant="outline" onClick={() => copyToken(scimEndpointUrl)}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div>
                  <Label className="text-xs uppercase text-muted-foreground">Bearer token</Label>
                  <div className="mt-1 flex items-center gap-2">
                    <Input
                      readOnly
                      value={ssoConn.has_scim_token
                        ? `${ssoConn.scim_token_prefix ?? 'vee_scim_****'}.••••••••••••••••••••••••`
                        : 'No token minted yet'}
                      className="font-mono text-xs"
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    The full bearer is only shown once, at creation or rotation. Paste it into
                    your IdP's SCIM provisioning settings immediately.
                  </p>
                </div>
              </section>

              {canManageScim && (
                <section>
                  <div className="mb-2 flex items-center gap-2">
                    <h3 className="text-sm font-semibold">SCIM groups from your IdP</h3>
                    <Badge variant="secondary">{scimGroups.length}</Badge>
                  </div>
                  {scimGroups.length === 0 ? (
                    <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                      Your IdP hasn't pushed any groups yet. Once provisioning is wired up,
                      groups appear here and you can map them to Vee roles.
                    </div>
                  ) : (
                    <div className="rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Group</TableHead>
                            <TableHead>External ID</TableHead>
                            <TableHead>Members</TableHead>
                            <TableHead>Last synced</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {scimGroups.map(g => (
                            <TableRow key={g.id}>
                              <TableCell className="font-medium">{g.display_name}</TableCell>
                              <TableCell className="font-mono text-xs text-muted-foreground">{g.external_id}</TableCell>
                              <TableCell>{g.member_count}</TableCell>
                              <TableCell className="text-sm text-muted-foreground">{formatRelative(g.updated_at)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </section>
              )}

              {canManageScim && (
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold">Group → role mappings</h3>
                      <Badge variant="secondary">{scimMappings.length}</Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { setMappingForm({ scim_group_id: '', workspace_role: 'member' }); setMappingDialogOpen(true); }}
                      disabled={scimGroups.length === 0}
                    >
                      <Plus className="mr-2 h-3.5 w-3.5" />
                      Add mapping
                    </Button>
                  </div>
                  {scimMappings.length === 0 ? (
                    <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                      No mappings yet. Users synced via SCIM get the default <code className="text-xs">member</code> workspace role.
                    </div>
                  ) : (
                    <div className="rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>SCIM group</TableHead>
                            <TableHead>Workspace role</TableHead>
                            <TableHead className="w-[1%] whitespace-nowrap text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {scimMappings.map(m => (
                            <TableRow key={m.id}>
                              <TableCell className="font-medium">{m.scim_group_name}</TableCell>
                              <TableCell>
                                {m.workspace_role
                                  ? <Badge variant="outline" className="capitalize">{m.workspace_role}</Badge>
                                  : <span className="text-xs text-muted-foreground">—</span>}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-[#c9201d] hover:text-[#c9201d]"
                                  onClick={() => setDeleteMappingTarget(m)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </section>
              )}

              {ssoConn.enforce_sso && (
                <div className="flex items-start gap-2 rounded-md border border-[#E1DBFF] bg-[#F5F3FF] p-3 text-sm text-[#594CE8]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <div>
                    <span className="font-medium">SSO is enforced.</span>{' '}
                    Only users signing in through this IdP can access the workspace.
                    Make sure at least one workspace owner has an active IdP session before
                    you log out, or you may lock yourself out.
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* ── SSO: configure dialog ──────────────────────────────────── */}
      <Dialog open={ssoDialogOpen} onOpenChange={setSsoDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{ssoConn ? 'Edit SSO connection' : 'Configure SSO connection'}</DialogTitle>
            <DialogDescription>
              Point Vee at your identity provider. On first create, a SCIM bearer token
              is minted and shown once — paste it into your IdP's provisioning settings.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="sso-label">Label</Label>
              <Input
                id="sso-label"
                placeholder="Primary IdP"
                value={ssoForm.label}
                onChange={e => setSsoForm(f => ({ ...f, label: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sso-issuer">Issuer / entity ID</Label>
              <Input
                id="sso-issuer"
                placeholder="https://idp.example.com"
                value={ssoForm.issuer}
                onChange={e => setSsoForm(f => ({ ...f, issuer: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sso-metadata">Metadata URL</Label>
              <Input
                id="sso-metadata"
                type="url"
                placeholder="https://idp.example.com/metadata.xml"
                value={ssoForm.metadata_url}
                onChange={e => setSsoForm(f => ({ ...f, metadata_url: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sso-clerk">Clerk connection ID <span className="text-muted-foreground">(optional)</span></Label>
              <Input
                id="sso-clerk"
                placeholder="idp_xxxxxxxxxxxx"
                value={ssoForm.clerk_connection_id}
                onChange={e => setSsoForm(f => ({ ...f, clerk_connection_id: e.target.value }))}
              />
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label className="text-sm font-medium">Enforce SSO</Label>
                <p className="text-xs text-muted-foreground">
                  Once enabled, password-only logins for this workspace are refused.
                </p>
              </div>
              <Switch
                checked={ssoForm.enforce_sso}
                onCheckedChange={v => setSsoForm(f => ({ ...f, enforce_sso: v }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSsoDialogOpen(false)} disabled={upsertSso.isPending}>
              Cancel
            </Button>
            <Button onClick={handleSaveSso} disabled={upsertSso.isPending}>
              {upsertSso.isPending ? 'Saving…' : ssoConn ? 'Save changes' : 'Create connection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── SCIM: one-time token reveal ────────────────────────────── */}
      <Dialog open={!!revealedScimToken} onOpenChange={o => { if (!o) setRevealedScimToken(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Copy your SCIM bearer token</DialogTitle>
            <DialogDescription>
              This is the only time Vee will show this token. Paste it into your IdP's
              SCIM provisioning settings now. If you lose it, rotate to issue a new one —
              the old one will stop working.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-2 rounded-md border border-[#E1DBFF] bg-[#F5F3FF] p-3 text-xs text-[#594CE8]">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              Treat this token like a password. Anyone with it can provision users into
              your workspace via SCIM.
            </div>
            <div className="space-y-2">
              <Label className="text-xs uppercase text-muted-foreground">Bearer token</Label>
              <div className="flex items-center gap-2">
                <Input readOnly value={revealedScimToken ?? ''} className="font-mono text-xs" />
                <Button size="icon" variant="outline" onClick={() => revealedScimToken && copyToken(revealedScimToken)}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs uppercase text-muted-foreground">Endpoint URL</Label>
              <div className="flex items-center gap-2">
                <Input readOnly value={scimEndpointUrl} className="font-mono text-xs" />
                <Button size="icon" variant="outline" onClick={() => copyToken(scimEndpointUrl)}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setRevealedScimToken(null)}>I've saved it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── SCIM: add mapping dialog ───────────────────────────────── */}
      <Dialog open={mappingDialogOpen} onOpenChange={setMappingDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add group → role mapping</DialogTitle>
            <DialogDescription>
              Members of this SCIM group will be granted the selected workspace role on
              next sync or sign-in.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>SCIM group</Label>
              <Select
                value={mappingForm.scim_group_id}
                onValueChange={v => setMappingForm(f => ({ ...f, scim_group_id: v }))}
              >
                <SelectTrigger><SelectValue placeholder="Pick a group" /></SelectTrigger>
                <SelectContent>
                  {scimGroups.map(g => (
                    <SelectItem key={g.id} value={g.id}>{g.display_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Workspace role</Label>
              <Select
                value={mappingForm.workspace_role}
                onValueChange={v => setMappingForm(f => ({ ...f, workspace_role: v as WorkspaceRole }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">Owner</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="guest">Guest</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMappingDialogOpen(false)} disabled={upsertMapping.isPending}>
              Cancel
            </Button>
            <Button onClick={handleSaveMapping} disabled={upsertMapping.isPending}>
              {upsertMapping.isPending ? 'Saving…' : 'Save mapping'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── SCIM: delete mapping confirm ───────────────────────────── */}
      <AlertDialog open={!!deleteMappingTarget} onOpenChange={o => { if (!o) setDeleteMappingTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this mapping?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteMappingTarget ? (
                <>
                  Members of <span className="font-medium">{deleteMappingTarget.scim_group_name}</span>{' '}
                  will no longer be auto-granted the
                  {' '}<span className="font-medium capitalize">{deleteMappingTarget.workspace_role ?? '—'}</span>{' '}
                  workspace role. Existing assignments are unaffected.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMapping.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteMapping}
              disabled={deleteMapping.isPending}
              className="bg-[#c9201d] hover:bg-[#c9201d] focus:ring-[#c9201d]"
            >
              {deleteMapping.isPending ? 'Removing…' : 'Remove mapping'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Impersonation: create dialog ───────────────────────────── */}
      <Dialog open={grantOpen} onOpenChange={o => { setGrantOpen(o); if (!o) resetGrantForm(); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create an impersonation grant</DialogTitle>
            <DialogDescription>
              Gives the named support agent time-bound access to act as a user in your workspace.
              Every action is logged with both the support agent and the impersonated user.
              <span className="mt-2 block font-medium text-foreground">
                Only the workspace primary owner can create this grant.
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="support-email">Support agent email</Label>
              <Input
                id="support-email"
                type="email"
                placeholder="support@vee.example"
                value={grantEmail}
                onChange={e => setGrantEmail(e.target.value)}
                autoComplete="off"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reason">
                Reason <span className="text-muted-foreground">(8–500 chars, stored in audit log)</span>
              </Label>
              <Textarea
                id="reason"
                placeholder="E.g. investigating missing webhook events in ticket #12345"
                value={grantReason}
                onChange={e => setGrantReason(e.target.value)}
                rows={3}
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground">{grantReason.trim().length}/500</p>
            </div>

            <div className="space-y-2">
              <Label>Duration</Label>
              <DurationPicker value={grantDuration} onChange={setGrantDuration} />
              <p className="text-xs text-muted-foreground">
                Maximum 24 hours. The grant expires automatically; you can revoke it sooner.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setGrantOpen(false)} disabled={createGrant.isPending}>
              Cancel
            </Button>
            <Button onClick={handleCreateGrant} disabled={createGrant.isPending}>
              {createGrant.isPending ? 'Creating…' : 'Create grant'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Impersonation: revoke confirm ──────────────────────────── */}
      <AlertDialog open={!!revokeTarget} onOpenChange={o => { if (!o) setRevokeTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke impersonation grant?</AlertDialogTitle>
            <AlertDialogDescription>
              {revokeTarget ? (
                <>
                  This immediately terminates any active session for
                  {' '}<span className="font-medium">{revokeTarget.support_agent_email}</span>.
                  The grant row remains in your audit log for compliance.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeGrant.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRevokeGrant}
              disabled={revokeGrant.isPending}
              className="bg-[#c9201d] hover:bg-[#c9201d] focus:ring-[#c9201d]"
            >
              {revokeGrant.isPending ? 'Revoking…' : 'Revoke grant'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── SIEM: create / edit dialog ─────────────────────────────── */}
      <Dialog open={isCreatingSiem} onOpenChange={o => { if (!o) closeSiemDialog(); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit SIEM endpoint' : 'Add SIEM endpoint'}</DialogTitle>
            <DialogDescription>
              Every audit event will be POSTed to this URL with an HMAC-SHA256 signature
              in the <code className="text-xs">X-Vee-Signature</code> header. Retries use
              exponential backoff up to 10 attempts.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="siem-label">Label</Label>
              <Input
                id="siem-label"
                placeholder="e.g. Production Splunk"
                value={siemForm.label}
                onChange={e => setSiemForm(f => ({ ...f, label: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="siem-url">Endpoint URL</Label>
              <Input
                id="siem-url"
                type="url"
                placeholder="https://siem.example.com/collect"
                value={siemForm.endpoint_url}
                onChange={e => setSiemForm(f => ({ ...f, endpoint_url: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>Format</Label>
              <Select
                value={siemForm.format}
                onValueChange={v => setSiemForm(f => ({ ...f, format: v as SiemFormat }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="generic_json">Generic JSON</SelectItem>
                  <SelectItem value="splunk_hec">Splunk HEC</SelectItem>
                  <SelectItem value="datadog">Datadog</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="siem-secret">
                Signing secret {editing
                  ? <span className="text-muted-foreground">(leave blank to keep current)</span>
                  : <span className="text-muted-foreground">(min 16 chars)</span>}
              </Label>
              <Input
                id="siem-secret"
                type="password"
                placeholder={editing ? '••••••••••••••••' : 'Minimum 16 characters'}
                value={siemForm.signing_secret}
                onChange={e => setSiemForm(f => ({ ...f, signing_secret: e.target.value }))}
                autoComplete="new-password"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="siem-filter">
                Event filter <span className="text-muted-foreground">(comma-separated prefixes; blank = all)</span>
              </Label>
              <Input
                id="siem-filter"
                placeholder="e.g. workspace_, impersonation., integration."
                value={siemForm.event_filter_text}
                onChange={e => setSiemForm(f => ({ ...f, event_filter_text: e.target.value }))}
              />
            </div>

            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label className="text-sm font-medium">Active</Label>
                <p className="text-xs text-muted-foreground">Pause to stop streaming without deleting the endpoint.</p>
              </div>
              <Switch
                checked={siemForm.is_active}
                onCheckedChange={v => setSiemForm(f => ({ ...f, is_active: v }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeSiemDialog} disabled={upsertConfig.isPending}>Cancel</Button>
            <Button onClick={handleSiemSubmit} disabled={upsertConfig.isPending}>
              {upsertConfig.isPending ? 'Saving…' : editing ? 'Save changes' : 'Add endpoint'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── SIEM: delete confirm ──────────────────────────────────── */}
      <AlertDialog open={!!deleteTarget} onOpenChange={o => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove SIEM endpoint?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget ? (
                <>
                  New events will no longer stream to <span className="font-medium">{deleteTarget.label}</span>.
                  Any pending deliveries in the outbox will be dropped. Past audit rows remain in Vee's audit log.
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteConfig.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleSiemDelete}
              disabled={deleteConfig.isPending}
              className="bg-[#c9201d] hover:bg-[#c9201d] focus:ring-[#c9201d]"
            >
              {deleteConfig.isPending ? 'Removing…' : 'Remove endpoint'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Impersonation grants table (Phase I) ────────────────────────────────
function GrantTable({
  grants,
  onRevoke,
  canRevoke = false,
}: {
  grants: ImpersonationGrant[];
  onRevoke?: (g: ImpersonationGrant) => void;
  canRevoke?: boolean;
}) {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Support agent</TableHead>
            <TableHead>Reason</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Created</TableHead>
            <TableHead className="w-[1%] whitespace-nowrap text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {grants.map(g => (
            <TableRow key={g.id}>
              <TableCell className="font-medium">{g.support_agent_email}</TableCell>
              <TableCell className="max-w-md text-sm text-muted-foreground">
                <span className="line-clamp-2">{g.reason}</span>
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <Badge className={STATE_BADGE[g.state]} variant="secondary">
                    {g.state}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatExpiry(g.expires_at, g.state)}
                  </span>
                </div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {new Date(g.created_at).toLocaleString()}
              </TableCell>
              <TableCell className="text-right">
                {canRevoke && onRevoke ? (
                  <Button size="sm" variant="outline" onClick={() => onRevoke(g)}>
                    <Ban className="mr-2 h-3.5 w-3.5" />
                    Revoke
                  </Button>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
