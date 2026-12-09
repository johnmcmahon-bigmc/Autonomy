import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import {
  compileResidentExperience,
  type AcquisitionMode,
  type CompiledFact,
  type ExperienceContext,
  type ExperienceGap,
  type GeneratedScenario,
  type InformationPlanItem,
  type ReviewState,
} from '@/lib/residentExperienceCompiler';
import {
  applyResidentJourneyDesign,
  journeyDesignPayload,
  prepareMinimumSufficientEvidencePlan,
  type EchoPolicy,
  type JourneyGroupDesign,
  type ResidentJourneyDesign,
} from '@/lib/residentJourneyDesigner';
import { currentResidentReadiness } from '@/lib/residentExperienceReadiness';
import { projectResidentExperienceFromServiceDesign } from '@/lib/serviceDesignResidentProjection';

export interface EditableContractOption { value: string; label: string; description?: string; }
export interface EditableContractFact {
  key: string;
  label: string;
  helpText?: string;
  valueType: string;
  stage?: 'pre_assurance' | 'post_assurance' | 'evidence';
  priority?: number;
  blocking?: boolean;
  skippable?: boolean;
  skipLabel?: string;
  uiAction?: { type: string; options?: EditableContractOption[]; display?: 'buttons' | 'cards' | 'dropdown'; allowOther?: boolean };
  offeredWhen?: Record<string, unknown>;
  requiredWhen?: Record<string, unknown>;
  validation?: Record<string, unknown>;
  residentAskable?: boolean;
  sensitive?: boolean;
  connectorSources?: string[];
  acquisition?: { mode: AcquisitionMode; capabilityId?: string; fallback?: 'ask' | 'human_review' | 'continue_without' };
  decisionUses?: string[];
  caseMappings?: Array<{ caseTypeKey: string; propertyKey: string }>;
  provenanceRefs?: string[];
  confidence?: number;
  reviewState?: ReviewState;
  lockScope?: 'wording' | 'ordering' | 'acquisition' | 'full';
  rationale?: string;
  purpose?: string;
  groupKey?: string;
  echoPolicy?: EchoPolicy;
  displayLabel?: string;
  residentCanKnow?: boolean;
  editable?: boolean;
  satisfiedByAssurance?: string;
  canonicalAliases?: string[];
  componentVersion?: number;
  responseFormat?: 'conversation' | 'smart_choices' | 'structured_form' | 'verification' | 'evidence_upload' | 'date_time' | 'contact_details' | 'confirmation';
  componentKey?: string;
  aiInterpretation?: {
    enabled: boolean;
    purpose?: 'semantic_resolution' | 'normalisation' | 'evidence_analysis';
    minimumConfidence?: number;
    clarification?: 'ask' | 'confirm' | 'human_review';
  };
}

export interface ResidentExperienceReadiness {
  score: number;
  errors: ExperienceGap[];
  warnings: ExperienceGap[];
  checks: Array<{ key: string; label: string; passed: boolean; detail: string }>;
  tests: GeneratedScenario[];
  summary: {
    questions: number;
    retrieved: number;
    confirmed: number;
    derived: number;
    staff: number;
    humanReview: number;
    setupGaps: number;
  };
}

