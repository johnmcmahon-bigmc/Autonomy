import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bot,
  Braces,
  Check,
  ChevronDown,
  Database,
  Eye,
  FileImage,
  Loader2,
  Lock,
  MessageSquareText,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  TestTube2,
  Trash2,
  Users,
  WandSparkles,
  Workflow,
} from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  moveFactInsideGroup, moveJourneyGroup, moveResidentFact, orderedResidentFacts, submissionDataRows,
  type JourneyDirection, type JourneyGroupLike,
} from '@/lib/residentJourneyAuthoring';
import { semanticKeyIsValid } from '@/lib/residentJourneyDesigner';
import {
  usePrepareProcedureResidentExperience,
  useProcedureResidentExperience,
  usePublishProcedureResidentExperience,
  useSaveProcedureResidentExperienceDraft,
  useUpsertProcedurePolicyContext,
  type AcquisitionMode,
  type EditableContractFact,
  type ExperienceGap,
  type ProcedureResidentExperience,
  type ReviewState,
} from '@/hooks/useProcedureResidentExperience';

type WorkspaceTab = 'overview' | 'journey' | 'submission' | 'information' | 'policy' | 'completion' | 'preview' | 'tests' | 'model';

const ACQUISITIONS: Array<{ value: AcquisitionMode; label: string; description: string; icon: typeof MessageSquareText }> = [
  { value: 'ask', label: 'Ask resident', description: 'The resident supplies this information.', icon: MessageSquareText },
  { value: 'retrieve', label: 'Retrieve', description: 'Read from a configured authoritative system or secure assurance.', icon: Database },
  { value: 'confirm', label: 'Retrieve and confirm', description: 'Pre-fill from a system and ask the resident to verify it.', icon: Check },
  { value: 'derive', label: 'Derive', description: 'Calculate from approved policy logic or other facts.', icon: Bot },
  { value: 'staff', label: 'Staff supplied', description: 'Captured during operational work, inspection or investigation.', icon: Users },
  { value: 'human_review', label: 'Human review', description: 'Requires accountable professional judgement.', icon: ShieldCheck },
  { value: 'not_required', label: 'Not required', description: 'Excluded from this procedure.', icon: Trash2 },
];

const STAGES: Array<{ key: EditableContractFact['stage']; title: string; description: string; icon: typeof ShieldCheck }> = [
  { key: 'pre_assurance', title: 'Immediate safety and routing', description: 'Urgent medical, safeguarding or property risk before normal administration.', icon: ShieldCheck },
  { key: 'post_assurance', title: 'Service information', description: 'Minimum information needed to route and fulfil the procedure.', icon: Workflow },
  { key: 'evidence', title: 'Evidence, contact and review', description: 'Photographs, documents, communication preferences and supporting information.', icon: FileImage },
];

const VALUE_TYPES = [
  ['text', 'Short text'], ['textarea', 'Long text'], ['boolean', 'Yes or no'], ['enum', 'Single choice'],
  ['multi_enum', 'Multiple choice'], ['number', 'Number'], ['money', 'Currency'], ['date', 'Date'],
  ['datetime', 'Date and time'], ['email', 'Email'], ['telephone', 'Telephone'], ['postcode', 'Postcode'],
  ['address', 'Address'], ['attachment', 'Photograph or file'],
] as const;

function lines(value: string): string[] {
  return value.split('\n').map((item) => item.trim()).filter(Boolean);
}

function optionsText(fact: EditableContractFact): string {
  return (fact.uiAction?.options ?? []).map((option) => `${option.value} | ${option.label}`).join('\n');
}

function parseOptions(value: string) {
  return lines(value).map((line) => {
    const [stored, ...labelParts] = line.split('|');
    const raw = stored.trim();
    const key = raw.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    return { value: key || raw, label: labelParts.join('|').trim() || raw };
  });
}

function modeFor(fact: EditableContractFact): AcquisitionMode {
  return fact.acquisition?.mode ?? (fact.residentAskable === false ? 'staff' : 'ask');
}

function modeMeta(mode: AcquisitionMode) {
  return ACQUISITIONS.find((item) => item.value === mode) ?? ACQUISITIONS[0];
}

function modeClass(mode: AcquisitionMode) {
  if (mode === 'retrieve') return 'border-blue-200 bg-blue-50 text-blue-800';
  if (mode === 'confirm') return 'border-cyan-200 bg-cyan-50 text-cyan-800';
  if (mode === 'derive') return 'border-violet-200 bg-violet-50 text-violet-800';
  if (mode === 'staff') return 'border-slate-200 bg-slate-50 text-slate-700';
  if (mode === 'human_review') return 'border-amber-200 bg-amber-50 text-amber-900';
  if (mode === 'not_required') return 'border-border bg-muted text-muted-foreground';
  return 'border-emerald-200 bg-emerald-50 text-emerald-800';
}

function reviewClass(state: ReviewState | undefined) {
  if (state === 'accepted') return 'border-emerald-200 text-emerald-800';
  if (state === 'edited') return 'border-blue-200 text-blue-800';
  if (state === 'locked') return 'border-violet-200 text-violet-800';
  if (state === 'rejected') return 'border-slate-200 text-slate-600';
  if (state === 'conflicted' || state === 'invalid') return 'border-red-200 text-red-800';
  return 'border-amber-200 text-amber-800';
}

