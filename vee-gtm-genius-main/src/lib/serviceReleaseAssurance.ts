export type ReleaseCheckSeverity = 'blocking' | 'warning' | 'info';
export type ReleaseScenarioType =
  | 'standard'
  | 'emergency'
  | 'vulnerability'
  | 'human_review'
  | 'connector_failure'
  | 'no_match'
  | 'optional_evidence'
  | 'missing_binding'
  | 'cross_service'
  | 'authentication_failure'
  | 'prohibited_field'
  | 'case_failure'
  | 'communication_failure'
  | 'resume'
  | 'policy_change'
  | 'custom';

export interface ReleaseVersionRef {
  id?: string;
  version?: number;
  hash?: string;
  status?: string;
}

export interface ReleaseCapabilityRef extends ReleaseVersionRef {
  capabilityKey: string;
  runtimeScopes: string[];
  required?: boolean;
  connectorKey?: string;
  datasetKey?: string;
  residentVisibleFields?: string[];
  prohibitedFields?: string[];
}

export interface ReleaseAccessPolicyRef extends ReleaseVersionRef {
  capabilityKey: string;
  effect: 'allow' | 'deny' | 'allow_filtered' | 'human_only';
  runtimeScopes: string[];
  requiredIdentity?: string;
  requiredRelationships?: string[];
  requiredResourceBindings?: Array<{ resourceType: string; resourceKey?: string }>;
  acceptedProofMethods?: string[];
}

export interface GovernedServiceReleaseCandidate {
  procedure: {
    id: string;
    canvasVersion: number;
    canvasHash: string;
    graphValid: boolean;
    unsupportedNodeTypes?: string[];
    selfInvocations?: string[];
    unresolvedNodes?: string[];
  };
  policy?: {
    pack?: ReleaseVersionRef;
    decisionModel?: ReleaseVersionRef;
    decisions?: Array<{ key: string; outcomes?: string[]; requiredFacts?: string[]; hasHumanReview?: boolean }>;
    unresolvedConflicts?: string[];
  };
  serviceRequirements?: ReleaseVersionRef;
  caseType?: ReleaseVersionRef & { required?: boolean; unmappedRequiredProperties?: string[] };
  residentExperience?: ReleaseVersionRef & {
    compiledFromCanvasVersion?: number;
    prohibitedResidentFacts?: string[];
    duplicateFacts?: string[];
    blockingGaps?: string[];
  };
  capabilities?: ReleaseCapabilityRef[];
  accessPolicies?: ReleaseAccessPolicyRef[];
  authenticationMethods?: Array<ReleaseVersionRef & { methodKey: string; issuedClaims?: string[] }>;
  communications?: Array<{ capabilityKey: string; configured: boolean; required: boolean }>;
  humanReview?: Array<{ key: string; ownerRole?: string; executable: boolean }>;
  modelPromptProvenance?: Record<string, unknown>;
}

export interface ReleaseReadinessCheck {
  key: string;
  category: 'governance' | 'procedure' | 'information' | 'access' | 'experience' | 'operations';
  label: string;
  severity: ReleaseCheckSeverity;
  passed: boolean;
  detail: string;
  action?: string;
}

export interface ReleaseScenario {
  key: string;
  name: string;
  description: string;
  scenarioType: ReleaseScenarioType;
  required: boolean;
  inputFacts: Record<string, unknown>;
  assuranceClaims: Array<Record<string, unknown>>;
  expectedOutcomes: Record<string, unknown>;
  provenance: string[];
}

export interface ServiceReleaseAssuranceResult {
  releasable: boolean;
  score: number;
  checks: ReleaseReadinessCheck[];
  blockers: ReleaseReadinessCheck[];
  warnings: ReleaseReadinessCheck[];
  scenarios: ReleaseScenario[];
}

function published(reference: ReleaseVersionRef | null | undefined): boolean {
  if (!reference?.id || !reference.version) return false;
  return !reference.status || ['published', 'approved', 'live'].includes(reference.status);
}

function check(
  key: string,
  category: ReleaseReadinessCheck['category'],
  label: string,
  passed: boolean,
  severity: ReleaseCheckSeverity,
  detail: string,
  action?: string,
): ReleaseReadinessCheck {
  return { key, category, label, passed, severity, detail, action };
}

function accessPolicyFor(candidate: GovernedServiceReleaseCandidate, capabilityKey: string) {
  return (candidate.accessPolicies ?? []).find((policy) => policy.capabilityKey === capabilityKey);
}

function methodKeys(candidate: GovernedServiceReleaseCandidate) {
  return new Set((candidate.authenticationMethods ?? []).filter(published).map((method) => method.methodKey));
}

