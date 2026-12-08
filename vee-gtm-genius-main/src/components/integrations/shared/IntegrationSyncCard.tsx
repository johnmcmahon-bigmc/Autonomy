import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RefreshCw, XCircle, ChevronDown, ChevronUp } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';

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
  /** Optional opaque ID shared by all logs from one /sync invocation.
   *  When present, the card groups by this instead of time-proximity. */
  sync_run_id?: string | null;
}

interface StageCount { label: string; count: number; }
interface PipelineBreakdown { label: string; count: number; stages: StageCount[]; }

interface IntegrationSyncCardProps {
  lastSyncedAt?: string | null;
  logs?: SyncLog[];
  pipelineBreakdown?: PipelineBreakdown[];
  onSyncNow?: () => void;
  isSyncing?: boolean;
  /** Display name of the integration, e.g. "HubSpot", "Canny" */
  integrationName?: string;
  /** URL for the integration logo shown in the empty state */
  integrationLogo?: string;
}

type SyncSession = {
  id: string;
  startedAt: Date;
  logs: SyncLog[];
  status: 'running' | 'completed' | 'failed' | 'partial';
  source: string; // 'manual' | 'automated_nightly'
};

function groupIntoSessions(logs: SyncLog[]): SyncSession[] {
  if (!logs.length) return [];
  const sorted = [...logs].sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());

  // If every log has sync_run_id populated, group by that — much more
  // accurate than time-proximity. Mixed legacy + new logs still work
  // because the legacy ones fall through to the time-based branch.
  const allHaveRunId = sorted.every(l => !!l.sync_run_id);
  if (allHaveRunId) {
    const byRun = new Map<string, SyncLog[]>();
    for (const l of sorted) {
      const k = l.sync_run_id as string;
      const arr = byRun.get(k) ?? [];
      arr.push(l);
      byRun.set(k, arr);
    }
    return Array.from(byRun.values())
      .map(toSession)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  }

  // Legacy path: time-based clustering. Tightened from 5 minutes to 30s
  // because a single Sync-now invocation writes all its rows within a
  // few hundred ms — anything beyond that is a separate manual click.
  const sessions: SyncSession[] = [];
  let current: SyncLog[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const gap = new Date(current[0].started_at).getTime() - new Date(sorted[i].started_at).getTime();
    if (gap < 30 * 1000) current.push(sorted[i]);
    else { sessions.push(toSession(current)); current = [sorted[i]]; }
  }
  sessions.push(toSession(current));
  return sessions;
}

function toSession(logs: SyncLog[]): SyncSession {
  // Sort within the session so the earliest started_at is the session start
  const sortedLogs = [...logs].sort((a, b) =>
    new Date(a.started_at).getTime() - new Date(b.started_at).getTime(),
  );
  const someFailed = sortedLogs.some(l => l.status === 'failed');
  const allFailed  = sortedLogs.every(l => l.status === 'failed');
  const someRunning = sortedLogs.some(l => l.status === 'running');
  const status: SyncSession['status'] = someRunning
    ? 'running'
    : allFailed
    ? 'failed'
    : someFailed
    ? 'partial'
    : 'completed';
  const source = sortedLogs[0].sync_source ?? 'manual';
  return {
    id:        sortedLogs[0].sync_run_id ?? sortedLogs[0].id,
    startedAt: new Date(sortedLogs[0].started_at),
    logs:      sortedLogs,
    status,
    source,
  };
}

function sessionCount(session: SyncSession, type: string) {
  const log = session.logs.find(l => l.sync_type === type);
  if (!log) return null;
  if (log.status === 'running') return log.records_processed ?? null;
  return (log.records_created ?? 0) + (log.records_updated ?? 0);
}

function fmt(n: number | null | undefined) { return n == null ? '—' : n.toLocaleString(); }

