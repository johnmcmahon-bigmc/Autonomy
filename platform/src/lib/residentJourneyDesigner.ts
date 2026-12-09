import type {
  CompiledFact,
  CompiledResidentExperience,
  ExperienceContext,
  ExperienceGap,
  InformationPlanItem,
} from '@/lib/residentExperienceCompiler';

export const RESIDENT_JOURNEY_PROMPT_VERSION = 'resident-journey-v1';
export const RESIDENT_JOURNEY_EVIDENCE_PLAN_VERSION = 'minimum-sufficient-v2';

export type EchoPolicy = 'full' | 'summary' | 'redacted' | 'hidden';
export type ResidentResponseFormat = 'conversation' | 'smart_choices' | 'structured_form' | 'verification' | 'evidence_upload' | 'date_time' | 'contact_details' | 'confirmation';
export type ResidentComponentKey = 'conversation' | 'smart_choices' | 'structured_form' | 'record_confirmation' | 'evidence_upload' | 'date_time' | 'contact_details' | 'confirmation' | 'address_lookup' | 'appointment_selection';

export interface JourneyAIInterpretation {
  enabled: boolean;
  purpose?: 'semantic_resolution' | 'normalisation' | 'evidence_analysis';
  minimumConfidence?: number;
  clarification?: 'ask' | 'confirm' | 'human_review';
}

export interface JourneyGroupDesign {
  key: string;
  title: string;
  introduction?: string;
  stage: 'pre_assurance' | 'post_assurance' | 'evidence';
  priority: number;
  factKeys: string[];
  component: 'grouped_form';
  echoPolicy?: EchoPolicy;
  offeredWhen?: Record<string, unknown>;
}

export interface JourneyFactDesign {
  key: string;
  question?: string;
  helpText?: string;
  purpose?: string;
  stage?: 'pre_assurance' | 'post_assurance' | 'evidence';
  priority?: number;
  valueType?: string;
  acquisition?: 'ask' | 'retrieve' | 'confirm' | 'derive' | 'staff' | 'human_review' | 'not_required';
  options?: Array<{ value: string; label: string; description?: string }>;
  required?: boolean;
  skippable?: boolean;
  skipLabel?: string;
  groupKey?: string;
  echoPolicy?: EchoPolicy;
  displayLabel?: string;
  residentCanKnow?: boolean;
  editable?: boolean;
  requiredWhen?: Record<string, unknown>;
  offeredWhen?: Record<string, unknown>;
  validation?: Record<string, unknown>;
  responseFormat?: ResidentResponseFormat;
  componentKey?: ResidentComponentKey;
  capabilityId?: string;
  fallback?: 'ask' | 'human_review' | 'continue_without';
  aiInterpretation?: JourneyAIInterpretation;
}

export interface ResidentJourneyDesign {
  presentation?: {
    residentLabel?: string;
    residentDescription?: string;
    intentExamples?: string[];
    exclusionExamples?: string[];
  };
  facts?: JourneyFactDesign[];
  groups?: JourneyGroupDesign[];
  review?: {
    title?: string;
    introduction?: string;
    confirmLabel?: string;
    sections?: Array<{ title: string; factKeys: string[] }>;
  };
  completion?: {
    successTitle?: string;
    successIntroduction?: string;
    nextAction?: string;
    nextUpdateMessage?: string;
  };
  unresolvedQuestions?: string[];
  critique?: {
    score?: number;
    issues?: Array<{ severity?: string; code?: string; message?: string; factKey?: string }>;
  };
  model?: string;
  critiqueModel?: string;
  promptVersion?: string;
  generatedAt?: string;
  promptTemplate?: string;
  promptPayload?: Record<string, unknown>;
  responseChecksum?: string;
}