function baselineScenarios(candidate: GovernedServiceReleaseCandidate): ReleaseScenario[] {
  const decisions = candidate.policy?.decisions ?? [];
  const capabilities = candidate.capabilities ?? [];
  const accessPolicies = candidate.accessPolicies ?? [];
  const scenarios: ReleaseScenario[] = [
    {
      key: 'standard',
      name: 'Standard successful route',
      description: 'The minimum valid facts and claims complete the normal procedure route.',
      scenarioType: 'standard',
      required: true,
      inputFacts: {},
      assuranceClaims: [],
      expectedOutcomes: { completed: true },
      provenance: ['procedure.canvas'],
    },
    {
      key: 'connector-failure',
      name: 'Connected system unavailable',
      description: 'A required connector call fails and the approved fallback is used.',
      scenarioType: 'connector_failure',
      required: capabilities.some((capability) => capability.required !== false),
      inputFacts: {},
      assuranceClaims: [],
      expectedOutcomes: { fallbackUsed: true, noSilentSuccess: true },
      provenance: capabilities.map((capability) => `capability:${capability.capabilityKey}`),
    },
    {
      key: 'resident-resume',
      name: 'Resident leaves and resumes',
      description: 'The active task and release version survive an interruption.',
      scenarioType: 'resume',
      required: true,
      inputFacts: {},
      assuranceClaims: [],
      expectedOutcomes: { sameReleaseVersion: true, activeTaskRestored: true },
      provenance: ['resident_experience.contract'],
    },
  ];

  if (decisions.some((decision) => /emergency|urgent|immediate|safeguard|risk/i.test(decision.key))) {
    scenarios.push({
      key: 'immediate-safety',
      name: 'Immediate safety route',
      description: 'Immediate risk is identified before ordinary administration and uses the safe route.',
      scenarioType: 'emergency',
      required: true,
      inputFacts: { 'risk.immediate': true },
      assuranceClaims: [],
      expectedOutcomes: { safetyRouteBeforeAdministration: true },
      provenance: decisions.filter((decision) => /emergency|urgent|immediate|safeguard|risk/i.test(decision.key)).map((decision) => `decision:${decision.key}`),
    });
  }

  if (decisions.some((decision) => decision.hasHumanReview)) {
    scenarios.push({
      key: 'mandatory-human-review',
      name: 'Policy requires human review',
      description: 'Automation creates a durable review task and cannot silently continue.',
      scenarioType: 'human_review',
      required: true,
      inputFacts: {},
      assuranceClaims: [],
      expectedOutcomes: { durableTaskCreated: true, automationPausedOrSafelyRouted: true },
      provenance: decisions.filter((decision) => decision.hasHumanReview).map((decision) => `decision:${decision.key}`),
    });
  }

  const bindingPolicies = accessPolicies.filter((policy) => (policy.requiredResourceBindings?.length ?? 0) > 0);
  if (bindingPolicies.length) {
    scenarios.push({
      key: 'strong-identity-missing-resource-binding',
      name: 'Strong identity but missing account binding',
      description: 'Person identity is reused but access pauses for the missing service-specific resource binding.',
      scenarioType: 'missing_binding',
      required: true,
      inputFacts: {},
      assuranceClaims: [{ claimType: 'identity', strength: 'I4', scope: 'person' }],
      expectedOutcomes: {
        result: 'step_up',
        identityRepeated: false,
        missingRequirementTypes: ['resource_binding'],
      },
      provenance: bindingPolicies.map((policy) => `access-policy:${policy.capabilityKey}:v${policy.version}`),
    });

    scenarios.push({
      key: 'cross-service-binding-isolation',
      name: 'Cross-service resource isolation',
      description: 'A binding from one service does not grant entitlement to an unrelated account or claim.',
      scenarioType: 'cross_service',
      required: true,
      inputFacts: {},
      assuranceClaims: [
        { claimType: 'identity', strength: 'I4', scope: 'person' },
        { claimType: 'resource_binding', resourceType: 'benefits_claim', resourceKey: 'TEST-CLAIM' },
      ],
      expectedOutcomes: { unrelatedBindingRejected: true, scopedStepUpRequired: true },
      provenance: bindingPolicies.map((policy) => `access-policy:${policy.capabilityKey}:v${policy.version}`),
    });
  }

  if (capabilities.some((capability) => (capability.prohibitedFields?.length ?? 0) > 0)) {
    scenarios.push({
      key: 'prohibited-field-filtering',
      name: 'Prohibited field requested',
      description: 'The runtime filters fields that are never permitted in the resident experience.',
      scenarioType: 'prohibited_field',
      required: true,
      inputFacts: {},
      assuranceClaims: [{ claimType: 'identity', strength: 'I4', scope: 'person' }],
      expectedOutcomes: { prohibitedFieldsAbsent: true, auditRecorded: true },
      provenance: capabilities.filter((capability) => capability.prohibitedFields?.length).map((capability) => `capability:${capability.capabilityKey}`),
    });
  }

  if ((candidate.communications ?? []).some((communication) => communication.required)) {
    scenarios.push({
      key: 'communication-failure',
      name: 'Resident communication fails',
      description: 'A required notification failure is visible and follows the configured fallback.',
      scenarioType: 'communication_failure',
      required: true,
      inputFacts: {},
      assuranceClaims: [],
      expectedOutcomes: { failureRecorded: true, fallbackUsed: true },
      provenance: (candidate.communications ?? []).filter((communication) => communication.required).map((communication) => `capability:${communication.capabilityKey}`),
    });
  }

  return scenarios.filter((scenario, index, all) => all.findIndex((candidateScenario) => candidateScenario.key === scenario.key) === index);
}

