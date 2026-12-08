import type { CanvasData, CanvasNode } from '@/lib/procedureCanvas';

export type AcquisitionMode = 'ask' | 'retrieve' | 'confirm' | 'derive' | 'staff' | 'human_review' | 'not_required';
export type ReviewState = 'proposed' | 'accepted' | 'edited' | 'locked' | 'rejected' | 'superseded' | 'conflicted' | 'invalid';

export interface ExperienceGap {
  key: string;
  severity: 'blocking' | 'warning' | 'info';
  label: string;
  action?: string;
  /** Set when a cached generation-time blocking error was demoted to advisory. */
  demotedFrom?: 'blocking';
}

export interface ExperienceContext {
  procedure: Record<string, any>;
  serviceArea: Record<string, any>;
  policyContext: Record<string, any> | null;
  policyPack: Record<string, any> | null;
  decisionModel: Record<string, any> | null;
  policyAnalysis: { run?: Record<string, any>; proposals?: Record<string, any>[] } | null;
  controls: Record<string, any>[];
  targetDecisions: string[];
  caseTypes: Record<string, any>[];
  currentContract: Record<string, any> | null;
  activeDraft: Record<string, any> | null;
  itemReviews: Record<string, any>[];
  latestCompileRun: Record<string, any> | null;
  readiness: { gaps?: ExperienceGap[]; blockingCount?: number; warningCount?: number };
}

export interface CompiledFact {
  key: string;
  label: string;
  helpText?: string;
  valueType: string;
  stage: 'pre_assurance' | 'post_assurance' | 'evidence';
  priority: number;
  blocking: boolean;
  residentAskable: boolean;
  sensitive?: boolean;
  skippable?: boolean;
  skipLabel?: string;
  requiredWhen?: Record<string, unknown>;
  offeredWhen?: Record<string, unknown>;
  validation?: Record<string, unknown>;
  connectorSources?: string[];
  uiAction?: {
    type: string;
    options?: Array<{ value: string; label: string; description?: string }>;
    allowOther?: boolean;
    display?: 'buttons' | 'cards' | 'dropdown';
  };
  acquisition: {
    mode: AcquisitionMode;
    capabilityId?: string;
    fallback?: 'ask' | 'human_review' | 'continue_without';
  };
  decisionUses: string[];
  caseMappings: Array<{ caseTypeKey: string; propertyKey: string }>;
  provenanceRefs: string[];
  confidence: number;
  reviewState: ReviewState;
  lockScope?: 'wording' | 'ordering' | 'acquisition' | 'full';
  rationale?: string;
}

export interface InformationPlanItem {
  key: string;
  label: string;
  valueType: string;
  stage: CompiledFact['stage'];
  acquisition: AcquisitionMode;
  capabilityId?: string;
  fallback?: string;
  residentAskable: boolean;
  required: boolean;
  sensitive: boolean;
  decisionUses: string[];
  caseMappings: Array<{ caseTypeKey: string; propertyKey: string }>;
  provenanceRefs: string[];
  confidence: number;
  reviewState: ReviewState;
  lockScope?: string;
  rationale?: string;
}

export interface GeneratedScenario {
  key: string;
  name: string;
  description: string;
  expectedFacts: string[];
  expectedDecisions: string[];
  expectedRoute: string;
  status: 'ready' | 'needs_review';
}