function dayLabel(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = today - 86_400_000;
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  if (d === today) return 'Today';
  if (d === yesterday) return 'Yesterday';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

// Pipeline breakdown cards
function PipelineSection({ pipelines }: { pipelines: PipelineBreakdown[] }) {
  if (!pipelines.length) return null;
  return (
    <div className="mt-4 pt-4 border-t border-border">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">Pipeline Breakdown</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {pipelines.map(p => (
          <div key={p.label} className="rounded-ds-8 border border-border bg-muted/30 p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-foreground">{p.label}</span>
              <span className="text-xs text-muted-foreground border border-border rounded-full px-2 py-0.5">{p.count.toLocaleString()} Total</span>
            </div>
            <div className="space-y-1">
              {p.stages.map(s => (
                <div key={s.label} className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{s.label}</span>
                  <span className="text-xs font-bold text-foreground">{s.count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SessionCard({ session, pipelineBreakdown, integrationName }: { session: SyncSession; isFirst?: boolean; pipelineBreakdown?: PipelineBreakdown[]; integrationName?: string; }) {
  const [expanded, setExpanded] = useState(false);

  // Build record count chips dynamically from all unique sync_types in the session
  const recordChips: { label: string; count: number }[] = [];
  const seenTypes = new Set<string>();
  for (const log of session.logs) {
    if (seenTypes.has(log.sync_type)) continue;
    seenTypes.add(log.sync_type);
    const count = sessionCount(session, log.sync_type);
    if (count != null) {
      // Capitalise first letter of sync_type for display label
      const label = log.sync_type.charAt(0).toUpperCase() + log.sync_type.slice(1);
      recordChips.push({ label, count });
    }
  }

  // All failed logs with their error messages (not just the first)
  const failedLogs = session.logs.filter(l => l.status === 'failed' && l.error_message);
  const failedTypeCount = session.logs.filter(l => l.status === 'failed').length;
  const totalTypeCount  = session.logs.length;

  const sourceLabel = session.source === 'automated_nightly' ? 'Automated Nightly' : 'Manual Sync';
  const title = session.status === 'running'
    ? 'Syncing…'
    : session.status === 'failed'
    ? `${sourceLabel} Failed`
    : session.status === 'partial'
    ? `${sourceLabel} Partial · ${failedTypeCount} of ${totalTypeCount} failed`
    : `${sourceLabel} Successful`;

  const dateStr = session.startedAt.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const hasPipelineData = session.status === 'completed' && pipelineBreakdown && pipelineBreakdown.length > 0;

  return (
    <div className="flex gap-3">
      {/* Timeline dot */}
      <div className="flex flex-col items-center pt-1">
        <div className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 mt-0.5 ${
          session.status === 'running' ? 'border-[#0D4BA8] bg-[#ECF5FF] animate-pulse'
          : session.status === 'failed' ? 'border-[#c9201d] bg-[#F5F3FF]'
          : session.status === 'partial' ? 'border-[#d97706] bg-[#FFF7ED]'
          : 'border-[#52c49d] bg-[#F5F3FF]'
        }`} />
        <div className="w-px flex-1 bg-border mt-1 min-h-4" />
      </div>

      {/* Card */}
      <div className="flex-1 pb-4">
        <div className="rounded-ds-12 border border-border bg-card shadow-sm">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 p-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                {session.status === 'completed' && <VeeCircleCheck className="h-4 w-4 text-[#52c49d] shrink-0" />}
                {session.status === 'failed'    && <XCircle    className="h-4 w-4 text-[#c9201d] shrink-0" />}
                {session.status === 'partial'   && <XCircle    className="h-4 w-4 text-[#d97706] shrink-0" />}
                {session.status === 'running'   && <Loader2    className="h-4 w-4 text-[#0D4BA8] shrink-0 animate-spin" />}
                <span className="text-sm font-semibold text-foreground">{title}</span>
              </div>
              <p className="text-xs text-muted-foreground">{dateStr}</p>
            </div>

            {/* Record count chips — derived dynamically from sync_type values */}
            <div className="flex flex-wrap items-center gap-1.5 justify-end shrink-0">
              {recordChips.map(chip => (
                <span key={chip.label} className="text-xs font-medium text-foreground bg-muted border border-border rounded-full px-2 py-0.5">
                  {fmt(chip.count)} {chip.label}
                </span>
              ))}
              {hasPipelineData && (
                <button
                  onClick={() => setExpanded(e => !e)}
                  className="ml-1 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              )}
            </div>
          </div>

          {/* Progress bar for running */}
          {session.status === 'running' && (
            <div className="px-4 pb-3">
              <p className="text-xs text-muted-foreground mb-2">Syncing {integrationName || 'integration'} data…</p>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-[#0D4BA8] animate-progress-slide" />
              </div>
            </div>
          )}

          {/* Error(s) — one row per failed sync_type */}
          {failedLogs.length > 0 && (
            <div className="px-4 pb-3 space-y-1.5">
              {failedLogs.map(log => (
                <p
                  key={log.id}
                  className={`text-xs rounded px-2 py-1 ${
                    session.status === 'partial'
                      ? 'text-[#9a3412] bg-[#FFF7ED] border border-[#FFEDD5]'
                      : 'text-[#c9201d] bg-[#F5F3FF] border border-[#F5F3FF]'
                  }`}
                >
                  <span className="font-semibold capitalize">{log.sync_type}:</span> {log.error_message}
                </p>
              ))}
            </div>
          )}

          {/* Pipeline breakdown — only on most recent completed sync */}
          {hasPipelineData && expanded && (
            <div className="px-4 pb-4">
              <PipelineSection pipelines={pipelineBreakdown!} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────

export function IntegrationSyncCard({ lastSyncedAt, logs = [], pipelineBreakdown = [], onSyncNow, isSyncing, integrationName, integrationLogo }: IntegrationSyncCardProps) {
  const sessions = groupIntoSessions(logs);
  const byDay: { label: string; sessions: SyncSession[] }[] = [];
  sessions.forEach(s => {
    const label = dayLabel(s.startedAt);
    const last = byDay[byDay.length - 1];
    if (last && last.label === label) last.sessions.push(s);
    else byDay.push({ label, sessions: [s] });
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Sync Activity</CardTitle>
            {lastSyncedAt ? (
              <p className="text-xs text-muted-foreground mt-0.5">
                Last synced {new Date(lastSyncedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground mt-0.5">Never synced</p>
            )}
          </div>
          {onSyncNow && (
            <Button variant="outline" size="sm" onClick={onSyncNow} disabled={isSyncing} className="gap-1.5">
              {isSyncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Sync now
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {/* Optimistic in-progress card */}
        {isSyncing && (
          <div className="space-y-0 mt-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3 mt-2">Today</p>
            <div className="flex gap-3">
              <div className="flex flex-col items-center pt-1">
                <div className="w-3.5 h-3.5 rounded-full border-2 border-[#0D4BA8] bg-[#ECF5FF] animate-pulse shrink-0 mt-0.5" />
                <div className="w-px flex-1 bg-border mt-1 min-h-4" />
              </div>
              <div className="flex-1 pb-4">
                <div className="rounded-ds-12 border border-border bg-card shadow-sm">
                  <div className="flex items-center gap-2 p-4 pb-2">
                    <Loader2 className="h-4 w-4 text-[#0D4BA8] animate-spin shrink-0" />
                    <span className="text-sm font-semibold text-foreground">Syncing…</span>
                    <span className="text-xs text-muted-foreground ml-1">
                      {new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="px-4 pb-3">
                    <p className="text-xs text-muted-foreground mb-2">Syncing {integrationName || 'integration'} data…</p>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full bg-[#0D4BA8] animate-progress-slide" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {!isSyncing && sessions.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 gap-2 text-center">
            <div className="w-10 h-10 rounded-ds-12 bg-white border border-border flex items-center justify-center">
              {integrationLogo ? (
                <img src={integrationLogo} alt={integrationName ?? 'Integration'} className="h-5 w-5 object-contain" />
              ) : (
                <RefreshCw className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
            <p className="text-sm font-medium text-foreground">No sync activity yet</p>
            <p className="text-xs text-muted-foreground max-w-48">Click "Sync now" to pull your {integrationName || 'integration'} data into Vee.</p>
          </div>
        )}

        {!isSyncing && sessions.length > 0 && (
          <div className="space-y-0 mt-1">
            {byDay.map(({ label, sessions: daySessions }, di) => (
              <div key={label}>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3 mt-2">{label}</p>
                {daySessions.map((session, si) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    isFirst={di === 0 && si === 0}
                    pipelineBreakdown={pipelineBreakdown}
                    integrationName={integrationName}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
