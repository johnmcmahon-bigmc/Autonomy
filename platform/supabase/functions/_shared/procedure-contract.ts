export interface RuntimeCaseBehaviour {
  /** Whether the service should remain stateless, may create a case, or must create one. */
  mode: 'none' | 'optional' | 'required';
  /** First-party or external connector ID. Defaults to autonomy_cases. */
  connectorId?: string;
  /** Stable service-area slug and case-type key, resolved by the procedure at runtime. */
  serviceAreaSlug?: string;
  caseTypeKey?: string;
  /** Optional expression evaluated by the procedure before its case write node. */
  createWhen?: string;
  /** Expression used by the write node to produce an idempotency key. */
  idempotencyKey?: string;
  linkTranscript?: boolean;
  linkEvidence?: boolean;
  exposeReferenceToCitizen?: boolean;
  existingCaseLookup?: {
    enabled: boolean;
    matchBy?: Array<'reference' | 'party' | 'location' | 'recent_open_case'>;
    onMultiple?: 'clarify' | 'human_review';
  };
}

export type ContractActionType =
  | 'text'
  | 'textarea'
  | 'select_one'
  | 'select_many'
  | 'yes_no'
  | 'attachment'
  | 'address'
  | 'date'
  | 'datetime'
  | 'number'
  | 'currency'
  | 'email'
  | 'telephone'
  | 'postcode'
  | 'grouped_form'
  | 'appointment'
  | 'confirmation';

export interface ContractOption {
  value: string;
  label: string;
  description?: string;
  followUpHint?: string;
}

export type ConditionExpression =
  | { all: ConditionExpression[] }
  | { any: ConditionExpression[] }
  | { not: ConditionExpression }
  | {
      fact: string;
      operator: 'equals' | 'not_equals' | 'in' | 'not_in' | 'exists' | 'not_exists' | 'contains';
      value?: unknown;
    };

export type FactAcquisitionMode = 'ask' | 'retrieve' | 'confirm' | 'derive' | 'staff' | 'human_review' | 'not_required';
export type RuntimeEchoPolicy = 'full' | 'summary' | 'redacted' | 'hidden';

export interface RuntimeFactAcquisition {
  mode: FactAcquisitionMode;
  capabilityId?: string;
  fallback?: 'ask' | 'human_review' | 'continue_without';
  freshnessSeconds?: number;
}

export type ResidentResponseFormat =
  | 'conversation'
  | 'smart_choices'
  | 'structured_form'
  | 'verification'
  | 'evidence_upload'
  | 'date_time'
  | 'contact_details'
  | 'confirmation';

export interface RuntimeJourneyAIInterpretation {
  enabled: boolean;
  purpose?: 'semantic_resolution' | 'normalisation' | 'evidence_analysis';
  minimumConfidence?: number;
  clarification?: 'ask' | 'confirm' | 'human_review';
}

export interface RuntimeContractFact {
  key: string;
  label: string;
  helpText?: string;
  valueType: string;
  uiAction?: {
    type: ContractActionType;
    options?: ContractOption[];
    allowOther?: boolean;
    display?: 'buttons' | 'cards' | 'dropdown';
  };
  stage?: 'pre_assurance' | 'post_assurance' | 'evidence';
  priority?: number;
  requiredWhen?: ConditionExpression | Record<string, unknown>;
  offeredWhen?: ConditionExpression | Record<string, unknown>;
  sensitive?: boolean;
  residentAskable?: boolean;
  connectorSources?: string[];
  blocking?: boolean;
  skippable?: boolean;
  skipLabel?: string;
  validation?: {
    minLength?: number;
    maxLength?: number;
    minItems?: number;
    maxItems?: number;
    minimum?: number;
    maximum?: number;
    earliestDate?: string;
    latestDate?: string;
    pattern?: string;
    acceptedMimeTypes?: string[];
    maximumFileSizeMb?: number;
  };
  /** Authoring provenance retained in the immutable contract. Runtime v1/v2 remains compatible. */
  acquisition?: RuntimeFactAcquisition;
  decisionUses?: string[];
  caseMappings?: Array<{ caseTypeKey: string; propertyKey: string }>;
  provenanceRefs?: string[];
  confidence?: number;
  reviewState?: 'proposed' | 'accepted' | 'edited' | 'locked' | 'rejected' | 'superseded' | 'conflicted' | 'invalid';
  lockScope?: 'wording' | 'ordering' | 'acquisition' | 'full';
  rationale?: string;
  purpose?: string;
  groupKey?: string;
  echoPolicy?: RuntimeEchoPolicy;
  displayLabel?: string;
  residentCanKnow?: boolean;
  editable?: boolean;
  satisfiedByAssurance?: string;
  canonicalAliases?: string[];
  componentVersion?: number;
  responseFormat?: ResidentResponseFormat;
  componentKey?: string;
  aiInterpretation?: RuntimeJourneyAIInterpretation;
}

export interface RuntimeInteractionGroup {
  key: string;
  title: string;
  introduction?: string;
  stage: 'pre_assurance' | 'post_assurance' | 'evidence';
  priority?: number;
  factKeys: string[];
  component: 'grouped_form';
  echoPolicy?: RuntimeEchoPolicy;
  offeredWhen?: ConditionExpression | Record<string, unknown>;
}

export interface ReviewBeforeSubmitConfig {
  enabled: boolean;
  title?: string;
  introduction?: string;
  confirmLabel?: string;
  editLabel?: string;
  sections?: Array<{ title: string; factKeys: string[] }>;
}

