import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Database,
  FileSearch,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useAcceptPolicyControlProposal,
  useAcceptRecommendedPolicyControls,
  usePolicyPackAnalysis,
  useRejectPolicyControlProposal,
  useStartPolicyPackAnalysis,
  type PolicyControlProposal,
} from '@/hooks/usePolicyPackAnalysis';
import { toast } from 'sonner';

const TYPE_LABEL = {
  must: 'Must',
  must_not: 'Must not',
  requires_review: 'Requires review',
} as const;

const TYPE_CLASS = {
  must: 'border-emerald-300 text-emerald-800',
  must_not: 'border-red-300 text-red-800',
  requires_review: 'border-amber-300 text-amber-800',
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

function ProposalCard({ proposal, editable, onAccept, onReject, busy }: {
  proposal: PolicyControlProposal;
  editable: boolean;
  onAccept: () => void;
  onReject: () => void;
  busy: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const conflictCount = Array.isArray(proposal.conflicts) ? proposal.conflicts.length : 0;
  const source = proposal.source_refs?.[0] ?? {};
  const accepted = proposal.review_status === 'accepted';
  const rejected = proposal.review_status === 'rejected';

  return (
    <div className="rounded-ds-12 border border-border/60 bg-white/80 p-3.5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={TYPE_CLASS[proposal.statement_type]}>
              {TYPE_LABEL[proposal.statement_type]}
            </Badge>
            <Badge variant="outline">{Math.round(Number(proposal.confidence) * 100)}% confidence</Badge>
            <span className="text-[10px] text-muted-foreground">{proposal.severity} · {proposal.on_violation.replace(/_/g, ' ')}</span>
            {conflictCount > 0 && (
              <Badge variant="outline" className="border-amber-300 text-amber-800">
                <AlertTriangle className="mr-1 h-3 w-3" /> interpretation check
              </Badge>
            )}
            {accepted && <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Accepted</Badge>}
            {rejected && <Badge variant="outline" className="text-muted-foreground">Skipped</Badge>}
          </div>
          <p className="mt-2 text-sm font-medium leading-5 text-foreground">{proposal.statement}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Decisions: {proposal.target_decisions.join(', ')} · Owner: {proposal.suggested_owner_role || 'Service owner'}
          </p>
          {text(source.documentTitle) && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <FileSearch className="h-3.5 w-3.5" /> {text(source.documentTitle)}
              {text(source.section) ? ` · ${text(source.section)}` : ''}
            </p>
          )}
        </div>
        {editable && proposal.review_status === 'pending' && (
          <div className="flex shrink-0 items-center gap-1.5">
            <Button size="sm" variant="outline" disabled={busy} onClick={onReject} aria-label="Skip proposal">
              <X className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" disabled={busy || conflictCount > 0} onClick={onAccept}>
              {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1.5 h-3.5 w-3.5" />}
              Accept
            </Button>
          </div>
        )}
      </div>
      <button
        type="button"
        className="mt-2 flex items-center gap-1 text-xs font-medium text-mt-accent"
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        {expanded ? 'Hide reasoning' : 'Why Autonomy proposed this'}
      </button>
      {expanded && (
        <div className="mt-2 grid gap-2 rounded-ds-8 bg-muted/35 p-3 text-xs text-muted-foreground md:grid-cols-2">
          <div>
            <p className="font-medium text-foreground">Interpretation</p>
            <p className="mt-1 leading-5">{proposal.rationale || proposal.confidence_rationale || 'Derived from the cited governed passage.'}</p>
          </div>
          <div>
            <p className="font-medium text-foreground">Information needed</p>
            <p className="mt-1 leading-5">{proposal.required_facts.length ? proposal.required_facts.join(', ') : 'No additional facts identified.'}</p>
          </div>
          {text(source.supportingText) && (
            <div className="md:col-span-2">
              <p className="font-medium text-foreground">Supporting passage</p>
              <blockquote className="mt-1 border-l-2 border-mt-accent/40 pl-3 leading-5">“{text(source.supportingText)}”</blockquote>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PolicyAnalysisPanel({ packId, editable, sourceCount }: {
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
  const recommended = pending.filter((proposal) => Number(proposal.confidence) >= 0.8 && proposal.conflicts.length === 0);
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
    <section className="mt-6 border-t border-border/40 pt-5">
      <Card className="overflow-hidden border-mt-accent/20 bg-gradient-to-br from-white via-white to-emerald-50/55 shadow-sm">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-mt-accent/10 text-mt-accent">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-sm font-semibold text-foreground">AI service blueprint</h4>
                <p className="text-xs text-muted-foreground">Autonomy reads the governed sources and proposes the first working service context.</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              It proposes controls, resident information, procedure stages and system capabilities. Accept the recommendations in one click, then review only exceptions or low-confidence interpretations.
            </p>
          </div>
          {editable && (
            <div className="flex shrink-0 gap-2">
              {run?.status === 'completed' && (
                <Button size="sm" variant="outline" disabled={start.isPending || analysing} onClick={() => void begin(true)}>
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Re-analyse
                </Button>
              )}
              {!run && (
                <Button size="sm" disabled={sourceCount === 0 || start.isPending} onClick={() => void begin(false)}>
                  {start.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}
                  Analyse {sourceCount} source{sourceCount === 1 ? '' : 's'}
                </Button>
              )}
            </div>
          )}
        </div>

        {isLoading && <div className="border-t border-border/40 p-4 text-sm text-muted-foreground">Loading analysis…</div>}
        {isError && (
          <div className="flex items-center justify-between gap-3 border-t border-red-200 bg-red-50 p-4">
            <p className="text-sm text-red-800">{error instanceof Error ? error.message : 'Policy analysis could not be loaded.'}</p>
            <Button size="sm" variant="outline" onClick={() => void refetch()}>Retry</Button>
          </div>
        )}

        {analysing && (
          <div className="border-t border-border/40 p-4">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium text-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-mt-accent" />
                {run?.progress?.stage === 'synthesising' ? 'Checking duplicates, conflicts and service design…' : `Reading governed sources${run?.progress?.currentSource ? ` · ${run.progress.currentSource}` : '…'}`}
              </span>
              <span className="text-xs text-muted-foreground">{progress}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-mt-accent transition-all" style={{ width: `${Math.max(progress, 6)}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">You can leave this screen. The analysis run is stored and continues independently.</p>
          </div>
        )}

        {run?.status === 'failed' && (
          <div className="flex flex-col gap-3 border-t border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-amber-950">Analysis could not be completed</p>
              <p className="mt-1 text-xs text-amber-900">{run.error_message || 'Check that every governed source is indexed and try again.'}</p>
            </div>
            {editable && <Button size="sm" variant="outline" onClick={() => void begin(true)}>Try again</Button>}
          </div>
        )}

        {run?.status === 'completed' && (
          <div className="border-t border-border/40 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{run.source_count} sources read</Badge>
                <Badge variant="outline">{run.proposal_count} controls proposed</Badge>
                <Badge variant="outline">{residentFacts.length} resident facts</Badge>
                <Badge variant="outline">{integrationRequirements.length} system capabilities</Badge>
                {run.conflict_count > 0 && <Badge variant="outline" className="border-amber-300 text-amber-800">{run.conflict_count} checks needed</Badge>}
              </div>
              {editable && recommended.length > 0 && (
                <Button
                  size="sm"
                  disabled={acceptRecommended.isPending}
                  onClick={async () => {
                    try {
                      const count = await acceptRecommended.mutateAsync(0.8);
                      toast.success(`${count} recommended control${count === 1 ? '' : 's'} accepted and approved`);
                    } catch (acceptError) {
                      toast.error(acceptError instanceof Error ? acceptError.message : 'Recommendations could not be accepted');
                    }
                  }}
                >
                  {acceptRecommended.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1.5 h-3.5 w-3.5" />}
                  Accept {recommended.length} recommended
                </Button>
              )}
            </div>

            <Tabs defaultValue="controls" className="mt-4">
              <TabsList className="h-auto flex-wrap justify-start">
                <TabsTrigger value="controls">Controls {pending.length ? `(${pending.length} to review)` : ''}</TabsTrigger>
                <TabsTrigger value="experience">Resident experience</TabsTrigger>
                <TabsTrigger value="procedure">Procedure & systems</TabsTrigger>
              </TabsList>

              <TabsContent value="controls" className="mt-3 space-y-3">
                {proposals.length === 0 ? (
                  <p className="rounded-ds-8 border border-dashed p-4 text-sm text-muted-foreground">No source-supported controls were proposed.</p>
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
                  <p className="flex items-center gap-2 rounded-ds-8 bg-emerald-50 p-3 text-sm text-emerald-900">
                    <Check className="h-4 w-4" /> All proposals have been reviewed. Accepted controls appear below and can still be edited before publication.
                  </p>
                )}
              </TabsContent>

              <TabsContent value="experience" className="mt-3">
                <div className="rounded-ds-12 border border-border/60 bg-white/80 p-4">
                  <div className="flex items-start gap-3">
                    <MessageSquareText className="mt-0.5 h-5 w-5 text-mt-accent" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">Suggested information to collect</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">These are semantic facts, not vendor fields. A resident experience can ask only for facts that the procedure cannot obtain safely from a connected system.</p>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-2 md:grid-cols-2">
                    {residentFacts.length ? residentFacts.map((fact, index) => (
                      <div key={`${text(fact.key)}-${index}`} className="rounded-ds-8 border border-border/40 p-3">
                        <p className="text-sm font-medium text-foreground">{text(fact.label, titleCase(text(fact.key, `Fact ${index + 1}`)))}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">{text(fact.key)} · {text(fact.valueType, 'text')}</p>
                        {text(fact.suggestedQuestion) && <p className="mt-2 text-xs leading-5 text-muted-foreground">“{text(fact.suggestedQuestion)}”</p>}
                      </div>
                    )) : <p className="text-sm text-muted-foreground">No additional resident facts were identified.</p>}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="procedure" className="mt-3 space-y-3">
                <div className="rounded-ds-12 border border-border/60 bg-white/80 p-4">
                  <div className="flex items-start gap-3">
                    <Database className="mt-0.5 h-5 w-5 text-mt-accent" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">System capabilities required</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        The resident front end never calls a vendor such as NEC directly. It supplies semantic facts to the procedure; a configured Data Source node maps those facts to a connector capability and returns canonical outputs.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    {integrationRequirements.length ? integrationRequirements.map((requirement, index) => (
                      <div key={`${text(requirement.capability)}-${index}`} className="rounded-ds-8 border border-border/40 p-3">
                        <p className="text-sm font-medium text-foreground">{text(requirement.capability, `Capability ${index + 1}`)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{text(requirement.purpose, 'Required by the proposed service flow.')}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {stringList(requirement.inputs).map((item) => <Badge key={item} variant="outline">in: {item}</Badge>)}
                          {stringList(requirement.outputs).map((item) => <Badge key={item} variant="outline">out: {item}</Badge>)}
                        </div>
                      </div>
                    )) : <p className="text-sm text-muted-foreground">No external system capability was required by the analysed passages.</p>}
                  </div>
                </div>

                <div className="rounded-ds-12 border border-border/60 bg-white/80 p-4">
                  <div className="flex items-start gap-3">
                    <Workflow className="mt-0.5 h-5 w-5 text-mt-accent" />
                    <div>
                      <p className="text-sm font-semibold text-foreground">Suggested procedure stages</p>
                      <p className="mt-1 text-xs text-muted-foreground">Use these as a starting point in Canvas; the connected systems determine which facts can be looked up and which must be asked of the resident.</p>
                    </div>
                  </div>
                  <ol className="mt-4 grid gap-2 md:grid-cols-2">
                    {procedureStages.length ? procedureStages.map((stage, index) => (
                      <li key={`${text(stage.key)}-${index}`} className="flex gap-3 rounded-ds-8 border border-border/40 p-3">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mt-accent/10 text-xs font-semibold text-mt-accent">{index + 1}</span>
                        <div><p className="text-sm font-medium text-foreground">{text(stage.label, titleCase(text(stage.key, `Stage ${index + 1}`)))}</p><p className="mt-1 text-xs text-muted-foreground">{text(stage.purpose)}</p></div>
                      </li>
                    )) : <p className="text-sm text-muted-foreground">No procedure stages were proposed.</p>}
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
