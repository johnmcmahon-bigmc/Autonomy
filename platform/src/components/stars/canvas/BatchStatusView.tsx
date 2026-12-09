/**
 * BatchStatusView — Command Center dashboard for Loop Node execution monitoring.
 * Displays gradient progress bar, tally cards, and detailed iteration log.
 */
import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, XCircle, Clock, Eye, RefreshCw } from "@/components/icons/ds";
import { Loader2, Timer } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────

export type IterationStatus = 'pending' | 'processing' | 'success' | 'failed' | 'retrying' | 'cooling_down' | 'skipped';

export interface IterationRecord {
  index: number;
  itemId: string;
  itemName: string;
  itemUrl?: string;
  status: IterationStatus;
  timestamp?: string;
  actionSummary?: string;
  errorMessage?: string;
  retryCount?: number;
  cooldownUntil?: string;
  logs?: string;
  idempotencyKey?: string;
}

export interface BatchRun {
  id: string;
  loopNodeId: string;
  loopLabel: string;
  sourceName: string;
  totalItems: number;
  maxIterations: number;
  sequence: 'parallel' | 'sequential';
  errorTolerance: 'stop' | 'continue';
  status: 'running' | 'completed' | 'failed' | 'paused' | 'cancelled';
  startedAt: string;
  completedAt?: string;
  iterations: IterationRecord[];
  isResumed?: boolean;
  resumedFromIndex?: number;
}

interface BatchStatusViewProps {
  run: BatchRun;
  onBack: () => void;
  onRetry?: (runId: string) => void;
}

// ── Status helpers ────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<IterationStatus, { label: string; className: string }> = {
  pending:      { label: 'Pending',      className: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]' },
  processing:   { label: 'Processing',   className: 'bg-[#594CE8] text-[#F8F8FF]' },
  success:      { label: 'Completed',    className: 'bg-[#52c49d] text-[#F8F8FF]' },
  failed:       { label: 'Failed',       className: 'bg-[#F5F3FF] text-[#c9201d] border-[#E1DBFF]' },
  retrying:     { label: 'Retrying',     className: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]' },
  cooling_down: { label: 'Cooling Down', className: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]' },
  skipped:      { label: 'Skipped',      className: 'bg-[#F5F3FF] text-[#676597] border-[#E1DBFF]' },
};

function StatusBadge({ status }: { status: IterationStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full border', cfg.className)}>
      {cfg.label}
    </span>
  );
}

// ── Cooldown Timer ────────────────────────────────────────────────────────────