function localValidate(experience: ProcedureResidentExperience): ProcedureResidentExperience {
  const inherited = experience.readiness.errors.filter((error) =>
    !['resident_label', 'facts', 'target_decisions', 'blocking'].includes(error.key)
    && !error.key.startsWith('fact:')
    && !error.key.startsWith('semantic_key:')
    && !error.key.startsWith('wording:'));
  const errors: ExperienceGap[] = [...inherited];
  if (!experience.residentLabel.trim()) errors.push({ key: 'resident_label', severity: 'blocking', label: 'Add a resident-facing label.' });
  const activeFacts = experience.facts.filter((fact) => fact.reviewState !== 'rejected' && modeFor(fact) !== 'not_required');
  if (!activeFacts.length) errors.push({ key: 'facts', severity: 'blocking', label: 'The procedure needs at least one applicable fact or acquisition path.' });
  if (!(experience.contract.targetDecisions ?? []).length) errors.push({ key: 'target_decisions', severity: 'blocking', label: 'Confirm at least one target decision.' });
  const seenKeys = new Set<string>();
  for (const fact of activeFacts) {
    if (seenKeys.has(fact.key)) errors.push({ key: `duplicate_fact:${fact.key}`, severity: 'blocking', label: `${fact.label || fact.key} appears more than once in the submission contract.` });
    seenKeys.add(fact.key);
    if (!semanticKeyIsValid(fact.key)) errors.push({ key: `semantic_key:${fact.key || 'unknown'}`, severity: 'blocking', label: `${fact.key || 'Blank key'} is not a valid canonical semantic key.` });
    if (['ask', 'confirm'].includes(modeFor(fact)) && !fact.label.trim()) errors.push({ key: `wording:${fact.key}`, severity: 'blocking', label: `${fact.key} needs a complete resident-facing question.` });
    if (['ask', 'confirm'].includes(modeFor(fact)) && fact.residentCanKnow === false) errors.push({ key: `resident_can_know:${fact.key}`, severity: 'blocking', label: `${fact.label} is an operational outcome and cannot be asked of the resident.` });
  }
  const checks = experience.readiness.checks.map((check) => check.key === 'blocking'
    ? { ...check, passed: errors.length === 0, detail: errors.length ? `${errors.length} issue${errors.length === 1 ? '' : 's'} to resolve` : 'Ready to publish' }
    : check);
  const score = Math.max(0, Math.min(100, experience.readiness.score - Math.max(0, errors.length - experience.readiness.errors.length) * 10));
  return { ...experience, readiness: { ...experience.readiness, score, errors, checks } };
}

function SummaryMetric({ value, label, icon: Icon }: { value: number; label: string; icon: typeof Sparkles }) {
  return (
    <div className="rounded-ds-12 border border-mt-border bg-white p-3 shadow-sm">
      <div className="flex items-center gap-2 text-mt-ink-muted"><Icon className="h-4 w-4" /><span className="text-[11px] font-semibold uppercase tracking-wide">{label}</span></div>
      <p className="mt-2 text-2xl font-semibold text-mt-ink">{value}</p>
    </div>
  );
}

