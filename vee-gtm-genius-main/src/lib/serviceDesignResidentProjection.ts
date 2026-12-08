import type {
  AcquisitionMode,
  CompiledFact,
  CompiledResidentExperience,
  ExperienceGap,
  InformationPlanItem,
} from '@/lib/residentExperienceCompiler';
import { canonicalSemanticKey } from '@/lib/residentJourneyDesigner';

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function array(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function strings(value: unknown): string[] {
  return array(value)
    .map((item) => typeof item === 'string' ? item : String(object(item).key ?? object(item).id ?? object(item).ref ?? ''))
    .map((item) => item.trim())
    .filter(Boolean);
}

function text(...values: unknown[]): string {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value.trim();
  return '';
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

function serviceFactKey(value: unknown): string {
  const row = object(value);
  return canonicalSemanticKey(text(row.key, row.factKey, row.fact_key, row.semanticKey, row.semantic_key), text(row.label, row.question, row.name));
}

function componentFactKeys(value: unknown): string[] {
  const row = object(value);
  const direct = text(row.factKey, row.fact_key, row.semanticFactKey, row.semantic_fact_key, row.semanticKey, row.semantic_key);
  return unique([
    ...(direct ? [canonicalSemanticKey(direct)] : []),
    ...strings(row.semanticFactKeys ?? row.semantic_fact_keys ?? row.factKeys ?? row.fact_keys).map((key) => canonicalSemanticKey(key)),
  ]);
}

const REVIEW_BOUNDARY_COMPONENT_TYPES = new Set([
  'review',
  'review_before_submit',
  'review_and_submit',
  'review_submit',
  'submission_review',
  'submit_review',
  'submission_confirmation',
]);

const RECORDED_ATTESTATION_ROLES = new Set([
  'attestation',
  'declaration',
  'legal_attestation',
  'legal_declaration',
]);

function normalisedToken(value: unknown): string {
  return text(value, '').toLowerCase().replace(/[\s-]+/g, '_');
}

function componentType(value: unknown): string {
  const row = object(value);
  return normalisedToken(row.type ?? row.componentType ?? row.component_type ?? row.componentKey ?? row.component_key);
}

function isReviewBoundaryComponent(value: unknown): boolean {
  return REVIEW_BOUNDARY_COMPONENT_TYPES.has(componentType(value));
}

function isReviewSubmissionControlFact(value: unknown): boolean {
  const row = object(value);
  const semanticRole = normalisedToken(row.semanticRole ?? row.semantic_role ?? row.factRole ?? row.fact_role ?? row.role ?? row.kind);
  if (row.recordAsFact === true || row.record_as_fact === true || RECORDED_ATTESTATION_ROLES.has(semanticRole)) return false;
  if (['review', 'review_before_submit', 'review_and_submit', 'submission_action', 'submit_action'].includes(semanticRole)) return true;

  const key = serviceFactKey(row).toLowerCase();
  if (/(^|\.)(review_(before_submit|confirmation|acknowledgement|acknowledgment)|submission_(confirmation|acknowledgement|acknowledgment)|submit_(confirmation|acknowledgement|acknowledgment)|confirm_submission)(\.|$)/.test(key)) return true;

  const acquisition = normalisedToken(row.acquisitionMethod ?? row.acquisition_method ?? object(row.acquisition).mode);
  if (acquisition !== 'confirm') return false;
  const wording = text(row.label, row.question, row.description, row.purpose, row.rationale).toLowerCase();
  return /\b(i\s+)?wish to submit\b/.test(wording)
    || /\b(confirm|confirmation)\b.*\b(information|details)\b.*\b(correct|accurate)\b.*\bsubmit/.test(wording)
    || /\b(review|check)\b.*\bbefore\b.*\bsubmit/.test(wording);
}

function semanticFactRows(servicePlan: Record<string, any>, components: Record<string, any>[]) {
  const rows = array(servicePlan.facts).map(object);
  const reviewBoundaryKeys = new Set(
    components
      .filter(isReviewBoundaryComponent)
      .flatMap(componentFactKeys),
  );
  const seen = new Set<string>();
  const excludedReviewBoundaryFactKeys: string[] = [];
  const facts = rows.filter((row) => {
    const key = serviceFactKey(row);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    if (reviewBoundaryKeys.has(key) || isReviewSubmissionControlFact(row)) {
      excludedReviewBoundaryFactKeys.push(key);
      return false;
    }
    return true;
  });
  return { facts, excludedReviewBoundaryFactKeys: unique(excludedReviewBoundaryFactKeys) };
}

function normaliseAcquisition(value: unknown, fallback: AcquisitionMode = 'ask'): { mode: AcquisitionMode; evidence: boolean } {
  const raw = text(value).toLowerCase();
  if (raw === 'evidence' || raw === 'evidence_upload') return { mode: 'ask', evidence: true };
  if (raw === 'staff_capture' || raw === 'staff_supplied' || raw === 'staff') return { mode: 'staff', evidence: false };
  if (raw === 'human_review') return { mode: 'human_review', evidence: false };
  if (raw === 'retrieve' || raw === 'confirm' || raw === 'derive' || raw === 'ask' || raw === 'not_required') {
    return { mode: raw as AcquisitionMode, evidence: false };
  }
  return { mode: fallback, evidence: false };
}

function sourceRefs(value: unknown): string[] {
  return array(value).map((item) => {
    if (typeof item === 'string') return item.trim();
    const row = object(item);
    return text(row.sourceRef, row.source_ref, row.ref, row.id, row.title, row.documentTitle);
  }).filter(Boolean);
}

function stageFrom(value: unknown, base?: CompiledFact): CompiledFact['stage'] {
  const row = object(value);
  const stage = text(row.stage, row.journeyStage, row.journey_stage);
  if (stage === 'pre_assurance' || stage === 'post_assurance' || stage === 'evidence') return stage;
  const component = text(row.type, row.componentType, row.component_type, row.componentKey, row.component_key).toLowerCase();
  if (component === 'safety_interrupt') return 'pre_assurance';
  if (component === 'evidence_upload') return 'evidence';
  return base?.stage ?? 'post_assurance';
}

function valueTypeFrom(row: Record<string, any>, component: Record<string, any>, base?: CompiledFact, evidence = false): string {
  if (evidence || text(component.type, component.componentType, component.component_type, component.componentKey, component.component_key).toLowerCase() === 'evidence_upload') return 'attachment';
  const explicit = text(row.valueType, row.value_type, row.dataType, row.data_type);
  if (explicit) return explicit;
  const componentTypeValue = text(component.type, component.componentType, component.component_type, component.componentKey, component.component_key).toLowerCase();
  if (componentTypeValue === 'address_lookup') return 'address';
  if (componentTypeValue === 'multi_select') return 'multi_enum';
  if (componentTypeValue === 'single_select') return 'enum';
  if (componentTypeValue === 'safety_interrupt') return 'boolean';
  return base?.valueType ?? 'text';
}

function uiActionFor(valueType: string, component: Record<string, any>, base?: CompiledFact): CompiledFact['uiAction'] {
  const options = array(object(component.configuration).options ?? component.options)
    .map((option) => object(option))
    .filter((option) => text(option.value, option.key, option.id) && text(option.label, option.name, option.value))
    .map((option) => ({
      value: text(option.value, option.key, option.id),
      label: text(option.label, option.name, option.value),
      description: text(option.description) || undefined,
    }));
  if (valueType === 'attachment') return { type: 'attachment' };
  if (valueType === 'boolean') return { type: 'yes_no', options: options.length ? options : [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] };
  if (valueType === 'enum') return { type: 'select_one', options };
  if (valueType === 'multi_enum') return { type: 'select_many', options };
  if (valueType === 'address') return { type: 'address' };
  if (valueType === 'textarea' || valueType === 'long_text') return { type: 'textarea' };
  return base?.uiAction;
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

function summary(facts: CompiledFact[]) {
  const count = (mode: AcquisitionMode) => facts.filter((fact) => fact.acquisition.mode === mode).length;
  return {
    questions: count('ask'),
    retrieved: count('retrieve'),
    confirmed: count('confirm'),
    derived: count('derive'),
    staff: count('staff'),
    humanReview: count('human_review'),
    setupGaps: 0,
  };
}

function readinessItem(value: unknown, index: number, severity: 'blocking' | 'warning'): ExperienceGap {
  if (typeof value === 'string') {
    return { key: `service_design:${severity}:${index}`, severity, label: value };
  }
  const row = object(value);
  return {
    key: text(row.code, row.key) || `service_design:${severity}:${index}`,
    severity,
    label: text(row.message, row.label, row.description, row.issue) || `Service Design ${severity === 'blocking' ? 'blocker' : 'warning'} ${index + 1}`,
    action: text(row.action, row.remediation, row.nextStep) || undefined,
  };
}

function planReadiness(servicePlan: Record<string, any>) {
  const readiness = object(servicePlan.readiness);
  return {
    errors: array(readiness.blocking).map((item, index) => readinessItem(item, index, 'blocking')),
    warnings: array(readiness.warnings).map((item, index) => readinessItem(item, index, 'warning')),
  };
}

function completionFromServicePlan(servicePlan: Record<string, any>, current: Record<string, any>) {
  const completion = object(object(servicePlan.residentExperience ?? servicePlan.resident_experience).completion);
  if (!Object.keys(completion).length) return current;
  return {
    ...current,
    successTitle: text(completion.successTitle, completion.success_title, completion.title) || current.successTitle,
    successIntroduction: text(completion.successIntroduction, completion.success_introduction, completion.description, completion.message) || current.successIntroduction,
    nextAction: text(completion.nextAction, completion.next_action, completion.whatHappensNext, completion.what_happens_next) || current.nextAction,
    nextUpdateMessage: text(completion.nextUpdateMessage, completion.next_update_message, completion.updateMessage, completion.update_message) || current.nextUpdateMessage,
  };
}

export function projectResidentExperienceFromServiceDesign(
  compiled: CompiledResidentExperience,
  serviceDesign: Record<string, any> | null | undefined,
): CompiledResidentExperience {
  const design = object(serviceDesign);
  const servicePlan = object(design.plan);
  const components = array(object(servicePlan.residentExperience ?? servicePlan.resident_experience).components).map(object);
  const hasServicePlanFacts = array(servicePlan.facts).length > 0;
  const { facts: planFacts, excludedReviewBoundaryFactKeys } = semanticFactRows(servicePlan, components);
  if (!hasServicePlanFacts) return compiled;

  const existingFacts = (compiled.contract.interactionPlan?.facts ?? compiled.contract.requiredFacts ?? []) as CompiledFact[];
  const existingByKey = new Map(existingFacts.map((fact) => [canonicalSemanticKey(fact.key, fact.label), fact]));
  const componentByFact = new Map<string, Record<string, any>>();
  for (const component of components) for (const key of componentFactKeys(component)) if (!componentByFact.has(key)) componentByFact.set(key, component);

  const generationId = text(design.generationId, design.generation_id);
  const facts: CompiledFact[] = planFacts.map((row, index) => {
    const key = serviceFactKey(row);
    const base = existingByKey.get(key);
    const component = componentByFact.get(key) ?? {};
    const requested = normaliseAcquisition(
      row.acquisitionMethod ?? row.acquisition_method ?? object(row.acquisition).mode,
      base?.acquisition.mode ?? 'ask',
    );
    const valueType = valueTypeFrom(row, component, base, requested.evidence);
    const mode = requested.mode;
    const residentAskable = mode === 'ask' || mode === 'confirm';
    const capabilityId = text(
      row.capabilityRef,
      row.capability_ref,
      row.capabilityKey,
      row.capability_key,
      object(row.acquisition).capabilityId,
      object(row.acquisition).capability_id,
      base?.acquisition.capabilityId,
      base?.connectorSources?.[0],
    );
    const required = typeof row.required === 'boolean' ? row.required : (base?.blocking ?? true);
    const planRefs = sourceRefs(row.sourceRefs ?? row.source_refs);
    const sourceSystem = text(row.sourceSystem, row.source_system);
    const rationale = text(
      row.why,
      row.purpose,
      row.description,
      row.rationale,
      component.rationale,
      component.why,
      component.purpose,
      base?.rationale,
    );
    const label = text(
      row.label,
      row.question,
      row.name,
      component.label,
      component.title,
      base?.label,
      key.split('.').pop()?.replace(/[_-]+/g, ' '),
    );

    return {
      ...(base ?? {}),
      key,
      label,
      helpText: text(row.helpText, row.help_text, row.description, component.description, base?.helpText) || undefined,
      valueType,
      stage: stageFrom(component, base),
      priority: Number.isFinite(Number(row.priority)) ? Number(row.priority) : (index + 1) * 10,
      blocking: required && residentAskable,
      residentAskable,
      sensitive: row.sensitive === true || base?.sensitive === true,
      skippable: typeof row.skippable === 'boolean' ? row.skippable : !required,
      skipLabel: text(row.skipLabel, row.skip_label, base?.skipLabel) || undefined,
      requiredWhen: Object.keys(object(row.requiredWhen ?? row.required_when)).length ? object(row.requiredWhen ?? row.required_when) : base?.requiredWhen,
      offeredWhen: Object.keys(object(row.offeredWhen ?? row.offered_when)).length ? object(row.offeredWhen ?? row.offered_when) : base?.offeredWhen,
      validation: { ...(base?.validation ?? {}), ...object(row.validation) },
      connectorSources: capabilityId ? unique([capabilityId, ...(base?.connectorSources ?? [])]) : base?.connectorSources,
      uiAction: residentAskable ? uiActionFor(valueType, component, base) : undefined,
      acquisition: {
        mode,
        capabilityId: capabilityId || undefined,
        fallback: mode === 'retrieve' || mode === 'confirm' ? (base?.acquisition.fallback ?? 'ask') : base?.acquisition.fallback,
      },
      decisionUses: unique([
        ...strings(row.decisionUses ?? row.decision_uses ?? row.targetDecisions ?? row.target_decisions),
        ...(base?.decisionUses ?? []),
      ]),
      caseMappings: base?.caseMappings ?? [],
      provenanceRefs: unique([
        ...(generationId ? [`Service Design ${generationId}`] : ['Latest Service Design']),
        ...planRefs,
        ...(sourceSystem ? [`Source system ${sourceSystem}`] : []),
        ...(base?.provenanceRefs ?? []),
      ]),
      confidence: Math.max(0, Math.min(1, Number(row.confidence ?? base?.confidence ?? 0.9))),
      reviewState: 'proposed',
      lockScope: undefined,
      rationale: rationale || 'Required by the latest governed Service Design.',
    } as CompiledFact;
  });

  const projectedKeys = new Set(facts.map((fact) => fact.key));
  const removedKeys = existingFacts.map((fact) => canonicalSemanticKey(fact.key, fact.label)).filter((key) => !projectedKeys.has(key));
  const previousKeys = new Set(existingFacts.map((fact) => canonicalSemanticKey(fact.key, fact.label)));
  const addedKeys = facts.map((fact) => fact.key).filter((key) => !previousKeys.has(key));
  const serviceReadiness = planReadiness(servicePlan);
  const nonFactErrors = compiled.readinessReport.errors.filter((gap) => !gap.key.startsWith('fact:') && gap.key !== 'facts' && gap.key !== 'blocking');
  const nonFactWarnings = compiled.readinessReport.warnings.filter((gap) => !gap.key.startsWith('fact:'));
  const completion = completionFromServicePlan(servicePlan, object(compiled.contract.completionPresentation));
  const projectedSummary = summary(facts);

  return {
    ...compiled,
    contract: {
      ...compiled.contract,
      requiredFacts: facts,
      interactionPlan: {
        ...(compiled.contract.interactionPlan ?? {}),
        facts,
        groups: [],
        orderingStrategy: 'priority_then_declared',
        reviewBeforeSubmit: {
          enabled: true,
          title: 'Review your information',
          introduction: 'Check the details below before you submit.',
          confirmLabel: 'Submit',
          editLabel: 'Change answers',
          sections: [],
        },
      },
      completionPresentation: completion,
      _authoring: {
        ...(compiled.contract._authoring ?? {}),
        serviceDesignProjection: {
          generationId: generationId || null,
          promptVersion: design.promptVersion ?? design.prompt_version ?? null,
          projectedFactKeys: facts.map((fact) => fact.key),
          removedFactKeys: removedKeys,
          addedFactKeys: addedKeys,
          excludedReviewBoundaryFactKeys,
        },
      },
    },
    informationPlan: informationPlan(facts),
    readinessReport: {
      ...compiled.readinessReport,
      errors: [...nonFactErrors, ...serviceReadiness.errors],
      warnings: [...nonFactWarnings, ...serviceReadiness.warnings],
    },
    provenance: {
      ...compiled.provenance,
      serviceDesignProjection: {
        generationId: generationId || null,
        projectedFactKeys: facts.map((fact) => fact.key),
        removedFactKeys: removedKeys,
        addedFactKeys: addedKeys,
        excludedReviewBoundaryFactKeys,
      },
    },
    changeSummary: {
      ...compiled.changeSummary,
      serviceDesignProjection: {
        added: addedKeys,
        removed: removedKeys,
        retained: facts.map((fact) => fact.key).filter((key) => previousKeys.has(key)),
        excludedReviewBoundaryFactKeys,
      },
    },
    itemReviews: facts.map((fact) => ({
      item_kind: 'fact',
      item_key: fact.key,
      proposal: fact,
      review_state: 'proposed',
      lock_scope: null,
      overrides: {},
      rationale: fact.rationale ?? null,
    })),
    summary: projectedSummary,
  };
}
