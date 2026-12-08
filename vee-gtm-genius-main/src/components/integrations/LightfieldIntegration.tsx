import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import {
  Mic,
  Building2,
  Users,
  Video,
  Database,
  Search,
  ExternalLink,
  Wand2,
  AlertTriangle,
  Target,
  TrendingDown,
  Award,
} from '@/components/icons/ds';
import { Loader2 } from 'lucide-react';
import { VeeActivity, VeeTrendingUp } from '@/components/icons/VeeIcons';
import {
  IntegrationPageHeader,
  IntegrationConnectionCard,
  IntegrationCapabilitiesCard,
  IntegrationSyncCard,
} from './shared';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';

interface LightfieldIntegrationProps {
  productId: string;
  productName?: string;
}

interface Integration {
  id: string;
  account_name: string;
  connection_data: Record<string, unknown> | null;
  last_synced_at: string | null;
  created_at: string;
}

interface SyncLog {
  id: string;
  sync_type: string;
  status: string;
  records_processed: number;
  records_created: number;
  records_updated: number;
  error_message: string;
  started_at: string;
  completed_at: string;
  sync_source?: string | null;
  sync_run_id?: string | null;
}

const SYNC_TYPES = [
  'accounts',
  'contacts',
  'opportunities',
  'meetings',
  'notes',
  'tasks',
] as const;

