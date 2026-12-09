import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Briefcase, Building2, Users, FileText, Package, AlertCircle, RefreshCw, Clock } from "@/components/icons/ds";
import { CalendarCheck, StickyNote, Loader2, Radio } from "lucide-react";
import { VeeCircleCheck, VeeTrendingUp } from '@/components/icons/VeeIcons';
import { supabase } from '@/integrations/supabase/client';

// Pipedrive-specific audit card (v1.1).
//
// Replaces the generic IntegrationSyncCard for Pipedrive with a richer surface:
//   * Connection health chip (token expiry, api_domain)
//   * Per-object record counts (deals, persons, orgs, activities, notes, files,
//     leads, products, pipelines, stages)
//   * Webhook subscription status (one row per object with last delivery time)
//   * Recent webhook event feed (last 10 deliveries with action + object)
//   * Sync timeline (same session grouping as IntegrationSyncCard)

interface SyncLog {
  id: string;
  sync_type: string;
  status: string;
  started_at: string;
  completed_at?: string | null;
  records_created?: number | null;
  records_updated?: number | null;
  records_processed?: number | null;
  error_message?: string | null;
  sync_source?: string | null;
}

interface ObjectCounts {
  deals: number;
  persons: number;
  organizations: number;
  activities: number;
  notes: number;
  files: number;
  leads: number;
  products: number;
  pipelines: number;
  stages: number;
}

interface WebhookSubscription {
  id: string;
  pipedrive_webhook_id: string;
  event_action: string;
  event_object: string;
  is_active: boolean;
  last_delivery_at: string | null;
  last_delivery_status: string | null;
  last_error_message: string | null;
}

interface WebhookEvent {
  id: string;
  event_action: string | null;
  event_object: string | null;
  object_id: string | null;
  processed: boolean;
  processing_error: string | null;
  received_at: string;
}

interface PipedriveAuditCardProps {
  integrationId: string;
  apiDomain?: string;
  tokenExpiresAt?: string | null;
  lastSyncedAt?: string | null;
  logs?: SyncLog[];
  onSyncNow?: () => void;
  isSyncing?: boolean;
}

// ── Small pretty helpers ────────────────────────────────────────────────
function fmt(n: number | null | undefined) {
  return n == null ? '—' : n.toLocaleString();
}

