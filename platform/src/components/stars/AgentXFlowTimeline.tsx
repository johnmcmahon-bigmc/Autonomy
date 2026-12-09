import { useMemo, useState } from 'react';
import { Bot, CheckCircle2, ShieldCheck, ShieldX, Clock3, Loader2 } from 'lucide-react';
import {
  AlertTriangle, Brain, ChevronDown, ChevronRight, Database, FileText, XCircle,
} from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import { useAgentXFlow } from '@/hooks/useAgentXFlow';
import type { AgentActionRecord, AgentDeliverableRecord, AgentEventRecord } from '@/types/agentExecution';

interface AgentXFlowTimelineProps {
  executionId: string;
  parentNodeId: string;
  label?: string;
}

const STATUS_ICONS: Record<string, typeof CheckCircle2> = {
  completed: CheckCircle2,
  failed: XCircle,
  blocked: AlertTriangle,
  denied: ShieldX,
  running: Loader2,
  proposed: Clock3,
  authorised: ShieldCheck,
  cancelled: XCircle,
};

const TYPE_ICONS: Record<string, typeof Database> = {
  capability_call: Database,
  deliverable: FileText,
  completion_check: CheckCircle2,
  escalation: AlertTriangle,
  control_evaluation: ShieldCheck,
  plan: Brain,
};

const LIVE_STATUSES = new Set(['pending', 'running', 'continuing', 'awaiting_input', 'awaiting_approval']);

function observationField(action: AgentActionRecord, key: string): string | undefined {
  const observation = action.observation as Record<string, unknown> | null | undefined;
  const value = observation?.[key];
  return typeof value === 'string' ? value : undefined;
}

function actionLabel(action: AgentActionRecord): string {
  // The runtime writes a human summary onto every action, so the trail reads as
  // a narrative rather than a list of internal action types.
  const summary = observationField(action, 'summary');
  if (summary) return summary;
  if (action.actionType === 'capability_call') return 'Read an approved source';
  if (action.actionType === 'deliverable') return 'Drafted an artefact';
  if (action.actionType === 'completion_check') return 'Checked completion';
  if (action.actionType === 'approval_request') return 'Requested human approval';
  if (action.actionType === 'clarification') return 'Requested clarification';
  if (action.actionType === 'escalation') return 'Escalated to a person';
  return action.actionType.replace(/_/g, ' ');
}