export interface ProcedureResidentExperience {
  organizationId: string;
  serviceAreaId: string;
  procedureId: string;
  starDefinitionId: string;
  procedureKey: string;
  procedureName: string;
  procedureStatus: string;
  canvasVersion: number;
  residentLabel: string;
  residentDescription: string;
  discoverable: boolean;
  featured: boolean;
  supportedChannels: string[];
  sortOrder: number;
  intentExamples: string[];
  exclusionExamples: string[];
  contractId: string | null;
  contractVersion: number;
  contract: Record<string, any>;
  facts: EditableContractFact[];
  completion: {
    successTitle: string;
    successIntroduction: string;
    nextAction: string;
    nextUpdateMessage: string;
  };
  draftId: string | null;
  draftStatus: 'draft' | 'review' | 'ready' | 'published' | 'superseded' | null;
  compileRunId: string | null;
  informationPlan: InformationPlanItem[];
  provenance: Record<string, any>;
  readiness: ResidentExperienceReadiness;
  itemReviews: Record<string, any>[];
  context: ExperienceContext;
  canGenerate: boolean;
  hasPublishedContract: boolean;
  generatedDraft: boolean;
  serviceDesignGenerationId?: string | null;
  basedOnServiceDesignGenerationId?: string | null;
  serviceDesignStale?: boolean;
}

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function array(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function strings(value: unknown): string[] {
  return array(value).filter((item): item is string => typeof item === 'string');
}

function rpcErrorMessage(error: any, fallback: string) {
  const parts = [error?.message, error?.details, error?.hint]
    .filter((value) => typeof value === 'string' && value.trim());
  return parts.length > 0 ? parts.join(' · ') : fallback;
}

function contextFromPayload(payload: any): ExperienceContext {
  const serviceDecisionKeys = array(payload?.serviceDecisions)
    .map(object)
    .filter((decision) => decision.status === 'confirmed')
    .map((decision) => String(decision.decision_key ?? decision.decisionKey ?? '').trim())
    .filter(Boolean);
  return {
    procedure: object(payload?.procedure),
    serviceArea: object(payload?.serviceArea),
    policyContext: payload?.policyContext ? object(payload.policyContext) : null,
    policyPack: payload?.policyPack ? object(payload.policyPack) : null,
    decisionModel: payload?.decisionModel ? object(payload.decisionModel) : null,
    policyAnalysis: payload?.policyAnalysis ? payload.policyAnalysis : null,
    controls: array(payload?.controls).map(object),
    targetDecisions: Array.from(new Set([...strings(payload?.targetDecisions), ...serviceDecisionKeys])),
    caseTypes: array(payload?.caseTypes).map(object),
    currentContract: payload?.currentContract ? object(payload.currentContract) : null,
    activeDraft: payload?.activeDraft ? object(payload.activeDraft) : null,
    itemReviews: array(payload?.itemReviews).map(object),
    latestCompileRun: payload?.latestCompileRun ? object(payload.latestCompileRun) : null,
    readiness: object(payload?.readiness),
  } as ExperienceContext;
}

function factsFromContract(contract: Record<string, any>): EditableContractFact[] {
  const facts = array(contract.interactionPlan?.facts).length
    ? array(contract.interactionPlan?.facts)
    : array(contract.requiredFacts);
  return facts.map((fact) => object(fact) as EditableContractFact);
}

function defaultSummary(facts: EditableContractFact[]) {
  const mode = (fact: EditableContractFact) => fact.acquisition?.mode ?? (fact.residentAskable === false ? 'staff' : 'ask');
  return {
    questions: facts.filter((fact) => mode(fact) === 'ask').length,
    retrieved: facts.filter((fact) => mode(fact) === 'retrieve').length,
    confirmed: facts.filter((fact) => mode(fact) === 'confirm').length,
    derived: facts.filter((fact) => mode(fact) === 'derive').length,
    staff: facts.filter((fact) => mode(fact) === 'staff').length,
    humanReview: facts.filter((fact) => mode(fact) === 'human_review').length,
    setupGaps: 0,
  };
}

function fallbackReadiness(context: ExperienceContext, facts: EditableContractFact[]): ResidentExperienceReadiness {
  const gaps = (context.readiness?.gaps ?? []) as ExperienceGap[];
  const errors = gaps.filter((gap) => gap.severity === 'blocking');
  const warnings = gaps.filter((gap) => gap.severity !== 'blocking');
  const summary = { ...defaultSummary(facts), setupGaps: errors.length + warnings.length };
  return {
    score: errors.length ? 35 : warnings.length ? 70 : facts.length ? 90 : 20,
    errors,
    warnings,
    checks: [
      { key: 'policy', label: 'Policy context resolved', passed: Boolean(context.policyPack), detail: context.policyPack?.name ?? 'No policy pack resolved' },
      { key: 'controls', label: 'Approved controls available', passed: context.controls.length > 0, detail: `${context.controls.length} approved control${context.controls.length === 1 ? '' : 's'}` },
      { key: 'facts', label: 'Resident facts available', passed: facts.length > 0, detail: `${facts.length} fact${facts.length === 1 ? '' : 's'}` },
    ],
    tests: [],
    summary,
  };
}

function normaliseEditor(payload: any): ProcedureResidentExperience {
  const context = contextFromPayload(payload);
  const procedure = context.procedure;
  const serviceArea = context.serviceArea;
  const activeDraft = context.activeDraft;
  const currentContractRow = context.currentContract;
  const presentation = object(activeDraft?.presentation);
  const contract = object(activeDraft?.contract ?? currentContractRow?.contract);
  const facts = factsFromContract(contract);
  const completion = object(contract.completionPresentation);
  const readinessPayload = object(activeDraft?.readiness_report);
  const residentLabel = String(presentation.residentLabel ?? procedure.resident_label ?? procedure.name ?? procedure.procedure_key ?? '');
  const cachedReadiness = Object.keys(readinessPayload).length
    ? {
        score: Number(readinessPayload.score ?? 0),
        errors: array(readinessPayload.errors) as ExperienceGap[],
        warnings: array(readinessPayload.warnings) as ExperienceGap[],
        checks: array(readinessPayload.checks) as ResidentExperienceReadiness['checks'],
        tests: array(readinessPayload.tests) as GeneratedScenario[],
        summary: object(readinessPayload.summary) as ResidentExperienceReadiness['summary'],
      }
    : fallbackReadiness(context, facts);
  // The stored report is a generation artefact; only deterministic checks on
  // the current draft may block. Everything else becomes an advisory warning.
  const readiness = currentResidentReadiness(cachedReadiness, { residentLabel, facts });
  if (!readiness.summary || typeof readiness.summary.questions !== 'number') readiness.summary = defaultSummary(facts);

  const serviceDesign = object(payload?.serviceDesign);
  const draftProvenance = object(activeDraft?.provenance);
  const draftServiceDesign = object(draftProvenance.serviceDesign);
  const serviceDesignGenerationId = String(serviceDesign.generationId ?? '').trim() || null;
  const basedOnServiceDesignGenerationId = String(draftServiceDesign.generationId ?? draftProvenance.serviceDesignGenerationId ?? '').trim() || null;
  const serviceDesignStale = Boolean(activeDraft?.id && serviceDesignGenerationId && basedOnServiceDesignGenerationId !== serviceDesignGenerationId);

  const canvasNodes = array(object(procedure.canvas_data).nodes);
  const canGenerate = Boolean(procedure.id && (
    context.policyPack
    || context.policyAnalysis
    || context.controls.length > 0
    || context.decisionModel
    || context.caseTypes.length > 0
    || context.currentContract
    || canvasNodes.length > 0
  ));
  return {
    organizationId: String(serviceArea.organization_id ?? activeDraft?.organization_id ?? ''),
    serviceAreaId: String(procedure.service_area_id ?? serviceArea.id ?? ''),
    procedureId: String(procedure.id ?? ''),
    starDefinitionId: String(procedure.star_definition_id ?? ''),
    procedureKey: String(procedure.procedure_key ?? ''),
    procedureName: String(procedure.name ?? procedure.procedure_key ?? 'Procedure'),
    procedureStatus: String(procedure.status ?? 'draft'),
    canvasVersion: Number(procedure.canvas_version ?? 0),
    residentLabel,
    residentDescription: String(presentation.residentDescription ?? procedure.resident_description ?? procedure.intent ?? procedure.description ?? ''),
    discoverable: presentation.discoverable ?? procedure.discoverable ?? true,
    featured: presentation.featured ?? procedure.featured ?? false,
    supportedChannels: strings(presentation.supportedChannels).length ? strings(presentation.supportedChannels) : (strings(procedure.supported_channels).length ? strings(procedure.supported_channels) : ['web']),
    sortOrder: Number(presentation.sortOrder ?? procedure.sort_order ?? 100),
    intentExamples: strings(presentation.intentExamples).length ? strings(presentation.intentExamples) : strings(procedure.intent_examples),
    exclusionExamples: strings(presentation.exclusionExamples).length ? strings(presentation.exclusionExamples) : strings(procedure.exclusion_examples),
    contractId: currentContractRow?.id ?? null,
    contractVersion: Number(currentContractRow?.version ?? 0),
    contract,
    facts,
    completion: {
      successTitle: String(completion.successTitle ?? 'Request submitted'),
      successIntroduction: String(completion.successIntroduction ?? ''),
      nextAction: String(completion.nextAction ?? ''),
      nextUpdateMessage: String(completion.nextUpdateMessage ?? ''),
    },
    draftId: activeDraft?.id ?? null,
    draftStatus: activeDraft?.status ?? null,
    compileRunId: activeDraft?.compile_run_id ?? context.latestCompileRun?.id ?? null,
    informationPlan: array(activeDraft?.information_plan) as InformationPlanItem[],
    provenance: object(activeDraft?.provenance),
    readiness,
    itemReviews: context.itemReviews,
    context,
    canGenerate,
    hasPublishedContract: Boolean(currentContractRow?.id),
    generatedDraft: Boolean(activeDraft?.compile_run_id),
    serviceDesignGenerationId,
    basedOnServiceDesignGenerationId,
    serviceDesignStale,
  };
}

function presentationFromExperience(experience: ProcedureResidentExperience) {
  return {
    residentLabel: experience.residentLabel.trim(),
    residentDescription: experience.residentDescription.trim(),
    discoverable: experience.discoverable,
    featured: experience.featured,
    supportedChannels: experience.supportedChannels,
    sortOrder: experience.sortOrder,
    intentExamples: experience.intentExamples,
    exclusionExamples: experience.exclusionExamples,
  };
}

function contractFromExperience(experience: ProcedureResidentExperience) {
  const facts = experience.facts.map((fact, index) => ({
    ...fact,
    priority: fact.priority ?? (index + 1) * 10,
    residentAskable: fact.acquisition?.mode
      ? ['ask', 'confirm'].includes(fact.acquisition.mode)
      : fact.residentAskable !== false,
  }));
  return {
    ...experience.contract,
    schemaVersion: 3,
    procedureKey: experience.procedureKey,
    requiredFacts: facts,
    interactionPlan: {
      ...(experience.contract.interactionPlan ?? {}),
      facts,
      orderingStrategy: experience.contract.interactionPlan?.orderingStrategy ?? 'priority_then_declared',
    },
    completionPresentation: {
      ...(experience.contract.completionPresentation ?? {}),
      schemaVersion: 1,
      successTitle: experience.completion.successTitle,
      successIntroduction: experience.completion.successIntroduction,
      nextAction: experience.completion.nextAction,
      nextUpdateMessage: experience.completion.nextUpdateMessage,
    },
  };
}

function informationPlanFromExperience(experience: ProcedureResidentExperience): InformationPlanItem[] {
  const existing = new Map(experience.informationPlan.map((item) => [item.key, item]));
  return experience.facts.map((fact) => ({
    ...(existing.get(fact.key) ?? {}),
    key: fact.key,
    label: fact.label,
    valueType: fact.valueType,
    stage: fact.stage ?? 'post_assurance',
    acquisition: fact.acquisition?.mode ?? (fact.residentAskable === false ? 'staff' : 'ask'),
    capabilityId: fact.acquisition?.capabilityId ?? fact.connectorSources?.[0],
    fallback: fact.acquisition?.fallback,
    residentAskable: fact.residentAskable !== false,
    required: fact.blocking !== false,
    sensitive: Boolean(fact.sensitive),
    decisionUses: fact.decisionUses ?? [],
    caseMappings: fact.caseMappings ?? [],
    provenanceRefs: fact.provenanceRefs ?? [],
    confidence: Number(fact.confidence ?? 1),
    reviewState: fact.reviewState ?? 'edited',
    lockScope: fact.lockScope,
    rationale: fact.rationale,
  }));
}

function itemReviewsFromExperience(experience: ProcedureResidentExperience) {
  return experience.facts.map((fact) => ({
    item_kind: 'fact',
    item_key: fact.key,
    proposal: fact,
    review_state: fact.reviewState ?? 'edited',
    lock_scope: fact.lockScope ?? null,
    overrides: {},
    rationale: fact.rationale ?? null,
  }));
}

export type ResidentExperienceGenerationPhase = 'resolving' | 'planning' | 'designing' | 'validating' | 'saving';

const KEY = (procedureId?: string) => ['procedure-resident-experience-editor', procedureId ?? 'none'];

export function useProcedureResidentExperience(procedureId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: KEY(procedureId),
    enabled: Boolean(userId && procedureId),
    retry: 1,
    queryFn: async (): Promise<ProcedureResidentExperience | null> => {
      if (!userId || !procedureId) return null;
      const { data, error } = await (supabase as any).rpc('get_procedure_resident_experience_editor', {
        p_procedure_id: procedureId,
        p_user_id: userId,
      });
      if (error) throw new Error(rpcErrorMessage(error, 'Resident experience could not be loaded. Apply the policy-compiled Resident Experience migration and retry.'));
      if (!data?.procedure) throw new Error('The procedure could not be found or you do not have access to it.');
      return normaliseEditor(data);
    },
  });
}