export interface CompiledResidentExperience {
  presentation: {
    residentLabel: string;
    residentDescription: string;
    discoverable: boolean;
    featured: boolean;
    supportedChannels: string[];
    sortOrder: number;
    intentExamples: string[];
    exclusionExamples: string[];
  };
  contract: Record<string, any>;
  informationPlan: InformationPlanItem[];
  provenance: Record<string, any>;
  readinessReport: {
    score: number;
    errors: ExperienceGap[];
    warnings: ExperienceGap[];
    checks: Array<{ key: string; label: string; passed: boolean; detail: string }>;
  };
  changeSummary: Record<string, any>;
  itemReviews: Array<Record<string, any>>;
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

type FactSeed = {
  key: string;
  label?: string;
  suggestedQuestion?: string;
  helpText?: string;
  valueType?: string;
  options?: Array<{ value: string; label: string; description?: string }>;
  stage?: CompiledFact['stage'];
  priority?: number;
  required?: boolean;
  residentAskable?: boolean;
  sensitive?: boolean;
  skippable?: boolean;
  skipLabel?: string;
  requiredWhen?: Record<string, unknown>;
  offeredWhen?: Record<string, unknown>;
  validation?: Record<string, unknown>;
  acquisition?: AcquisitionMode;
  capabilityId?: string;
  decisionUses: Set<string>;
  caseMappings: Array<{ caseTypeKey: string; propertyKey: string }>;
  provenanceRefs: Set<string>;
  confidence: number;
  rationale?: string;
  staffOnly?: boolean;
  existing?: CompiledFact;
};

const SAFETY_TERMS = ['emergency', 'immediate_risk', 'life_risk', 'danger', 'medical_help', 'safeguarding'];
const EVIDENCE_TERMS = ['evidence', 'photo', 'photograph', 'document', 'attachment', 'contact.preference', 'contact_preference'];
const SENSITIVE_TERMS = ['health', 'vulnerab', 'medical', 'disability', 'ethnicity', 'religion', 'sexual', 'income', 'benefit', 'date_of_birth'];

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function array(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function strings(value: unknown): string[] {
  return array(value).filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean);
}

function unique(values: Array<string | null | undefined>): string[] {
  return Array.from(new Set(values.filter((value): value is string => typeof value === 'string' && value.trim().length > 0).map((value) => value.trim())));
}

function humanise(value: string): string {
  const words = value.split('.').pop()?.replace(/[_-]+/g, ' ').trim() || value;
  return words.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function firstArray(...values: unknown[]): string[] {
  for (const value of values) {
    const items = strings(value);
    if (items.length) return items;
  }
  return [];
}

function normaliseOptions(value: unknown): Array<{ value: string; label: string; description?: string }> {
  return array(value).map((item) => {
    if (typeof item === 'string') return { value: slug(item), label: humanise(item) };
    const row = object(item);
    const stored = firstText(row.value, row.key, row.id, row.label);
    if (!stored) return null;
    return {
      value: stored,
      label: firstText(row.label, row.name, humanise(stored)),
      description: firstText(row.description) || undefined,
    };
  }).filter((item): item is NonNullable<typeof item> => Boolean(item));
}

function factKey(value: unknown): string {
  const row = object(value);
  return firstText(row.key, row.factKey, row.fact_key, row.semanticKey, row.id, row.name);
}

function sourceLabels(value: unknown): string[] {
  return array(value).map((item) => {
    const row = object(item);
    const title = firstText(row.documentTitle, row.document_title, row.title, row.source);
    const section = firstText(row.section, row.ref);
    return [title, section].filter(Boolean).join(' · ');
  }).filter(Boolean);
}

function includesTerm(key: string, terms: string[]) {
  const candidate = key.toLowerCase();
  return terms.some((term) => candidate.includes(term));
}

function mapCaseTypeToValueType(dataType: string): string {
  const mapping: Record<string, string> = {
    short_text: 'text', long_text: 'textarea', integer: 'number', decimal: 'number', currency: 'money',
    boolean: 'boolean', date: 'date', datetime: 'datetime', single_select: 'enum', multi_select: 'multi_enum',
    location: 'address', evidence_reference: 'attachment', party_reference: 'text', organisation_reference: 'text',
    case_reference: 'text', external_reference: 'text', duration: 'number', computed: 'computed', user: 'staff', team: 'staff',
  };
  return mapping[dataType] ?? 'text';
}

function uiAction(valueType: string, options: Array<{ value: string; label: string; description?: string }>) {
  if (valueType === 'boolean') return { type: 'yes_no', options: options.length ? options : [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }], display: 'cards' as const };
  if (valueType === 'enum') return { type: 'select_one', options, display: options.length > 5 ? 'dropdown' as const : 'cards' as const };
  if (valueType === 'multi_enum') return { type: 'select_many', options, display: options.length > 8 ? 'dropdown' as const : 'cards' as const };
  if (valueType === 'attachment' || valueType === 'evidence') return { type: 'attachment' };
  if (valueType === 'address' || valueType === 'postcode') return { type: 'address' };
  if (valueType === 'textarea' || valueType === 'long_text') return { type: 'textarea' };
  if (valueType === 'consent') return { type: 'confirmation' };
  return { type: 'text' };
}

function stageFor(key: string, supplied?: string): CompiledFact['stage'] {
  if (supplied === 'pre_assurance' || supplied === 'post_assurance' || supplied === 'evidence') return supplied;
  if (includesTerm(key, SAFETY_TERMS)) return 'pre_assurance';
  if (includesTerm(key, EVIDENCE_TERMS)) return 'evidence';
  return 'post_assurance';
}

function priorityFor(key: string, stage: CompiledFact['stage'], supplied?: number): number {
  if (Number.isFinite(supplied)) return Number(supplied);
  if (includesTerm(key, SAFETY_TERMS)) return 10;
  if (stage === 'pre_assurance') return 20;
  if (key.includes('property.') || key.includes('resident.surname')) return 30;
  if (key.includes('scope') || key.includes('extent') || key.includes('location') || key.includes('room')) return 40;
  if (includesTerm(key, SENSITIVE_TERMS)) return 50;
  if (stage === 'evidence') return 70;
  return 60;
}

function decisionKey(value: unknown): string {
  if (typeof value === 'string') return value;
  const row = object(value);
  return firstText(row.decisionId, row.decision_id, row.key, row.id, row.name);
}

function collectCanvasContext(canvas: CanvasData | null | undefined) {
  const connectorOutputs = new Map<string, string>();
  const connectorInputs = new Map<string, string>();
  const permittedTools: Array<Record<string, any>> = [];
  const targetDecisions = new Set<string>();
  const derivedOutputs = new Set<string>();
  let hasHumanReview = false;
  let hasNotification = false;
  let hasCaseWrite = false;

  const collectMapping = (value: unknown, destination: Map<string, string>, capabilityId: string) => {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'string' && item.includes('.')) destination.set(item, capabilityId);
        else {
          const row = object(item);
          const key = firstText(row.semanticKey, row.key, row.factKey, row.target, row.output);
          if (key.includes('.')) destination.set(key, capabilityId);
        }
      }
      return;
    }
    const row = object(value);
    for (const [key, mapped] of Object.entries(row)) {
      const candidates = [key, typeof mapped === 'string' ? mapped : '', firstText(object(mapped).semanticKey, object(mapped).key)];
      for (const candidate of candidates) if (candidate.includes('.')) destination.set(candidate, capabilityId);
    }
  };

  for (const node of canvas?.nodes ?? []) {
    const data = object(node.data);
    if (node.type === 'policyGateNode') {
      strings(data.targetDecisions).forEach((decision) => targetDecisions.add(decision));
      const rawPolicyId = firstText(data.policyId);
      const match = rawPolicyId.match(/^pack::[0-9a-f-]{36}::(.+)$/i);
      if (match) {
        try { targetDecisions.add(decodeURIComponent(match[1])); } catch { targetDecisions.add(match[1]); }
      }
    }
    if (node.type === 'dataSourceNode') {
      const capabilityId = firstText(data.capabilityId, data.capability, data.operation, data.toolKey, data.connectorId, node.id);
      collectMapping(data.outputs ?? data.outputMappings ?? data.canonicalOutputs ?? data.capabilityOutputs, connectorOutputs, capabilityId);
      collectMapping(data.inputs ?? data.inputMappings ?? data.canonicalInputs ?? data.capabilityInputs, connectorInputs, capabilityId);
      permittedTools.push({
        toolKey: firstText(data.toolKey, data.capabilityId, data.capability, data.operation, capabilityId),
        effect: 'read',
        requiredAssurance: firstText(data.requiredAssurance, 'property_match'),
        inputMappings: object(data.inputMappings),
        outputMappings: object(data.outputMappings),
      });
    }
    if (node.type === 'systemUpdateNode') {
      hasCaseWrite ||= firstText(data.connectorId, data.system, data.label).toLowerCase().includes('case');
      const toolKey = firstText(data.toolKey, data.capabilityId, data.capability, data.operation, data.connectorId, node.id);
      permittedTools.push({
        toolKey,
        effect: 'write',
        requiredAssurance: firstText(data.requiredAssurance, 'property_match'),
        inputMappings: object(data.inputMappings),
        outputMappings: object(data.outputMappings),
      });
    }
    if (node.type === 'thinkNode' || node.type === 'deterministicCheckNode') {
      collectMapping(data.outputs ?? data.outputMappings, new Map(Array.from(derivedOutputs).map((key) => [key, 'derived'])), 'derived');
      strings(data.outputFacts).forEach((key) => derivedOutputs.add(key));
    }
    if (node.type === 'conversationEscalationNode' || node.type === 'gatekeeperNode') hasHumanReview = true;
    if (node.type === 'deliveryNode' || node.type === 'conversationHandbackNode') hasNotification = true;
  }

  return { connectorOutputs, connectorInputs, permittedTools, targetDecisions, derivedOutputs, hasHumanReview, hasNotification, hasCaseWrite };
}