function CooldownTimer({ until }: { until: string }) {
  const [remaining, setRemaining] = useState('');

  useEffect(() => {
    const update = () => {
      const diff = new Date(until).getTime() - Date.now();
      if (diff <= 0) { setRemaining('Resuming…'); return; }
      const secs = Math.ceil(diff / 1000);
      setRemaining(secs > 60 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${secs}s`);
    };
    update();
    const iv = setInterval(update, 1000);
    return () => clearInterval(iv);
  }, [until]);

  return (
    <span className="inline-flex items-center gap-1 text-[10px] text-[#594CE8] font-mono">
      <Timer className="w-3 h-3" /> {remaining}
    </span>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function BatchStatusView({ run, onBack, onRetry }: BatchStatusViewProps) {
  const [logModal, setLogModal] = useState<IterationRecord | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  const completed = run.iterations.filter(i => i.status === 'success').length;
  const failed = run.iterations.filter(i => i.status === 'failed').length;
  const pending = run.iterations.filter(i => ['pending', 'processing', 'retrying', 'cooling_down'].includes(i.status)).length;
  const processed = completed + failed;
  const progressPct = run.totalItems > 0 ? Math.round((processed / run.totalItems) * 100) : 0;

  // Auto-scroll to bottom of table as items process
  useEffect(() => {
    if (run.status === 'running' && tableRef.current) {
      tableRef.current.scrollTop = tableRef.current.scrollHeight;
    }
  }, [run.iterations.length, run.status]);

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border/30 shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <div className="h-6 w-px bg-border" />
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-foreground">{run.loopLabel}</p>
              <span className={cn(
                'text-[9px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full border',
                run.status === 'running'   ? 'bg-[#594CE8] text-[#F8F8FF]' :
                run.status === 'completed' ? 'bg-[#52c49d] text-[#F8F8FF]' :
                run.status === 'failed'    ? 'text-[#c9201d] bg-[#F5F3FF] border-[#E1DBFF]' :
                run.status === 'paused'    ? 'text-[#594CE8] bg-[#F5F3FF] border-[#E1DBFF]' :
                                             'text-[#676597] bg-[#F8F8FF] border-[#E1DBFF]'
              )}>
                {run.status}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {run.sourceName} · {run.sequence} · {run.errorTolerance === 'stop' ? 'Stop on error' : 'Skip & continue'}
            </p>
          </div>
        </div>
        {onRetry && run.status === 'failed' && (
          <Button size="sm" variant="outline" onClick={() => onRetry(run.id)} className="gap-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </Button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="px-6 pt-5 pb-4 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-foreground">{processed} / {run.totalItems} Items Processed</span>
          <span className="text-xs font-mono text-muted-foreground bg-muted/60 rounded px-1.5 py-0.5">{progressPct}%</span>
        </div>
        <div className="relative h-4 w-full overflow-hidden rounded-full bg-muted/30">
          {/* Resumed portion indicator */}
          {run.isResumed && run.resumedFromIndex != null && run.resumedFromIndex > 0 && (
            <div
              className="absolute inset-y-0 left-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_4px,rgba(255,255,255,0.3)_4px,rgba(255,255,255,0.3)_8px)] rounded-l-full"
              style={{
                width: `${Math.round((run.resumedFromIndex / run.totalItems) * 100)}%`,
                background: 'linear-gradient(135deg, hsl(270, 76%, 52%), hsl(220, 83%, 53%), hsl(174, 72%, 40%))',
                opacity: 0.5,
              }}
            />
          )}
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(135deg, hsl(270, 76%, 52%), hsl(220, 83%, 53%), hsl(174, 72%, 40%))',
            }}
          />
        </div>
      </div>

      {/* Tally Cards */}
      <div className="px-6 pb-4 grid grid-cols-3 gap-3 shrink-0">
        <div className="rounded-ds-12 border border-[#E1DBFF]/60 bg-[#F5F3FF]/50 p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <VeeCircleCheck className="w-3.5 h-3.5 text-[#52c49d]" />
            <span className="text-[10px] font-black tracking-wider uppercase text-[#52c49d]">Completed</span>
          </div>
          <p className="text-2xl font-black text-[#52c49d]">{completed}</p>
        </div>
        <div className="rounded-ds-12 border border-[#E1DBFF]/60 bg-[#F5F3FF]/50 p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <XCircle className="w-3.5 h-3.5 text-[#c9201d]" />
            <span className="text-[10px] font-black tracking-wider uppercase text-[#c9201d]">Failed</span>
          </div>
          <p className="text-2xl font-black text-[#c9201d]">{failed}</p>
        </div>
        <div className="rounded-ds-12 border border-[#E1DBFF]/60 bg-[#F5F3FF]/50 p-3">
          <div className="flex items-center gap-1.5 mb-1">
            {run.status === 'running'
              ? <Loader2 className="w-3.5 h-3.5 text-[#594CE8] animate-spin" />
              : <Clock className="w-3.5 h-3.5 text-[#594CE8]" />}
            <span className="text-[10px] font-black tracking-wider uppercase text-[#594CE8]">Pending</span>
          </div>
          <p className="text-2xl font-black text-[#594CE8]">{pending}</p>
        </div>
      </div>

      {/* Iteration Log Table */}
      <div className="flex-1 overflow-hidden px-6 pb-4">
        <div className="flex items-center gap-1.5 mb-2">
          <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase">Iteration Log</span>
        </div>
        <div ref={tableRef} className="overflow-auto border border-border/40 rounded-ds-12 h-full">
          <table className="w-full text-xs">
            <thead className="bg-muted/30 sticky top-0">
              <tr>
                <th className="text-left px-3 py-2 font-semibold text-muted-foreground">#</th>
                <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Timestamp</th>
                <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Item</th>
                <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Status</th>
                <th className="text-left px-3 py-2 font-semibold text-muted-foreground">Action Taken</th>
                <th className="text-right px-3 py-2 font-semibold text-muted-foreground">Logs</th>
              </tr>
            </thead>
            <tbody>
              {run.iterations.map(iter => (
                <tr key={iter.index} className="border-t border-border/20 hover:bg-muted/10 transition-colors">
                  <td className="px-3 py-2.5 text-muted-foreground font-mono">{iter.index}</td>
                  <td className="px-3 py-2.5 text-muted-foreground font-mono text-[10px]">
                    {iter.timestamp ? new Date(iter.timestamp).toLocaleTimeString() : '—'}
                  </td>
                  <td className="px-3 py-2.5">
                    {iter.itemUrl ? (
                      <a href={iter.itemUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-medium">
                        {iter.itemName || iter.itemId}
                      </a>
                    ) : (
                      <span className="font-medium text-foreground">{iter.itemName || iter.itemId}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={iter.status} />
                      {iter.status === 'cooling_down' && iter.cooldownUntil && (
                        <CooldownTimer until={iter.cooldownUntil} />
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground max-w-[200px] truncate">
                    {iter.actionSummary || (iter.errorMessage ? <span className="text-[#c9201d]">{iter.errorMessage}</span> : '—')}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setLogModal(iter)}
                      className="text-[10px] text-primary hover:underline inline-flex items-center gap-0.5"
                    >
                      <Eye className="w-3 h-3" /> View
                    </button>
                  </td>
                </tr>
              ))}
              {run.iterations.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground italic">
                    {run.status === 'running' ? 'Waiting for first iteration…' : 'No iterations recorded.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Detail Modal */}
      <Dialog open={!!logModal} onOpenChange={v => { if (!v) setLogModal(null); }}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogTitle className="text-sm font-bold">
            Iteration #{logModal?.index} — {logModal?.itemName || logModal?.itemId}
          </DialogTitle>
          <DialogDescription className="sr-only">Detailed log for this iteration</DialogDescription>
          {logModal && (
            <div className="flex flex-col gap-3 mt-2">
              <div className="flex items-center gap-2">
                <StatusBadge status={logModal.status} />
                {logModal.timestamp && (
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {new Date(logModal.timestamp).toLocaleString()}
                  </span>
                )}
              </div>
              {logModal.idempotencyKey && (
                <div>
                  <span className="text-[10px] font-black tracking-wider uppercase text-muted-foreground">Idempotency Key</span>
                  <code className="block text-[10px] bg-muted/60 rounded px-2 py-1 mt-1 font-mono break-all">
                    {logModal.idempotencyKey}
                  </code>
                </div>
              )}
              {logModal.actionSummary && (
                <div>
                  <span className="text-[10px] font-black tracking-wider uppercase text-muted-foreground">Action Summary</span>
                  <p className="text-xs text-foreground mt-1">{logModal.actionSummary}</p>
                </div>
              )}
              {logModal.errorMessage && (
                <div>
                  <span className="text-[10px] font-black tracking-wider uppercase text-[#c9201d]">Error</span>
                  <p className="text-xs text-[#c9201d] mt-1">{logModal.errorMessage}</p>
                </div>
              )}
              {logModal.retryCount != null && logModal.retryCount > 0 && (
                <div>
                  <span className="text-[10px] font-black tracking-wider uppercase text-muted-foreground">Retries</span>
                  <p className="text-xs text-foreground mt-1">{logModal.retryCount} attempt(s)</p>
                </div>
              )}
              {logModal.logs && (
                <div>
                  <span className="text-[10px] font-black tracking-wider uppercase text-muted-foreground">Raw Logs</span>
                  <pre className="text-[10px] bg-muted/40 rounded-ds-8 px-3 py-2 mt-1 font-mono overflow-auto max-h-[300px] whitespace-pre-wrap">
                    {logModal.logs}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