export function usePrepareProcedureResidentExperience(serviceAreaId?: string) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ procedureId, force = false, trigger = 'initial', onProgress }: { procedureId: string; force?: boolean; trigger?: string; onProgress?: (phase: ResidentExperienceGenerationPhase) => void }) => {
      if (!userId) throw new Error('You must be signed in.');
      onProgress?.('resolving');
      const { data: startData, error: startError } = await (supabase as any).rpc('start_resident_experience_compile', {
        p_procedure_id: procedureId,
        p_user_id: userId,
        p_force: force,
        p_trigger: trigger,
      });
      if (startError) throw new Error(rpcErrorMessage(startError, 'Resident Experience compilation could not start.'));
      onProgress?.('planning');
      const context = contextFromPayload(startData?.context);
      const reset = trigger === 'service_design_refresh';
      const generationContext = reset
        ? { ...context, activeDraft: null, itemReviews: [] }
        : context;
      const serviceDesign = object(startData?.context?.serviceDesign);
      const servicePlan = object(serviceDesign.plan);
      const compiledBaseline = compileResidentExperience(generationContext);
      const serviceProjected = projectResidentExperienceFromServiceDesign(compiledBaseline, serviceDesign);
      const deterministic = prepareMinimumSufficientEvidencePlan(serviceProjected, generationContext);
      const payload = {
        ...journeyDesignPayload(deterministic, generationContext),
        serviceDesign: Object.keys(servicePlan).length ? {
          instruction: 'Manifest this latest Service Design as the resident-facing journey. The supplied semantic fact set has already been rebuilt from this Service Design; do not resurrect facts that are absent from it or invent additional required facts.',
          generationId: serviceDesign.generationId,
          modelName: serviceDesign.modelName,
          promptVersion: serviceDesign.promptVersion,
          summary: servicePlan.summary,
          stages: array(servicePlan.stages),
          informationRequired: array(servicePlan.facts),
          timers: array(servicePlan.timers),
          communications: array(servicePlan.communications),
          evidenceRequirements: array(servicePlan.evidenceRequirements),
          policyChecks: array(servicePlan.policyChecks),
          humanReviewConditions: array(servicePlan.humanReviewConditions),
          residentExperience: object(servicePlan.residentExperience),
          authenticationRecommendations: array(servicePlan.authenticationRecommendations),
          systemUses: array(servicePlan.systemUses),
        } : null,
      };
      onProgress?.('designing');

      let design: ResidentJourneyDesign | null = null;
      let designError: string | null = null;
      try {
        const { data, error } = await supabase.functions.invoke('design-resident-experience', { body: { payload } });
        if (error) throw error;
        if (data?.error) throw new Error(String(data.error));
        design = data as ResidentJourneyDesign;
      } catch (error) {
        designError = error instanceof Error ? error.message : 'Resident Journey Designer failed.';
        console.error('[usePrepareProcedureResidentExperience] journey design failed', error);
      }

      onProgress?.('validating');
      const compiled = applyResidentJourneyDesign(deterministic, design, generationContext);
      const serviceDesignGenerationId = String(serviceDesign.generationId ?? '').trim() || null;
      compiled.provenance = {
        ...compiled.provenance,
        ...(designError ? { journeyDesignerError: designError } : {}),
        ...(serviceDesignGenerationId ? {
          serviceDesign: {
            generationId: serviceDesignGenerationId,
            modelName: serviceDesign.modelName ?? null,
            promptVersion: serviceDesign.promptVersion ?? null,
            completedAt: serviceDesign.completedAt ?? null,
          },
        } : {}),
      };
      const readiness = { ...compiled.readinessReport, tests: compiled.tests, summary: compiled.summary };
      onProgress?.('saving');
      const { data: completeData, error: completeError } = await (supabase as any).rpc('complete_resident_experience_compile', {
        p_compile_run_id: startData?.run?.id,
        p_user_id: userId,
        p_presentation: compiled.presentation,
        p_contract: compiled.contract,
        p_information_plan: compiled.informationPlan,
        p_provenance: compiled.provenance,
        p_readiness_report: readiness,
        p_change_summary: compiled.changeSummary,
        p_item_reviews: compiled.itemReviews,
      });
      if (completeError) throw new Error(rpcErrorMessage(completeError, 'The generated Resident Experience draft could not be saved.'));
      return normaliseEditor({
        ...startData.context,
        activeDraft: completeData?.draft,
        latestCompileRun: completeData?.run,
        itemReviews: compiled.itemReviews.map((review) => ({ ...review, review_status: review.review_state })),
      });
    },
    onSuccess: (experience) => {
      queryClient.setQueryData(KEY(experience.procedureId), experience);
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
    },
  });
}