function GapCard({ gap }: { gap: ExperienceGap }) {
  return (
    <div className={cn('rounded-ds-10 border p-3', gap.severity === 'blocking' ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50')}>
      <div className="flex items-start gap-2">
        <AlertTriangle className={cn('mt-0.5 h-4 w-4 shrink-0', gap.severity === 'blocking' ? 'text-red-700' : 'text-amber-700')} />
        <div><p className="text-sm font-medium text-mt-ink">{gap.label}</p>{gap.action && <p className="mt-1 text-xs leading-5 text-mt-ink-muted">{gap.action}</p>}</div>
      </div>
    </div>
  );
}

function FactSummary({ fact, orderLabel, canMoveUp, canMoveDown, onMoveUp, onMoveDown }: {
  fact: EditableContractFact;
  orderLabel?: string;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  const meta = modeMeta(modeFor(fact));
  const Icon = meta.icon;
  const conditional = Boolean(
    fact.requiredWhen && Object.keys(fact.requiredWhen).length
    || fact.offeredWhen && Object.keys(fact.offeredWhen).length,
  );
  return (
    <div className="rounded-ds-10 border border-mt-border bg-white p-4">
      <div className="flex flex-wrap items-start gap-3">
        {orderLabel && <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-mt-surface-sunken px-2 text-xs font-semibold text-mt-accent">{orderLabel}</span>}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-5 text-mt-ink">{fact.label || 'Question needs wording'}</p>
          {fact.helpText && <p className="mt-1 text-xs leading-5 text-mt-ink-muted">{fact.helpText}</p>}
        </div>
        {(onMoveUp || onMoveDown) && <div className="flex gap-1">
          <Button type="button" variant="outline" size="icon" className="h-8 w-8" disabled={!canMoveUp} onClick={onMoveUp} aria-label={`Move ${fact.label} earlier`}><ArrowUp className="h-3.5 w-3.5" /></Button>
          <Button type="button" variant="outline" size="icon" className="h-8 w-8" disabled={!canMoveDown} onClick={onMoveDown} aria-label={`Move ${fact.label} later`}><ArrowDown className="h-3.5 w-3.5" /></Button>
        </div>}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge variant="outline" className={modeClass(modeFor(fact))}><Icon className="mr-1 h-3 w-3" />{meta.label}</Badge>
        <Badge variant="outline">{fact.blocking === false ? 'Optional' : 'Required'}</Badge>
        <Badge variant="outline">{fact.editable === false ? 'Locked at review' : 'Editable at review'}</Badge>
        {conditional && <Badge variant="outline" className="border-violet-200 bg-violet-50 text-violet-800">Conditional</Badge>}
        {fact.reviewState && <Badge variant="outline" className={reviewClass(fact.reviewState)}>{fact.reviewState}</Badge>}
      </div>
      <p className="mt-3 text-xs text-mt-ink-muted"><span className="font-semibold text-mt-ink">Why:</span> {fact.purpose || fact.rationale || 'Purpose needs review.'}</p>
      {!!fact.decisionUses?.length && <p className="mt-1 text-xs text-mt-ink-muted"><span className="font-semibold text-mt-ink">Supports:</span> {fact.decisionUses.join(', ')}</p>}
    </div>
  );
}

export function ProcedureResidentExperienceSheet({
  procedureId,
  serviceAreaId,
  serviceAreaSlug,
  open,
  onOpenChange,
}: {
  procedureId: string;
  serviceAreaId?: string;
  serviceAreaSlug: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const query = useProcedureResidentExperience(open ? procedureId : undefined);
  const { data, isLoading, isFetching, isError, error, refetch } = query;
  const prepare = usePrepareProcedureResidentExperience(serviceAreaId);
  const save = useSaveProcedureResidentExperienceDraft(serviceAreaId);
  const publish = usePublishProcedureResidentExperience(serviceAreaId);
  const savePolicyContext = useUpsertProcedurePolicyContext(procedureId);
  const { toast } = useToast();
  const [draft, setDraft] = useState<ProcedureResidentExperience | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [decisionText, setDecisionText] = useState('');
  const autoPrepared = useRef<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setDraft(structuredClone(data));
    setDecisionText((data.contract.targetDecisions ?? data.context.targetDecisions ?? []).join('\n'));
  }, [data]);

  useEffect(() => {
    if (!open) {
      setDraft(null);
      setTab('overview');
      autoPrepared.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!open || !data || data.draftId || !data.canGenerate || prepare.isPending) return;
    if (autoPrepared.current === data.procedureId) return;
    autoPrepared.current = data.procedureId;
    prepare.mutate({ procedureId: data.procedureId, force: false, trigger: data.hasPublishedContract ? 'manual_regenerate' : 'initial' }, {
      onSuccess: (generated) => {
        setDraft(structuredClone(generated));
        setDecisionText((generated.contract.targetDecisions ?? []).join('\n'));
        toast({ title: 'Resident Experience prepared', description: 'Review the AI-designed journey and deterministic readiness checks before publishing.' });
      },
      onError: (compileError) => toast({ title: 'Could not prepare Resident Experience', description: compileError instanceof Error ? compileError.message : 'Unknown error.', variant: 'destructive' }),
    });
  }, [open, data, prepare.isPending]);

  const validatedDraft = useMemo(() => draft ? localValidate(draft) : null, [draft]);
  const previewUrl = useMemo(() => `/public-services/${serviceAreaSlug}/resident`, [serviceAreaSlug]);
  const activeFacts = useMemo(() => validatedDraft?.facts.filter((fact) => fact.reviewState !== 'rejected' && modeFor(fact) !== 'not_required') ?? [], [validatedDraft]);
  const groups = useMemo(() => (validatedDraft?.contract.interactionPlan?.groups ?? []) as JourneyGroupLike[], [validatedDraft]);
  const submissionRows = useMemo(() => submissionDataRows(activeFacts), [activeFacts]);
  const modelInfo = validatedDraft?.contract?._authoring?.journeyDesigner ?? validatedDraft?.provenance?.journeyDesigner ?? {};

  function updateFact(index: number, patch: Partial<EditableContractFact>) {
    setDraft((current) => current ? {
      ...current,
      facts: current.facts.map((fact, factIndex) => factIndex === index ? { ...fact, ...patch, reviewState: fact.reviewState === 'locked' ? 'locked' : 'edited' } : fact),
    } : current);
  }

  function updateJourneyGroups(nextGroups: JourneyGroupLike[]) {
    setDraft((current) => current ? {
      ...current,
      contract: {
        ...current.contract,
        interactionPlan: { ...(current.contract.interactionPlan ?? {}), groups: nextGroups },
      },
    } : current);
  }

  function moveJourneyFact(factKey: string, direction: JourneyDirection, groupKey?: string) {
    if (groupKey) {
      updateJourneyGroups(moveFactInsideGroup(groups, groupKey, factKey, direction));
      return;
    }
    const groupedKeys = new Set(groups.flatMap((group) => group.factKeys));
    setDraft((current) => {
      if (!current) return current;
      const eligible = current.facts.map((fact) => groupedKeys.has(fact.key) ? { ...fact, reviewState: 'rejected' as ReviewState } : fact);
      const moved = moveResidentFact(eligible, factKey, direction);
      const movedByKey = new Map(moved.map((fact) => [fact.key, fact]));
      return {
        ...current,
        facts: current.facts.map((fact) => groupedKeys.has(fact.key) ? fact : (movedByKey.get(fact.key) ?? fact)),
      };
    });
  }

  function moveJourneyGroupBy(groupKey: string, direction: JourneyDirection) {
    updateJourneyGroups(moveJourneyGroup(groups, groupKey, direction));
  }

  function changeAcquisition(index: number, mode: AcquisitionMode) {
    const fact = draft?.facts[index];
    if (!fact) return;
    updateFact(index, {
      acquisition: { ...fact.acquisition, mode, fallback: ['retrieve', 'confirm'].includes(mode) ? (fact.acquisition?.fallback ?? 'ask') : undefined },
      residentAskable: ['ask', 'confirm'].includes(mode),
      blocking: ['ask', 'confirm'].includes(mode) ? fact.blocking !== false : false,
    });
  }

  function addFact() {
    setDraft((current) => current ? {
      ...current,
      facts: [...current.facts, {
        key: `local.custom_question_${current.facts.length + 1}`,
        label: 'What information do you need to provide?',
        valueType: 'text',
        stage: 'post_assurance',
        priority: (current.facts.length + 1) * 10,
        blocking: true,
        residentAskable: true,
        residentCanKnow: true,
        purpose: 'Officer-authored service requirement.',
        acquisition: { mode: 'ask' },
        uiAction: { type: 'text' },
        decisionUses: [],
        caseMappings: [],
        provenanceRefs: ['Officer-authored local question'],
        confidence: 1,
        reviewState: 'edited',
        echoPolicy: 'full',
        editable: true,
      }],
    } : current);
  }

  async function handlePrepare(force = true) {
    try {
      const generated = await prepare.mutateAsync({ procedureId, force, trigger: draft?.hasPublishedContract ? 'manual_regenerate' : 'initial' });
      setDraft(structuredClone(generated));
      setDecisionText((generated.contract.targetDecisions ?? []).join('\n'));
      toast({ title: force ? 'Resident Experience regenerated' : 'Resident Experience prepared', description: 'The minimum evidence plan and AI-designed journey have been re-evaluated.' });
    } catch (compileError) {
      toast({ title: 'Could not prepare Resident Experience', description: compileError instanceof Error ? compileError.message : 'Unknown error.', variant: 'destructive' });
    }
  }

  async function handleSave() {
    if (!validatedDraft) return;
    try {
      await save.mutateAsync(validatedDraft);
      toast({ title: 'Draft saved', description: 'Officer changes and review decisions have been preserved without changing the live journey.' });
      await refetch();
    } catch (saveError) {
      toast({ title: 'Could not save draft', description: saveError instanceof Error ? saveError.message : 'Unknown error.', variant: 'destructive' });
    }
  }

  async function handlePublish() {
    if (!validatedDraft) return;
    try {
      const result = await publish.mutateAsync(validatedDraft);
      toast({ title: `Resident Experience v${result.version} published`, description: 'New resident sessions will use the immutable contract. Existing sessions remain pinned.' });
      onOpenChange(false);
    } catch (publishError) {
      toast({ title: 'Could not publish Resident Experience', description: publishError instanceof Error ? publishError.message : 'Unknown error.', variant: 'destructive' });
    }
  }

  async function handleSaveDecisionContext() {
    if (!draft) return;
    const decisions = lines(decisionText);
    try {
      await savePolicyContext.mutateAsync({
        policyPackId: draft.context.policyPack?.id ?? null,
        targetDecisions: decisions,
        evidenceStrategy: draft.context.policyContext?.evidence_strategy ?? 'minimum_sufficient',
        questionStrategy: draft.context.policyContext?.question_strategy ?? 'safety_then_decision_value',
        minimumConfidence: Number(draft.context.policyContext?.minimum_confidence ?? 0.8),
      });
      setDraft({ ...draft, contract: { ...draft.contract, targetDecisions: decisions } });
      toast({ title: 'Decision context saved', description: 'Regenerate the journey to apply the revised scope.' });
    } catch (contextError) {
      toast({ title: 'Could not save decision context', description: contextError instanceof Error ? contextError.message : 'Unknown error.', variant: 'destructive' });
    }
  }

  const busy = prepare.isPending || save.isPending || publish.isPending || isFetching;
  const errorMessage = error instanceof Error ? error.message : 'The Resident Experience configuration could not be loaded.';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto p-0 sm:max-w-[min(96vw,1180px)]">
        <SheetHeader className="border-b border-mt-border bg-white px-5 py-5 text-left sm:px-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>Resident Experience</SheetTitle>
                {validatedDraft?.draftStatus && <Badge variant="outline" className="capitalize">{validatedDraft.draftStatus}</Badge>}
                {validatedDraft?.contractVersion ? <Badge variant="outline">Live v{validatedDraft.contractVersion}</Badge> : <Badge variant="outline">Not published</Badge>}
              </div>
              <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Minimum-sufficient evidence is converted into an AI-designed, officer-reviewable conversation and checked deterministically before publication.</p>
              {validatedDraft && <p className="mt-2 text-[11px] text-mt-ink-muted">{validatedDraft.procedureName} · {validatedDraft.context.policyPack ? `${validatedDraft.context.policyPack.name} v${validatedDraft.context.policyPack.version}` : 'No policy pack'} · Canvas v{validatedDraft.canvasVersion || 'draft'}</p>}
            </div>
            {validatedDraft && <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void handlePrepare(true)} disabled={busy}><RefreshCw className={cn('mr-1.5 h-4 w-4', prepare.isPending && 'animate-spin')} /> Regenerate</Button>
              <Button asChild type="button" variant="outline" size="sm"><a href={previewUrl} target="_blank" rel="noreferrer"><Eye className="mr-1.5 h-4 w-4" /> Live preview</a></Button>
            </div>}
          </div>
        </SheetHeader>

        {isError ? <div className="m-6"><GapCard gap={{ key: 'load', severity: 'blocking', label: 'Resident Experience could not be loaded', action: errorMessage }} /></div>
          : isLoading || (!draft && (isFetching || prepare.isPending)) ? <div className="px-5 py-16 sm:px-7"><Card className="mx-auto max-w-xl p-6 text-center"><WandSparkles className="mx-auto h-7 w-7 text-mt-accent" /><h3 className="mt-4 font-semibold">Preparing the Resident Experience</h3><p className="mt-2 text-sm text-mt-ink-muted">Resolving decisions, minimum evidence, assurance, case mappings and conversational design.</p><Loader2 className="mx-auto mt-5 h-5 w-5 animate-spin text-mt-accent" /></Card></div>
            : !draft ? null : !draft.draftId ? <div className="space-y-5 px-5 py-7 sm:px-7"><Card className="p-6"><Sparkles className="h-6 w-6 text-mt-accent" /><h3 className="mt-4 text-lg font-semibold">Start from governed service context</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-mt-ink-muted">Autonomy will calculate the minimum evidence plan, design a coherent journey using the configured reasoning model and retain the result as a reviewable draft.</p><Button className="mt-5" onClick={() => void handlePrepare(false)} disabled={prepare.isPending}><Sparkles className="mr-1.5 h-4 w-4" /> Prepare Resident Experience</Button></Card></div>
              : <Tabs value={tab} onValueChange={(value) => setTab(value as WorkspaceTab)} className="min-h-[70vh]">
                <div className="sticky top-0 z-30 border-b border-mt-border bg-white/95 px-4 py-2 backdrop-blur-xl sm:px-7">
                  <TabsList className="h-auto w-full justify-start overflow-x-auto rounded-ds-10 bg-mt-surface-sunken p-1">
                    {(['overview', 'journey', 'submission', 'information', 'policy', 'completion', 'preview', 'tests', 'model'] as WorkspaceTab[]).map((item) => <TabsTrigger key={item} value={item} className="shrink-0 capitalize">{item === 'information' ? `Information plan ${draft.facts.length}` : item === 'submission' ? `Submission data ${submissionRows.length}` : item}{item === 'tests' && validatedDraft.readiness.errors.length > 0 ? ` ${validatedDraft.readiness.errors.length}` : ''}</TabsTrigger>)}
                  </TabsList>
                </div>

                <div className="px-5 py-6 sm:px-7">
                  <TabsContent value="overview" className="mt-0 space-y-7">
                    <section>
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between"><div><h3 className="text-base font-semibold">Autonomy prepared this journey</h3><p className="mt-1 text-sm text-mt-ink-muted">Review blocking issues and low-confidence wording. Technical identifiers are kept out of the primary experience.</p></div><Button variant="outline" size="sm" onClick={() => setDraft((current) => current ? { ...current, facts: current.facts.map((fact) => fact.reviewState === 'proposed' && (fact.confidence ?? 0) >= 0.8 ? { ...fact, reviewState: 'accepted' } : fact) } : current)}><Check className="mr-1.5 h-4 w-4" /> Accept recommended</Button></div>
                      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                        <SummaryMetric value={validatedDraft.readiness.summary.questions} label="Asked" icon={MessageSquareText} />
                        <SummaryMetric value={validatedDraft.readiness.summary.retrieved} label="Retrieved" icon={Database} />
                        <SummaryMetric value={validatedDraft.readiness.summary.confirmed} label="Confirmed" icon={Check} />
                        <SummaryMetric value={validatedDraft.readiness.summary.derived} label="Derived" icon={Bot} />
                        <SummaryMetric value={validatedDraft.readiness.summary.staff} label="Staff" icon={Users} />
                        <SummaryMetric value={validatedDraft.readiness.summary.humanReview} label="Review" icon={ShieldCheck} />
                      </div>
                    </section>
                    <Card className="p-5"><h3 className="text-sm font-semibold">Resident presentation</h3><div className="mt-4 space-y-4"><div><Label>Resident label</Label><Input className="mt-1.5" value={draft.residentLabel} onChange={(event) => setDraft({ ...draft, residentLabel: event.target.value })} /></div><div><Label>Description</Label><Textarea className="mt-1.5" value={draft.residentDescription} onChange={(event) => setDraft({ ...draft, residentDescription: event.target.value })} /></div><div className="grid gap-3 sm:grid-cols-2"><label className="flex items-center gap-2 rounded-lg border p-3 text-sm"><input type="checkbox" checked={draft.discoverable} onChange={(event) => setDraft({ ...draft, discoverable: event.target.checked })} /> Discoverable</label><label className="flex items-center gap-2 rounded-lg border p-3 text-sm"><input type="checkbox" checked={draft.featured} onChange={(event) => setDraft({ ...draft, featured: event.target.checked })} /> Featured</label></div></div></Card>
                    {(validatedDraft.readiness.errors.length > 0 || validatedDraft.readiness.warnings.length > 0) && <section><h3 className="text-sm font-semibold">Issues to review</h3><div className="mt-3 grid gap-3 md:grid-cols-2">{[...validatedDraft.readiness.errors, ...validatedDraft.readiness.warnings].map((gap) => <GapCard key={gap.key} gap={gap} />)}</div></section>}
                  </TabsContent>

                  <TabsContent value="journey" className="mt-0 space-y-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between"><div><h3 className="text-base font-semibold">Resident journey</h3><p className="mt-1 text-sm text-mt-ink-muted">This is the ordered contract the runtime will use. Move ordinary interactions within their stage; safety, assurance, review and submission remain governed boundaries.</p></div><Badge variant="outline">{activeFacts.filter((fact) => ['ask', 'confirm', 'evidence'].includes(modeFor(fact))).length} resident interactions</Badge></div>
                    {STAGES.map((stage, stageIndex) => {
                      const StageIcon = stage.icon;
                      const stageGroups = groups.filter((group) => group.stage === stage.key).sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));
                      const groupedKeys = new Set(stageGroups.flatMap((group) => group.factKeys));
                      const ungrouped = orderedResidentFacts(activeFacts, stage.key).filter((fact) => !groupedKeys.has(fact.key));
                      let step = 0;
                      return <Card key={stage.key} className="p-5"><div className="flex items-start gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-mt-accent/10 text-sm font-semibold text-mt-accent">{stageIndex + 1}</span><div><h3 className="flex items-center gap-2 text-sm font-semibold"><StageIcon className="h-4 w-4" />{stage.title}</h3><p className="mt-1 text-xs text-mt-ink-muted">{stage.description}</p></div></div><div className="mt-4 space-y-3">
                        {stageGroups.map((group, groupIndex) => { const stepNumber = ++step; return <div key={group.key} className="rounded-lg border border-mt-accent/20 bg-mt-accent/5 p-4"><div className="flex items-start gap-3"><span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-white px-2 text-xs font-semibold text-mt-accent">{stepNumber}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{group.title}</p>{group.introduction && <p className="mt-1 text-xs text-mt-ink-muted">{group.introduction}</p>}<p className="mt-1 text-[11px] text-mt-ink-muted">Grouped interaction · moves as one journey step</p></div><div className="flex gap-1"><Button type="button" variant="outline" size="icon" className="h-8 w-8" disabled={groupIndex === 0} onClick={() => moveJourneyGroupBy(group.key, 'up')} aria-label={`Move ${group.title} earlier`}><ArrowUp className="h-3.5 w-3.5" /></Button><Button type="button" variant="outline" size="icon" className="h-8 w-8" disabled={groupIndex === stageGroups.length - 1} onClick={() => moveJourneyGroupBy(group.key, 'down')} aria-label={`Move ${group.title} later`}><ArrowDown className="h-3.5 w-3.5" /></Button></div></div><div className="mt-3 space-y-2">{group.factKeys.map((key, factIndex) => { const fact = activeFacts.find((candidate) => candidate.key === key); return fact ? <FactSummary key={key} fact={fact} orderLabel={`${stepNumber}.${factIndex + 1}`} canMoveUp={factIndex > 0} canMoveDown={factIndex < group.factKeys.length - 1} onMoveUp={() => moveJourneyFact(key, 'up', group.key)} onMoveDown={() => moveJourneyFact(key, 'down', group.key)} /> : null; })}</div></div>; })}
                        {ungrouped.map((fact, factIndex) => { const stepNumber = ++step; return <FactSummary key={fact.key} fact={fact as EditableContractFact} orderLabel={String(stepNumber)} canMoveUp={factIndex > 0} canMoveDown={factIndex < ungrouped.length - 1} onMoveUp={() => moveJourneyFact(fact.key, 'up')} onMoveDown={() => moveJourneyFact(fact.key, 'down')} />; })}
                        {step === 0 && <div className="rounded-lg border border-dashed p-4 text-sm text-mt-ink-muted">No resident interactions are assigned to this stage. {stage.key === 'pre_assurance' ? 'For a hazard procedure this may be a publication blocker.' : stage.key === 'evidence' ? 'Confirm whether optional evidence would improve triage.' : ''}</div>}
                      </div></Card>;
                    })}
                    <Card className="overflow-hidden"><div className="border-b border-mt-border bg-mt-surface-sunken px-5 py-4"><h3 className="text-sm font-semibold">Fixed submission boundary</h3><p className="mt-1 text-xs text-mt-ink-muted">These governed events cannot be reordered around ordinary questions.</p></div><div className="grid gap-3 p-5 md:grid-cols-2">
                      {validatedDraft.contract.requiredAssurance && validatedDraft.contract.requiredAssurance !== 'anonymous' && <div className="rounded-ds-10 border p-4"><ShieldCheck className="h-4 w-4 text-mt-accent" /><p className="mt-2 text-sm font-semibold">Verify only when needed</p><p className="mt-1 text-xs text-mt-ink-muted">Required assurance: {String(validatedDraft.contract.requiredAssurance).replaceAll('_', ' ')}</p></div>}
                      <div className="rounded-ds-10 border p-4"><Check className="h-4 w-4 text-mt-accent" /><p className="mt-2 text-sm font-semibold">Review and edit answers</p><p className="mt-1 text-xs text-mt-ink-muted">Blocking facts are checked before the resident can submit.</p></div>
                      <div className="rounded-ds-10 border p-4"><Send className="h-4 w-4 text-mt-accent" /><p className="mt-2 text-sm font-semibold">Submit {validatedDraft.residentLabel}</p><p className="mt-1 text-xs text-mt-ink-muted">Creates an immutable submission snapshot and starts {validatedDraft.procedureName}.</p></div>
                      <div className="rounded-ds-10 border p-4"><Sparkles className="h-4 w-4 text-mt-accent" /><p className="mt-2 text-sm font-semibold">Confirmation and next steps</p><p className="mt-1 text-xs text-mt-ink-muted">Shown only after the linked Procedure has accepted the submission.</p></div>
                    </div></Card>
                  </TabsContent>

                  <TabsContent value="submission" className="mt-0 space-y-5">
                    <div><h3 className="text-base font-semibold">Data available when the Service is submitted</h3><p className="mt-1 text-sm text-mt-ink-muted">The Procedure receives stable semantic facts, evidence references, assurance and submission metadata; it does not depend on screen labels or position.</p></div>
                    <div className="grid gap-3 md:grid-cols-3"><SummaryMetric value={submissionRows.filter((row) => row.availability === 'always').length} label="Always available" icon={Check} /><SummaryMetric value={submissionRows.filter((row) => row.availability === 'conditional').length} label="Conditional" icon={Workflow} /><SummaryMetric value={submissionRows.filter((row) => row.availability === 'not_at_submission').length} label="Later operational" icon={Users} /></div>
                    <Card className="p-5"><div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between"><div><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">Submission invokes</p><h3 className="mt-1 text-base font-semibold">{validatedDraft.procedureName}</h3><p className="mt-1 text-xs text-mt-ink-muted">Procedure key {validatedDraft.procedureKey} · {validatedDraft.contractVersion ? `Published contract v${validatedDraft.contractVersion}` : 'Draft contract not yet published'}</p></div><Badge variant="outline" className={validatedDraft.hasPublishedContract ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}>{validatedDraft.hasPublishedContract ? 'Runnable' : 'Publish contract to run'}</Badge></div></Card>
                    <div className="space-y-3">{submissionRows.map((row) => <Card key={row.key} className="p-4"><div className="flex flex-wrap items-start gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-ds-10 bg-mt-surface-sunken"><Braces className="h-4 w-4 text-mt-accent" /></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{row.label}</p><p className="mt-1 font-mono text-[11px] text-mt-ink-muted">{row.key}</p><p className="mt-2 text-xs text-mt-ink-muted">Source: {row.source}{row.mappings.length ? ` · Used by ${row.mappings.join(', ')}` : ' · No downstream mapping confirmed'}</p></div><div className="flex flex-wrap gap-1.5"><Badge variant="outline" className="capitalize">{row.acquisition.replaceAll('_', ' ')}</Badge><Badge variant="outline" className="capitalize">{row.availability.replaceAll('_', ' ')}</Badge><Badge variant="outline">{row.required ? 'Required' : 'Optional'}</Badge><Badge variant="outline">{row.editable ? 'Resident can edit' : 'Not resident-editable'}</Badge>{row.sensitive && <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-900">Sensitive</Badge>}</div></div></Card>)}</div>
                  </TabsContent>

                  <TabsContent value="information" className="mt-0 space-y-4">
                    <div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold">Information plan</h3><p className="mt-1 text-sm text-mt-ink-muted">Edit resident wording and acquisition. Semantic keys are technical details and are read-only by default.</p></div><Button variant="outline" size="sm" onClick={addFact}><Plus className="mr-1.5 h-4 w-4" /> Add interaction</Button></div>
                    {draft.facts.map((fact, index) => <Card key={`${fact.key}-${index}`} className={cn('p-5', fact.reviewState === 'invalid' && 'border-red-200')}>
                      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><Label>Resident-facing question or label</Label><Input className="mt-1.5" value={fact.label} onChange={(event) => updateFact(index, { label: event.target.value, displayLabel: event.target.value })} /><Label className="mt-3 block">Helpful context</Label><Textarea className="mt-1.5" value={fact.helpText ?? ''} onChange={(event) => updateFact(index, { helpText: event.target.value })} /></div><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => updateFact(index, { reviewState: fact.reviewState === 'locked' ? 'edited' : 'locked', lockScope: fact.reviewState === 'locked' ? undefined : 'full' })}>{fact.reviewState === 'locked' ? <ChevronDown className="h-4 w-4" /> : <Lock className="h-4 w-4" />}</Button><Button variant="outline" size="sm" onClick={() => updateFact(index, { reviewState: 'rejected', acquisition: { mode: 'not_required' }, residentAskable: false, blocking: false })}><Trash2 className="h-4 w-4" /></Button></div></div>
                      <div className="mt-4 grid gap-3 md:grid-cols-3"><div><Label>Acquisition</Label><Select value={modeFor(fact)} onValueChange={(value) => changeAcquisition(index, value as AcquisitionMode)}><SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger><SelectContent>{ACQUISITIONS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div><div><Label>Journey stage</Label><Select value={fact.stage ?? 'post_assurance'} onValueChange={(value) => updateFact(index, { stage: value as EditableContractFact['stage'] })}><SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger><SelectContent>{STAGES.map((stage) => <SelectItem key={stage.key} value={stage.key!}>{stage.title}</SelectItem>)}</SelectContent></Select></div><div><Label>Component/value type</Label><Select value={fact.valueType} onValueChange={(value) => updateFact(index, { valueType: value, uiAction: { ...(fact.uiAction ?? { type: 'text' }), type: value === 'enum' ? 'select_one' : value === 'multi_enum' ? 'select_many' : value === 'attachment' ? 'attachment' : value } })}><SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger><SelectContent>{VALUE_TYPES.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div></div>
                      {(fact.valueType === 'enum' || fact.valueType === 'multi_enum' || fact.valueType === 'boolean') && <div className="mt-4"><Label>Options, one per line: stored value | resident label</Label><Textarea className="mt-1.5 font-mono text-xs" value={optionsText(fact)} onChange={(event) => updateFact(index, { uiAction: { ...(fact.uiAction ?? { type: fact.valueType === 'multi_enum' ? 'select_many' : 'select_one' }), options: parseOptions(event.target.value) } })} /></div>}
                      <div className="mt-4 grid gap-3 md:grid-cols-2"><div><Label>Why this is needed</Label><Textarea className="mt-1.5" value={fact.purpose ?? fact.rationale ?? ''} onChange={(event) => updateFact(index, { purpose: event.target.value, rationale: event.target.value })} /></div><div><Label>Decisions supported, one per line</Label><Textarea className="mt-1.5 font-mono text-xs" value={(fact.decisionUses ?? []).join('\n')} onChange={(event) => updateFact(index, { decisionUses: lines(event.target.value) })} /></div></div>
                      <div className="mt-4 flex flex-wrap gap-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fact.blocking !== false} onChange={(event) => updateFact(index, { blocking: event.target.checked })} /> Required</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fact.skippable === true} onChange={(event) => updateFact(index, { skippable: event.target.checked })} /> Can skip</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={fact.editable !== false} onChange={(event) => updateFact(index, { editable: event.target.checked })} /> Resident can edit</label></div>
                      <details className="mt-4 rounded-lg border bg-mt-surface-sunken p-3"><summary className="cursor-pointer text-xs font-semibold text-mt-ink">Advanced technical details</summary><div className="mt-3 grid gap-3 md:grid-cols-2"><div><Label>Semantic key</Label><Input className="mt-1.5 font-mono text-xs" value={fact.key} readOnly /><p className="mt-1 text-[11px] text-mt-ink-muted">Stable identifier used by policy decisions, connectors and case mappings. Remap through ontology governance rather than editing freely.</p></div><div><Label>Provenance</Label><Textarea className="mt-1.5 text-xs" value={(fact.provenanceRefs ?? []).join('\n')} readOnly /></div></div></details>
                    </Card>)}
                  </TabsContent>

                  <TabsContent value="policy" className="mt-0 space-y-5"><div><h3 className="text-base font-semibold">Procedure decision context</h3><p className="mt-1 text-sm text-mt-ink-muted">Only facts required by these decisions should enter the minimum evidence plan.</p></div><Card className="p-5"><Label>Target decisions, one per line</Label><Textarea className="mt-1.5 font-mono text-xs" value={decisionText} onChange={(event) => setDecisionText(event.target.value)} /><Button className="mt-4" variant="outline" onClick={() => void handleSaveDecisionContext()}>Save decision context</Button></Card><Card className="p-5"><h3 className="text-sm font-semibold">Applicable controls</h3><div className="mt-3 space-y-3">{draft.context.controls.map((control) => <div key={control.id ?? control.control_key} className="rounded-lg border p-3"><p className="text-sm font-medium">{control.statement}</p><p className="mt-1 text-xs text-mt-ink-muted">{(control.target_decisions ?? []).join(', ')} · Required facts: {(control.required_facts ?? []).join(', ') || 'None'}</p></div>)}{!draft.context.controls.length && <p className="text-sm text-mt-ink-muted">No approved controls resolved.</p>}</div></Card></TabsContent>

                  <TabsContent value="completion" className="mt-0"><Card className="p-5"><h3 className="text-sm font-semibold">Completion shown to the resident</h3><p className="mt-1 text-xs text-mt-ink-muted">Wording must reflect actual case and procedure behaviour, not invented promises.</p><div className="mt-5 space-y-4"><div><Label>Success title</Label><Input className="mt-1.5" value={draft.completion.successTitle} onChange={(event) => setDraft({ ...draft, completion: { ...draft.completion, successTitle: event.target.value } })} /></div><div><Label>Introduction</Label><Textarea className="mt-1.5" value={draft.completion.successIntroduction} onChange={(event) => setDraft({ ...draft, completion: { ...draft.completion, successIntroduction: event.target.value } })} /></div><div><Label>What happens next</Label><Textarea className="mt-1.5" value={draft.completion.nextAction} onChange={(event) => setDraft({ ...draft, completion: { ...draft.completion, nextAction: event.target.value } })} /></div><div><Label>Next update</Label><Textarea className="mt-1.5" value={draft.completion.nextUpdateMessage} onChange={(event) => setDraft({ ...draft, completion: { ...draft.completion, nextUpdateMessage: event.target.value } })} /></div></div></Card></TabsContent>

                  <TabsContent value="preview" className="mt-0"><Card className="p-6"><Eye className="h-6 w-6 text-mt-accent" /><h3 className="mt-4 text-base font-semibold">Test the live resident surface</h3><p className="mt-2 text-sm text-mt-ink-muted">Publish a new immutable version, then start a fresh resident session to test the complete typed conversation.</p><Button asChild className="mt-5"><a href={previewUrl} target="_blank" rel="noreferrer">Open resident preview</a></Button></Card></TabsContent>

                  <TabsContent value="tests" className="mt-0 space-y-5"><div><h3 className="text-base font-semibold">Release readiness</h3><p className="mt-1 text-sm text-mt-ink-muted">Safety, semantics, resident wording and runtime component checks are authoritative publication gates.</p></div><div className="grid gap-3 md:grid-cols-2">{validatedDraft.readiness.checks.map((check) => <Card key={check.key} className="p-4"><div className="flex items-start gap-3">{check.passed ? <Check className="mt-0.5 h-4 w-4 text-emerald-700" /> : <AlertTriangle className="mt-0.5 h-4 w-4 text-red-700" />}<div><p className="text-sm font-semibold">{check.label}</p><p className="mt-1 text-xs text-mt-ink-muted">{check.detail}</p></div></div></Card>)}</div>{[...validatedDraft.readiness.errors, ...validatedDraft.readiness.warnings].map((gap) => <GapCard key={gap.key} gap={gap} />)}<div className="space-y-3">{validatedDraft.readiness.tests.map((test) => <Card key={test.key} className="p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{test.name}</p><p className="mt-1 text-xs text-mt-ink-muted">{test.description}</p></div><Badge variant="outline">{test.status}</Badge></div></Card>)}</div></TabsContent>

                  <TabsContent value="model" className="mt-0 space-y-5"><div><h3 className="text-base font-semibold">Model and prompt transparency</h3><p className="mt-1 text-sm text-mt-ink-muted">The exact model, prompt version and structured payload used to design this draft are retained for authorised review.</p></div><div className="grid gap-4 md:grid-cols-3"><Card className="p-4"><p className="text-xs font-semibold uppercase text-mt-ink-muted">Synthesis model</p><p className="mt-2 text-sm font-semibold">{modelInfo.model ?? 'Unavailable'}</p></Card><Card className="p-4"><p className="text-xs font-semibold uppercase text-mt-ink-muted">Critique model</p><p className="mt-2 text-sm font-semibold">{modelInfo.critiqueModel ?? 'Unavailable'}</p></Card><Card className="p-4"><p className="text-xs font-semibold uppercase text-mt-ink-muted">Prompt version</p><p className="mt-2 text-sm font-semibold">{modelInfo.promptVersion ?? 'Unavailable'}</p></Card></div>{validatedDraft.provenance?.journeyDesignerError && <GapCard gap={{ key: 'model-error', severity: 'blocking', label: 'Journey Designer did not complete', action: validatedDraft.provenance.journeyDesignerError }} />}<Card className="p-5"><Label>System prompt</Label><Textarea className="mt-2 min-h-64 font-mono text-[11px]" value={validatedDraft.provenance?.promptTemplate ?? 'Prompt not retained for this draft.'} readOnly /></Card><Card className="p-5"><Label>Structured user payload</Label><Textarea className="mt-2 min-h-64 font-mono text-[11px]" value={JSON.stringify(validatedDraft.provenance?.promptPayload ?? {}, null, 2)} readOnly /></Card>{modelInfo.critique && <Card className="p-5"><Label>Independent critique</Label><pre className="mt-2 overflow-auto rounded-lg bg-mt-surface-sunken p-3 text-[11px]">{JSON.stringify(modelInfo.critique, null, 2)}</pre></Card>}</TabsContent>
                </div>
              </Tabs>}

        {validatedDraft?.draftId && <SheetFooter className="sticky bottom-0 z-40 flex-row items-center justify-between gap-3 border-t border-mt-border bg-white/95 px-5 py-4 backdrop-blur-xl sm:px-7"><div className="text-xs text-mt-ink-muted"><span className={validatedDraft.readiness.errors.length ? 'text-red-700' : 'text-emerald-700'}>{validatedDraft.readiness.errors.length ? `${validatedDraft.readiness.errors.length} blocking issue${validatedDraft.readiness.errors.length === 1 ? '' : 's'}` : `Ready score ${validatedDraft.readiness.score}%`}</span></div><div className="flex gap-2"><Button variant="outline" onClick={() => void handleSave()} disabled={busy}><Save className="mr-1.5 h-4 w-4" /> Save draft</Button><Button onClick={() => void handlePublish()} disabled={busy || validatedDraft.readiness.errors.length > 0}>{publish.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-1.5 h-4 w-4" />} Publish new version</Button></div></SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}