const KEY_ALIASES: Array<{ pattern: RegExp; key: string }> = [
  { pattern: /^(a|last[ _-]?name|surname|resident\.last[ _-]?name)$/i, key: 'resident.surname' },
  { pattern: /^(f|first[ _-]?name|given[ _-]?name|resident\.given[ _-]?name)$/i, key: 'resident.first_name' },
  { pattern: /^(b|address|property[ _-]?address|affected[ _-]?address)$/i, key: 'property.address' },
  { pattern: /^(postcode|postal[ _-]?code)$/i, key: 'property.postcode' },
  { pattern: /^(phone|telephone|mobile|mobile[ _-]?number)$/i, key: 'contact.mobile' },
  { pattern: /^(email|email[ _-]?address)$/i, key: 'contact.email' },
  { pattern: /^(dob|date[ _-]?of[ _-]?birth)$/i, key: 'resident.date_of_birth' },
];

const STAFF_OUTCOME = /(investigation|inspection|assessment|officer|assignment|assigned|contractor|completion|closure|closed|decision_date|outcome|liability|responsibility|internal|recommendation|approval|sla|audit|provenance|system_id|summary\.content)/i;
const GENERIC_LABEL = /^(responsibility|type|arrangement|date|content|unsuitable|value|field|answer|information)$/i;
const SAFETY_DECISION = /(emergency|urgent|risk|safeguard|hazard\.route|priority)/i;
const SAFETY_FACT = /(emergency|immediate|danger|unsafe|medical|breath|electrics|active_leak|ceiling|safeguard|risk)/i;
const EVIDENCE_FACT = /(photo|photograph|attachment|evidence|document|image)/i;
const ASSURANCE_FACTS = new Set(['property.house_number', 'property.postcode', 'resident.surname']);

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function unique<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}

