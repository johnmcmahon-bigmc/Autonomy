import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Database,
  FileImage,
  FileUp,
  GripVertical,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  Workflow,
} from 'lucide-react';

import { GenerationActivity } from '@/components/publicServices/GenerationActivity';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { integrationIcons } from '@/lib/integrationIcons';
import {
  availableComponentsForFact,
  componentDefinition,
  connectorForFact,
  inferredComponentKey,
  RESIDENT_EXPERIENCE_COMPONENTS,
  type ResidentComponentKey,
} from '@/lib/residentExperienceComponents';
import { generationAdvisories } from '@/lib/residentExperienceReadiness';
import { journeyAcquisition, moveResidentFact, submissionDataRows } from '@/lib/residentJourneyAuthoring';
import { procedureTriggerLabel, type ProcedureAuthoringProfile, type ProcedureInvoker } from '@/lib/procedureAuthoring';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { useProcedureAuthoringProfiles, useUpdateProcedureAuthoringProfile } from '@/hooks/useProcedureAuthoringProfiles';
import {
  usePrepareProcedureResidentExperience,
  useProcedureResidentExperience,
  useSaveProcedureResidentExperienceDraft,
  type AcquisitionMode,
  type EditableContractFact,
  type ProcedureResidentExperience,
  type ResidentExperienceGenerationPhase,
} from '@/hooks/useProcedureResidentExperience';

const ACQUISITIONS: Array<{ value: AcquisitionMode; label: string }> = [
  { value: 'ask', label: 'Ask resident' },
  { value: 'retrieve', label: 'Retrieve' },
  { value: 'confirm', label: 'Retrieve and confirm' },
  { value: 'derive', label: 'Derive' },
  { value: 'staff', label: 'Staff supplied' },
  { value: 'human_review', label: 'Human review' },
  { value: 'not_required', label: 'Not required' },
];

const ECHO_POLICIES = [
  ['full', 'Show in full at review'],
  ['summary', 'Show a summary at review'],
  ['redacted', 'Redact at review'],
  ['hidden', 'Do not echo at review'],
] as const;

const RESIDENT_GENERATION_STEPS = [
  { key: 'resolving', label: 'Read the latest Service Design and Procedure contract' },
  { key: 'planning', label: 'Rebuild the minimum-sufficient information plan' },
  { key: 'designing', label: 'Design the resident-facing journey' },
  { key: 'validating', label: 'Check burden, safety, accessibility and completion' },
  { key: 'saving', label: 'Refresh submission data and the Procedure hand-off' },
];

function responseLabel(fact: EditableContractFact) {
  const key = inferredComponentKey(fact);
  const definition = componentDefinition(key);
  return definition?.label ?? String(fact.responseFormat ?? 'Conversation').replace(/_/g, ' ');
}

function connectorPresentation(fact: EditableContractFact) {
  const connector = connectorForFact(fact);
  if (!connector) return null;
  const iconKey = String((connector as Record<string, unknown>).iconKey ?? '');
  const logo = integrationIcons[iconKey] ?? integrationIcons[connector.name];
  return { name: connector.name, logo };
}

function componentIcon(key: ResidentComponentKey) {
  if (key === 'evidence_upload') return FileUp;
  if (key === 'date_time' || key === 'appointment_selection') return CalendarDays;
  if (key === 'contact_details') return UserRound;
  if (key === 'conversation' || key === 'smart_choices') return MessageCircle;
  return Database;
}