export function LightfieldIntegration({ productId, productName }: LightfieldIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [counts, setCounts] = useState({
    accounts:      0,
    contacts:      0,
    opportunities: 0,
    meetings:      0,
    transcripts:   0,
    notes:         0,
    tasks:         0,
  });
  const [apiKey, setApiKey] = useState('');
  const [updateKey, setUpdateKey] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isUpdatingKey, setIsUpdatingKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { user } = useAuth();

  const loadIntegration = async () => {
    if (!user?.id) return;
    try {
      const { data: rows, error } = await (supabase as any)
        .rpc('get_integrations_for_product' as never, {
          p_user_id:    user.id,
          p_product_id: productId,
        });
      if (error) throw error;
      const data = (((rows as Array<Record<string, unknown>>) ?? [])
        .find(i => (i as { integration_type: string }).integration_type === 'lightfield') as unknown) as
          | Integration | null;
      setIntegration(data ?? null);

      if (data) {
        // Sync logs
        const { data: rpcLogs, error: rpcError } = await (supabase as any)
          .rpc('get_lightfield_sync_logs' as never, {
            p_user_id: user.id,
            p_integration_id: data.id,
          });
        if (!rpcError) setSyncLogs((rpcLogs as SyncLog[]) ?? []);

        // Object counts for the status panel — uses a SECURITY DEFINER RPC
        // because the lightfield_* RLS policies check auth.uid(), which is
        // null when the user is authenticated via Clerk (everywhere in Vee).
        // Direct table reads from this page silently return 0 even after a
        // successful sync — the sync_logs RPC bypassed this so the chips
        // worked while the status panel didn't.
        const { data: countsRow, error: countsErr } = await (supabase as any)
          .rpc('get_lightfield_record_counts' as never, {
            p_user_id: user.id,
            p_integration_id: data.id,
          });
        if (countsErr) {
          console.error('[lightfield] counts RPC failed', countsErr);
        }
        const c = ((countsRow as Array<Record<string, number>>) ?? [])[0] ?? {};
        setCounts({
          accounts:      Number(c.accounts      ?? 0),
          contacts:      Number(c.contacts      ?? 0),
          opportunities: Number(c.opportunities ?? 0),
          meetings:      Number(c.meetings      ?? 0),
          transcripts:   Number(c.transcripts   ?? 0),
          notes:         Number(c.notes         ?? 0),
          tasks:         Number(c.tasks         ?? 0),
        });
      }
    } catch (err) {
      console.error('[lightfield] load failed', err);
    } finally {
      setLoading(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadIntegration(); }, [productId, user?.id]);

  // Poll while a sync is running so the live counts update
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const hasRunning = syncLogs.some(l => l.status === 'running');
    if (!hasRunning) return;
    const interval = setInterval(loadIntegration, 3000);
    return () => clearInterval(interval);
  }, [syncLogs]);

  const handleConnect = async () => {
    if (!apiKey.trim()) {
      toast({
        title: 'API key required',
        description: 'Paste your Lightfield API key (starts with sk_lf_…).',
        variant: 'destructive',
      });
      return;
    }
    setIsConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('lightfield-connect', {
        body: { product_id: productId, api_key: apiKey.trim() },
      });
      if (error) throw error;
      if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
      toast({
        title: 'Lightfield connected',
        description: 'Workspace linked. Kick off the first sync below to pull data.',
      });
      setApiKey('');
      setTimeout(loadIntegration, 800);
    } catch (err) {
      console.error('[lightfield] connect failed', err);
      toast({
        title: 'Connection failed',
        description: (err as Error).message ?? 'Could not validate the Lightfield API key.',
        variant: 'destructive',
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleUpdateKey = async () => {
    if (!updateKey.trim()) return;
    setIsUpdatingKey(true);
    try {
      const { data, error } = await supabase.functions.invoke('lightfield-connect', {
        body: { product_id: productId, api_key: updateKey.trim() },
      });
      if (error) throw error;
      if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
      toast({ title: 'API key updated', description: 'New Lightfield key validated and stored.' });
      setUpdateKey('');
      setTimeout(loadIntegration, 800);
    } catch (err) {
      toast({
        title: 'Update failed',
        description: (err as Error).message ?? 'Could not validate the new key.',
        variant: 'destructive',
      });
    } finally {
      setIsUpdatingKey(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;
    setIsSyncing(true);
    try {
      const { error } = await supabase.functions.invoke('lightfield-sync', {
        body: {
          integration_id: integration.id,
          sync_types:     SYNC_TYPES,
          sync_source:    'manual',
        },
      });
      if (error) throw error;
      toast({ title: 'Sync complete', description: 'Lightfield data refreshed.' });
    } catch (err) {
      toast({
        title: 'Sync failed',
        description: (err as Error).message ?? 'Lightfield sync failed.',
        variant: 'destructive',
      });
    } finally {
      await loadIntegration();
      setIsSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    if (!integration || !user?.id) return;
    try {
      const { error } = await (supabase as any).rpc('delete_integration', {
        p_user_id:        user.id,
        p_integration_id: integration.id,
      });
      if (error) throw error;
      toast({ title: 'Disconnected', description: 'Lightfield workspace has been disconnected.' });
      setIntegration(null);
      setSyncLogs([]);
    } catch (err) {
      toast({
        title: 'Error',
        description: (err as Error).message ?? 'Failed to disconnect Lightfield.',
        variant: 'destructive',
      });
    }
  };

  const capabilities = [
    { icon: <Building2 className="h-4 w-4" />, title: 'CRM objects',
      description: 'Sync accounts, contacts, opportunities, tasks and notes — plus any custom objects defined in your Lightfield workspace.' },
    { icon: <Video className="h-4 w-4" />, title: 'Meeting transcripts',
      description: 'Index every recorded meeting with full transcript, AI summary, sentiment trajectory and speaker separation.' },
    { icon: <Wand2 className="h-4 w-4" />, title: 'Workflow triggers',
      description: 'Use Lightfield lifecycle events (stage changes, risk score updates, workflow completions) as native STAR triggers.' },
    { icon: <Database className="h-4 w-4" />, title: 'Knowledge sync',
      description: 'Push battlecards, ICPs, personas, launch briefs and competitive research into Lightfield knowledge areas.' },
    { icon: <VeeActivity className="h-4 w-4" />, title: 'Lifecycle intelligence',
      description: 'Read before/after deltas on every record change to power slippage detection, recovery plans and forecast confidence.' },
    { icon: <Search className="h-4 w-4" />, title: 'Semantic retrieval',
      description: 'Ask natural-language questions over transcripts: pricing concerns, churn language, competitor mentions, expansion intent.' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src={getIntegrationIcon('Lightfield')} alt="Lightfield" className="h-8 w-8 object-contain rounded-md" />}
        name="Lightfield"
        description="Transform meetings, workflows, transcripts and CRM activity into live GTM intelligence."
        isConnected={!!integration}
      />

      <LightfieldBadgeRow />

      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration?.account_name}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Paste a Lightfield API key from <span className="font-mono">Settings → API keys</span>.
              Vee stores the key encrypted and uses it only from server-side code. Required scopes
              are listed below.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                type="password"
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
                placeholder="sk_lf_…"
                className="font-mono text-xs flex-1"
                onKeyDown={e => { if (e.key === 'Enter') handleConnect(); }}
              />
              <Button onClick={handleConnect} disabled={isConnecting || !apiKey.trim()} className="gap-2 shrink-0">
                {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
                Connect Lightfield{productName ? ` to ${productName}` : ''}
              </Button>
            </div>
          </div>
        }
        additionalInfo={
          integration && (
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Input
                type="password"
                value={updateKey}
                onChange={e => setUpdateKey(e.target.value)}
                placeholder="Rotate API key…"
                className="font-mono text-xs flex-1"
              />
              <Button
                variant="outline"
                onClick={handleUpdateKey}
                disabled={isUpdatingKey || !updateKey.trim()}
                className="shrink-0"
              >
                {isUpdatingKey ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Update key'}
              </Button>
            </div>
          )
        }
      />

      <IntegrationCapabilitiesCard capabilities={capabilities} />

      <LightfieldStatusCard integration={integration} counts={counts} />

      {integration && (
        <IntegrationSyncCard
          lastSyncedAt={integration.last_synced_at}
          logs={syncLogs}
          onSyncNow={handleSync}
          isSyncing={isSyncing}
          integrationName="Lightfield"
          integrationLogo={getIntegrationIcon('Lightfield')}
        />
      )}

      <LightfieldScopesCard />

      <LightfieldTriggersCard />

      <LightfieldKnowledgeMappingCard integrationId={integration?.id} />

      <LightfieldAgentCatalogue />
    </div>
  );
}

// ─── Badges (PRD §8) ────────────────────────────────────────────────────────────

const BADGES = [
  { icon: Mic,          label: 'Transcript Intelligence' },
  { icon: Wand2,        label: 'Workflow Triggers' },
  { icon: Database,     label: 'Knowledge Sync' },
  { icon: VeeActivity,  label: 'Lifecycle Intelligence' },
  { icon: Search,       label: 'Semantic Retrieval' },
] as const;

function LightfieldBadgeRow() {
  return (
    <div className="flex flex-wrap gap-2">
      {BADGES.map(({ icon: Icon, label }) => (
        <span
          key={label}
          className={cn(
            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full',
            'text-[10px] font-semibold uppercase tracking-wider',
            'bg-[#E1DBFF] text-[#594CE8] border border-[#594CE8]/15',
          )}
        >
          <Icon className="h-3 w-3" />
          {label}
        </span>
      ))}
    </div>
  );
}

// ─── Live status panel ──────────────────────────────────────────────────────────

function LightfieldStatusCard({
  integration,
  counts,
}: {
  integration: Integration | null;
  counts: {
    accounts: number; contacts: number; opportunities: number; meetings: number;
    transcripts: number; notes: number; tasks: number;
  };
}) {
  const cd = (integration?.connection_data ?? {}) as Record<string, unknown>;

  const rows: { label: string; value: string }[] = integration
    ? [
        { label: 'Workspace',           value: integration.account_name || '—' },
        { label: 'API version',         value: String(cd.api_version ?? '—') },
        { label: 'Last validated',      value: cd.validated_at ? new Date(String(cd.validated_at)).toLocaleString() : '—' },
        { label: 'Last sync',           value: integration.last_synced_at ? new Date(integration.last_synced_at).toLocaleString() : 'Never' },
        { label: 'Accounts',            value: counts.accounts.toLocaleString() },
        { label: 'Contacts',            value: counts.contacts.toLocaleString() },
        { label: 'Opportunities',       value: counts.opportunities.toLocaleString() },
        { label: 'Meetings indexed',    value: counts.meetings.toLocaleString() },
        { label: 'Transcripts indexed', value: counts.transcripts.toLocaleString() },
        { label: 'Notes',               value: counts.notes.toLocaleString() },
        { label: 'Tasks',               value: counts.tasks.toLocaleString() },
      ]
    : [
        { label: 'Workspace',               value: 'Not yet connected' },
        { label: 'Scopes granted',          value: '0 of 9' },
        { label: 'Sync status',             value: 'Idle' },
        { label: 'Last sync',               value: 'Never' },
        { label: 'Accounts',                value: '0' },
        { label: 'Contacts',                value: '0' },
        { label: 'Opportunities',           value: '0' },
        { label: 'Meetings indexed',        value: '0' },
        { label: 'Transcripts indexed',     value: '0' },
        { label: 'Knowledge files indexed', value: '0' },
      ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Connection status
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
          {rows.map(({ label, value }) => (
            <div
              key={label}
              className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-b-0"
            >
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-xs font-medium text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

// ─── OAuth scopes ───────────────────────────────────────────────────────────────

const SCOPES: { scope: string; purpose: string }[] = [
  { scope: 'accounts:read',        purpose: 'Read companies and account records' },
  { scope: 'contacts:read',        purpose: 'Read contact records and personas' },
  { scope: 'opportunities:read',   purpose: 'Read deals, pipelines and forecasts' },
  { scope: 'meetings:read',        purpose: 'Read meetings, recordings and transcripts' },
  { scope: 'notes:read',           purpose: 'Read notes attached to records' },
  { scope: 'tasks:read',           purpose: 'Read tasks attached to records' },
  { scope: 'members:read',         purpose: 'Map owners, assignees and users' },
  { scope: 'lists:read',           purpose: 'Read user-defined lists for segmentation' },
  { scope: 'opportunities:update', purpose: 'Update stage, forecast, risk and properties' },
  { scope: 'notes:create',         purpose: 'Append AI summaries and timeline notes' },
  { scope: 'notes:update',         purpose: 'Edit appended notes when re-running' },
  { scope: 'tasks:create',         purpose: 'Generate follow-up, renewal and escalation tasks' },
  { scope: 'tasks:update',         purpose: 'Reassign or close tasks programmatically' },
  { scope: 'contacts:update',      purpose: 'Update persona classification and buying-committee role' },
  { scope: 'accounts:update',      purpose: 'Tag accounts with health/risk flags' },
  { scope: 'meetings:update',      purpose: 'Attach AI summaries to meeting records' },
  { scope: 'files:create',         purpose: 'Upload battlecards and enablement assets' },
  { scope: 'files:read',           purpose: 'Read assets back during regeneration cycles' },
  { scope: 'meetings:create',      purpose: 'Sync Vee-generated meeting notes back to Lightfield' },
];

function LightfieldScopesCard() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          OAuth scopes
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <p className="text-xs text-muted-foreground mb-3">
          Lightfield issues object-scoped API keys split by create / update / read. Issue one
          dedicated key for Vee with the narrowest set you need from below. Vee will not request
          a scope it doesn't use.
        </p>
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {SCOPES.map(({ scope, purpose }) => (
            <div
              key={scope}
              className="flex items-start justify-between gap-4 rounded-ds-8 border border-border/50 p-3"
            >
              <code className="text-[11px] font-mono font-semibold text-[#594CE8] shrink-0">
                {scope}
              </code>
              <p className="text-xs text-muted-foreground text-right">{purpose}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── STAR trigger types (PRD §4) ────────────────────────────────────────────────

const TRIGGER_GROUPS: { title: string; items: string[] }[] = [
  { title: 'Object lifecycle',  items: ['Opportunity stage changed', 'Contact created', 'Meeting completed', 'Risk score updated'] },
  { title: 'Workflow completion', items: ['Workflow failed', 'Workflow completed', 'Human approval requested'] },
  { title: 'Transcript signals', items: ['Competitor mentioned', 'Procurement delay detected', 'Churn language detected', 'Expansion intent detected'] },
  { title: 'Scheduled',          items: ['Daily', 'Weekly', 'Monthly', 'Rolling intervals'] },
];

function LightfieldTriggersCard() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          STAR trigger types
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <p className="text-xs text-muted-foreground mb-3">
          Lightfield exposes before/after values on every lifecycle event, so STAR workflows can
          reason about <em>why</em> a record changed — not just <em>that</em> it did.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TRIGGER_GROUPS.map(({ title, items }) => (
            <div key={title} className="rounded-ds-8 border border-border/50 p-3">
              <p className="text-xs font-semibold text-foreground mb-2">{title}</p>
              <ul className="space-y-1">
                {items.map(item => (
                  <li key={item} className="text-xs text-muted-foreground flex items-start gap-1.5">
                    <span className="text-[#594CE8] mt-1 shrink-0">•</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Knowledge area mapping (PRD §6) ────────────────────────────────────────────

function LightfieldKnowledgeMappingCard({ integrationId }: { integrationId?: string }) {
  const [battlecardArea, setBattlecardArea] = useState('');
  const [icpArea,        setIcpArea]        = useState('');
  const [personaArea,    setPersonaArea]    = useState('');
  const [launchArea,     setLaunchArea]     = useState('');
  const [saving,         setSaving]         = useState(false);
  const { toast } = useToast();

  // We persist mapping back to integrations.connection_data.knowledge_areas
  // — same convention HubSpot/Pipedrive use for selected pipelines.
  useEffect(() => {
    if (!integrationId) return;
    (supabase as any).from('integrations')
      .select('connection_data')
      .eq('id', integrationId)
      .maybeSingle()
      .then(({ data }) => {
        const ka = (data as { connection_data?: { knowledge_areas?: Record<string, string> } } | null)
          ?.connection_data?.knowledge_areas ?? {};
        setBattlecardArea(ka.battlecards ?? '');
        setIcpArea       (ka.icp         ?? '');
        setPersonaArea   (ka.personas    ?? '');
        setLaunchArea    (ka.launch      ?? '');
      });
  }, [integrationId]);

  const handleSave = async () => {
    if (!integrationId) return;
    setSaving(true);
    try {
      const { data: cur } = await (supabase as any).from('integrations')
        .select('connection_data')
        .eq('id', integrationId)
        .maybeSingle();
      const base = ((cur as { connection_data?: Record<string, unknown> } | null)?.connection_data ?? {}) as Record<string, unknown>;
      const next = {
        ...base,
        knowledge_areas: {
          battlecards: battlecardArea.trim() || null,
          icp:         icpArea.trim()        || null,
          personas:    personaArea.trim()    || null,
          launch:      launchArea.trim()     || null,
        },
      };
      const { error } = await (supabase as any).from('integrations')
        .update({ connection_data: next })
        .eq('id', integrationId);
      if (error) throw error;
      toast({ title: 'Knowledge mapping saved', description: 'Generated assets will route to the configured areas.' });
    } catch (err) {
      toast({
        title: 'Save failed',
        description: (err as Error).message ?? 'Could not save knowledge mapping.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Knowledge area mapping
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        <p className="text-xs text-muted-foreground">
          Pick which Lightfield knowledge area receives each class of Vee-generated asset. Leave
          blank to skip sync for that asset type. IDs come from your Lightfield workspace's
          Knowledge settings page.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { label: 'Battlecards',          v: battlecardArea, set: setBattlecardArea },
            { label: 'ICP documents',        v: icpArea,        set: setIcpArea },
            { label: 'Personas',             v: personaArea,    set: setPersonaArea },
            { label: 'Launch & enablement',  v: launchArea,     set: setLaunchArea },
          ].map(({ label, v, set }) => (
            <label key={label} className="text-xs space-y-1.5">
              <span className="text-muted-foreground">{label}</span>
              <Input
                value={v}
                onChange={e => set(e.target.value)}
                placeholder="knowledge_area_id"
                className="font-mono text-xs"
                disabled={!integrationId}
              />
            </label>
          ))}
        </div>
        <div className="flex justify-end">
          <Button
            size="sm"
            onClick={handleSave}
            disabled={!integrationId || saving}
            className="gap-2"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Save mapping
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Agent catalogue ────────────────────────────────────────────────────────────

const AGENTS: { icon: React.ReactNode; name: string; description: string }[] = [
  { icon: <AlertTriangle className="h-4 w-4" />, name: 'Meeting Objection Analyzer',
    description: 'Analyses transcripts for recurring objections and updates battlecards automatically.' },
  { icon: <TrendingDown className="h-4 w-4" />, name: 'Deal Slippage Predictor',
    description: 'Uses transcript sentiment and lifecycle deltas to predict forecast risk before the rep sees it.' },
  { icon: <VeeTrendingUp className="h-4 w-4" />, name: 'Expansion Signal Detector',
    description: 'Finds buying intent across meetings and account activity to surface upsell opportunities.' },
  { icon: <Award className="h-4 w-4" />, name: 'Executive Call Briefing Agent',
    description: 'Generates strategic summaries for leadership from all recent enterprise calls.' },
  { icon: <Users className="h-4 w-4" />, name: 'Persona Drift Detector',
    description: 'Detects changes in stakeholder roles and buying committees as deals progress.' },
  { icon: <Target className="h-4 w-4" />, name: 'Competitive Threat Sentinel',
    description: 'Tracks competitor mentions across every meeting and opportunity in real time.' },
];

function LightfieldAgentCatalogue() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <Wand2 className="h-3.5 w-3.5" />
            Agents enabled by Lightfield
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {AGENTS.map(agent => (
            <div key={agent.name} className="flex items-start gap-3 rounded-ds-8 border border-border/50 p-3">
              <div className="shrink-0 mt-0.5 [&_svg]:!text-[#594CE8]">{agent.icon}</div>
              <div>
                <p className="text-sm font-medium">{agent.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{agent.description}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