export function useSaveProcedureResidentExperienceDraft(serviceAreaId?: string) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (experience: ProcedureResidentExperience) => {
      if (!userId) throw new Error('You must be signed in.');
      if (!experience.draftId) throw new Error('Prepare a Resident Experience draft before saving.');
      const { data, error } = await (supabase as any).rpc('save_resident_experience_draft', {
        p_draft_id: experience.draftId,
        p_user_id: userId,
        p_patch: {
          presentation: presentationFromExperience(experience),
          contract: contractFromExperience(experience),
          information_plan: informationPlanFromExperience(experience),
          provenance: experience.provenance,
          readiness_report: experience.readiness,
        },
        p_item_reviews: itemReviewsFromExperience(experience),
      });
      if (error) throw new Error(rpcErrorMessage(error, 'Resident Experience draft could not be saved.'));
      return data;
    },
    onSuccess: (_data, experience) => {
      queryClient.invalidateQueries({ queryKey: KEY(experience.procedureId) });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
    },
  });
}

export function usePublishProcedureResidentExperience(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (experience: ProcedureResidentExperience) => {
      if (!userId) throw new Error('You must be signed in.');
      if (!experience.draftId) throw new Error('Prepare and save a Resident Experience draft before publishing.');
      if (!experience.residentLabel.trim()) throw new Error('Resident label is required.');
      if (experience.readiness.errors.length > 0) throw new Error('Resolve all blocking readiness issues before publishing.');

      const { error: saveError } = await (supabase as any).rpc('save_resident_experience_draft', {
        p_draft_id: experience.draftId,
        p_user_id: userId,
        p_patch: {
          presentation: presentationFromExperience(experience),
          contract: contractFromExperience(experience),
          information_plan: informationPlanFromExperience(experience),
          provenance: experience.provenance,
          readiness_report: experience.readiness,
        },
        p_item_reviews: itemReviewsFromExperience(experience),
      });
      if (saveError) throw new Error(rpcErrorMessage(saveError, 'The latest Resident Experience changes could not be saved.'));

      const { data, error } = await (supabase as any).rpc('publish_procedure_resident_experience_v2', {
        p_draft_id: experience.draftId,
        p_user_id: userId,
      });
      if (error) throw new Error(rpcErrorMessage(error, 'Resident Experience publication failed.'));
      return data as { contract_id: string; version: number; checksum: string; draft_id: string };
    },
    onSuccess: (_, experience) => {
      queryClient.invalidateQueries({ queryKey: KEY(experience.procedureId) });
      queryClient.invalidateQueries({ queryKey: ['resident-capabilities', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['autonomy-service-builder'] });
    },
  });
}