export interface CompletionPresentationConfig {
  schemaVersion?: number;
  successTitle?: string;
  successIntroduction?: string;
  visibleBlocks?: Array<'case_reference' | 'priority' | 'next_action' | 'appointment' | 'review_status' | 'next_update' | 'timeline' | 'documents'>;
  priorityLabels?: Record<string, string>;
  nextAction?: string;
  nextUpdateMessage?: string;
  urgentChangeContact?: { label: string; value: string };
}

export interface RuntimeProcedureContract {
  schemaVersion: 1 | 2 | 3;
  procedureKey: string;
  requiredAssurance: 'anonymous' | 'property_match' | 'account_step_up' | 'strong_identity';
  requiredFacts: RuntimeContractFact[];
  interactionPlan?: {
    facts: RuntimeContractFact[];
    groups?: RuntimeInteractionGroup[];
    reviewBeforeSubmit?: ReviewBeforeSubmitConfig;
    orderingStrategy?: 'declared' | 'priority_then_declared';
  };
  targetDecisions: string[];
  completionCondition: string;
  permittedTools: Array<{
    toolKey: string;
    effect: 'read' | 'write' | 'external_transaction';
    requiredAssurance: string;
    inputMappings: Record<string, string>;
    outputMappings?: Record<string, string>;
  }>;
  starDefinitionId: string;
  starVersion?: number;
  humanReviewConditions?: string[];
  caseBehaviour?: RuntimeCaseBehaviour;
  completionPresentation?: CompletionPresentationConfig;
  /** Version pins and evidence retained for explanation and release assurance. */
  _authoring?: Record<string, unknown>;
}

/**
 * Normalise v1, v2 and v3 contracts into the same runtime shape. Existing
 * contracts remain operational while newer contracts carry explicit acquisition,
 * grouping and provenance metadata.
 */
export function contractFacts(contract: RuntimeProcedureContract): RuntimeContractFact[] {
  return contract.interactionPlan?.facts?.length ? contract.interactionPlan.facts : contract.requiredFacts ?? [];
}

export function interactionGroups(contract: RuntimeProcedureContract): RuntimeInteractionGroup[] {
  return contract.interactionPlan?.groups ?? [];
}

export function reviewConfig(contract: RuntimeProcedureContract): ReviewBeforeSubmitConfig {
  return contract.interactionPlan?.reviewBeforeSubmit ?? { enabled: false };
}

export interface ProcedureRuntimeKey {
  procedureKey: string;
  previewReleaseId: string | null;
}

/**
 * Preview journeys carry their immutable release pin inside the runtime key so
 * every request in a multi-turn conversation resolves the exact same contract.
 * Live procedure keys remain unchanged for backwards compatibility.
 */
export function parseProcedureRuntimeKey(value: string): ProcedureRuntimeKey {
  const match = /^preview:([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}):(.+)$/i.exec(value);
  if (!match) return { procedureKey: value, previewReleaseId: null };
  return { procedureKey: match[2], previewReleaseId: match[1] };
}

function asObject(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, any>
    : {};
}

export async function loadPublishedProcedureContract(
  admin: any,
  serviceAreaId: string,
  runtimeProcedureKey: string,
): Promise<{ procedureId: string; contractId?: string; contractVersion?: number; contract: RuntimeProcedureContract } | null> {
  const runtimeKey = parseProcedureRuntimeKey(runtimeProcedureKey);
  const { data: procedure, error: procedureError } = await admin
    .from('service_area_procedures')
    .select('id, procedure_key, status')
    .eq('service_area_id', serviceAreaId)
    .eq('procedure_key', runtimeKey.procedureKey)
    .maybeSingle();
  if (procedureError) throw procedureError;
  if (!procedure) return null;

  if (runtimeKey.previewReleaseId) {
    const { data: release, error: releaseError } = await admin
      .from('autonomy_service_releases')
      .select('id, service_area_id, status, manifest')
      .eq('id', runtimeKey.previewReleaseId)
      .eq('service_area_id', serviceAreaId)
      .in('status', ['preview', 'published'])
      .maybeSingle();
    if (releaseError) throw releaseError;
    if (!release) return null;

    const procedures = Array.isArray(release.manifest?.procedures) ? release.manifest.procedures : [];
    const pinnedProcedure = procedures
      .map((value: unknown) => asObject(value))
      .find((value: Record<string, any>) =>
        String(value.serviceProcedureId ?? '') === String(procedure.id)
        && String(value.procedureKey ?? '') === runtimeKey.procedureKey,
      );
    if (!pinnedProcedure) return null;

    const pinnedContract = asObject(pinnedProcedure.publishedResidentContract);
    const contractId = String(pinnedContract.id ?? '').trim();
    if (!contractId) return null;

    // Do not require status=published here. A later authoring publish may retire
    // this contract, but an immutable Preview must keep running the version it
    // pinned when the release was created.
    const { data: row, error } = await admin
      .from('procedure_invocation_contracts')
      .select('id, version, contract')
      .eq('id', contractId)
      .eq('service_area_procedure_id', procedure.id)
      .maybeSingle();
    if (error) throw error;
    if (!row?.contract) return null;

    return {
      procedureId: procedure.id,
      contractId: row.id,
      contractVersion: row.version,
      contract: row.contract as RuntimeProcedureContract,
    };
  }

  // Live resident journeys retain the existing safety boundary: only live
  // Procedures with a currently published invocation contract are runnable.
  if (procedure.status !== 'live') return null;

  const { data: row, error } = await admin
    .from('procedure_invocation_contracts')
    .select('id, version, contract')
    .eq('service_area_procedure_id', procedure.id)
    .eq('status', 'published')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!row?.contract) return null;

  return {
    procedureId: procedure.id,
    contractId: row.id,
    contractVersion: row.version,
    contract: row.contract as RuntimeProcedureContract,
  };
}