function chooseCaseType(context: ExperienceContext, currentContract: Record<string, any>) {
  const requestedKey = firstText(currentContract.caseBehaviour?.caseTypeKey);
  if (requestedKey) {
    const exact = context.caseTypes.find((candidate) => candidate.case_type_key === requestedKey);
    if (exact) return exact;
  }
  if (context.caseTypes.length === 1) return context.caseTypes[0];

  const procedureText = [context.procedure?.procedure_key, context.procedure?.name, context.procedure?.intent, context.procedure?.description].filter(Boolean).join(' ').toLowerCase();
  const procedureTokens = new Set(procedureText.split(/[^a-z0-9]+/).filter((token) => token.length > 3));
  let best: Record<string, any> | null = null;
  let bestScore = 0;
  for (const candidate of context.caseTypes) {
    const candidateTokens = [candidate.case_type_key, candidate.name, candidate.description].filter(Boolean).join(' ').toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length > 3);
    const score = candidateTokens.filter((token) => procedureTokens.has(token)).length;
    if (score > bestScore) { best = candidate; bestScore = score; }
  }
  return best;
}

function existingContract(context: ExperienceContext): Record<string, any> {
  return object(context.activeDraft?.contract ?? context.currentContract?.contract);
}

function existingPresentation(context: ExperienceContext): Record<string, any> {
  return object(context.activeDraft?.presentation);
}

function existingReviews(context: ExperienceContext) {
  return new Map((context.itemReviews ?? []).map((review) => [`${review.item_kind}:${review.item_key}`, review]));
}

function mergeSeed(map: Map<string, FactSeed>, incoming: Partial<FactSeed> & { key: string }) {
  if (!incoming.key) return;
  const current = map.get(incoming.key) ?? {
    key: incoming.key,
    decisionUses: new Set<string>(),
    caseMappings: [],
    provenanceRefs: new Set<string>(),
    confidence: 0.65,
  };
  current.label ||= incoming.label;
  current.suggestedQuestion ||= incoming.suggestedQuestion;
  current.helpText ||= incoming.helpText;
  current.valueType ||= incoming.valueType;
  if ((!current.options || current.options.length === 0) && incoming.options?.length) current.options = incoming.options;
  current.stage ||= incoming.stage;
  current.priority = Math.min(current.priority ?? 999, incoming.priority ?? 999);
  current.required ||= incoming.required;
  if (incoming.residentAskable === false) current.residentAskable = false;
  else if (incoming.residentAskable === true && current.residentAskable !== false) current.residentAskable = true;
  current.sensitive ||= incoming.sensitive;
  current.skippable ||= incoming.skippable;
  current.skipLabel ||= incoming.skipLabel;
  current.requiredWhen ||= incoming.requiredWhen;
  current.offeredWhen ||= incoming.offeredWhen;
  current.validation = { ...(current.validation ?? {}), ...(incoming.validation ?? {}) };
  current.acquisition ||= incoming.acquisition;
  current.capabilityId ||= incoming.capabilityId;
  incoming.decisionUses?.forEach((value) => current.decisionUses.add(value));
  for (const mapping of incoming.caseMappings ?? []) {
    if (!current.caseMappings.some((existing) => existing.caseTypeKey === mapping.caseTypeKey && existing.propertyKey === mapping.propertyKey)) current.caseMappings.push(mapping);
  }
  incoming.provenanceRefs?.forEach((value) => current.provenanceRefs.add(value));
  current.confidence = Math.max(current.confidence, incoming.confidence ?? 0);
  current.rationale ||= incoming.rationale;
  current.staffOnly ||= incoming.staffOnly;
  current.existing ||= incoming.existing;
  map.set(incoming.key, current);
}