export function useUpsertProcedurePolicyContext(procedureId?: string) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      policyPackId?: string | null;
      targetDecisions: string[];
      evidenceStrategy?: string;
      questionStrategy?: string;
      minimumConfidence?: number;
      humanReviewPolicy?: Record<string, unknown>;
    }) => {
      if (!userId || !procedureId) throw new Error('Missing procedure or user context.');
      const { data, error } = await (supabase as any).rpc('upsert_procedure_policy_context', {
        p_procedure_id: procedureId,
        p_user_id: userId,
        p_policy_pack_id: input.policyPackId ?? null,
        p_target_decisions: input.targetDecisions,
        p_evidence_strategy: input.evidenceStrategy ?? 'minimum_sufficient',
        p_question_strategy: input.questionStrategy ?? 'safety_then_decision_value',
        p_minimum_confidence: input.minimumConfidence ?? 0.8,
        p_human_review_policy: input.humanReviewPolicy ?? {},
      });
      if (error) throw new Error(rpcErrorMessage(error, 'Procedure decision context could not be saved.'));
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY(procedureId) }),
  });
}

export type {
  AcquisitionMode,
  CompiledFact,
  EchoPolicy,
  ExperienceContext,
  ExperienceGap,
  GeneratedScenario,
  InformationPlanItem,
  JourneyGroupDesign,
  ResidentJourneyDesign,
  ReviewState,
};
