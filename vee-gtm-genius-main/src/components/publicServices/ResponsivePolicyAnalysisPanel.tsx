import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  ChevronDown,
  Database,
  FileSearch,
  Files,
  Loader2,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import {
  useAcceptPolicyControlProposal,
  useAcceptRecommendedPolicyControls,
  usePolicyPackAnalysis,
  useRejectPolicyControlProposal,
  useStartPolicyPackAnalysis,
  type PolicyControlProposal,
} from '@/hooks/usePolicyPackAnalysis';
import { toast } from 'sonner';

const RECOMMENDED_CONFIDENCE = 0.9;

const TYPE_LABEL = {
  must: 'Must',
  must_not: 'Must not',
  requires_review: 'Requires review',
} as const;

const TYPE_STYLE = {
  must: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  must_not: 'border-red-200 bg-red-50 text-red-800',
  requires_review: 'border-amber-200 bg-amber-50 text-amber-800',
} as const;

function text(value: unknown, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0) : [];
}

function titleCase(value: string) {
  return value.replace(/[._-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

function StatusLabel({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  return (
    <span className={cn(
      'inline-flex min-h-6 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold',
      tone === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-800',
      tone === 'warning' && 'border-amber-200 bg-amber-50 text-amber-800',
      tone === 'danger' && 'border-red-200 bg-red-50 text-red-800',
      tone === 'neutral' && 'border-mt-border bg-white text-mt-ink-muted',
    )}>
      {children}
    </span>
  );
}

function Metric({ icon: Icon, value, label, warning = false, className }: { icon: typeof Files; value: number; label: string; warning?: boolean; className?: string }) {
  return (
    <div className={cn('flex min-h-[76px] items-center gap-3 border border-mt-border/70 bg-white/75 p-3', warning ? 'border-amber-200 bg-amber-50/70' : '', className)}>
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mt-50 text-mt-accent', warning && 'bg-amber-100 text-amber-700')}>
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-lg font-semibold leading-none text-mt-ink">{value}</span>
        <span className="mt-1 block text-[11px] leading-4 text-mt-ink-muted">{label}</span>
      </span>
    </div>
  );
}

function ProposalCard({ proposal, editable, onAccept, onReject, busy }: {
  proposal: PolicyControlProposal;
  editable: boolean;
  onAccept: () => void;
  onReject: () => void;
  busy: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const conflictCount = Array.isArray(proposal.conflicts) ? proposal.conflicts.length : 0;
  const confidence = Number(proposal.confidence);
  const requiresExplicitReview = confidence < RECOMMENDED_CONFIDENCE || conflictCount > 0;
  const source = proposal.source_refs?.[0] ?? {};
  const accepted = proposal.review_status === 'accepted';
  const rejected = proposal.review_status === 'rejected';

  return (
    <article className={cn(
      'border border-mt-border/75 bg-white shadow-sm',
      proposal.statement_type === 'requires_review' ? 'border-l-4 border-l-amber-400' : 'border-l-4 border-l-mt-accent/50',
    )}>
      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn('inline-flex min-h-6 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold', TYPE_STYLE[proposal.statement_type])}>
                {TYPE_LABEL[proposal.statement_type]}
              </span>
              {conflictCount > 0 && <StatusLabel tone="warning"><AlertTriangle className="mr-1 h-3 w-3" /> Interpretation check</StatusLabel>}
              {accepted && <StatusLabel tone="success">Accepted</StatusLabel>}
              {rejected && <StatusLabel>Skipped</StatusLabel>}
            </div>

            <h5 className="mt-3 text-sm font-semibold leading-6 text-mt-ink sm:text-[15px]">{proposal.statement}</h5>
            <div className="mt-3 grid gap-2 text-xs text-mt-ink-muted sm:grid-cols-2">
              <span className="flex min-w-0 items-center gap-1.5"><BarChart3 className="h-3.5 w-3.5 shrink-0" /> {Math.round(confidence * 100)}% confidence</span>
              <span className="min-w-0 truncate">Owner: {proposal.suggested_owner_role || 'Service owner'}</span>
              <span className="min-w-0 truncate sm:col-span-2">Decision: {proposal.target_decisions.join(', ') || 'Requires mapping'}</span>
              {text(source.documentTitle) && (
                <span className="flex min-w-0 items-center gap-1.5 sm:col-span-2">
                  <FileSearch className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{text(source.documentTitle)}{text(source.section) ? ` · ${text(source.section)}` : ''}</span>
                </span>
              )}
            </div>
          </div>

          {editable && proposal.review_status === 'pending' && (
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
              <Button className="min-h-11" size="sm" variant="outline" disabled={busy} onClick={onReject}>
                <X className="mr-1.5 h-4 w-4" /> Skip
              </Button>
              <Button className="min-h-11" size="sm" disabled={busy} onClick={onAccept}>
                {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}
                {requiresExplicitReview ? 'Accept reviewed' : 'Accept'}
              </Button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="mt-4 flex min-h-11 w-full items-center justify-between border-t border-mt-border/60 pt-3 text-left text-xs font-semibold text-mt-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
        >
          <span>Why Autonomy proposed this</span>
          <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
        </button>

        {expanded && (
          <div className="grid gap-4 bg-mt-50/50 p-4 text-xs text-mt-ink-muted md:grid-cols-2">
            <div>
              <p className="font-semibold text-mt-ink">Interpretation</p>
              <p className="mt-1 leading-5">{proposal.rationale || proposal.confidence_rationale || 'Derived from the cited governed passage.'}</p>
            </div>
            <div>
              <p className="font-semibold text-mt-ink">Information needed</p>
              <p className="mt-1 leading-5">{proposal.required_facts.length ? proposal.required_facts.join(', ') : 'No additional facts identified.'}</p>
            </div>
            {text(source.supportingText) && (
              <div className="md:col-span-2">
                <p className="font-semibold text-mt-ink">Supporting passage</p>
                <blockquote className="mt-2 border-l-2 border-mt-accent/40 pl-3 leading-5">“{text(source.supportingText)}”</blockquote>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function ResponsivePolicyAnalysisPanel({ packId, editable, sourceCount }: {
  packId: string;
  editable: boolean;
  sourceCount: number;
}) {
  const { data, isLoading, isError, error, refetch } = usePolicyPackAnalysis(packId);
  const start = useStartPolicyPackAnalysis(packId);
  const accept = useAcceptPolicyControlProposal(packId);
  const acceptRecommended = useAcceptRecommendedPolicyControls(packId);
  const reject = useRejectPolicyControlProposal(packId);
  const run = data?.run;
  const proposals = data?.proposals ?? [];
  const pending = proposals.filter((proposal) => proposal.review_status === 'pending');
  const recommended = pending.filter((proposal) => Number(proposal.confidence) >= RECOMMENDED_CONFIDENCE && proposal.conflicts.length === 0);
  const exceptions = pending.filter((proposal) => Number(proposal.confidence) < RECOMMENDED_CONFIDENCE || proposal.conflicts.length > 0);
  const reviewed = proposals.length - pending.length;
  const blueprint = run?.blueprint ?? {};
  const residentFacts = Array.isArray(blueprint.residentFacts) ? blueprint.residentFacts : [];
  const integrationRequirements = Array.isArray(blueprint.integrationRequirements) ? blueprint.integrationRequirements : [];
  const procedureStages = Array.isArray(blueprint.procedureStages) ? blueprint.procedureStages : [];
  const analysing = run?.status === 'queued' || run?.status === 'running';
  const progress = useMemo(() => {
    const completed = Number(run?.progress?.completedSources ?? 0);
    const total = Number(run?.progress?.totalSources ?? run?.source_count ?? sourceCount);
    return total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  }, [run, sourceCount]);

  const begin = async (force = false) => {
    try {
      await start.mutateAsync(force);
      await refetch();
      toast.success(force ? 'Policy sources queued for fresh analysis' : 'Policy analysis started');
    } catch (analysisError) {
      toast.error(analysisError instanceof Error ? analysisError.message : 'Policy analysis could not be started');
    }
  };

  return (
    <section aria-labelledby="ai-blueprint-title">
      <Card className="overflow-hidden border-mt-accent/20 bg-gradient-to-br from-white via-white to-emerald-50/60 shadow-sm">
        <div className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-start md:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mt-50 text-mt-accent">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <h4 id="ai-blueprint-title" className="text-base font-semibold text-mt-ink">AI service blueprint</h4>
                <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Autonomy reads the governed sources and proposes the first working service context.</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-6 text-mt-ink-muted">
              Accept 90%+ confidence recommendations with no interpretation conflict together, then review the remaining proposals individually.
            </p>
          </div>
          {editable && (
            <div className="flex shrink-0 flex-wrap gap-2">
              {run?.status === 'completed' && (
                <Button className="min-h-11" size="sm" variant="outline" disabled={start.isPending || analysing} onClick={() => void begin(true)}>
                  <RefreshCw className="mr-1.5 h-4 w-4" /> Re-analyse
                </Button>
              )}
              {!run && (
                <Button className="min-h-11" size="sm" disabled={sourceCount === 0 || start.isPending} onClick={() => void begin(false)}>
                  {start.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />}
                  Analyse {sourceCount} source{sourceCount === 1 ? '' : 's'}
                </Button>
              )}
            </div>
          )}
        </div>

        {isLoading && <div className="border-t border-mt-border/60 p-4 text-sm text-mt-ink-muted">Loading analysis…</div>}
        {isError && (
          <div className="flex flex-col gap-3 border-t border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-red-800">{error instanceof Error ? error.message : 'Policy analysis could not be loaded.'}</p>
            <Button className="min-h-11" size="sm" variant="outline" onClick={() => void refetch()}>Retry</Button>
          </div>
        )}

        {analysing && (
          <div className="border-t border-mt-border/60 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3 text-sm">
              <span className="flex items-start gap-2 font-medium text-mt-ink">
                <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-mt-accent" />
                {run?.progress?.stage === 'synthesising' ? 'Checking duplicates, conflicts and service design…' : `Reading governed sources${run?.progress?.currentSource ? ` · ${run.progress.currentSource}` : '…'}`}
              </span>
              <span className="text-xs text-mt-ink-muted">{progress}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden bg-mt-100">
              <div className="h-full bg-mt-accent transition-all" style={{ width: `${Math.max(progress, 6)}%` }} />
            </div>
            <p className="mt-2 text-xs text-mt-ink-muted">You can leave this screen; the analysis continues and its progress is saved.</p>
          </div>
        )}

        {run?.status === 'failed' && (
          <div className="flex flex-col gap-3 border-t border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-amber-950">Analysis could not be completed</p>
              <p className="mt-1 text-xs leading-5 text-amber-900">{run.error_message || 'Check that every governed source is indexed and try again.'}</p>
            </div>
            {editable && <Button className="min-h-11" size="sm" variant="outline" onClick={() => void begin(true)}>Try again</Button>}
          </div>
        )}

        {run?.status === 'completed' && (
          <div className="border-t border-mt-border/60 p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-px overflow-hidden border border-mt-border/70 bg-mt-border/70 md:grid-cols-5">
              <Metric icon={Files} value={run.source_count} label="Sources read" />
              <Metric icon={ShieldCheck} value={run.proposal_count} label="Controls proposed" />
              <Metric icon={Users} value={residentFacts.length} label="Resident facts" />
              <Metric icon={Database} value={integrationRequirements.length} label="System capabilities" />
              <Metric className="col-span-2 md:col-span-1" icon={AlertTriangle} value={exceptions.length + run.conflict_count} label="Checks needed" warning={exceptions.length + run.conflict_count > 0} />
            </div>

            {editable && (recommended.length > 0 || exceptions.length > 0) && (
              <div className="mt-4 flex flex-col gap-3 border border-mt-border/70 bg-mt-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-mt-ink">{recommended.length} ready for bulk acceptance · {exceptions.length} need individual review</p>
                  <p className="mt-1 text-xs leading-5 text-mt-ink-muted">A reviewer can still accept any flagged proposal individually after checking its reasoning and source evidence.</p>
                </div>
                {recommended.length > 0 && (
                  <Button
                    className="min-h-11 shrink-0"
                    size="sm"
                    disabled={acceptRecommended.isPending}
                    onClick={async () => {
                      try {
                        const count = await acceptRecommended.mutateAsync(RECOMMENDED_CONFIDENCE);
                        toast.success(`${count} recommended control${count === 1 ? '' : 's'} accepted and approved`);
                      } catch (acceptError) {
                        toast.error(acceptError instanceof Error ? acceptError.message : 'Recommendations could not be accepted');
                      }
                    }}
                  >
                    {acceptRecommended.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Check className="mr-1.5 h-4 w-4" />}
                    Accept {recommended.length} recommended
                  </Button>
                )}
              </div>
            )}

            <Tabs defaultValue="controls" className="mt-4 min-w-0">
              <TabsList className="grid h-auto w-full min-w-0 grid-cols-3 overflow-hidden rounded-xl bg-mt-50/75 p-1">
                <TabsTrigger className="min-h-11 min-w-0 rounded-lg px-1 text-[11px] leading-tight sm:px-2 sm:text-sm" value="controls">
                  <span className="sm:hidden">Review</span><span className="hidden sm:inline">Review summary</span>
                </TabsTrigger>
                <TabsTrigger className="min-h-11 min-w-0 rounded-lg px-1 text-[11px] leading-tight sm:px-2 sm:text-sm" value="experience">
                  <span className="sm:hidden">Resident</span><span className="hidden sm:inline">Resident experience</span>
                </TabsTrigger>
                <TabsTrigger className="min-h-11 min-w-0 rounded-lg px-1 text-[11px] leading-tight sm:px-2 sm:text-sm" value="procedure">
                  <span className="sm:hidden">Systems</span><span className="hidden sm:inline">Procedure &amp; systems</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="controls" className="mt-4 space-y-3">
                {proposals.length === 0 ? (
                  <p className="border border-dashed border-mt-border p-4 text-sm text-mt-ink-muted">No source-supported controls were proposed.</p>
                ) : proposals.map((proposal) => (
                  <ProposalCard
                    key={proposal.id}
                    proposal={proposal}
                    editable={editable}
                    busy={accept.isPending || reject.isPending}
                    onAccept={async () => {
                      try {
                        await accept.mutateAsync({ proposalId: proposal.id });
                        toast.success('Control accepted, approved and added to the pack');
                      } catch (acceptError) {
                        toast.error(acceptError instanceof Error ? acceptError.message : 'Control could not be accepted');
                      }
                    }}
                    onReject={async () => {
                      try {
                        await reject.mutateAsync({ proposalId: proposal.id });
                        toast.success('Proposal skipped');
                      } catch (rejectError) {
                        toast.error(rejectError instanceof Error ? rejectError.message : 'Proposal could not be skipped');
                      }
                    }}
                  />
                ))}
                {reviewed > 0 && pending.length === 0 && (
                  <p className="flex items-start gap-2 bg-emerald-50 p-4 text-sm text-emerald-900">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" /> All proposals have been reviewed. Accepted controls remain editable before publication.
                  </p>
                )}
              </TabsContent>

              <TabsContent value="experience" className="mt-4">
                <div className="border border-mt-border/70 bg-white p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <MessageSquareText className="mt-0.5 h-5 w-5 shrink-0 text-mt-accent" />
                    <div>
                      <p className="text-sm font-semibold text-mt-ink">Suggested information to collect</p>
                      <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Ask only for semantic facts that cannot be obtained safely from a connected system.</p>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-2 md:grid-cols-2">
                    {residentFacts.length ? residentFacts.map((fact, index) => (
                      <div key={`${text(fact.key)}-${index}`} className="border border-mt-border/60 p-3">
                        <p className="text-sm font-semibold text-mt-ink">{text(fact.label, titleCase(text(fact.key, `Fact ${index + 1}`)))}</p>
                        <p className="mt-1 text-[11px] text-mt-ink-muted">{text(fact.key)} · {text(fact.valueType, 'text')}</p>
                        {text(fact.suggestedQuestion) && <p className="mt-2 text-xs leading-5 text-mt-ink-muted">“{text(fact.suggestedQuestion)}”</p>}
                      </div>
                    )) : <p className="text-sm text-mt-ink-muted">No additional resident facts were identified.</p>}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="procedure" className="mt-4 space-y-3">
                <div className="border border-mt-border/70 bg-white p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <Database className="mt-0.5 h-5 w-5 shrink-0 text-mt-accent" />
                    <div>
                      <p className="text-sm font-semibold text-mt-ink">System capabilities required</p>
                      <p className="mt-1 text-xs leading-5 text-mt-ink-muted">The resident experience supplies semantic facts; Procedure Canvas maps those facts to a connected-system capability.</p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    {integrationRequirements.length ? integrationRequirements.map((requirement, index) => (
                      <div key={`${text(requirement.capability)}-${index}`} className="border border-mt-border/60 p-3">
                        <p className="text-sm font-semibold text-mt-ink">{text(requirement.capability, `Capability ${index + 1}`)}</p>
                        <p className="mt-1 text-xs leading-5 text-mt-ink-muted">{text(requirement.purpose, 'Required by the proposed service flow.')}</p>
                        <div className="mt-2 grid gap-1 text-[11px] text-mt-ink-muted sm:grid-cols-2">
                          {stringList(requirement.inputs).length > 0 && <p><span className="font-semibold text-mt-ink">Inputs:</span> {stringList(requirement.inputs).join(', ')}</p>}
                          {stringList(requirement.outputs).length > 0 && <p><span className="font-semibold text-mt-ink">Outputs:</span> {stringList(requirement.outputs).join(', ')}</p>}
                        </div>
                      </div>
                    )) : <p className="text-sm text-mt-ink-muted">No external system capability was required by the analysed passages.</p>}
                  </div>
                </div>

                <div className="border border-mt-border/70 bg-white p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <Workflow className="mt-0.5 h-5 w-5 shrink-0 text-mt-accent" />
                    <div>
                      <p className="text-sm font-semibold text-mt-ink">Suggested procedure stages</p>
                      <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Use these as a starting point; connected systems determine what can be looked up and what must be asked.</p>
                    </div>
                  </div>
                  <ol className="mt-4 grid gap-2 md:grid-cols-2">
                    {procedureStages.length ? procedureStages.map((stage, index) => (
                      <li key={`${text(stage.key)}-${index}`} className="flex gap-3 border border-mt-border/60 p-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-mt-50 text-xs font-semibold text-mt-accent">{index + 1}</span>
                        <div><p className="text-sm font-semibold text-mt-ink">{text(stage.label, titleCase(text(stage.key, `Stage ${index + 1}`)))}</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{text(stage.purpose)}</p></div>
                      </li>
                    )) : <p className="text-sm text-mt-ink-muted">No procedure stages were proposed.</p>}
                  </ol>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </Card>
    </section>
  );
}