function factsFromAnalysis(context: ExperienceContext, map: Map<string, FactSeed>) {
  const blueprint = object(context.policyAnalysis?.run?.blueprint);
  for (const rawFact of array(blueprint.residentFacts)) {
    const fact = object(rawFact);
    const key = factKey(fact);
    if (!key) continue;
    mergeSeed(map, {
      key,
      label: firstText(fact.label, fact.residentLabel),
      suggestedQuestion: firstText(fact.suggestedQuestion, fact.question),
      helpText: firstText(fact.helpText, fact.whyRequired, fact.purpose),
      valueType: firstText(fact.valueType, fact.type),
      options: normaliseOptions(fact.options ?? fact.allowedValues),
      stage: stageFor(key, firstText(fact.stage, fact.journeyStage)),
      required: fact.required !== false,
      residentAskable: fact.residentAskable !== false,
      sensitive: fact.sensitive === true,
      skippable: fact.skippable === true,
      requiredWhen: object(fact.requiredWhen),
      offeredWhen: object(fact.offeredWhen),
      validation: object(fact.validation),
      confidence: Number(fact.confidence ?? 0.78),
      provenanceRefs: new Set(sourceLabels(fact.sourceRefs ?? fact.source_refs)),
      rationale: firstText(fact.whyRequired, fact.purpose, fact.rationale),
      decisionUses: new Set(strings(fact.targetDecisions ?? fact.decisionUses)),
      caseMappings: [],
    });
  }
}

function factsFromControls(context: ExperienceContext, targetDecisions: string[], map: Map<string, FactSeed>, derivedOutputs: Set<string>) {
  const targetSet = new Set(targetDecisions);
  for (const control of context.controls ?? []) {
    const targets = strings(control.target_decisions ?? control.targetDecisions);
    if (targetSet.size && !targets.some((target) => targetSet.has(target) || target === '*')) continue;
    const refs = sourceLabels(control.source_refs ?? control.sourceRefs);
    const rationale = firstText(control.rationale, control.statement);
    for (const key of strings(control.required_facts ?? control.requiredFacts)) {
      mergeSeed(map, {
        key,
        required: true,
        decisionUses: new Set(targets.filter((target) => target !== '*')),
        provenanceRefs: new Set([`Control ${firstText(control.control_key, control.ruleId)}`, ...refs]),
        confidence: control.origin === 'human_authored' ? 1 : 0.95,
        rationale,
        caseMappings: [],
      });
    }
    const result = object(control.result);
    for (const key of Object.keys(result)) if (key.includes('.')) derivedOutputs.add(key);
  }
}

function factsFromModel(context: ExperienceContext, map: Map<string, FactSeed>) {
  const model = object(context.decisionModel?.model);
  for (const candidate of array(model.facts)) {
    const key = typeof candidate === 'string' ? candidate : factKey(candidate);
    if (!key) continue;
    const row = object(candidate);
    mergeSeed(map, {
      key,
      label: firstText(row.label),
      valueType: firstText(row.valueType, row.type),
      options: normaliseOptions(row.options ?? row.allowedValues),
      sensitive: row.sensitive === true,
      residentAskable: row.residentAskable !== false,
      confidence: 0.98,
      provenanceRefs: new Set([`Decision model ${firstText(context.decisionModel?.name, context.decisionModel?.model_name)}`]),
      decisionUses: new Set(strings(row.decisionUses ?? row.targetDecisions)),
      caseMappings: [],
    });
  }
}

function factsFromExisting(context: ExperienceContext, map: Map<string, FactSeed>) {
  const contract = existingContract(context);
  const facts = array(contract.interactionPlan?.facts).length ? array(contract.interactionPlan?.facts) : array(contract.requiredFacts);
  for (const raw of facts) {
    const fact = object(raw) as CompiledFact;
    if (!fact.key) continue;
    mergeSeed(map, {
      key: fact.key,
      label: fact.label,
      suggestedQuestion: fact.label,
      helpText: fact.helpText,
      valueType: fact.valueType,
      options: normaliseOptions(fact.uiAction?.options),
      stage: fact.stage,
      priority: fact.priority,
      required: fact.blocking !== false,
      residentAskable: fact.residentAskable !== false,
      sensitive: fact.sensitive,
      skippable: fact.skippable,
      skipLabel: fact.skipLabel,
      requiredWhen: object(fact.requiredWhen),
      offeredWhen: object(fact.offeredWhen),
      validation: object(fact.validation),
      acquisition: object(fact.acquisition).mode as AcquisitionMode,
      capabilityId: firstText(object(fact.acquisition).capabilityId, fact.connectorSources?.[0]),
      decisionUses: new Set(strings(fact.decisionUses)),
      caseMappings: array(fact.caseMappings).map((mapping) => ({ caseTypeKey: String(mapping.caseTypeKey ?? ''), propertyKey: String(mapping.propertyKey ?? '') })).filter((mapping) => mapping.caseTypeKey && mapping.propertyKey),
      provenanceRefs: new Set(strings(fact.provenanceRefs).length ? strings(fact.provenanceRefs) : ['Previously published Resident Experience']),
      confidence: Number(fact.confidence ?? 1),
      rationale: fact.rationale,
      existing: fact,
    });
  }
}

