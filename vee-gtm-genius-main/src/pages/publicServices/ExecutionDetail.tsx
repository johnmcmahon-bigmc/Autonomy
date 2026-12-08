import { useParams, Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, CheckCircle2 } from 'lucide-react';
import { ArrowLeft, Clock, User, MapPin, MessageSquare, XCircle } from '@/components/icons/ds';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { StatusBadge } from '@/components/autonomy/StatusBadge';
import { DecisionPanel } from '@/components/autonomy/DecisionPanel';
import { TraceTimeline } from '@/components/autonomy/TraceTimeline';
import { EvidenceStrip } from '@/components/autonomy/EvidenceChip';
import { getExecution } from '@/data/autonomy';
import { getProcedure as getProcMeta } from '@/data/publicServicesRegistry';

/**
 * Execution detail (PRD-02 CTL-004 · drill from the live queue).
 * Full context of a single running case: intent, resident, SLA clock,
 * trace, evidence and — when the execution is awaiting a human — a
 * decision panel with Approve / Reject / Escalate.
 */
export default function ExecutionDetail() {
  const { areaId, executionId } = useParams<{ areaId: string; executionId: string }>();
  const nav = useNavigate();
  const execution = getExecution(executionId);
  const procedure = getProcMeta(execution?.procedureId);

  if (!execution) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-mt-ink-muted">Execution not found.</p>
        <Link to={`/public-services/${areaId}`} className="text-sm text-mt-accent-strong hover:underline mt-2 inline-block">
          Back to service control room
        </Link>
      </div>
    );
  }

  const slaMinutesLeft = Math.max(0, Math.round((Date.parse(execution.slaDueAt) - Date.now()) / 60_000));
  const slaCritical = slaMinutesLeft < 60 * 4;
  const awaitingHuman = execution.status === 'awaiting_approval';

  return (
    <div>
      <button
        onClick={() => nav(-1)}
        className="inline-flex items-center gap-1 text-xs text-mt-ink-muted hover:text-mt-ink mb-3"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>

      <PageHeader
        eyebrow={
          <>
            <span>Execution</span>
            <span className="text-mt-ink-subtle">·</span>
            <span className="font-mono">{execution.id}</span>
            <span className="text-mt-ink-subtle">·</span>
            <span>{procedure?.name ?? execution.procedureId} {execution.procedureVersion}</span>
          </>
        }
        title={execution.intent}
        description={awaitingHuman ? execution.awaitingReason : undefined}
        actions={
          <StatusBadge tone={statusTone(execution.status)}>
            {execution.status.replace('_', ' ')}
          </StatusBadge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <FactCard icon={User} label="Resident" value={execution.residentName}
                  hint={execution.vulnerability !== 'none' ? `${execution.vulnerability} vulnerability` : undefined}
                  tone={execution.vulnerability !== 'none' ? 'warning' : 'neutral'} />
        <FactCard icon={MapPin} label="Property" value={execution.address} />
        <FactCard icon={MessageSquare} label="Channel" value={execution.channel} />
      </div>

      {awaitingHuman && (
        <div className="mb-6">
          <DecisionPanel
            title="Human decision required"
            hint={`${execution.awaitingReason ?? ''}${execution.assignedTo ? ` · Assigned to ${execution.assignedTo}` : ''}`}
            approveLabel="Approve & dispatch"
            escalateLabel="Escalate to specialist"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-ds-12 border border-mt-border bg-mt-surface p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-mt-ink">Trace</h2>
            <Link
              to={`/xflow/${execution.id}`}
              className="text-xs text-mt-accent-strong hover:underline"
            >
              Open in XFlow →
            </Link>
          </div>
          <TraceTimeline steps={execution.trace} />
        </div>

        <aside className="space-y-4">
          <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-4 w-4 text-mt-ink-muted" aria-hidden />
              <h3 className="text-sm font-semibold text-mt-ink">SLA clock</h3>
            </div>
            <p className={`text-2xl font-semibold tabular-nums ${slaCritical ? 'text-mt-warn' : 'text-mt-ink'}`}>
              {formatSla(slaMinutesLeft)}
            </p>
            <p className="text-xs text-mt-ink-muted mt-1">
              Due {new Date(execution.slaDueAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>

          <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-4">
            <h3 className="text-sm font-semibold text-mt-ink mb-2">Evidence</h3>
            <EvidenceStrip items={execution.evidence} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function FactCard({
  icon: Icon, label, value, hint, tone = 'neutral',
}: {
  icon: typeof User; label: string; value: string; hint?: string;
  tone?: 'neutral' | 'warning';
}) {
  return (
    <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-4">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-mt-ink-muted">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        <span>{label}</span>
      </div>
      <p className="mt-1 text-sm font-medium text-mt-ink capitalize">{value}</p>
      {hint && <p className={`text-xs mt-0.5 ${tone === 'warning' ? 'text-mt-warn' : 'text-mt-ink-muted'}`}>{hint}</p>}
    </div>
  );
}

function statusTone(s: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (s === 'completed') return 'success';
  if (s === 'awaiting_approval' || s === 'escalated') return 'warning';
  if (s === 'failed' || s === 'awaiting_connector') return 'danger';
  if (s === 'running') return 'info';
  return 'neutral';
}

function formatSla(minutesLeft: number): string {
  if (minutesLeft === 0) return 'Breached';
  const h = Math.floor(minutesLeft / 60), m = minutesLeft % 60;
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  return `${h}h ${m}m left`;
}