function formatElapsed(startedAt?: string | null, completedAt?: string | null): string {
  if (!startedAt) return '—';
  const end = completedAt ? new Date(completedAt).getTime() : Date.now();
  const seconds = Math.max(0, Math.round((end - new Date(startedAt).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

/** Phase events that are worth showing between actions. */
const NARRATED_EVENTS = new Set(['agent.run.sliced', 'agent.run.resumed', 'agent.objective.unresolved', 'agent.capability.unavailable']);

function eventNarration(event: AgentEventRecord): string | null {
  const payload = event.payload as Record<string, unknown>;
  switch (event.eventType) {
    case 'agent.run.sliced':
      return `Paused at the invocation limit after ${payload.nextSequence ? Number(payload.nextSequence) - 1 : '?'} actions and continued in a new slice.`;
    case 'agent.run.resumed':
      return `Resumed from action ${String(payload.fromSequence ?? '?')}.`;
    case 'agent.objective.unresolved':
      return `Objective references that could not be resolved: ${(payload.tokens as string[] ?? []).join(', ')}.`;
    case 'agent.capability.unavailable':
      return `Granted capability unavailable at run time: ${String(payload.name ?? payload.capabilityId)} — ${String(payload.reason ?? '')}`;
    default:
      return null;
  }
}

export function AgentXFlowTimeline({ executionId, parentNodeId, label = 'Outcome Agent' }: AgentXFlowTimelineProps) {
  const [expanded, setExpanded] = useState(true);
  const [openDeliverable, setOpenDeliverable] = useState<string | null>(null);
  const { data, isLoading, isError, error } = useAgentXFlow(executionId, parentNodeId);

  const plannerLatency = useMemo(() => {
    if (!data) return null;
    const calls = data.events.filter((event) => event.eventType === 'agent.planner.returned');
    if (!calls.length) return null;
    const total = calls.reduce((sum, event) => sum + Number((event.payload as Record<string, unknown>).latencyMs ?? 0), 0);
    return Math.round(total / calls.length);
  }, [data]);

  if (isLoading) return <div className="rounded-ds-12 border px-4 py-3 text-xs text-muted-foreground">Loading agent audit trail…</div>;
  if (isError) return <div className="rounded-ds-12 border border-destructive/30 px-4 py-3 text-xs text-destructive">{error instanceof Error ? error.message : 'Agent audit trail could not be loaded.'}</div>;
  if (!data) return null;

  const { run, actions, deliverables } = data;
  const live = LIVE_STATUSES.has(run.status);
  // Waiting on a person is not the agent working — the pulse and "deciding"
  // copy would both misrepresent a run that has finished its own part.
  const waitingOnPerson = run.status === 'awaiting_approval' || run.status === 'awaiting_input';
  const narratedEvents = data.events.filter((event) => NARRATED_EVENTS.has(event.eventType));

  return (
    <section className="overflow-hidden rounded-ds-12 border bg-white">
      <button type="button" onClick={() => setExpanded((value) => !value)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/30">
        {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
        <span className={cn('flex h-8 w-8 items-center justify-center rounded-ds-8 bg-[#E9F7F2] text-[#0F766E]', live && !waitingOnPerson && 'animate-pulse')}>
          <Bot className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{label}</span>
          <span className="block truncate text-xs text-muted-foreground">{run.resolvedObjective || run.objective}</span>
        </span>
        <span className={cn(
          'rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize',
          live ? 'bg-[#E9F7F2] text-[#0F766E]' : 'bg-muted',
        )}>
          {live && !waitingOnPerson && <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#0F766E] align-middle" />}
          {run.status.replace('_', ' ')}
        </span>
      </button>

      {/* Running totals. Every figure here is written by the runtime as the loop
          proceeds, so it moves during a live run. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t bg-muted/20 px-4 py-2 text-[10px] text-muted-foreground">
        <span className="tabular-nums"><strong className="font-semibold text-foreground">{actions.length}</strong> actions</span>
        <span className="tabular-nums"><strong className="font-semibold text-foreground">{run.capabilityCallCount}</strong> sources read</span>
        <span className="tabular-nums"><strong className="font-semibold text-foreground">{run.recordsRead}</strong> records</span>
        <span className="tabular-nums"><strong className="font-semibold text-foreground">{run.systemsAccessed.length}</strong> systems</span>
        <span className="tabular-nums"><strong className="font-semibold text-foreground">{deliverables.length}</strong> artefacts</span>
        <span className="tabular-nums"><strong className="font-semibold text-foreground">{run.writeCount}</strong> writes</span>
        <span className="tabular-nums">{formatElapsed(run.startedAt, run.completedAt)}</span>
      </div>

      {expanded && (
        <div className="border-t bg-muted/10 px-5 py-4">
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Contract" value={`v${run.agentContractVersion}`} />
            <Metric label="Model calls" value={String(run.modelCalls)} hint={plannerLatency ? `${plannerLatency}ms avg` : undefined} />
            <Metric label="Tokens" value={`${(run.promptTokens + run.completionTokens).toLocaleString('en-GB')}`} hint={`${run.promptTokens.toLocaleString('en-GB')} in`} />
            <Metric label="Cost" value={`$${run.costUsd.toFixed(4)}`} hint={`${run.creditsUsed} credits`} />
          </div>

          {run.systemsAccessed.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Systems accessed</span>
              {run.systemsAccessed.map((system) => (
                <span key={system} className="rounded-full border bg-white px-2 py-0.5 text-[10px]">{system}</span>
              ))}
            </div>
          )}

          {run.capabilityDrift.length > 0 && (
            <div className="mb-4 space-y-1 rounded-ds-8 border border-[#E4B769]/60 bg-[#FDF6E7] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#7A4E00]">Granted but unavailable</p>
              {run.capabilityDrift.map((item, itemIndex) => (
                <p key={itemIndex} className="text-xs text-[#7A4E00]">
                  {String(item.name ?? item.capabilityId)} — {String(item.reason ?? '')}
                </p>
              ))}
            </div>
          )}

          {/* Artefacts the agent produced. Always proposals. */}
          {deliverables.length > 0 && (
            <div className="mb-4 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Artefacts handed back</p>
              {deliverables.map((deliverable) => (
                <DeliverableCard
                  key={deliverable.id}
                  deliverable={deliverable}
                  open={openDeliverable === deliverable.id}
                  onToggle={() => setOpenDeliverable((current) => current === deliverable.id ? null : deliverable.id)}
                />
              ))}
            </div>
          )}

          <div className="space-y-0">
            {actions.map((action, index) => {
              const StatusIcon = STATUS_ICONS[action.status] ?? Clock3;
              const TypeIcon = TYPE_ICONS[action.actionType];
              const materialRationale = action.rationaleSummary?.trim();
              const permission = action.permissionDecision as Record<string, unknown> | null | undefined;
              const denied = action.status === 'denied' || permission?.outcome === 'blocked';
              const needsApproval = permission?.outcome === 'requires_approval';

              return (
                <div key={action.id} className="relative flex gap-3 pb-5 last:pb-0">
                  {index < actions.length - 1 && <div className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-px bg-border" />}
                  <span className={cn(
                    'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-white',
                    action.status === 'failed' && 'border-destructive/40 text-destructive',
                    action.status === 'completed' && 'border-[#A7D9C9] text-[#0F766E]',
                    denied && 'border-[#E4B769] text-[#7A4E00]',
                  )}>
                    <StatusIcon className={cn('h-3.5 w-3.5', action.status === 'running' && 'animate-spin')} />
                  </span>
                  <div className="min-w-0 flex-1 rounded-ds-8 border bg-white px-3 py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-xs font-semibold">
                          {TypeIcon && <TypeIcon className="h-3 w-3 shrink-0 text-muted-foreground" />}
                          <span className="min-w-0">{actionLabel(action)}</span>
                        </p>
                        <p className="mt-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                          Action {action.sequenceNumber} · {action.actionType.replace(/_/g, ' ')}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                        {needsApproval && <span className="rounded-full bg-[#FDF6E7] px-2 py-0.5 text-[10px] text-[#7A4E00]">Approval required</span>}
                        {action.authority && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] capitalize">{action.authority.replace('_', ' ')}</span>}
                      </div>
                    </div>

                    {materialRationale && (
                      <div className="mt-2 rounded-ds-4 bg-muted/40 px-2.5 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Why this action</p>
                        <p className="mt-1 text-xs leading-5 text-foreground/80">{materialRationale}</p>
                      </div>
                    )}

                    <ObservationMetrics action={action} />

                    {action.redactedArgumentSummary && Object.keys(action.redactedArgumentSummary).length > 0 && (
                      <details className="mt-2 text-xs">
                        <summary className="cursor-pointer text-muted-foreground">What it asked for</summary>
                        <pre className="mt-2 max-h-40 overflow-auto rounded-ds-4 bg-muted p-2 text-[10px]">{JSON.stringify(action.redactedArgumentSummary, null, 2)}</pre>
                      </details>
                    )}

                    {action.controlDecisions.length > 0 && (
                      <details className="mt-2 text-xs">
                        <summary className="cursor-pointer text-muted-foreground">
                          {action.controlDecisions.length} policy control decision{action.controlDecisions.length === 1 ? '' : 's'}
                        </summary>
                        <ul className="mt-2 space-y-1">
                          {(action.controlDecisions as Array<Record<string, unknown>>).map((decision, decisionIndex) => (
                            <li key={decisionIndex} className="flex items-start gap-1.5 text-[10px] text-muted-foreground">
                              <span className={cn(
                                'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
                                decision.outcome === 'blocked' ? 'bg-destructive' : decision.outcome === 'allowed_pending_approval' ? 'bg-[#E4B769]' : 'bg-[#0F766E]',
                              )} />
                              <span>{String(decision.reason ?? decision.controlId)}</span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}

                    {action.error && <p className="mt-2 text-xs text-destructive">{String((action.error as Record<string, unknown>).message ?? 'Action failed.')}</p>}
                  </div>
                </div>
              );
            })}

            {live && (
              <div className="relative flex gap-3">
                <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-dashed bg-white text-muted-foreground">
                  {waitingOnPerson
                    ? <ShieldCheck className="h-3.5 w-3.5" />
                    : <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                </span>
                <p className="pt-1 text-xs text-muted-foreground">
                  {waitingOnPerson
                    ? 'Work done — waiting for a person to approve before the Procedure continues.'
                    : run.status === 'continuing' ? 'Continuing in a new slice…' : 'Deciding the next action…'}
                </p>
              </div>
            )}
          </div>

          {narratedEvents.length > 0 && (
            <details className="mt-4 text-xs">
              <summary className="cursor-pointer text-muted-foreground">Run notes ({narratedEvents.length})</summary>
              <ul className="mt-2 space-y-1">
                {narratedEvents.map((event) => {
                  const narration = eventNarration(event);
                  if (!narration) return null;
                  return <li key={event.id} className="text-[11px] text-muted-foreground">• {narration}</li>;
                })}
              </ul>
            </details>
          )}

          {run.completionResult && (
            <div className={cn(
              'mt-4 rounded-ds-8 border p-3',
              run.status === 'completed' ? 'border-[#A7D9C9] bg-[#E9F7F2]/60' : 'border-[#E4B769]/60 bg-[#FDF6E7]',
            )}>
              <p className={cn('text-[10px] font-semibold uppercase tracking-wide', run.status === 'completed' ? 'text-[#0F766E]' : 'text-[#7A4E00]')}>
                {run.status === 'completed' ? 'Outcome' : 'Why it stopped'}
              </p>
              <p className="mt-1 text-xs leading-5">
                {String(run.completionResult.outcome ?? run.completionResult.reason ?? run.status)}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ObservationMetrics({ action }: { action: AgentActionRecord }) {
  const observation = action.observation as Record<string, unknown> | null | undefined;
  const metrics = observation?.metrics as Record<string, unknown> | undefined;
  if (!metrics) return null;
  const fields = Array.isArray(metrics.fieldNames) ? (metrics.fieldNames as string[]) : [];
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
      <span className="tabular-nums">{Number(metrics.recordCount ?? 0)} record{Number(metrics.recordCount ?? 0) === 1 ? '' : 's'}</span>
      {fields.length > 0 && <span className="truncate">fields: {fields.slice(0, 5).join(', ')}{fields.length > 5 ? ` +${fields.length - 5}` : ''}</span>}
      {metrics.truncated === true && <span className="text-[#7A4E00]">truncated to fit</span>}
    </div>
  );
}

function DeliverableCard({ deliverable, open, onToggle }: {
  deliverable: AgentDeliverableRecord;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-ds-8 border bg-white">
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-muted/30">
        {open ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
        <FileText className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">{deliverable.label}</span>
        <span className="shrink-0 rounded-full bg-[#FDF6E7] px-2 py-0.5 text-[10px] capitalize text-[#7A4E00]">{deliverable.status}</span>
      </button>
      {open && (
        <div className="border-t px-3 py-2.5">
          <DeliverableContent deliverable={deliverable} />
          <p className="mt-2 text-[10px] text-muted-foreground">
            Referenced downstream as <code className="rounded bg-muted px-1">{`{{…${deliverable.deliverableKey}}}`}</code> · drafted from {deliverable.evidenceActionIds.length} observation{deliverable.evidenceActionIds.length === 1 ? '' : 's'} · a proposal for a person to check
          </p>
        </div>
      )}
    </div>
  );
}

function DeliverableContent({ deliverable }: { deliverable: AgentDeliverableRecord }) {
  const content = deliverable.content;

  if (deliverable.format === 'timeline' && Array.isArray(content.events)) {
    const events = content.events as Array<Record<string, unknown>>;
    const gaps = Array.isArray(content.gaps) ? (content.gaps as string[]) : [];
    return (
      <div className="space-y-2">
        {typeof content.summary === 'string' && <p className="text-xs leading-5">{content.summary}</p>}
        <ol className="space-y-1.5">
          {events.map((event, eventIndex) => (
            <li key={eventIndex} className="flex gap-2 text-xs">
              <span className="shrink-0 tabular-nums text-muted-foreground">{String(event.date ?? '—')}</span>
              <span className="min-w-0">{String(event.description ?? '')}</span>
            </li>
          ))}
        </ol>
        {gaps.length > 0 && (
          <p className="text-[11px] text-[#7A4E00]">Gaps: {gaps.join('; ')}</p>
        )}
      </div>
    );
  }

  if (deliverable.format === 'determination') {
    return (
      <div className="space-y-2 text-xs">
        <p className="font-semibold capitalize">{String(content.determination ?? 'cannot determine').replace(/_/g, ' ')}</p>
        {typeof content.reasoning === 'string' && <p className="leading-5">{content.reasoning}</p>}
        {Array.isArray(content.policyBasis) && (content.policyBasis as string[]).length > 0 && (
          <p className="text-[11px] text-muted-foreground">Policy basis: {(content.policyBasis as string[]).join('; ')}</p>
        )}
        {Array.isArray(content.remainingUncertainty) && (content.remainingUncertainty as string[]).length > 0 && (
          <p className="text-[11px] text-[#7A4E00]">Still uncertain: {(content.remainingUncertainty as string[]).join('; ')}</p>
        )}
      </div>
    );
  }

  const body = typeof content.body === 'string' ? content.body : null;
  return body
    ? (
      <div className="space-y-1">
        {typeof content.title === 'string' && <p className="text-xs font-semibold">{content.title}</p>}
        <p className="whitespace-pre-wrap text-xs leading-5">{body}</p>
      </div>
    )
    : <pre className="max-h-56 overflow-auto rounded-ds-4 bg-muted p-2 text-[10px]">{JSON.stringify(content, null, 2)}</pre>;
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-ds-8 border bg-white p-2.5">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