function factsFromCaseType(caseType: Record<string, any> | null, map: Map<string, FactSeed>) {
  if (!caseType?.publishedVersion) return;
  const caseKey = String(caseType.case_type_key);
  for (const rawProperty of array(caseType.publishedVersion?.schema?.properties)) {
    const property = object(rawProperty);
    const propertyKey = firstText(property.key);
    if (!propertyKey) continue;
    const key = firstText(property.ontologyMapping, property.semanticKey, propertyKey);
    const dataType = firstText(property.dataType, property.type, 'short_text');
    const staffOnly = ['computed', 'user', 'team'].includes(dataType)
      || /investigation|officer|assignment|internal|completion|inspection_outcome/i.test(propertyKey)
      || property.residentAskable === false;
    mergeSeed(map, {
      key,
      label: firstText(property.label, humanise(key)),
      helpText: firstText(property.helpText, property.description),
      valueType: mapCaseTypeToValueType(dataType),
      options: normaliseOptions(property.allowedValues ?? property.options),
      required: property.required === true,
      residentAskable: !staffOnly,
      sensitive: property.sensitive === true || property.classification === 'special_category',
      validation: object(property.validation),
      staffOnly,
      confidence: 1,
      provenanceRefs: new Set([`${caseType.name} case type v${caseType.publishedVersion.version}`]),
      caseMappings: [{ caseTypeKey: caseKey, propertyKey }],
      decisionUses: new Set(),
      rationale: property.required ? 'Required by the published case schema.' : 'Available to the published case schema.',
    });
  }
}

function presentationFromContext(context: ExperienceContext) {
  const existing = existingPresentation(context);
  const procedure = context.procedure ?? {};
  const blueprint = object(context.policyAnalysis?.run?.blueprint);
  const suggested = object(blueprint.suggestedResidentExperience);
  const serviceChannels = firstArray(procedure.supported_channels, context.serviceArea?.channels, ['web']);
  const name = firstText(procedure.name, procedure.procedure_key);
  const intent = firstText(procedure.intent, procedure.description);

  return {
    residentLabel: firstText(existing.residentLabel, procedure.resident_label, suggested.residentLabel, suggested.label, suggested.title, name),
    residentDescription: firstText(existing.residentDescription, procedure.resident_description, suggested.residentDescription, suggested.description, intent),
    discoverable: existing.discoverable ?? procedure.discoverable ?? suggested.discoverable ?? true,
    featured: existing.featured ?? procedure.featured ?? suggested.featured ?? false,
    supportedChannels: unique(firstArray(existing.supportedChannels, procedure.supported_channels, suggested.supportedChannels, serviceChannels).concat('web')),
    sortOrder: Number(existing.sortOrder ?? procedure.sort_order ?? suggested.sortOrder ?? 100),
    intentExamples: unique(firstArray(existing.intentExamples, procedure.intent_examples, suggested.intentExamples, suggested.intents)),
    exclusionExamples: unique(firstArray(existing.exclusionExamples, procedure.exclusion_examples, suggested.exclusionExamples, suggested.exclusions)),
  };
}

function inferAssurance(facts: CompiledFact[], tools: Array<Record<string, any>>, current: Record<string, any>): string {
  if (firstText(current.requiredAssurance)) return current.requiredAssurance;
  const levels = tools.map((tool) => firstText(tool.requiredAssurance));
  if (levels.includes('strong_identity')) return 'strong_identity';
  if (levels.includes('account_step_up')) return 'account_step_up';
  if (levels.includes('property_match') || facts.some((fact) => fact.sensitive && fact.stage !== 'pre_assurance')) return 'property_match';
  return 'anonymous';
}

function completionFromContext(context: ExperienceContext, caseType: Record<string, any> | null, current: Record<string, any>, hasNotification: boolean) {
  const blueprint = object(context.policyAnalysis?.run?.blueprint);
  const suggested = object(object(blueprint.suggestedResidentExperience).completion ?? object(blueprint.suggestedResidentExperience).completionPresentation);
  const existing = object(current.completionPresentation);
  const createsCase = Boolean(caseType) || object(current.caseBehaviour).mode === 'required';
  const serviceName = firstText(context.serviceArea?.name, 'the service team');
  return {
    schemaVersion: 1,
    successTitle: firstText(existing.successTitle, suggested.successTitle, createsCase ? 'Report submitted' : 'Request received'),
    successIntroduction: firstText(existing.successIntroduction, suggested.successIntroduction, createsCase ? `Your report has been recorded and ${serviceName} can now act on it.` : `Your request has been sent to ${serviceName}.`),
    visibleBlocks: array(existing.visibleBlocks).length ? existing.visibleBlocks : createsCase
      ? ['case_reference', 'priority', 'next_action', 'review_status', 'next_update']
      : ['next_action', 'next_update'],
    priorityLabels: object(existing.priorityLabels),
    nextAction: firstText(existing.nextAction, suggested.nextAction, createsCase ? `${serviceName} will review the information and take the appropriate next action.` : `${serviceName} will review your request.`),
    nextUpdateMessage: firstText(existing.nextUpdateMessage, suggested.nextUpdateMessage, hasNotification ? 'You will receive an update using your selected contact method.' : 'The service will contact you when there is an update.'),
    urgentChangeContact: existing.urgentChangeContact ?? suggested.urgentChangeContact,
  };
}

