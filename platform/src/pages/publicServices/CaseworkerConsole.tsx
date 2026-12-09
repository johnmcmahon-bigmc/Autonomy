import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, FileText, Loader2, PlayCircle, UserRoundCheck } from 'lucide-react';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { StatusBadge } from '@/components/autonomy/StatusBadge';
import { ExecutionXFlowPanel } from '@/components/autonomy/ExecutionXFlowPanel';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useAutoSeedServiceAreas } from '@/hooks/useServiceAreas';
import { useAddCaseNote, useCaseWorkspace, useCompleteCaseReview, type CaseTaskOutcome, type CaseTaskRow } from '@/hooks/useServiceCases';
import { cn } from '@/lib/utils';

const OPEN_TASK_STATUSES = ['open', 'assigned', 'in_review'];
type MobileSection = 'review' | 'case' | 'activity' | 'xflow' | 'evidence';
const MOBILE_SECTIONS: Array<[MobileSection, string]> = [
  ['review', 'Review'],
  ['case', 'Case'],
  ['activity', 'Activity'],
  ['xflow', 'XFlow'],
  ['evidence', 'Evidence'],
];

export default function CaseworkerConsole() {
  const { areaId, caseId } = useParams<{ areaId: string; caseId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data: areas } = useAutoSeedServiceAreas();
  const area = areas?.find((candidate) => candidate.slug === areaId);
  const { data: bundle, isLoading, error } = useCaseWorkspace(caseId);
  const completeReview = useCompleteCaseReview(caseId, area?.id);
  const addNote = useAddCaseNote(caseId);
  const [rationales, setRationales] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [selectedExecutionId, setSelectedExecutionId] = useState<string | null>(null);
  const [mobileSection, setMobileSection] = useState<MobileSection>('review');

  const activeTasks = useMemo(
    () => (bundle?.tasks ?? []).filter((task) => OPEN_TASK_STATUSES.includes(task.status)),
    [bundle?.tasks],
  );
  const effectiveExecutionId = selectedExecutionId ?? bundle?.executions?.[0]?.execution?.id ?? null;

  useEffect(() => {
    if (bundle && activeTasks.length === 0 && mobileSection === 'review') setMobileSection('case');
  }, [activeTasks.length, bundle, mobileSection]);

  if (!area) return null;
  if (isLoading) return <div className="py-16 text-center text-sm text-mt-ink-muted">Loading case…</div>;
  if (error || !bundle) return <div className="py-16 text-center"><p className="text-sm text-mt-critical">Case could not be loaded.</p><Link to={`/public-services/${area.slug}/cases`} className="mt-2 inline-block text-sm text-mt-accent-strong hover:underline">Back to cases</Link></div>;

  const caseRow = bundle.case;
  const properties = bundle.caseTypeVersion?.schema?.properties ?? [];
  const nextDeadline = [...bundle.deadlines]
    .filter((deadline) => !deadline.completed_at && deadline.due_at)
    .sort((left, right) => Date.parse(String(left.due_at)) - Date.parse(String(right.due_at)))[0];

  async function decide(task: CaseTaskRow, outcome: CaseTaskOutcome) {
    const rationale = rationales[task.id] ?? '';
    if (outcome.rationaleRequired && !rationale.trim()) {
      toast({ title: 'Add a rationale', description: 'This decision requires a reason for the audit trail.', variant: 'destructive' });
      return;
    }
    try {
      await completeReview.mutateAsync({ taskId: task.id, outcomeKey: outcome.key, rationale });
      toast({ title: 'Decision recorded', description: 'XFlow will continue from the Gatekeeper node.' });
    } catch (reviewError) {
      toast({ title: 'Decision could not be completed', description: reviewError instanceof Error ? reviewError.message : 'Unknown error', variant: 'destructive' });
    }
  }

  async function submitNote() {
    if (!note.trim()) return;
    try {
      await addNote.mutateAsync(note.trim());
      setNote('');
      toast({ title: 'Note added' });
    } catch (noteError) {
      toast({ title: 'Note could not be added', description: noteError instanceof Error ? noteError.message : 'Unknown error', variant: 'destructive' });
    }
  }

  return (
    <div className="space-y-5">
      <button onClick={() => navigate(-1)} className="inline-flex min-h-11 items-center gap-1 text-xs text-mt-ink-muted hover:text-mt-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> Back
      </button>
      <PageHeader
        eyebrow={<><span>{bundle.caseType?.name ?? 'Case'}</span><span className="text-mt-ink-subtle">·</span><span className="font-mono">{caseRow.reference}</span></>}
        title={caseRow.title || bundle.caseType?.name || 'Case'}
        description={caseRow.summary || 'No summary recorded.'}
        actions={<StatusBadge tone={caseRow.closed_at ? 'success' : activeTasks.length ? 'warning' : 'info'}>{caseRow.status_key.replaceAll('_', ' ')}</StatusBadge>}
      />

      <Card className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
        <CompactFact label="Reference" value={caseRow.reference} mono />
        <CompactFact label="Priority" value={caseRow.priority_key} />
        <CompactFact label="Open reviews" value={String(activeTasks.length)} />
        <CompactFact label="Next deadline" value={nextDeadline?.due_at ? formatDate(nextDeadline.due_at) : 'None'} />
      </Card>

      <nav className="sticky top-16 z-20 -mx-1 overflow-x-auto border-y border-mt-border bg-white/95 px-1 py-2 backdrop-blur-xl md:hidden" aria-label="Case sections">
        <div className="flex min-w-max gap-1.5">
          {MOBILE_SECTIONS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMobileSection(key)}
              className={cn(
                'min-h-11 shrink-0 rounded-full px-4 text-sm font-medium transition-colors',
                mobileSection === key ? 'bg-mt-accent text-mt-accent-fg' : 'border border-mt-border bg-white text-mt-ink-muted',
              )}
            >
              {label}{key === 'review' && activeTasks.length > 0 ? ` ${activeTasks.length}` : ''}
            </button>
          ))}
        </div>
      </nav>

      <section className={cn('space-y-4', mobileSection !== 'review' && 'hidden md:block')}>
        {activeTasks.length === 0 ? (
          <Card className="p-5 text-sm text-mt-ink-muted">There are no active human-review tasks for this case.</Card>
        ) : (
          activeTasks.map((task) => (
            <ReviewPanel
              key={task.id}
              task={task}
              rationale={rationales[task.id] ?? ''}
              onRationale={(value) => setRationales((current) => ({ ...current, [task.id]: value }))}
              onDecision={(outcome) => decide(task, outcome)}
              pending={completeReview.isPending}
            />
          ))
        )}
      </section>

      <div className="grid gap-5 md:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <main className="space-y-5">
          <Card className={cn('p-5', mobileSection !== 'case' && 'hidden md:block')}>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-semibold">Case details</h2><p className="text-sm text-mt-ink-muted">{bundle.caseType?.name} version {bundle.caseTypeVersion?.version}</p></div>
              <span className="rounded-full border border-mt-border px-2 py-1 text-xs text-mt-ink-muted">Record v{caseRow.record_version}</span>
            </div>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <Fact label="Reference" value={caseRow.reference} />
              <Fact label="Priority" value={caseRow.priority_key} />
              <Fact label="Source" value={caseRow.source_channel} />
              <Fact label="SLA" value={caseRow.sla_state.replaceAll('_', ' ')} />
              {caseRow.primary_party_id && <Fact label="Primary party" value={caseRow.primary_party_id} />}
              {caseRow.primary_location_id && <Fact label="Primary location" value={caseRow.primary_location_id} />}
              {properties.map((property) => {
                const key = String(property.key ?? '');
                const value = caseRow.properties[key];
                if (!key || value === undefined || value === null || value === '') return null;
                return <Fact key={key} label={String(property.label ?? key)} value={formatValue(value)} sensitive={Boolean(property.sensitive)} />;
              })}
            </dl>
          </Card>

          <div className={cn(mobileSection !== 'xflow' && 'hidden md:block')}>
            {effectiveExecutionId ? (
              <ExecutionXFlowPanel executionId={effectiveExecutionId} compact showFullLink />
            ) : (
              <Card className="p-6 text-sm text-mt-ink-muted">No execution is linked to this case.</Card>
            )}
          </div>

          <Card className={cn('p-5', mobileSection !== 'activity' && 'hidden md:block')}>
            <h2 className="font-semibold">Activity</h2>
            <p className="mb-4 text-sm text-mt-ink-muted">Combined case, agent and staff audit history.</p>
            <div className="space-y-4">
              {bundle.events.length === 0 ? <p className="text-sm text-mt-ink-muted">No activity recorded.</p> : bundle.events.map((event) => (
                <div key={String(event.id)} className="border-l-2 border-mt-border pl-3">
                  <div className="text-sm font-medium text-mt-ink">{String(event.event_type ?? 'Case activity').replaceAll('.', ' · ')}</div>
                  {event.reason && <p className="mt-0.5 text-sm text-mt-ink-muted">{String(event.reason)}</p>}
                  <p className="mt-1 text-[11px] text-mt-ink-subtle">{String(event.actor_type ?? 'system')} · {formatDate(event.created_at)}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className={cn('p-5', mobileSection !== 'activity' && 'hidden md:block')}>
            <h2 className="font-semibold">Notes</h2>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add an internal case note" />
              <Button className="w-full sm:w-auto" onClick={submitNote} disabled={!note.trim() || addNote.isPending}>Add note</Button>
            </div>
            <div className="mt-5 space-y-3">
              {bundle.notes.map((caseNote) => (
                <div key={String(caseNote.id)} className="rounded-lg border border-mt-border p-3">
                  <p className="text-sm text-mt-ink">{String(caseNote.body ?? '')}</p>
                  <p className="mt-1 text-[11px] text-mt-ink-subtle">{String(caseNote.actor_type ?? 'user')} · {formatDate(caseNote.created_at)}</p>
                </div>
              ))}
            </div>
          </Card>
        </main>

        <aside className={cn('space-y-5', mobileSection !== 'evidence' && 'hidden md:block')}>
          <Card className="p-4">
            <div className="flex items-center gap-2"><PlayCircle className="h-4 w-4 text-mt-ink-muted" /><h3 className="font-semibold">Linked executions</h3></div>
            <div className="mt-3 space-y-2">
              {bundle.executions.length === 0 ? <p className="text-sm text-mt-ink-muted">No executions linked.</p> : bundle.executions.map((item) => (
                <button
                  type="button"
                  key={item.execution.id}
                  onClick={() => { setSelectedExecutionId(item.execution.id); setMobileSection('xflow'); }}
                  className={`block min-h-11 w-full rounded-lg border p-3 text-left hover:bg-mt-surface-sunken ${effectiveExecutionId === item.execution.id ? 'border-mt-accent bg-mt-accent/5' : 'border-mt-border'}`}
                >
                  <div className="text-sm font-medium">{item.starName ?? 'Procedure execution'}</div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-mt-ink-muted"><span>{item.execution.status.replaceAll('_', ' ')}</span><span>View flow</span></div>
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-mt-ink-muted" /><h3 className="font-semibold">Deadlines</h3></div>
            <div className="mt-3 space-y-3">
              {bundle.deadlines.length === 0 ? <p className="text-sm text-mt-ink-muted">No active deadlines.</p> : bundle.deadlines.map((deadline) => {
                const due = deadline.due_at ? new Date(String(deadline.due_at)) : null;
                const breached = Boolean(due && due.getTime() < Date.now() && !deadline.completed_at);
                return (
                  <div key={String(deadline.id)} className={`rounded-lg border p-3 ${breached ? 'border-mt-critical/30 bg-mt-critical/5' : 'border-mt-border'}`}>
                    <div className="text-sm font-medium">{String(deadline.label ?? deadline.deadline_key)}</div>
                    <div className={`mt-1 text-xs ${breached ? 'text-mt-critical' : 'text-mt-ink-muted'}`}>{due ? `Due ${formatDate(due.toISOString())}` : 'No due date'}</div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2"><FileText className="h-4 w-4 text-mt-ink-muted" /><h3 className="font-semibold">Evidence</h3></div>
            <div className="mt-3 space-y-2">
              {bundle.evidence.length === 0 ? <p className="text-sm text-mt-ink-muted">No evidence linked.</p> : bundle.evidence.map((item) => (
                <div key={String(item.id)} className="rounded-lg border border-mt-border p-3 text-sm">
                  <div className="font-medium">{String(item.evidence_kind ?? 'Evidence')}</div>
                  <div className="text-xs text-mt-ink-muted">{String(item.purpose ?? item.evidence_id ?? '')}</div>
                </div>
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function ReviewPanel({ task, rationale, onRationale, onDecision, pending }: { task: CaseTaskRow; rationale: string; onRationale: (value: string) => void; onDecision: (outcome: CaseTaskOutcome) => void; pending: boolean }) {
  const outcomes = task.decision_contract?.outcomes ?? [];
  const overdue = Boolean(task.due_at && Date.parse(task.due_at) < Date.now());
  return (
    <Card className={`overflow-visible border-2 p-5 ${overdue ? 'border-mt-critical/40' : 'border-mt-warn/40'}`}>
      <div className="flex gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${overdue ? 'bg-mt-critical/10 text-mt-critical' : 'bg-mt-warn/10 text-mt-warn'}`}><UserRoundCheck className="h-5 w-5" /></div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{task.title}</h2><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${overdue ? 'bg-mt-critical/10 text-mt-critical' : 'bg-mt-warn/10 text-mt-warn'}`}>{overdue ? 'Review overdue' : 'Human review required'}</span></div>
          <p className="mt-1 text-sm leading-6 text-mt-ink-muted">{task.description}</p>
          {task.execution_id && <Link to={`/xflow/${task.execution_id}`} className="mt-1 inline-block text-xs text-mt-accent-strong hover:underline">Inspect full XFlow →</Link>}
        </div>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <ContextPanel title="Applicable policy" context={task.policy_context} />
        <ContextPanel title="Evidence considered" context={task.evidence_context} />
      </div>
      <Textarea className="mt-4" value={rationale} onChange={(event) => onRationale(event.target.value)} placeholder="Decision rationale; written to the case and XFlow audit trail." />
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 -mx-5 -mb-5 mt-4 flex flex-wrap gap-2 border-t border-mt-border bg-white/95 p-4 backdrop-blur-xl md:static md:mx-0 md:mb-0 md:border-0 md:bg-transparent md:p-0">
        {outcomes.map((outcome) => (
          <Button
            key={outcome.key}
            className="min-w-[140px] flex-1 md:flex-none"
            variant={outcome.resumeMode === 'reject' || outcome.tone === 'danger' ? 'destructive' : outcome.tone === 'neutral' ? 'outline' : 'default'}
            onClick={() => onDecision(outcome)}
            disabled={pending}
          >
            {pending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : outcome.resumeMode === 'approve' ? <CheckCircle2 className="mr-1.5 h-4 w-4" /> : <AlertTriangle className="mr-1.5 h-4 w-4" />}
            {outcome.label}
          </Button>
        ))}
      </div>
    </Card>
  );
}

function ContextPanel({ title, context }: { title: string; context: unknown }) {
  const items = contextItems(context);
  return (
    <section className="rounded-lg border border-mt-border bg-mt-surface-sunken p-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-mt-ink-muted">No additional context recorded.</p>
      ) : (
        <div className="mt-2 space-y-2">
          {items.map((item, index) => (
            <div key={`${item.label}-${index}`}>
              <p className="text-xs font-medium text-mt-ink">{item.label}</p>
              {item.value && <p className="mt-0.5 text-xs leading-5 text-mt-ink-muted">{item.value}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function contextItems(context: unknown): Array<{ label: string; value?: string }> {
  const values = Array.isArray(context) ? context : context && typeof context === 'object' ? Object.entries(context as Record<string, unknown>).map(([key, value]) => ({ key, value })) : [];
  return values.map((entry, index) => {
    if (entry && typeof entry === 'object' && 'key' in entry && 'value' in entry) {
      const pair = entry as { key: string; value: unknown };
      return { label: humanise(pair.key), value: formatContextValue(pair.value) };
    }
    if (entry && typeof entry === 'object') {
      const record = entry as Record<string, unknown>;
      const label = String(record.title ?? record.label ?? record.name ?? record.control ?? record.source ?? `Item ${index + 1}`);
      const value = record.description ?? record.text ?? record.reason ?? record.value ?? record.summary;
      return { label, value: value === undefined ? undefined : formatContextValue(value) };
    }
    return { label: String(entry) };
  });
}

function formatContextValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map((item) => formatContextValue(item)).filter(Boolean).join(', ');
  if (typeof value === 'object') return Object.entries(value as Record<string, unknown>).map(([key, item]) => `${humanise(key)}: ${formatContextValue(item)}`).join(' · ');
  return String(value);
}

function humanise(value: string): string {
  return value.replaceAll('_', ' ').replaceAll('.', ' · ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function CompactFact({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wide text-mt-ink-muted">{label}</p><p className={cn('mt-1 truncate text-sm font-medium capitalize text-mt-ink', mono && 'font-mono text-xs normal-case')}>{value}</p></div>;
}

function Fact({ label, value, sensitive = false }: { label: string; value: string; sensitive?: boolean }) {
  return <div><dt className="text-[11px] uppercase tracking-wide text-mt-ink-muted">{label}{sensitive ? ' · Sensitive' : ''}</dt><dd className="mt-1 break-words text-sm font-medium text-mt-ink">{value}</dd></div>;
}

function formatValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return formatContextValue(value);
  return String(value);
}

function formatDate(value: unknown): string {
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value ?? '');
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