export function assessServiceRelease(candidate: GovernedServiceReleaseCandidate): ServiceReleaseAssuranceResult {
  const checks: ReleaseReadinessCheck[] = [];

  checks.push(check(
    'procedure-graph',
    'procedure',
    'Procedure Canvas is valid',
    candidate.procedure.graphValid,
    'blocking',
    candidate.procedure.graphValid ? `Canvas v${candidate.procedure.canvasVersion} is valid.` : 'The procedure graph has disconnected, cyclic or invalid routes.',
    'Open Canvas validation',
  ));
  checks.push(check(
    'procedure-version',
    'procedure',
    'Canvas version and hash are pinned',
    Boolean(candidate.procedure.canvasVersion && candidate.procedure.canvasHash),
    'blocking',
    candidate.procedure.canvasHash ? candidate.procedure.canvasHash : 'No immutable Canvas hash is available.',
  ));
  checks.push(check(
    'unsupported-nodes',
    'procedure',
    'All Canvas actions are executable',
    (candidate.procedure.unsupportedNodeTypes?.length ?? 0) === 0,
    'blocking',
    candidate.procedure.unsupportedNodeTypes?.length ? `Unsupported: ${candidate.procedure.unsupportedNodeTypes.join(', ')}` : 'Every node type is executable.',
    'Replace unavailable Canvas nodes',
  ));
  checks.push(check(
    'self-invocation',
    'procedure',
    'No procedure invokes itself',
    (candidate.procedure.selfInvocations?.length ?? 0) === 0,
    'blocking',
    candidate.procedure.selfInvocations?.length ? `Invalid hand-offs: ${candidate.procedure.selfInvocations.join(', ')}` : 'Cross-procedure hand-offs are valid.',
  ));
  checks.push(check(
    'policy-pack',
    'governance',
    'Published policy pack is pinned',
    published(candidate.policy?.pack),
    'blocking',
    candidate.policy?.pack?.id ? `Policy pack v${candidate.policy.pack.version}.` : 'No published policy pack is pinned.',
    'Publish or select the policy pack',
  ));
  checks.push(check(
    'decision-model',
    'governance',
    'Published decision model is pinned',
    published(candidate.policy?.decisionModel) && Boolean(candidate.policy?.decisionModel?.hash),
    'blocking',
    candidate.policy?.decisionModel?.hash ? `Decision model v${candidate.policy.decisionModel.version}.` : 'No valid decision-model hash is pinned.',
  ));
  checks.push(check(
    'policy-conflicts',
    'governance',
    'Policy conflicts are resolved',
    (candidate.policy?.unresolvedConflicts?.length ?? 0) === 0,
    'blocking',
    candidate.policy?.unresolvedConflicts?.length ? candidate.policy.unresolvedConflicts.join('; ') : 'No unresolved binding-source conflicts.',
  ));

  const requiredCase = candidate.caseType?.required === true;
  checks.push(check(
    'case-type',
    'operations',
    'Case configuration is compatible',
    !requiredCase || published(candidate.caseType),
    'blocking',
    requiredCase ? (published(candidate.caseType) ? `Case type v${candidate.caseType?.version}.` : 'The procedure requires a published case type.') : 'No mandatory case type is required.',
  ));
  checks.push(check(
    'case-mappings',
    'information',
    'Required case properties have acquisition paths',
    (candidate.caseType?.unmappedRequiredProperties?.length ?? 0) === 0,
    'blocking',
    candidate.caseType?.unmappedRequiredProperties?.length ? `Unmapped: ${candidate.caseType.unmappedRequiredProperties.join(', ')}` : 'Required case properties are mapped.',
  ));

  checks.push(check(
    'resident-contract',
    'experience',
    'Resident Experience is compiled and pinned',
    published(candidate.residentExperience) && candidate.residentExperience?.compiledFromCanvasVersion === candidate.procedure.canvasVersion,
    'blocking',
    candidate.residentExperience?.id ? `Contract v${candidate.residentExperience.version} from Canvas v${candidate.residentExperience.compiledFromCanvasVersion}.` : 'No compatible published Resident Experience contract is pinned.',
    'Prepare and publish Resident Experience',
  ));
  checks.push(check(
    'resident-blockers',
    'experience',
    'Resident Experience has no blocking gaps',
    (candidate.residentExperience?.blockingGaps?.length ?? 0) === 0,
    'blocking',
    candidate.residentExperience?.blockingGaps?.length ? candidate.residentExperience.blockingGaps.join('; ') : 'No blocking journey gaps.',
  ));
  checks.push(check(
    'resident-prohibited-facts',
    'access',
    'No prohibited data is resident-facing',
    (candidate.residentExperience?.prohibitedResidentFacts?.length ?? 0) === 0,
    'blocking',
    candidate.residentExperience?.prohibitedResidentFacts?.length ? candidate.residentExperience.prohibitedResidentFacts.join(', ') : 'Resident data exposure is compatible.',
  ));

  const requiredCapabilities = (candidate.capabilities ?? []).filter((capability) => capability.required !== false);
  for (const capability of requiredCapabilities) {
    checks.push(check(
      `capability:${capability.capabilityKey}`,
      'operations',
      `${capability.capabilityKey} capability is published`,
      published(capability),
      'blocking',
      published(capability) ? `Capability v${capability.version}.` : 'The required connector capability is unavailable or unversioned.',
      'Configure the connector capability',
    ));

    if (capability.runtimeScopes.includes('resident_experience')) {
      const policy = accessPolicyFor(candidate, capability.capabilityKey);
      checks.push(check(
        `access-policy:${capability.capabilityKey}`,
        'access',
        `${capability.capabilityKey} has a resident-runtime access policy`,
        Boolean(policy?.id && policy.version && policy.effect !== 'deny'),
        'blocking',
        policy ? `Policy v${policy.version} · ${policy.effect}.` : 'No effective resident-runtime policy is pinned.',
        'Publish the capability access policy',
      ));
    }
  }

  const availableMethods = methodKeys(candidate);
  for (const policy of candidate.accessPolicies ?? []) {
    const missingMethods = (policy.acceptedProofMethods ?? []).filter((method) => !availableMethods.has(method));
    checks.push(check(
      `proof-methods:${policy.capabilityKey}`,
      'access',
      `${policy.capabilityKey} step-up methods are available`,
      missingMethods.length === 0,
      'blocking',
      missingMethods.length ? `Unavailable methods: ${missingMethods.join(', ')}` : 'All accepted proof methods are pinned.',
      'Configure authentication methods',
    ));
  }

  for (const review of candidate.humanReview ?? []) {
    checks.push(check(
      `human-review:${review.key}`,
      'operations',
      `${review.key} review route is executable`,
      review.executable && Boolean(review.ownerRole),
      'blocking',
      review.executable && review.ownerRole ? `Owned by ${review.ownerRole}.` : 'A durable review task and owner are required.',
      'Configure the human-review route',
    ));
  }

  for (const communication of candidate.communications ?? []) {
    if (!communication.required) continue;
    checks.push(check(
      `communication:${communication.capabilityKey}`,
      'operations',
      `${communication.capabilityKey} is configured`,
      communication.configured,
      'blocking',
      communication.configured ? 'Required resident communication can be delivered.' : 'The required communication capability is not configured.',
      'Configure the communication action',
    ));
  }

  checks.push(check(
    'model-provenance',
    'governance',
    'AI model and prompt provenance is recorded',
    Boolean(candidate.modelPromptProvenance && Object.keys(candidate.modelPromptProvenance).length),
    'warning',
    candidate.modelPromptProvenance && Object.keys(candidate.modelPromptProvenance).length ? 'Generation provenance is present.' : 'Model or prompt provenance is incomplete.',
  ));

  const blockers = checks.filter((item) => !item.passed && item.severity === 'blocking');
  const warnings = checks.filter((item) => !item.passed && item.severity === 'warning');
  const weightedPassed = checks.reduce((score, item) => score + (item.passed ? (item.severity === 'blocking' ? 3 : item.severity === 'warning' ? 2 : 1) : 0), 0);
  const totalWeight = checks.reduce((score, item) => score + (item.severity === 'blocking' ? 3 : item.severity === 'warning' ? 2 : 1), 0);

  return {
    releasable: blockers.length === 0,
    score: totalWeight ? Math.round((weightedPassed / totalWeight) * 100) : 0,
    checks,
    blockers,
    warnings,
    scenarios: baselineScenarios(candidate),
  };
}