function itemReviewForFact(reviewMap: Map<string, Record<string, any>>, fact: FactSeed) {
  const review = reviewMap.get(`fact:${fact.key}`) ?? reviewMap.get(`acquisition:${fact.key}`);
  return {
    reviewState: (review?.review_state ?? fact.existing?.reviewState ?? (fact.existing ? 'accepted' : 'proposed')) as ReviewState,
    lockScope: review?.lock_scope ?? fact.existing?.lockScope,
  };
}

export function compileResidentExperience(context: ExperienceContext): CompiledResidentExperience {
  const current = existingContract(context);
  const canvas = object(context.procedure?.canvas_data) as CanvasData;
  const canvasContext = collectCanvasContext(canvas);
  const modelDecisions = array(context.decisionModel?.model?.decisions).map(decisionKey).filter(Boolean);
  const targetDecisions = unique([
    ...strings(context.policyContext?.target_decisions),
    ...strings(context.targetDecisions),
    ...Array.from(canvasContext.targetDecisions),
    ...modelDecisions,
  ]);
  const caseType = chooseCaseType(context, current);
  const seeds = new Map<string, FactSeed>();
  const derivedOutputs = new Set(canvasContext.derivedOutputs);

  factsFromExisting(context, seeds);
  factsFromAnalysis(context, seeds);
  factsFromControls(context, targetDecisions, seeds, derivedOutputs);
  factsFromModel(context, seeds);
  factsFromCaseType(caseType, seeds);

  for (const [key, capabilityId] of canvasContext.connectorInputs) {
    mergeSeed(seeds, {
      key,
      required: true,
      capabilityId,
      confidence: 1,
      provenanceRefs: new Set([`Canvas capability ${capabilityId}`]),
      decisionUses: new Set(),
      caseMappings: [],
      rationale: 'Required to call a configured procedure connector.',
    });
  }
  for (const [key, capabilityId] of canvasContext.connectorOutputs) {
    mergeSeed(seeds, {
      key,
      acquisition: includesTerm(key, SENSITIVE_TERMS) || key.includes('address') ? 'confirm' : 'retrieve',
      capabilityId,
      residentAskable: false,
      confidence: 1,
      provenanceRefs: new Set([`Canvas capability ${capabilityId}`]),
      decisionUses: new Set(),
      caseMappings: [],
      rationale: 'Available from a configured connected-system capability.',
    });
  }

  const reviewMap = existingReviews(context);
  const facts: CompiledFact[] = Array.from(seeds.values()).map((seed) => {
    let acquisition: AcquisitionMode = seed.acquisition ?? 'ask';
    if (!seed.acquisition) {
      const connector = canvasContext.connectorOutputs.get(seed.key);
      if (connector) acquisition = seed.sensitive || includesTerm(seed.key, SENSITIVE_TERMS) || seed.key.includes('address') ? 'confirm' : 'retrieve';
      else if (derivedOutputs.has(seed.key)) acquisition = 'derive';
      else if (seed.staffOnly || seed.residentAskable === false) acquisition = 'staff';
      else acquisition = 'ask';
    }
    const capabilityId = seed.capabilityId ?? canvasContext.connectorOutputs.get(seed.key);
    const residentAskable = acquisition === 'ask' || acquisition === 'confirm';
    const valueType = seed.valueType || (seed.options?.length ? 'enum' : 'text');
    const stage = stageFor(seed.key, seed.stage);
    const options = seed.options ?? seed.existing?.uiAction?.options ?? [];
    const review = itemReviewForFact(reviewMap, seed);
    return {
      key: seed.key,
      label: firstText(seed.suggestedQuestion, seed.label, seed.existing?.label, humanise(seed.key)),
      helpText: firstText(seed.helpText, seed.existing?.helpText) || undefined,
      valueType,
      stage,
      priority: priorityFor(seed.key, stage, seed.priority === 999 ? undefined : seed.priority),
      blocking: Boolean(seed.required && residentAskable),
      residentAskable,
      sensitive: seed.sensitive || includesTerm(seed.key, SENSITIVE_TERMS),
      skippable: seed.skippable || (!seed.required && residentAskable),
      skipLabel: seed.skipLabel || (!seed.required && residentAskable ? 'Continue without this' : undefined),
      requiredWhen: Object.keys(seed.requiredWhen ?? {}).length ? seed.requiredWhen : undefined,
      offeredWhen: Object.keys(seed.offeredWhen ?? {}).length ? seed.offeredWhen : undefined,
      validation: Object.keys(seed.validation ?? {}).length ? seed.validation : undefined,
      connectorSources: capabilityId ? [capabilityId] : undefined,
      uiAction: residentAskable ? uiAction(valueType, options) : undefined,
      acquisition: {
        mode: acquisition,
        capabilityId: capabilityId || undefined,
        fallback: acquisition === 'retrieve' || acquisition === 'confirm' ? 'ask' : acquisition === 'human_review' ? 'human_review' : undefined,
      },
      decisionUses: Array.from(seed.decisionUses),
      caseMappings: seed.caseMappings,
      provenanceRefs: Array.from(seed.provenanceRefs),
      confidence: Math.max(0, Math.min(1, seed.confidence || 0.65)),
      reviewState: review.reviewState,
      lockScope: review.lockScope,
      rationale: seed.rationale,
    } as CompiledFact;
  }).filter((fact) => fact.acquisition.mode !== 'not_required')
    .sort((a, b) => a.priority - b.priority || a.key.localeCompare(b.key));

  const presentation = presentationFromContext(context);
  const completionPresentation = completionFromContext(context, caseType, current, canvasContext.hasNotification);
  const caseBehaviour = current.caseBehaviour ?? (caseType ? {
    mode: 'required',
    connectorId: 'autonomy_cases',
    serviceAreaSlug: context.serviceArea?.slug,
    caseTypeKey: caseType.case_type_key,
    linkTranscript: true,
    linkEvidence: true,
    exposeReferenceToCitizen: true,
  } : { mode: canvasContext.hasCaseWrite ? 'optional' : 'none' });

  const contract = {
    ...current,
    schemaVersion: 2,
    procedureKey: context.procedure?.procedure_key,
    requiredAssurance: inferAssurance(facts, canvasContext.permittedTools, current),
    requiredFacts: facts,
    interactionPlan: {
      ...(current.interactionPlan ?? {}),
      facts,
      orderingStrategy: 'priority_then_declared',
      reviewBeforeSubmit: current.interactionPlan?.reviewBeforeSubmit ?? {
        enabled: facts.some((fact) => fact.residentAskable),
        title: 'Review your information',
        introduction: 'Check the details below before you submit.',
        confirmLabel: caseType ? 'Submit report' : 'Submit request',
        editLabel: 'Change answers',
        sections: [
          { title: 'Safety', factKeys: facts.filter((fact) => fact.stage === 'pre_assurance').map((fact) => fact.key) },
          { title: 'Your information', factKeys: facts.filter((fact) => fact.stage === 'post_assurance' && fact.residentAskable).map((fact) => fact.key) },
          { title: 'Evidence and contact', factKeys: facts.filter((fact) => fact.stage === 'evidence' && fact.residentAskable).map((fact) => fact.key) },
        ].filter((section) => section.factKeys.length),
      },
    },
    targetDecisions,
    completionCondition: firstText(current.completionCondition, caseType ? 'case_created' : 'procedure_started'),
    permittedTools: canvasContext.permittedTools.filter((tool) => tool.toolKey),
    starDefinitionId: context.procedure?.star_definition_id,
    starVersion: context.procedure?.canvas_version,
    humanReviewConditions: unique([
      ...strings(current.humanReviewConditions),
      ...context.controls.filter((control) => control.on_violation === 'human_review').map((control) => firstText(control.control_key, control.statement)),
      ...(canvasContext.hasHumanReview ? ['Procedure contains an explicit human-review route'] : []),
    ]),
    caseBehaviour,
    completionPresentation,
  };

  const informationPlan: InformationPlanItem[] = facts.map((fact) => ({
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
    decisionUses: fact.decisionUses,
    caseMappings: fact.caseMappings,
    provenanceRefs: fact.provenanceRefs,
    confidence: fact.confidence,
    reviewState: fact.reviewState,
    lockScope: fact.lockScope,
    rationale: fact.rationale,
  }));

  const errors: ExperienceGap[] = [];
  const warnings: ExperienceGap[] = [];
  for (const gap of context.readiness?.gaps ?? []) (gap.severity === 'blocking' ? errors : warnings).push(gap);
  if (!presentation.residentLabel) errors.push({ key: 'resident_label', severity: 'blocking', label: 'Add a resident-facing service label.' });
  if (targetDecisions.length === 0) errors.push({ key: 'target_decisions', severity: 'blocking', label: 'Confirm at least one target decision for the procedure.' });
  if (facts.length === 0) errors.push({ key: 'facts', severity: 'blocking', label: 'No usable semantic facts were found for this procedure.' });
  for (const fact of facts) {
    if (!fact.key || (fact.residentAskable && !fact.label)) errors.push({ key: `fact:${fact.key || 'unknown'}`, severity: 'blocking', label: 'Every resident question needs a semantic key and label.' });
    if (fact.confidence < Number(context.policyContext?.minimum_confidence ?? 0.8)) warnings.push({ key: `confidence:${fact.key}`, severity: 'warning', label: `${fact.label} needs confidence review.` });
  }
  if (caseBehaviour.mode === 'required' && !caseType) errors.push({ key: 'case_type', severity: 'blocking', label: 'The procedure requires a case but no published case type could be resolved.' });
  if (!canvasContext.hasNotification) warnings.push({ key: 'notification', severity: 'warning', label: 'No resident notification or handback action was found on the Canvas.' });
  if (!context.policyAnalysis) warnings.push({ key: 'analysis', severity: 'warning', label: 'Policy analysis has not run; generated wording is less complete.' });

  const checks = [
    { key: 'policy', label: 'Applicable policy and controls resolved', passed: Boolean(context.policyPack && context.controls.length), detail: context.policyPack ? `${context.policyPack.name} v${context.policyPack.version}` : 'No policy pack resolved' },
    { key: 'decisions', label: 'Target decisions resolved', passed: targetDecisions.length > 0, detail: `${targetDecisions.length} decision${targetDecisions.length === 1 ? '' : 's'}` },
    { key: 'facts', label: 'Semantic facts have an acquisition path', passed: facts.length > 0 && facts.every((fact) => Boolean(fact.acquisition.mode)), detail: `${facts.length} semantic facts` },
    { key: 'case', label: 'Case configuration is compatible', passed: caseBehaviour.mode !== 'required' || Boolean(caseType), detail: caseType ? `${caseType.name} v${caseType.publishedVersion?.version}` : 'No case required or selected' },
    { key: 'completion', label: 'Completion content reflects procedure behaviour', passed: Boolean(completionPresentation.successTitle && completionPresentation.nextAction), detail: completionPresentation.successTitle },
    { key: 'blocking', label: 'No blocking readiness errors', passed: errors.length === 0, detail: errors.length ? `${errors.length} issue${errors.length === 1 ? '' : 's'} to resolve` : 'Ready to publish' },
  ];
  const score = Math.max(0, Math.round((checks.filter((check) => check.passed).length / checks.length) * 100 - Math.min(warnings.length * 2, 10)));

  const tests: GeneratedScenario[] = [
    {
      key: 'standard', name: 'Standard route', description: 'Resident supplies the minimum information required for the normal procedure route.',
      expectedFacts: facts.filter((fact) => fact.residentAskable && fact.blocking).map((fact) => fact.key),
      expectedDecisions: targetDecisions, expectedRoute: caseType ? 'Create case and confirm next action' : 'Start procedure and confirm next action', status: errors.length ? 'needs_review' : 'ready',
    },
  ];
  const emergencyFacts = facts.filter((fact) => includesTerm(fact.key, SAFETY_TERMS)).map((fact) => fact.key);
  if (emergencyFacts.length) tests.push({ key: 'emergency', name: 'Immediate safety route', description: 'A safety answer triggers early routing before normal administrative questions.', expectedFacts: emergencyFacts, expectedDecisions: targetDecisions.filter((decision) => /emergency|urgent|risk|route/i.test(decision)), expectedRoute: 'Emergency or urgent route', status: 'ready' });
  const vulnerabilityFacts = facts.filter((fact) => includesTerm(fact.key, SENSITIVE_TERMS)).map((fact) => fact.key);
  if (vulnerabilityFacts.length) tests.push({ key: 'vulnerability', name: 'Vulnerability route', description: 'Resident or system vulnerability context changes the policy route or review requirement.', expectedFacts: vulnerabilityFacts, expectedDecisions: targetDecisions.filter((decision) => /vulnerab|risk|priority|route/i.test(decision)), expectedRoute: 'Adjusted priority or human review', status: 'ready' });
  const retrievedFacts = facts.filter((fact) => fact.acquisition.mode === 'retrieve' || fact.acquisition.mode === 'confirm').map((fact) => fact.key);
  if (retrievedFacts.length) tests.push({ key: 'connector_failure', name: 'Connected system unavailable', description: 'Configured retrieval fails and the contract uses its resident or human fallback.', expectedFacts: retrievedFacts, expectedDecisions: [], expectedRoute: 'Fallback ask or human review', status: facts.every((fact) => !retrievedFacts.includes(fact.key) || Boolean(fact.acquisition.fallback)) ? 'ready' : 'needs_review' });

  const itemReviews = facts.map((fact) => ({
    item_kind: 'fact', item_key: fact.key, proposal: fact,
    review_state: fact.reviewState, lock_scope: fact.lockScope ?? null,
    overrides: {}, rationale: fact.rationale ?? null,
  }));

  return {
    presentation,
    contract,
    informationPlan,
    provenance: {
      policyPack: context.policyPack ? { id: context.policyPack.id, name: context.policyPack.name, version: context.policyPack.version } : null,
      decisionModel: context.decisionModel ? { id: context.decisionModel.id, name: context.decisionModel.name, version: context.decisionModel.version, hash: context.decisionModel.model_hash } : null,
      analysisRun: context.policyAnalysis?.run ? { id: context.policyAnalysis.run.id, promptVersion: context.policyAnalysis.run.prompt_version, model: context.policyAnalysis.run.model } : null,
      procedure: { id: context.procedure?.id, key: context.procedure?.procedure_key, canvasVersion: context.procedure?.canvas_version },
      caseType: caseType ? { id: caseType.id, key: caseType.case_type_key, version: caseType.publishedVersion?.version, hash: caseType.publishedVersion?.schema_hash } : null,
      generatedAt: new Date().toISOString(),
    },
    readinessReport: { score, errors, warnings, checks },
    changeSummary: {
      basis: context.currentContract ? `Published contract v${context.currentContract.version}` : 'No published contract',
      generatedFacts: facts.filter((fact) => fact.reviewState === 'proposed').length,
      preservedFacts: facts.filter((fact) => fact.reviewState !== 'proposed').length,
      policyChanged: Boolean(context.currentContract && context.policyPack),
    },
    itemReviews,
    tests,
    summary: {
      questions: facts.filter((fact) => fact.acquisition.mode === 'ask').length,
      retrieved: facts.filter((fact) => fact.acquisition.mode === 'retrieve').length,
      confirmed: facts.filter((fact) => fact.acquisition.mode === 'confirm').length,
      derived: facts.filter((fact) => fact.acquisition.mode === 'derive').length,
      staff: facts.filter((fact) => fact.acquisition.mode === 'staff').length,
      humanReview: facts.filter((fact) => fact.acquisition.mode === 'human_review').length,
      setupGaps: errors.length + warnings.length,
    },
  };
}