export function ServiceResidentExperienceEditor({ serviceAreaId, procedures }: {
  serviceAreaId: string;
  procedures: Array<Record<string, unknown>>;
}) {
  const primary = useMemo(() => procedures.find((value) => value.is_primary === true) ?? procedures[0], [procedures]);
  const procedureId = primary ? String(primary.id ?? '') : '';
  const query = useProcedureResidentExperience(procedureId || undefined);
  const profiles = useProcedureAuthoringProfiles(serviceAreaId);
  const updateProfile = useUpdateProcedureAuthoringProfile(serviceAreaId);
  const prepare = usePrepareProcedureResidentExperience(serviceAreaId);
  const save = useSaveProcedureResidentExperienceDraft(serviceAreaId);
  const { toast } = useToast();
  const [draft, setDraft] = useState<ProcedureResidentExperience | null>(null);
  const [generationPhase, setGenerationPhase] = useState<ResidentExperienceGenerationPhase | null>(null);
  const [tab, setTab] = useState<'journey' | 'submission'>('journey');
  const profile = useMemo(
    () => profiles.data?.find((item) => item.procedure_id === procedureId) ?? null,
    [profiles.data, procedureId],
  );
  const startsFromResident = Boolean(
    profile?.relationship === 'service_linked'
    && profile.trigger_type === 'invoked'
    && (profile.trigger_config?.invokedBy === 'service' || profile.trigger_config?.invokedBy === 'either'),
  );

  useEffect(() => {
    if (query.data) setDraft(structuredClone(query.data));
  }, [query.data]);

  if (!procedureId) return <Empty title="Link a Procedure first" detail="Resident Experience is compiled from the Procedure invocation contract, so it cannot be authored before a Procedure is linked." />;
  if (query.isLoading) return <Loading label="Loading Resident Experience…" />;
  if (query.isError) return <Empty title="Resident Experience could not be loaded" detail={query.error instanceof Error ? query.error.message : 'The Procedure editor is unavailable.'} />;
  if (!draft) return <Empty title="Resident Experience is not available" detail="The linked Procedure did not return an authoring context." />;

  async function setProcedureInvoker(invokedBy: ProcedureInvoker) {
    if (!profile) return;
    try {
      await updateProfile.mutateAsync({
        procedureId,
        relationship: profile.relationship,
        serviceId: profile.service_id,
        triggerType: 'invoked',
        triggerConfig: { ...profile.trigger_config, invokedBy },
      });
      toast({ title: 'Procedure start updated' });
    } catch (error) {
      toast({ title: 'Procedure start could not be updated', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  async function prepareJourney(force: boolean, trigger: 'initial' | 'service_design_refresh') {
    try {
      setTab('journey');
      const beforeKeys = new Set(draft.facts.map((fact) => fact.key));
      const generated = await prepare.mutateAsync({ procedureId, force, trigger, onProgress: setGenerationPhase });
      const afterKeys = new Set(generated.facts.map((fact) => fact.key));
      const added = [...afterKeys].filter((key) => !beforeKeys.has(key));
      const removed = [...beforeKeys].filter((key) => !afterKeys.has(key));
      setDraft(structuredClone(generated));
      toast({
        title: force ? 'Resident Experience rebuilt' : 'Resident Experience prepared',
        description: force ? `${generated.facts.length} semantic outputs · ${added.length} added · ${removed.length} removed.` : 'The journey has been built from the latest governed Service inputs.',
      });
      return generated;
    } catch (error) {
      toast({ title: 'Resident Experience could not be prepared', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
      return null;
    } finally {
      setGenerationPhase(null);
    }
  }

  async function saveDraft() {
    try {
      await save.mutateAsync(draft);
      toast({ title: 'Resident Experience saved' });
    } catch (error) {
      toast({ title: 'Resident Experience could not be saved', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  const triggerCard = (
    <ProcedureStartCard
      profile={profile}
      procedureName={draft.procedureName}
      loading={profiles.isLoading}
      saving={updateProfile.isPending}
      onInvoker={(value) => void setProcedureInvoker(value)}
    />
  );

  if (!draft.draftId) {
    return (
      <div className="space-y-5">
        {triggerCard}
        {prepare.isPending ? (
          <GenerationActivity title="Building Resident Experience" detail="Autonomy is turning the governed Service Design into the resident-facing journey and submission contract." steps={RESIDENT_GENERATION_STEPS} currentKey={generationPhase} />
        ) : (
          <Empty title="Prepare the Resident Experience" detail="Autonomy will use the latest Service Design, the published Procedure inputs and the minimum-sufficient-information plan as the starting point." action={<Button onClick={() => void prepareJourney(false, 'initial')} disabled={!draft.canGenerate}>Prepare Resident Experience</Button>} />
        )}
      </div>
    );
  }

  const blockers = Array.from(new Set([
    ...residentBlockers(draft),
    ...draft.readiness.errors.map((gap) => [gap.label, gap.action].filter(Boolean).join(' ')),
  ]));
  const advisories = generationAdvisories(draft.readiness);

  return (
    <div className="space-y-5">
      <div className="service-section-hero p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="service-section-hero-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10"><FileImage className="h-5 w-5" /></span>
            <div>
              <h2 className="text-lg font-semibold text-white">Resident Experience</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-white/75">Design the governed path a resident follows to resolve the minimum information the Service needs. Components and connector-backed interactions are manifestations of that journey, not a separate form.</p>
            </div>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Button variant="outline" className="w-full bg-white sm:w-auto" onClick={() => void prepareJourney(true, 'service_design_refresh')} disabled={prepare.isPending}>
              {prepare.isPending ? <><RefreshCw className="mr-2 h-4 w-4 animate-spin" />Rebuilding…</> : <><RefreshCw className="mr-2 h-4 w-4" />Rebuild recommendations</>}
            </Button>
            <Button className="w-full sm:w-auto" onClick={() => void saveDraft()} disabled={save.isPending || prepare.isPending}>
              {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}<Save className="mr-2 h-4 w-4" />Save
            </Button>
          </div>
        </div>
      </div>

      {prepare.isPending && <GenerationActivity title="Rebuilding Resident Experience" detail="The current draft stays visible until the new governed projection is complete." steps={RESIDENT_GENERATION_STEPS} currentKey={generationPhase} />}

      {draft.serviceDesignStale && !prepare.isPending && (
        <Card className="border border-amber-300 bg-amber-50 p-4 shadow-none">
          <div className="flex items-start gap-3"><RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" /><div><p className="text-sm font-semibold text-amber-950">Resident Experience is behind the Service Design</p><p className="mt-1 text-xs leading-5 text-amber-900">A newer Service Design exists. Rebuild to refresh the journey and semantic outputs from that design.</p></div></div>
        </Card>
      )}

      {triggerCard}

      {blockers.length > 0 && (
        <Card className="border border-amber-300 bg-amber-50 p-4 shadow-none">
          <div className="flex items-start gap-3"><CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" /><div><p className="text-sm font-semibold text-amber-950">{blockers.length} publication blocker{blockers.length === 1 ? '' : 's'}</p><ul className="mt-2 space-y-1 text-xs leading-5 text-amber-900">{blockers.map((blocker) => <li key={blocker}>• {blocker}</li>)}</ul></div></div>
        </Card>
      )}

      {advisories.length > 0 && (
        <details className="rounded-ds-12 border border-mt-border/60 bg-white p-4 shadow-card">
          <summary className="cursor-pointer text-sm font-semibold text-mt-ink">Generation suggestions worth reviewing · {advisories.length}</summary>
          <p className="mt-2 text-xs leading-5 text-mt-ink-muted">These came from the Service builder when this journey was generated. They do not block publication.</p>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-mt-ink-muted">{advisories.map((gap) => <li key={gap.key}>• {[gap.label, gap.action].filter(Boolean).join(' ')}</li>)}</ul>
        </details>
      )}

      <Tabs value={tab} onValueChange={(value) => setTab(value as 'journey' | 'submission')}>
        <TabsList className="grid w-full max-w-md grid-cols-2"><TabsTrigger value="journey">Journey</TabsTrigger><TabsTrigger value="submission">Submission data</TabsTrigger></TabsList>
        <TabsContent value="journey" className="mt-4">
          <JourneyEditor
            draft={draft}
            onChange={setDraft}
            onRecommend={() => void prepareJourney(true, 'service_design_refresh')}
            recommending={prepare.isPending}
            startsFromResident={startsFromResident}
            triggerLabel={procedureTriggerLabel(profile)}
            onViewSubmission={() => setTab('submission')}
          />
        </TabsContent>
        <TabsContent value="submission" className="mt-4"><SubmissionData draft={draft} startsFromResident={startsFromResident} triggerLabel={procedureTriggerLabel(profile)} /></TabsContent>
      </Tabs>
    </div>
  );
}

function ProcedureStartCard({ profile, procedureName, loading, saving, onInvoker }: {
  profile: ProcedureAuthoringProfile | null;
  procedureName: string;
  loading: boolean;
  saving: boolean;
  onInvoker: (value: ProcedureInvoker) => void;
}) {
  const currentValue = profile?.trigger_type === 'invoked' ? (profile.trigger_config?.invokedBy ?? 'procedure') : '__other__';
  const canControlHere = profile?.relationship === 'service_linked';
  return (
    <Card className="border border-mt-border/60 bg-white p-4 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-ds-10 bg-mt-surface-sunken text-mt-accent"><Workflow className="h-4 w-4" /></span><div><p className="text-sm font-semibold text-mt-ink">Procedure hand-off</p><p className="mt-0.5 text-xs text-mt-ink-muted">Control whether resident submission starts {procedureName}.</p></div></div>
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-mt-ink-muted" /> : !profile ? <span className="text-xs text-mt-ink-muted">Not configured</span> : canControlHere ? (
          <Select value={currentValue} onValueChange={(value) => onInvoker(value as ProcedureInvoker)} disabled={saving}>
            <SelectTrigger className="w-full sm:w-80"><SelectValue /></SelectTrigger>
            <SelectContent>
              {profile.trigger_type !== 'invoked' && <SelectItem value="__other__" disabled>{procedureTriggerLabel(profile)}</SelectItem>}
              <SelectItem value="service">When the resident submits this Service</SelectItem>
              <SelectItem value="either">Resident submission or another Procedure</SelectItem>
              <SelectItem value="procedure">Only when another Procedure calls it</SelectItem>
            </SelectContent>
          </Select>
        ) : <span className="text-xs text-mt-ink-muted">Standalone Procedure trigger</span>}
      </div>
    </Card>
  );
}

function JourneyEditor({ draft, onChange, onRecommend, recommending, startsFromResident, triggerLabel, onViewSubmission }: {
  draft: ProcedureResidentExperience;
  onChange: (next: ProcedureResidentExperience) => void;
  onRecommend: () => void;
  recommending: boolean;
  startsFromResident: boolean;
  triggerLabel: string;
  onViewSubmission: () => void;
}) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const active = draft.facts.filter((fact) => {
    if (fact.reviewState === 'rejected') return false;
    const mode = fact.valueType === 'attachment' ? 'evidence' : journeyAcquisition(fact);
    return mode === 'ask' || mode === 'confirm' || mode === 'evidence';
  });
  const sorted = [...active].sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));
  const connectorCount = sorted.filter((fact) => Boolean(connectorForFact(fact))).length;
  const aiCount = sorted.filter((fact) => fact.aiInterpretation?.enabled === true).length;

  function updateFact(key: string, patch: Partial<EditableContractFact>) {
    onChange({ ...draft, facts: draft.facts.map((fact) => fact.key === key ? { ...fact, ...patch, reviewState: 'edited' } : fact) });
  }

  function updateAcquisition(fact: EditableContractFact, mode: AcquisitionMode) {
    updateFact(fact.key, { acquisition: { ...(fact.acquisition ?? {}), mode }, residentAskable: mode === 'ask' || mode === 'confirm' });
  }

  function addGeneric(componentKey: ResidentComponentKey = 'conversation') {
    const definition = componentDefinition(componentKey) ?? componentDefinition('conversation')!;
    const suffix = crypto.randomUUID().slice(0, 8);
    const fact: EditableContractFact = {
      key: `service.additional_${suffix}`,
      label: definition.label === 'Conversation' ? 'Additional information' : definition.label,
      helpText: '',
      valueType: definition.defaultValueType,
      stage: 'post_assurance',
      priority: Math.max(0, ...draft.facts.map((item) => item.priority ?? 0)) + 10,
      blocking: false,
      residentAskable: true,
      acquisition: { mode: 'ask' },
      decisionUses: [],
      caseMappings: [],
      provenanceRefs: [],
      reviewState: 'edited',
      rationale: 'Added by the Service designer.',
      echoPolicy: 'full',
      editable: true,
      responseFormat: definition.responseFormat,
      componentKey: definition.key,
      aiInterpretation: { enabled: false },
      uiAction: definition.key === 'smart_choices' ? { type: 'select_one', options: [] } : undefined,
    };
    onChange({ ...draft, facts: [...draft.facts, fact] });
    setAddOpen(false);
    setExpandedKey(fact.key);
  }

  const passedRows = submissionDataRows(draft.facts);
  const evidenceCount = draft.facts.filter((fact) => fact.valueType === 'attachment').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div><div className="flex items-center gap-2"><h3 className="text-lg font-semibold text-mt-ink">Ordered resident journey</h3><Badge variant="outline">{sorted.length} step{sorted.length === 1 ? '' : 's'}</Badge></div><p className="mt-1 max-w-3xl text-sm leading-6 text-mt-ink-muted"><strong className="font-semibold text-mt-accent">Autonomy</strong> recommends the response format and component from the governed Service Design, connectors and Procedure. You can override presentation without changing the semantic boundary.</p></div>
        <Button onClick={() => setAddOpen(true)}><Plus className="mr-2 h-4 w-4" />Add step</Button>
      </div>

      <Card className="border border-mt-border/60 bg-white p-4 shadow-none">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs">
          <span className="inline-flex items-center gap-2"><Sparkles className="h-4 w-4 text-violet-600" /><strong className="text-mt-ink">Journey Intelligence</strong></span>
          <span className="text-mt-ink-muted"><strong className="text-mt-ink">{draft.facts.length}</strong> semantic outputs</span>
          <span className="text-mt-ink-muted"><strong className="text-mt-ink">{connectorCount}</strong> connector-powered interaction{connectorCount === 1 ? '' : 's'}</span>
          <span className="text-mt-ink-muted"><strong className="text-mt-ink">{aiCount}</strong> AI-interpreted interaction{aiCount === 1 ? '' : 's'}</span>
        </div>
      </Card>

      {sorted.length === 0 ? <Empty title="No resident interactions" detail="All Procedure inputs are currently retrieved, derived, staff-supplied, human-reviewed or excluded. Submission data remains visible in the next tab." /> : (
        <div className="space-y-2">
          {sorted.map((fact, index) => (
            <JourneyStep
              key={fact.key}
              fact={fact}
              index={index}
              expanded={expandedKey === fact.key}
              first={index === 0}
              last={index === sorted.length - 1}
              onToggle={() => setExpandedKey(expandedKey === fact.key ? null : fact.key)}
              onChange={(patch) => updateFact(fact.key, patch)}
              onAcquisition={(mode) => updateAcquisition(fact, mode)}
              onMove={(direction) => onChange({ ...draft, facts: moveResidentFact(draft.facts, fact.key, direction) })}
            />
          ))}
        </div>
      )}

      <BoundaryCard icon={Check} title="Review before submission" detail="The resident reviews consequential information and can change their answers before continuing." />

      <Card className={cn('border-2 p-5 shadow-card', startsFromResident ? 'border-mt-accent bg-[#F0FBF7]' : 'border-mt-border/60 bg-white')}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3"><span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10', startsFromResident ? 'bg-mt-accent text-white' : 'bg-mt-surface-sunken text-mt-ink-muted')}><Send className="h-5 w-5" /></span><div><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-mt-ink">{startsFromResident ? `Submit & start ${draft.procedureName}` : 'Submit Service'}</p>{startsFromResident && <Badge className="bg-mt-accent text-white">PROCEDURE STARTS HERE</Badge>}</div><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{startsFromResident ? 'Resolved semantic outputs become available to the Procedure at this exact hand-off boundary.' : `Current trigger: ${triggerLabel}. This submission does not currently start the linked Procedure.`}</p><div className="mt-3 flex flex-wrap gap-2"><Badge variant="outline">{passedRows.length} semantic outputs</Badge><Badge variant="outline">{evidenceCount} evidence input{evidenceCount === 1 ? '' : 's'}</Badge></div></div></div>
          <Button variant="outline" onClick={onViewSubmission}>View data passed<ArrowRight className="ml-2 h-4 w-4" /></Button>
        </div>
      </Card>

      <BoundaryCard icon={Check} title={draft.completion.successTitle || 'Submission complete'} detail={draft.completion.successIntroduction || draft.completion.nextAction || 'The resident sees confirmation and what happens next.'} />

      <AddStepDialog open={addOpen} onOpenChange={setAddOpen} onRecommend={() => { setAddOpen(false); onRecommend(); }} recommending={recommending} onAdd={addGeneric} />
    </div>
  );
}

function JourneyStep({ fact, index, expanded, first, last, onToggle, onChange, onAcquisition, onMove }: {
  fact: EditableContractFact;
  index: number;
  expanded: boolean;
  first: boolean;
  last: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<EditableContractFact>) => void;
  onAcquisition: (mode: AcquisitionMode) => void;
  onMove: (direction: 'up' | 'down') => void;
}) {
  const componentKey = inferredComponentKey(fact);
  const component = componentDefinition(componentKey);
  const connector = connectorPresentation(fact);
  const options = fact.uiAction?.options ?? [];
  const available = availableComponentsForFact(fact);
  const goal = fact.purpose ?? fact.rationale ?? '';
  const ai = fact.aiInterpretation?.enabled === true;

  function setComponent(key: ResidentComponentKey) {
    const definition = componentDefinition(key);
    if (!definition) return;
    const connectorBacked = definition.connectorRequired;
    onChange({
      componentKey: definition.key,
      responseFormat: definition.responseFormat,
      valueType: definition.defaultValueType,
      ...(definition.key === 'smart_choices' ? { uiAction: { ...(fact.uiAction ?? { type: 'select_one' }), type: 'select_one', options } } : {}),
      ...(connectorBacked ? { acquisition: { ...(fact.acquisition ?? {}), mode: 'confirm' }, residentAskable: true } : {}),
    });
  }

  function updateOption(optionIndex: number, patch: { label?: string; value?: string }) {
    const next = options.map((option, idx) => idx === optionIndex ? { ...option, ...patch } : option);
    onChange({ uiAction: { ...(fact.uiAction ?? { type: 'select_one' }), type: 'select_one', options: next } });
  }

  function addOption() {
    const next = [...options, { label: '', value: `option_${options.length + 1}` }];
    onChange({ uiAction: { ...(fact.uiAction ?? { type: 'select_one' }), type: 'select_one', options: next } });
  }

  function removeOption(optionIndex: number) {
    const next = options.filter((_, idx) => idx !== optionIndex);
    onChange({ uiAction: { ...(fact.uiAction ?? { type: 'select_one' }), type: 'select_one', options: next } });
  }

  return (
    <Card className="overflow-hidden border border-mt-border/60 bg-white shadow-card">
      <button type="button" className="grid w-full items-center gap-3 px-4 py-4 text-left sm:grid-cols-[1.75rem_2rem_minmax(12rem,1.5fr)_minmax(9rem,0.75fr)_minmax(9rem,0.8fr)_minmax(9rem,0.8fr)_minmax(12rem,1fr)_2rem]" onClick={onToggle}>
        <GripVertical className="hidden h-4 w-4 text-mt-ink-subtle sm:block" />
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EAF7F3] text-xs font-bold text-mt-accent">{index + 1}</span>
        <div className="min-w-0"><p className="truncate text-sm font-semibold text-mt-ink">{fact.label || fact.key}</p><p className="mt-0.5 truncate font-mono text-[10px] text-mt-ink-subtle sm:hidden">{fact.key}</p></div>
        <Badge variant="outline" className="w-fit capitalize">{responseLabel(fact)}</Badge>
        <Badge variant="outline" className="w-fit">{component?.label ?? componentKey.replace(/_/g, ' ')}</Badge>
        <div className="min-w-0">{connector ? <ConnectorChip name={connector.name} logo={connector.logo} /> : ai ? <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700"><Sparkles className="h-3.5 w-3.5" />Autonomy AI</span> : <span className="text-xs text-mt-ink-muted">Resident input</span>}</div>
        <p className="hidden truncate text-xs text-mt-ink-muted sm:block">{goal || 'No goal recorded'}</p>
        {expanded ? <ChevronUp className="h-4 w-4 text-mt-ink-muted" /> : <ChevronDown className="h-4 w-4 text-mt-ink-muted" />}
      </button>

      {expanded && (
        <div className="border-t border-mt-border/60 bg-[#FCFDFC] px-4 py-5 sm:px-5">
          <div className="grid gap-4 lg:grid-cols-4">
            <div><Label>Display mode</Label><Select value={componentKey} onValueChange={(value) => setComponent(value as ResidentComponentKey)}><SelectTrigger className="mt-2 bg-white"><SelectValue /></SelectTrigger><SelectContent>{available.map((definition) => <SelectItem key={definition.key} value={definition.key}>{definition.label}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>How we get it</Label><Select value={fact.valueType === 'attachment' ? 'ask' : String(fact.acquisition?.mode ?? 'ask')} onValueChange={(value) => onAcquisition(value as AcquisitionMode)}><SelectTrigger className="mt-2 bg-white"><SelectValue /></SelectTrigger><SelectContent>{ACQUISITIONS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Review behaviour</Label><Select value={fact.echoPolicy ?? (fact.sensitive ? 'redacted' : 'full')} onValueChange={(value) => onChange({ echoPolicy: value as EditableContractFact['echoPolicy'] })}><SelectTrigger className="mt-2 bg-white"><SelectValue /></SelectTrigger><SelectContent>{ECHO_POLICIES.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Procedure input</Label><Input value={fact.key} readOnly className="mt-2 bg-mt-surface-sunken font-mono text-xs" /></div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div><Label htmlFor={`wording-${fact.key}`}>Resident-facing wording</Label><Textarea id={`wording-${fact.key}`} value={fact.label} onChange={(event) => onChange({ label: event.target.value })} className="mt-2 min-h-24 bg-white" /></div>
            <div><Label htmlFor={`help-${fact.key}`}>Help text</Label><Textarea id={`help-${fact.key}`} value={fact.helpText ?? ''} onChange={(event) => onChange({ helpText: event.target.value })} className="mt-2 min-h-24 bg-white" /></div>
          </div>

          {goal && <div className="mt-4 rounded-ds-10 border border-mt-border/60 bg-white p-3"><p className="text-[11px] font-bold uppercase tracking-wide text-mt-ink-subtle">Goal</p><p className="mt-1 text-sm text-mt-ink">{goal}</p></div>}

          {connector && <div className="mt-4 rounded-ds-10 border border-[#B9D7EB] bg-[#F4FAFD] p-3"><div className="flex items-center gap-2"><ConnectorChip name={connector.name} logo={connector.logo} /><Badge variant="outline" className="bg-white">Connector-backed</Badge></div><p className="mt-2 text-xs leading-5 text-mt-ink-muted">This component is available because this semantic fact already references an authorised connector capability. Removing that capability removes the connector-backed option.</p></div>}

          {ai && <div className="mt-4 rounded-ds-10 border border-violet-200 bg-violet-50 p-3"><div className="flex items-center gap-2 text-xs font-semibold text-violet-900"><Sparkles className="h-4 w-4" />AI interprets resident input</div><p className="mt-1 text-xs leading-5 text-violet-800">Journey Intelligence can resolve this approved semantic fact from natural language within the configured confidence and clarification boundary.</p></div>}

          {componentKey === 'smart_choices' && (
            <div className="mt-4 rounded-ds-12 border border-mt-border/60 bg-white p-4">
              <div className="flex items-center justify-between gap-3"><div><p className="text-sm font-semibold text-mt-ink">Choice options</p><p className="mt-1 text-xs text-mt-ink-muted">These are the actual options presented to residents. No options are generated or shown unless they exist on this fact.</p></div><Button variant="outline" size="sm" onClick={addOption}><Plus className="mr-2 h-3.5 w-3.5" />Add option</Button></div>
              {options.length === 0 ? <p className="mt-4 text-xs text-mt-ink-muted">No options configured yet.</p> : <div className="mt-4 space-y-2">{options.map((option, optionIndex) => <div key={`${fact.key}-${optionIndex}`} className="grid gap-2 sm:grid-cols-[1fr_12rem_2.5rem]"><Input value={option.label} onChange={(event) => updateOption(optionIndex, { label: event.target.value })} placeholder="Resident-facing label" /><Input value={option.value} onChange={(event) => updateOption(optionIndex, { value: event.target.value })} className="font-mono text-xs" placeholder="Semantic value" /><Button variant="ghost" size="icon" className="text-destructive" onClick={() => removeOption(optionIndex)} aria-label={`Remove option ${option.label || optionIndex + 1}`}><Trash2 className="h-4 w-4" /></Button></div>)}</div>}
              {options.length > 0 && <div className="mt-4 border-t border-mt-border/60 pt-4"><p className="text-xs font-semibold text-mt-ink">Resident preview</p><div className="mt-2 flex flex-wrap gap-2">{options.filter((option) => option.label.trim()).map((option) => <span key={option.value} className="inline-flex rounded-full border border-mt-border bg-white px-4 py-2 text-sm font-medium text-mt-ink shadow-sm">{option.label}</span>)}</div></div>}
            </div>
          )}

          {(fact.requiredWhen && Object.keys(fact.requiredWhen).length > 0 || fact.offeredWhen && Object.keys(fact.offeredWhen).length > 0) && <div className="mt-4 rounded-ds-10 border border-violet-200 bg-violet-50 p-3"><p className="text-xs font-semibold text-violet-900">Conditional step</p><p className="mt-1 text-xs leading-5 text-violet-800">Existing Procedure conditions are preserved and continue to control when this interaction is offered or required.</p></div>}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-mt-border/60 pt-4">
            <div className="flex flex-wrap gap-2">{fact.blocking !== false && <Badge variant="outline">Required</Badge>}{fact.sensitive && <Badge variant="outline">Protected</Badge>}{fact.reviewState && <Badge variant="outline" className="capitalize">{fact.reviewState.replace(/_/g, ' ')}</Badge>}</div>
            <div className="flex gap-1"><Button variant="outline" size="icon" disabled={first} onClick={() => onMove('up')} aria-label={`Move ${fact.label} earlier`}><ArrowUp className="h-4 w-4" /></Button><Button variant="outline" size="icon" disabled={last} onClick={() => onMove('down')} aria-label={`Move ${fact.label} later`}><ArrowDown className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="text-destructive" onClick={() => onAcquisition('not_required')} aria-label={`Remove ${fact.label} from journey`}><Trash2 className="h-4 w-4" /></Button></div>
          </div>
        </div>
      )}
    </Card>
  );
}

function AddStepDialog({ open, onOpenChange, onRecommend, recommending, onAdd }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecommend: () => void;
  recommending: boolean;
  onAdd: (component: ResidentComponentKey) => void;
}) {
  const generic = RESIDENT_EXPERIENCE_COMPONENTS.filter((item) => !item.connectorRequired);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader><DialogTitle>Add a journey step</DialogTitle><DialogDescription>Autonomy can rebuild the journey from governed Service Design, or you can add a presentation component manually. Connector-backed components only appear on facts that already have authorised capabilities.</DialogDescription></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={onRecommend} disabled={recommending} className="rounded-ds-12 border border-mt-accent bg-[#F0FBF7] p-4 text-left transition hover:bg-[#E7F8F1] disabled:opacity-60"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-mt-accent"><Sparkles className="h-4 w-4" /></span><p className="mt-3 text-sm font-semibold text-mt-ink">Autonomy recommend</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Rebuild the whole journey from the latest Service Design, Procedure and connector context.</p></button>
          <button type="button" onClick={() => onAdd('conversation')} className="rounded-ds-12 border border-mt-border/60 bg-white p-4 text-left transition hover:border-mt-accent/50"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-mt-surface-sunken text-mt-accent"><MessageCircle className="h-4 w-4" /></span><p className="mt-3 text-sm font-semibold text-mt-ink">Ask a question</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Add an optional semantic input and edit its wording and response behaviour.</p></button>
        </div>
        <div className="mt-2"><p className="text-xs font-bold uppercase tracking-wide text-mt-ink-subtle">Choose a component</p><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{generic.map((definition) => { const Icon = componentIcon(definition.key); return <button type="button" key={definition.key} onClick={() => onAdd(definition.key)} className="rounded-ds-12 border border-mt-border/60 bg-white p-4 text-left transition hover:border-mt-accent/50"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-mt-surface-sunken text-mt-accent"><Icon className="h-4 w-4" /></span><p className="mt-3 text-sm font-semibold text-mt-ink">{definition.label}</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{definition.description}</p></button>; })}</div></div>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConnectorChip({ name, logo }: { name: string; logo?: string }) {
  return <span className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-mt-accent">{logo ? <img src={logo} alt="" className="h-5 w-5 rounded-sm object-contain" /> : <Database className="h-4 w-4" />}<span className="truncate">{name}</span></span>;
}

function BoundaryCard({ icon: Icon, title, detail }: { icon: typeof Check; title: string; detail: string }) {
  return <Card className="border border-mt-border/60 bg-white p-4 shadow-card"><div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mt-surface-sunken"><Icon className="h-4 w-4 text-mt-accent" /></span><div><p className="text-sm font-semibold text-mt-ink">{title}</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{detail}</p></div></div></Card>;
}

function SubmissionData({ draft, startsFromResident, triggerLabel }: { draft: ProcedureResidentExperience; startsFromResident: boolean; triggerLabel: string }) {
  const rows = submissionDataRows(draft.facts);
  const blockers = new Set(residentBlockers(draft));
  return (
    <div className="space-y-4">
      <Card className={cn('border p-4 shadow-none', startsFromResident ? 'border-mt-accent/40 bg-[#F0FBF7]' : 'border-amber-200 bg-amber-50')}><div className="flex items-start gap-3"><Send className={cn('mt-0.5 h-5 w-5 shrink-0', startsFromResident ? 'text-mt-accent' : 'text-amber-800')} /><div><p className="text-sm font-semibold text-mt-ink">{startsFromResident ? `Passed when ${draft.procedureName} starts` : 'Submission does not currently start this Procedure'}</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{startsFromResident ? `At the Submit boundary, these semantic outputs become available to ${draft.procedureName}.` : `Current trigger: ${triggerLabel}. The data contract remains visible if the trigger is changed.`}</p></div></div></Card>
      <div><h3 className="text-sm font-semibold text-mt-ink">Data passed into the Procedure</h3><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Persistent semantic outputs at the Service-to-Procedure boundary, including asked, retrieved, confirmed and derived values.</p></div>
      <div className="overflow-x-auto rounded-ds-12 border border-mt-border/60 bg-white shadow-card"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-mt-surface-sunken text-xs uppercase tracking-wide text-mt-ink-muted"><tr><th className="px-4 py-3">Semantic output</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Procedure input</th><th className="px-4 py-3">Availability</th><th className="px-4 py-3">Readiness</th></tr></thead><tbody className="divide-y divide-mt-border/60">{rows.map((row) => { const fact = draft.facts.find((item) => item.key === row.key); const issue = fact ? factBlocker(fact) : null; return <tr key={row.key}><td className="px-4 py-3"><p className="font-medium text-mt-ink">{row.label}</p><p className="mt-1 font-mono text-[11px] text-mt-ink-muted">{row.key}</p></td><td className="px-4 py-3 text-mt-ink-muted">{row.source}</td><td className="px-4 py-3 font-mono text-xs text-mt-ink">{row.key}</td><td className="px-4 py-3"><Badge variant="outline" className="capitalize">{row.availability.replace(/_/g, ' ')}</Badge></td><td className="px-4 py-3">{issue ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800"><CircleAlert className="h-3.5 w-3.5" />Needs attention</span> : <span className="inline-flex items-center gap-1 text-xs font-semibold text-mt-accent"><Check className="h-3.5 w-3.5" />Ready</span>}</td></tr>; })}</tbody></table></div>
      {blockers.size > 0 && <p className="text-xs text-mt-ink-muted">Required unresolved Procedure inputs remain publication blockers until mapped or explicitly removed from the Procedure contract.</p>}
    </div>
  );
}

function residentBlockers(experience: ProcedureResidentExperience): string[] {
  const blockers = experience.facts.map(factBlocker).filter((value): value is string => Boolean(value));
  const duplicateKeys = experience.facts.reduce((map, fact) => map.set(fact.key, (map.get(fact.key) ?? 0) + 1), new Map<string, number>());
  for (const [key, count] of duplicateKeys) if (count > 1) blockers.push(`Semantic output “${key}” appears ${count} times.`);
  return Array.from(new Set(blockers));
}

function factBlocker(fact: EditableContractFact): string | null {
  const mode = fact.valueType === 'attachment' ? 'evidence' : journeyAcquisition(fact);
  if (fact.blocking !== false && (mode === 'not_required' || !mode)) return `Required Procedure input “${fact.label || fact.key}” has no acquisition path.`;
  if ((mode === 'retrieve' || mode === 'confirm') && !(fact.acquisition?.capabilityId || fact.connectorSources?.length)) return `“${fact.label || fact.key}” is ${mode === 'retrieve' ? 'retrieved' : 'retrieved and confirmed'} but has no connector capability.`;
  if ((mode === 'ask' || mode === 'confirm' || mode === 'evidence') && fact.residentCanKnow === false) return `“${fact.label || fact.key}” is an operational value and cannot be requested from the resident.`;
  return null;
}

function Empty({ title, detail, action }: { title: string; detail: string; action?: React.ReactNode }) {
  return <Card className="border border-mt-border/60 bg-white px-5 py-12 text-center shadow-card"><Database className="mx-auto h-7 w-7 text-mt-ink-subtle" /><h2 className="mt-3 text-base font-semibold text-mt-ink">{title}</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-mt-ink-muted">{detail}</p>{action && <div className="mt-5">{action}</div>}</Card>;
}

function Loading({ label }: { label: string }) {
  return <div className="flex min-h-72 items-center justify-center gap-3 text-sm text-mt-ink-muted"><Loader2 className="h-5 w-5 animate-spin text-mt-accent" />{label}</div>;
}