function words(value: string): string[] {
  return value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

function humanise(value: string): string {
  const tail = value.split('.').pop() ?? value;
  return tail.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function canonicalSemanticKey(rawKey: string, label?: string): string {
  const source = String(rawKey ?? '').trim();
  const candidates = [source, String(label ?? '').trim()].filter(Boolean);
  for (const candidate of candidates) {
    const alias = KEY_ALIASES.find((item) => item.pattern.test(candidate));
    if (alias) return alias.key;
  }
  return source.toLowerCase().replace(/\s+/g, '_');
}

export function semanticKeyIsValid(key: string): boolean {
  if (!key || key.length < 3) return false;
  if (!/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(key)) return false;
  return key.split('.').every((segment) => segment.length >= 2);
}

function mergeFact(existing: CompiledFact, incoming: CompiledFact): CompiledFact {
  const existingMode = existing.acquisition?.mode;
  const incomingMode = incoming.acquisition?.mode;
  const preferred = ['confirm', 'retrieve', 'derive', 'ask', 'human_review', 'staff', 'not_required'];
  const mode = preferred.indexOf(existingMode) <= preferred.indexOf(incomingMode) ? existingMode : incomingMode;
  return {
    ...incoming,
    ...existing,
    key: existing.key,
    label: existing.label || incoming.label,
    helpText: existing.helpText || incoming.helpText,
    decisionUses: unique([...(existing.decisionUses ?? []), ...(incoming.decisionUses ?? [])]),
    caseMappings: [...(existing.caseMappings ?? []), ...(incoming.caseMappings ?? [])].filter((mapping, index, all) =>
      all.findIndex((candidate) => candidate.caseTypeKey === mapping.caseTypeKey && candidate.propertyKey === mapping.propertyKey) === index),
    provenanceRefs: unique([...(existing.provenanceRefs ?? []), ...(incoming.provenanceRefs ?? [])]),
    acquisition: { ...incoming.acquisition, ...existing.acquisition, mode },
    confidence: Math.max(existing.confidence ?? 0, incoming.confidence ?? 0),
  };
}

function caseOnlyFact(fact: CompiledFact): boolean {
  const refs = fact.provenanceRefs ?? [];
  return Boolean(fact.caseMappings?.length) && fact.decisionUses?.length === 0
    && refs.length > 0 && refs.every((ref) => /case type/i.test(ref));
}

function residentCanKnow(fact: CompiledFact): boolean {
  const candidate = `${fact.key} ${fact.label} ${fact.rationale ?? ''}`;
  if (STAFF_OUTCOME.test(candidate)) return false;
  return true;
}

function componentForValueType(valueType: string, options: any[] = []) {
  if (valueType === 'boolean') return { type: 'yes_no', options: options.length ? options : [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] };
  if (valueType === 'enum') return { type: 'select_one', options };
  if (valueType === 'multi_enum') return { type: 'select_many', options };
  if (['attachment', 'evidence'].includes(valueType)) return { type: 'attachment' };
  if (valueType === 'textarea' || valueType === 'long_text') return { type: 'textarea' };
  if (valueType === 'date') return { type: 'date' };
  if (valueType === 'datetime') return { type: 'datetime' };
  if (['integer', 'decimal', 'number', 'money'].includes(valueType)) return { type: valueType === 'money' ? 'currency' : 'number' };
  if (valueType === 'email') return { type: 'email' };
  if (['telephone', 'phone', 'mobile'].includes(valueType)) return { type: 'telephone' };
  if (valueType === 'postcode') return { type: 'postcode' };
  if (valueType === 'address') return { type: 'address' };
  return { type: 'text' };
}

const RESPONSE_FORMATS = new Set<ResidentResponseFormat>([
  'conversation', 'smart_choices', 'structured_form', 'verification', 'evidence_upload', 'date_time', 'contact_details', 'confirmation',
]);
const COMPONENT_KEYS = new Set<ResidentComponentKey>([
  'conversation', 'smart_choices', 'structured_form', 'record_confirmation', 'evidence_upload', 'date_time', 'contact_details', 'confirmation', 'address_lookup', 'appointment_selection',
]);

function inferredResponseFormat(valueType: string, options: unknown[] = []): ResidentResponseFormat {
  if (['attachment', 'evidence'].includes(valueType)) return 'evidence_upload';
  if (['date', 'datetime'].includes(valueType)) return 'date_time';
  if (['email', 'telephone', 'phone', 'mobile'].includes(valueType)) return 'contact_details';
  if (['enum', 'multi_enum', 'boolean'].includes(valueType) || options.length > 0) return 'smart_choices';
  if (['address', 'postcode'].includes(valueType)) return 'verification';
  return 'conversation';
}

function recomputeSummary(facts: CompiledFact[]) {
  const mode = (fact: CompiledFact) => fact.acquisition?.mode ?? (fact.residentAskable === false ? 'staff' : 'ask');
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

function informationPlan(facts: CompiledFact[]): InformationPlanItem[] {
  return facts.map((fact) => ({
    key: fact.key,
    label: fact.label,
    valueType: fact.valueType,
    stage: fact.stage,
    acquisition: fact.acquisition.mode,
    capabilityId: fact.acquisition.capabilityId,
    fallback: fact.acquisition.fallback,
    residentAskable: fact.residentAskable,
    required: fact.blocking,
    sensitive: Boolean(fact.sensitive),
    decisionUses: fact.decisionUses ?? [],
    caseMappings: fact.caseMappings ?? [],
    provenanceRefs: fact.provenanceRefs ?? [],
    confidence: fact.confidence ?? 0,
    reviewState: fact.reviewState,
    lockScope: fact.lockScope,
    rationale: fact.rationale,
  }));
}

export function prepareMinimumSufficientEvidencePlan(
  compiled: CompiledResidentExperience,
  context: ExperienceContext,
): CompiledResidentExperience {
  const byKey = new Map<string, CompiledFact>();
  const invalid: CompiledFact[] = [];
  const assuranceRequired = ['property_match', 'account_step_up', 'strong_identity'].includes(String(compiled.contract.requiredAssurance ?? ''));

  for (const raw of compiled.contract.interactionPlan?.facts ?? compiled.contract.requiredFacts ?? []) {
    const fact = structuredClone(raw) as CompiledFact & Record<string, any>;
    const canonical = canonicalSemanticKey(fact.key, fact.label);
    fact.key = canonical;
    fact.canonicalAliases = unique([...(fact.canonicalAliases ?? []), raw.key].filter((key) => key && key !== canonical));
    fact.residentCanKnow = residentCanKnow(fact);
    fact.editable = fact.editable !== false;
    fact.displayLabel = fact.displayLabel || fact.label;
    fact.echoPolicy = fact.echoPolicy || (fact.sensitive ? 'redacted' : fact.valueType === 'attachment' ? 'summary' : 'full');
    fact.purpose = fact.purpose || fact.rationale || (fact.decisionUses?.length ? `Supports ${fact.decisionUses.join(', ')}` : 'Supports service fulfilment.');
    fact.componentVersion = 1;

    if (!semanticKeyIsValid(canonical)) {
      fact.reviewState = 'invalid';
      fact.acquisition = { mode: 'not_required' };
      fact.residentAskable = false;
      fact.blocking = false;
      invalid.push(fact);
      continue;
    }

    if (assuranceRequired && ASSURANCE_FACTS.has(canonical)) {
      fact.satisfiedByAssurance = 'property_match';
      fact.acquisition = { mode: 'retrieve', capabilityId: 'assurance:property_match' };
      fact.residentAskable = false;
      fact.blocking = false;
      fact.rationale = 'Captured during secure property verification.';
    } else if (!fact.residentCanKnow || caseOnlyFact(fact)) {
      fact.acquisition = { mode: 'staff' };
      fact.residentAskable = false;
      fact.blocking = false;
      fact.rationale = fact.rationale || 'Completed through operational work rather than asked of the resident.';
    }

    if (fact.acquisition.mode === 'ask' && GENERIC_LABEL.test(String(fact.label ?? '').trim())) {
      fact.reviewState = 'invalid';
    }

    const existing = byKey.get(canonical);
    byKey.set(canonical, existing ? mergeFact(existing, fact) : fact);
  }

  const facts = [...byKey.values(), ...invalid]
    .sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100) || a.key.localeCompare(b.key));
  const contract = {
    ...compiled.contract,
    schemaVersion: 3,
    requiredFacts: facts,
    interactionPlan: {
      ...(compiled.contract.interactionPlan ?? {}),
      facts,
      groups: compiled.contract.interactionPlan?.groups ?? [],
      orderingStrategy: 'priority_then_declared',
    },
    _authoring: {
      ...(compiled.contract._authoring ?? {}),
      evidencePlanVersion: RESIDENT_JOURNEY_EVIDENCE_PLAN_VERSION,
    },
  };

  return {
    ...compiled,
    contract,
    informationPlan: informationPlan(facts),
    summary: recomputeSummary(facts),
    itemReviews: facts.map((fact) => ({
      item_kind: 'fact', item_key: fact.key, proposal: fact,
      review_state: fact.reviewState, lock_scope: fact.lockScope ?? null,
      overrides: {}, rationale: fact.rationale ?? null,
    })),
  };
}

function safeOptions(options: unknown) {
  if (!Array.isArray(options)) return [];
  return options.map((option) => object(option)).filter((option) => option.value && option.label).map((option) => ({
    value: String(option.value), label: String(option.label), description: option.description ? String(option.description) : undefined,
  }));
}

function validGroups(groups: JourneyGroupDesign[], facts: CompiledFact[]): JourneyGroupDesign[] {
  const keys = new Set(facts.filter((fact) => ['ask', 'confirm'].includes(fact.acquisition.mode)).map((fact) => fact.key));
  return groups.map((group) => ({
    ...group,
    key: canonicalSemanticKey(group.key.includes('.') ? group.key : `group.${group.key}`, group.title),
    factKeys: unique(group.factKeys.map((key) => canonicalSemanticKey(key)).filter((key) => keys.has(key))),
    component: 'grouped_form' as const,
  })).filter((group) => group.factKeys.length > 1);
}

export function applyResidentJourneyDesign(
  planned: CompiledResidentExperience,
  design: ResidentJourneyDesign | null,
  context: ExperienceContext,
): CompiledResidentExperience {
  const contractFacts = (planned.contract.interactionPlan?.facts ?? planned.contract.requiredFacts ?? []) as Array<CompiledFact & Record<string, any>>;
  const designByKey = new Map((design?.facts ?? []).map((fact) => [canonicalSemanticKey(fact.key, fact.question), fact]));

  const facts = contractFacts.map((fact) => {
    const proposed = designByKey.get(fact.key);
    if (!proposed || fact.lockScope === 'full') return fact;
    const acquisition = proposed.acquisition ?? fact.acquisition.mode;
    const residentAskable = acquisition === 'ask' || acquisition === 'confirm';
    const valueType = proposed.valueType || fact.valueType;
    const options = safeOptions(proposed.options);
    const question = proposed.question?.trim();
    const approvedCapabilityIds = new Set([
      fact.acquisition?.capabilityId,
      ...(fact.connectorSources ?? []),
    ].filter(Boolean).map(String));
    const capabilityId = proposed.capabilityId && approvedCapabilityIds.has(proposed.capabilityId)
      ? proposed.capabilityId
      : fact.acquisition?.capabilityId;
    const responseFormat = proposed.responseFormat && RESPONSE_FORMATS.has(proposed.responseFormat)
      ? proposed.responseFormat
      : (fact.responseFormat ?? inferredResponseFormat(valueType, options.length ? options : fact.uiAction?.options ?? []));
    const componentKey = proposed.componentKey && COMPONENT_KEYS.has(proposed.componentKey)
      ? proposed.componentKey
      : fact.componentKey;
    const aiInterpretation = residentAskable && proposed.aiInterpretation?.enabled
      ? {
          enabled: true,
          purpose: proposed.aiInterpretation.purpose ?? 'semantic_resolution',
          minimumConfidence: Math.max(0.5, Math.min(0.99, Number(proposed.aiInterpretation.minimumConfidence ?? 0.82))),
          clarification: proposed.aiInterpretation.clarification ?? 'ask',
        }
      : (fact.aiInterpretation ?? { enabled: false });
    return {
      ...fact,
      label: question || fact.label,
      displayLabel: proposed.displayLabel?.trim() || question || fact.displayLabel || fact.label,
      helpText: proposed.helpText?.trim() || fact.helpText,
      purpose: proposed.purpose?.trim() || fact.purpose || fact.rationale,
      stage: proposed.stage ?? fact.stage,
      priority: Number.isFinite(proposed.priority) ? Number(proposed.priority) : fact.priority,
      valueType,
      acquisition: {
        ...fact.acquisition,
        mode: acquisition,
        ...(capabilityId ? { capabilityId } : {}),
        ...(proposed.fallback ? { fallback: proposed.fallback } : {}),
      },
      residentAskable,
      residentCanKnow: proposed.residentCanKnow ?? fact.residentCanKnow,
      blocking: residentAskable ? proposed.required ?? fact.blocking : false,
      skippable: residentAskable ? proposed.skippable ?? fact.skippable : false,
      skipLabel: proposed.skipLabel || fact.skipLabel,
      groupKey: proposed.groupKey,
      echoPolicy: proposed.echoPolicy ?? fact.echoPolicy,
      editable: proposed.editable ?? true,
      requiredWhen: proposed.requiredWhen ?? fact.requiredWhen,
      offeredWhen: proposed.offeredWhen ?? fact.offeredWhen,
      validation: { ...(fact.validation ?? {}), ...(proposed.validation ?? {}) },
      responseFormat,
      componentKey,
      aiInterpretation,
      uiAction: residentAskable ? {
        ...componentForValueType(valueType, options.length ? options : fact.uiAction?.options ?? []),
        options: options.length ? options : fact.uiAction?.options,
      } : undefined,
      reviewState: fact.reviewState === 'locked' ? 'locked' : 'proposed',
    } as CompiledFact & Record<string, any>;
  });

  const groups = validGroups(design?.groups ?? [], facts);
  const review = design?.review;
  const presentation = {
    ...planned.presentation,
    residentLabel: design?.presentation?.residentLabel?.trim() || planned.presentation.residentLabel,
    residentDescription: design?.presentation?.residentDescription?.trim() || planned.presentation.residentDescription,
    intentExamples: unique([...(design?.presentation?.intentExamples ?? []), ...planned.presentation.intentExamples]),
    exclusionExamples: unique([...(design?.presentation?.exclusionExamples ?? []), ...planned.presentation.exclusionExamples]),
  };
  const currentReview = planned.contract.interactionPlan?.reviewBeforeSubmit ?? { enabled: true };
  const completion = planned.contract.completionPresentation ?? {};
  const contract = {
    ...planned.contract,
    schemaVersion: 3,
    requiredFacts: facts,
    interactionPlan: {
      ...(planned.contract.interactionPlan ?? {}),
      facts,
      groups,
      reviewBeforeSubmit: {
        ...currentReview,
        enabled: true,
        title: review?.title || currentReview.title || 'Review your information',
        introduction: review?.introduction || currentReview.introduction || 'Check the details below before you submit.',
        confirmLabel: review?.confirmLabel || currentReview.confirmLabel,
        editLabel: 'Change answers',
        sections: review?.sections?.length ? review.sections.map((section) => ({
          title: section.title,
          factKeys: section.factKeys.map((key) => canonicalSemanticKey(key)).filter((key) => facts.some((fact) => fact.key === key)),
        })).filter((section) => section.factKeys.length) : currentReview.sections,
      },
    },
    completionPresentation: {
      ...completion,
      successTitle: design?.completion?.successTitle || completion.successTitle,
      successIntroduction: design?.completion?.successIntroduction || completion.successIntroduction,
      nextAction: design?.completion?.nextAction || completion.nextAction,
      nextUpdateMessage: design?.completion?.nextUpdateMessage || completion.nextUpdateMessage,
    },
    _authoring: {
      ...(planned.contract._authoring ?? {}),
      journeyDesigner: design ? {
        model: design.model,
        critiqueModel: design.critiqueModel,
        promptVersion: design.promptVersion ?? RESIDENT_JOURNEY_PROMPT_VERSION,
        generatedAt: design.generatedAt,
        responseChecksum: design.responseChecksum,
        critique: design.critique,
        unresolvedQuestions: design.unresolvedQuestions ?? [],
      } : { status: 'failed_or_unavailable', promptVersion: RESIDENT_JOURNEY_PROMPT_VERSION },
    },
  };

  const result: CompiledResidentExperience = {
    ...planned,
    presentation,
    contract,
    informationPlan: informationPlan(facts),
    summary: recomputeSummary(facts),
    provenance: {
      ...planned.provenance,
      journeyDesigner: contract._authoring.journeyDesigner,
      promptTemplate: design?.promptTemplate,
      promptPayload: design?.promptPayload,
    },
    itemReviews: facts.map((fact) => ({
      item_kind: 'fact', item_key: fact.key, proposal: fact,
      review_state: fact.reviewState, lock_scope: fact.lockScope ?? null,
      overrides: {}, rationale: fact.rationale ?? null,
    })),
  };
  return validateResidentJourney(result, context, Boolean(design));
}

function hasPurpose(fact: CompiledFact & Record<string, any>): boolean {
  return Boolean(fact.purpose || fact.rationale || fact.decisionUses?.length || fact.caseMappings?.length || fact.connectorSources?.length);
}

export function validateResidentJourney(
  compiled: CompiledResidentExperience,
  context: ExperienceContext,
  modelSucceeded = true,
): CompiledResidentExperience {
  const facts = (compiled.contract.interactionPlan?.facts ?? compiled.contract.requiredFacts ?? []) as Array<CompiledFact & Record<string, any>>;
  const active = facts.filter((fact) => fact.acquisition.mode !== 'not_required' && fact.reviewState !== 'rejected');
  const resident = active.filter((fact) => ['ask', 'confirm'].includes(fact.acquisition.mode));
  const targetDecisions = (compiled.contract.targetDecisions ?? []) as string[];
  const errors: ExperienceGap[] = [];
  const warnings: ExperienceGap[] = [];

  for (const inherited of compiled.readinessReport.errors ?? []) {
    if (!['facts', 'blocking'].includes(inherited.key) && !inherited.key.startsWith('fact:')) errors.push(inherited);
  }
  for (const inherited of compiled.readinessReport.warnings ?? []) warnings.push(inherited);

  if (!modelSucceeded) errors.push({ key: 'journey_designer', severity: 'blocking', label: 'Journey design is incomplete.', action: 'Retry generation or provide and review resident-facing wording manually.' });

  const seen = new Set<string>();
  for (const fact of active) {
    if (!semanticKeyIsValid(fact.key)) errors.push({ key: `semantic_key:${fact.key}`, severity: 'blocking', label: `“${fact.key || 'blank'}” is not a valid semantic key.`, action: 'Map it to a canonical namespaced fact or exclude it.' });
    if (seen.has(fact.key)) errors.push({ key: `duplicate:${fact.key}`, severity: 'blocking', label: `${fact.key} is captured more than once.` });
    seen.add(fact.key);
    if (['ask', 'confirm'].includes(fact.acquisition.mode)) {
      if (!fact.residentCanKnow) errors.push({ key: `resident_can_know:${fact.key}`, severity: 'blocking', label: `${fact.label} is an operational outcome and must not be asked of the resident.` });
      if (!fact.label?.trim() || GENERIC_LABEL.test(fact.label.trim()) || fact.label.trim() === humanise(fact.key)) errors.push({ key: `wording:${fact.key}`, severity: 'blocking', label: `${fact.key} needs a complete resident-facing question.` });
      if (!hasPurpose(fact)) errors.push({ key: `purpose:${fact.key}`, severity: 'blocking', label: `${fact.label} has no documented decision or fulfilment purpose.` });
      if ((fact.valueType === 'enum' || fact.valueType === 'multi_enum' || fact.valueType === 'boolean') && !(fact.uiAction?.options?.length)) errors.push({ key: `options:${fact.key}`, severity: 'blocking', label: `${fact.label} needs valid answer options.` });
      if (ASSURANCE_FACTS.has(fact.key) && ['property_match', 'account_step_up', 'strong_identity'].includes(String(compiled.contract.requiredAssurance))) errors.push({ key: `assurance_duplicate:${fact.key}`, severity: 'blocking', label: `${fact.label} is already captured during secure verification.` });
    }
  }

  const needsSafety = targetDecisions.some((decision) => SAFETY_DECISION.test(decision))
    || facts.some((fact) => SAFETY_FACT.test(`${fact.key} ${fact.label} ${(fact.decisionUses ?? []).join(' ')} ${(fact.provenanceRefs ?? []).join(' ')}`));
  const safetyFacts = resident.filter((fact) => fact.stage === 'pre_assurance' && SAFETY_FACT.test(`${fact.key} ${fact.label}`));
  if (needsSafety && safetyFacts.length === 0) errors.push({ key: 'safety_coverage', severity: 'blocking', label: 'This procedure can route urgent or hazardous cases but has no immediate safety interaction.', action: 'Add a source-supported safety fact before identity assurance.' });

  const expectsEvidence = facts.some((fact) => EVIDENCE_FACT.test(`${fact.key} ${fact.label} ${fact.purpose ?? ''} ${(fact.decisionUses ?? []).join(' ')} ${(fact.provenanceRefs ?? []).join(' ')}`))
    || (context.controls ?? []).some((control) => EVIDENCE_FACT.test(`${control.control_key ?? ''} ${control.statement ?? ''} ${(control.required_facts ?? []).join(' ')}`));
  const evidenceFacts = resident.filter((fact) => fact.stage === 'evidence' && EVIDENCE_FACT.test(`${fact.key} ${fact.label}`));
  if (expectsEvidence && evidenceFacts.length === 0) warnings.push({ key: 'evidence_coverage', severity: 'warning', label: 'No resident evidence interaction is configured.', action: 'Confirm whether an optional photograph or document would improve triage.' });

  if (resident.length > 12) warnings.push({ key: 'question_burden', severity: 'warning', label: `${resident.length} resident interactions may create unnecessary burden.`, action: 'Review retrieval, grouping and conditional branches.' });

  const groups = (compiled.contract.interactionPlan?.groups ?? []) as JourneyGroupDesign[];
  for (const group of groups) {
    if (group.factKeys.length < 2) warnings.push({ key: `group:${group.key}`, severity: 'warning', label: `${group.title} is not meaningfully grouped.` });
  }

  const checks = [
    ...(compiled.readinessReport.checks ?? []).filter((check) => !['facts', 'blocking'].includes(check.key)),
    { key: 'journey_model', label: 'AI journey design completed', passed: modelSucceeded, detail: modelSucceeded ? String(object(compiled.contract._authoring).journeyDesigner?.model ?? 'Configured model') : 'No valid model output' },
    { key: 'semantic_keys', label: 'Canonical semantic keys are valid', passed: !errors.some((gap) => gap.key.startsWith('semantic_key:') || gap.key.startsWith('duplicate:')), detail: `${active.length} active facts` },
    { key: 'resident_wording', label: 'Resident wording is complete and contextual', passed: !errors.some((gap) => gap.key.startsWith('wording:')), detail: `${resident.length} resident interactions` },
    { key: 'safety', label: 'Safety routing has an evidence path', passed: !errors.some((gap) => gap.key === 'safety_coverage'), detail: safetyFacts.length ? `${safetyFacts.length} early safety interaction${safetyFacts.length === 1 ? '' : 's'}` : needsSafety ? 'Missing' : 'Not required' },
    { key: 'blocking', label: 'No blocking readiness errors', passed: errors.length === 0, detail: errors.length ? `${errors.length} issue${errors.length === 1 ? '' : 's'} to resolve` : 'Ready to publish' },
  ];
  const summary = { ...recomputeSummary(facts), setupGaps: errors.length + warnings.length };
  const score = Math.max(0, Math.round((checks.filter((check) => check.passed).length / Math.max(1, checks.length)) * 100 - Math.min(warnings.length * 2, 12)));

  return {
    ...compiled,
    readinessReport: { ...compiled.readinessReport, score, errors, warnings, checks },
    summary,
  };
}

export function journeyDesignPayload(planned: CompiledResidentExperience, context: ExperienceContext) {
  const facts = (planned.contract.interactionPlan?.facts ?? planned.contract.requiredFacts ?? []) as Array<CompiledFact & Record<string, any>>;
  return {
    promptVersion: RESIDENT_JOURNEY_PROMPT_VERSION,
    evidencePlanVersion: RESIDENT_JOURNEY_EVIDENCE_PLAN_VERSION,
    procedure: {
      key: context.procedure?.procedure_key,
      name: context.procedure?.name,
      purpose: context.procedure?.intent ?? context.procedure?.description,
      service: context.serviceArea?.name,
    },
    requiredAssurance: planned.contract.requiredAssurance,
    targetDecisions: planned.contract.targetDecisions,
    facts: facts.map((fact) => ({
      key: fact.key,
      currentLabel: fact.label,
      helpText: fact.helpText,
      valueType: fact.valueType,
      stage: fact.stage,
      acquisition: fact.acquisition.mode,
      required: fact.blocking,
      residentCanKnow: fact.residentCanKnow,
      decisionUses: fact.decisionUses,
      caseMappings: fact.caseMappings,
      purpose: fact.purpose ?? fact.rationale,
      options: fact.uiAction?.options,
      provenanceRefs: fact.provenanceRefs,
      connectorSources: fact.connectorSources,
      capabilityId: fact.acquisition?.capabilityId,
      fallback: fact.acquisition?.fallback,
      responseFormat: fact.responseFormat,
      componentKey: fact.componentKey,
      aiInterpretation: fact.aiInterpretation,
      locked: fact.reviewState === 'locked',
    })),
    presentation: planned.presentation,
    completion: planned.contract.completionPresentation,
    controls: (context.controls ?? []).map((control) => ({
      key: control.control_key,
      statement: control.statement,
      targetDecisions: control.target_decisions,
      requiredFacts: control.required_facts,
      severity: control.severity,
      sourceRefs: control.source_refs,
    })),
    benchmark: {
      name: 'Minimum-sufficient public-service journey principles',
      principles: [
        'Manifest the supplied Service Design rather than inventing a parallel service.',
        'Ask only unresolved information needed for the service outcome or Procedure inputs.',
        'Prefer retrieval, confirmation or derivation to asking the resident to repeat information already available.',
        'Use complete plain-English questions, meaningful choices and accessible interaction patterns.',
        'Keep a clear review-before-submission boundary before consequential submission.',
        'Explain what happens next without promising an outcome or deadline that is not supported by the supplied design.',
      ],
    },
  };
}