function relativeTime(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return 'In the future';
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

const OBJECT_META: Record<string, { label: string; icon: React.ElementType; accent: string }> = {
  deal:         { label: 'Deals',         icon: VeeTrendingUp,    accent: 'text-[#52c49d]' },
  deals:        { label: 'Deals',         icon: VeeTrendingUp,    accent: 'text-[#52c49d]' },
  person:       { label: 'Persons',       icon: Users,         accent: 'text-[#0D4BA8]' },
  persons:      { label: 'Persons',       icon: Users,         accent: 'text-[#0D4BA8]' },
  organization: { label: 'Organizations', icon: Building2,     accent: 'text-[#0D4BA8]' },
  organizations:{ label: 'Organizations', icon: Building2,     accent: 'text-[#0D4BA8]' },
  activity:     { label: 'Activities',    icon: CalendarCheck, accent: 'text-[#594CE8]' },
  activities:   { label: 'Activities',    icon: CalendarCheck, accent: 'text-[#594CE8]' },
  note:         { label: 'Notes',         icon: StickyNote,    accent: 'text-[#c9201d]' },
  notes:        { label: 'Notes',         icon: StickyNote,    accent: 'text-[#c9201d]' },
  file:         { label: 'Files',         icon: FileText,      accent: 'text-[#676597]' },
  files:        { label: 'Files',         icon: FileText,      accent: 'text-[#676597]' },
  lead:         { label: 'Leads',         icon: Briefcase,     accent: 'text-[#594CE8]' },
  leads:        { label: 'Leads',         icon: Briefcase,     accent: 'text-[#594CE8]' },
  product:      { label: 'Products',      icon: Package,       accent: 'text-[#0D4BA8]' },
  products:     { label: 'Products',      icon: Package,       accent: 'text-[#0D4BA8]' },
};

// ── Component ───────────────────────────────────────────────────────────
export function PipedriveAuditCard({
  integrationId,
  apiDomain,
  tokenExpiresAt,
  lastSyncedAt,
  logs = [],
  onSyncNow,
  isSyncing,
}: PipedriveAuditCardProps) {
  const [counts, setCounts] = useState<ObjectCounts | null>(null);
  const [webhooks, setWebhooks] = useState<WebhookSubscription[]>([]);
  const [webhookEvents, setWebhookEvents] = useState<WebhookEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAudit = async () => {
    try {
      const [countsRes, subsRes, eventsRes] = await Promise.all([
        supabase.rpc('get_pipedrive_object_counts' as any, { p_integration_id: integrationId }),
        supabase.rpc('get_pipedrive_webhook_subscriptions' as any, { p_integration_id: integrationId }),
        supabase.rpc('get_pipedrive_webhook_events' as any, { p_integration_id: integrationId, p_limit: 10 }),
      ]);

      if (countsRes.data && Array.isArray(countsRes.data) && countsRes.data.length > 0) {
        const r = (countsRes.data[0] as any) ?? {};
        setCounts({
          deals:         Number(r.deals ?? 0),
          persons:       Number(r.persons ?? 0),
          organizations: Number(r.organizations ?? 0),
          activities:    Number(r.activities ?? 0),
          notes:         Number(r.notes ?? 0),
          files:         Number(r.files ?? 0),
          leads:         Number(r.leads ?? 0),
          products:      Number(r.products ?? 0),
          pipelines:     Number(r.pipelines ?? 0),
          stages:        Number(r.stages ?? 0),
        });
      }

      setWebhooks((subsRes.data as WebhookSubscription[] | null) ?? []);
      setWebhookEvents((eventsRes.data as WebhookEvent[] | null) ?? []);
    } catch (err) {
      console.error('Failed to load Pipedrive audit:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAudit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [integrationId]);

  // Refresh counts + webhook event feed when a sync finishes
  useEffect(() => {
    if (!isSyncing) loadAudit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSyncing]);

  // Token health
  const tokenExpiresMs = tokenExpiresAt ? new Date(tokenExpiresAt).getTime() : 0;
  const tokenExpired = tokenExpiresMs && tokenExpiresMs < Date.now();
  const tokenExpiringSoon = tokenExpiresMs && !tokenExpired && tokenExpiresMs - Date.now() < 5 * 60_000;

  const activeWebhooks = webhooks.filter((w) => w.is_active).length;
  const totalWebhooks = webhooks.length;
  const webhookHealth =
    totalWebhooks === 0
      ? 'not-configured'
      : activeWebhooks === totalWebhooks
      ? 'healthy'
      : activeWebhooks > 0
      ? 'degraded'
      : 'down';

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div>
          <CardTitle className="text-base">Pipedrive Audit</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            Connection health, record counts, webhook subscriptions, and sync history.
          </p>
        </div>
        {onSyncNow && (
          <Button onClick={onSyncNow} disabled={!!isSyncing} size="sm" variant="outline" className="gap-2">
            {isSyncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {isSyncing ? 'Syncing…' : 'Sync Now'}
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-6">
        {/* ── Connection health chips ───────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Token */}
          <div className="rounded-ds-8 border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Access Token
              </span>
            </div>
            <p className="text-sm font-semibold">
              {tokenExpired ? (
                <span className="text-[#c9201d]">Expired</span>
              ) : tokenExpiringSoon ? (
                <span className="text-[#594CE8]">Expiring soon</span>
              ) : (
                <span className="text-[#52c49d]">Valid</span>
              )}
            </p>
            {tokenExpiresAt && (
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {tokenExpired ? 'Expired' : 'Expires'} {relativeTime(tokenExpiresAt)}
              </p>
            )}
          </div>

          {/* API domain */}
          <div className="rounded-ds-8 border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Radio className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                API Domain
              </span>
            </div>
            <p className="text-sm font-mono truncate" title={apiDomain ?? '—'}>
              {apiDomain ? apiDomain.replace(/^https?:\/\//, '') : '—'}
            </p>
          </div>

          {/* Webhook health */}
          <div className="rounded-ds-8 border border-border bg-muted/30 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Radio className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Webhooks
              </span>
            </div>
            <p className="text-sm font-semibold">
              {webhookHealth === 'healthy' && (
                <span className="text-[#52c49d]">{activeWebhooks}/{totalWebhooks} active</span>
              )}
              {webhookHealth === 'degraded' && (
                <span className="text-[#594CE8]">{activeWebhooks}/{totalWebhooks} active</span>
              )}
              {webhookHealth === 'down' && <span className="text-[#c9201d]">All failing</span>}
              {webhookHealth === 'not-configured' && <span className="text-muted-foreground">Not registered</span>}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Last sync {relativeTime(lastSyncedAt)}
            </p>
          </div>
        </div>

        {/* ── Per-object counts ─────────────────────────────────── */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Record Counts
          </p>
          {loading ? (
            <div className="py-4 flex justify-center">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : counts ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['deals', 'persons', 'organizations', 'activities', 'notes', 'files', 'leads', 'products'] as const).map(
                (key) => {
                  const meta = OBJECT_META[key];
                  const Icon = meta.icon;
                  return (
                    <div key={key} className="rounded-ds-8 border border-border bg-muted/20 px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-muted-foreground mb-1">
                        <Icon className={`h-3 w-3 ${meta.accent}`} />
                        <span className="text-[9px] uppercase tracking-wider">{meta.label}</span>
                      </div>
                      <p className="text-lg font-bold text-foreground">{fmt(counts[key])}</p>
                    </div>
                  );
                },
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic">No counts available.</p>
          )}
        </div>

        {/* ── Webhook subscriptions table ───────────────────────── */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Webhook Subscriptions
          </p>
          {webhooks.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">
              No webhook subscriptions registered yet. If you're a Pipedrive admin, reconnect the integration to register them automatically.
            </p>
          ) : (
            <div className="space-y-1.5">
              {webhooks.map((w) => {
                const meta = OBJECT_META[w.event_object] ?? OBJECT_META.deal;
                const Icon = meta.icon;
                return (
                  <div key={w.id} className="flex items-center justify-between rounded-ds-8 border border-border bg-muted/20 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Icon className={`h-3.5 w-3.5 ${meta.accent}`} />
                      <span className="text-xs font-medium capitalize">{w.event_object}</span>
                      <span className="text-[10px] text-muted-foreground">· {w.event_action === '*' ? 'all events' : w.event_action}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {w.is_active ? (
                        <VeeCircleCheck className="h-3.5 w-3.5 text-[#52c49d]" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-[#c9201d]" />
                      )}
                      <span className="text-[10px] text-muted-foreground">
                        {w.last_delivery_at ? relativeTime(w.last_delivery_at) : 'No deliveries'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Recent webhook deliveries ─────────────────────────── */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Recent Webhook Events
          </p>
          {webhookEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">No webhook deliveries recorded yet.</p>
          ) : (
            <div className="space-y-1">
              {webhookEvents.map((e) => (
                <div key={e.id} className="flex items-center justify-between rounded-md bg-muted/20 px-2 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    {e.processed ? (
                      <VeeCircleCheck className="h-3 w-3 text-[#52c49d] shrink-0" />
                    ) : (
                      <AlertCircle className="h-3 w-3 text-[#c9201d] shrink-0" />
                    )}
                    <span className="text-xs font-medium capitalize truncate">
                      {e.event_action ?? '?'} {e.event_object ?? '?'}
                    </span>
                    {e.object_id && (
                      <span className="text-[10px] text-muted-foreground truncate">#{e.object_id}</span>
                    )}
                  </div>
                  <span className="text-[10px] text-muted-foreground shrink-0">{relativeTime(e.received_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Sync timeline ─────────────────────────────────────── */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">
            Sync History
          </p>
          {logs.length === 0 ? (
            <p className="text-xs text-muted-foreground italic">No sync runs recorded yet.</p>
          ) : (
            <div className="space-y-1">
              {logs.slice(0, 12).map((log) => {
                const records = (log.records_created ?? 0) + (log.records_updated ?? 0);
                const color =
                  log.status === 'completed'
                    ? 'text-[#52c49d]'
                    : log.status === 'failed'
                    ? 'text-[#c9201d]'
                    : 'text-[#594CE8]';
                return (
                  <div key={log.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded-md bg-muted/20">
                    <div className="flex items-center gap-2 min-w-0">
                      {log.status === 'completed' ? (
                        <VeeCircleCheck className="h-3 w-3 text-[#52c49d] shrink-0" />
                      ) : log.status === 'failed' ? (
                        <AlertCircle className="h-3 w-3 text-[#c9201d] shrink-0" />
                      ) : (
                        <Loader2 className="h-3 w-3 text-[#594CE8] animate-spin shrink-0" />
                      )}
                      <span className="font-medium truncate">{log.sync_type}</span>
                      <span className="text-[10px] text-muted-foreground">
                        · {log.sync_source ?? 'manual'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[10px] text-muted-foreground">{fmt(records)} records</span>
                      <span className={`text-[10px] ${color}`}>{relativeTime(log.started_at)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
