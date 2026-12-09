export type RuntimeScope = 'resident_experience' | 'procedure' | 'staff' | 'background' | 'reporting';
export type CapabilityAccessEffect = 'allow' | 'deny' | 'allow_filtered' | 'human_only';
export type CapabilityAccessResult = 'allow' | 'allow_filtered' | 'step_up' | 'human_review' | 'deny';
export type AssuranceClaimType = 'identity' | 'contact' | 'relationship' | 'resource_binding' | 'action_confirmation';

export interface ResourceBindingRequirement {
  resourceType: string;
  resourceKey?: string;
  relationship?: string;
}

export interface AssuranceClaim {
  claimType: AssuranceClaimType;
  scope: string;
  strength?: string;
  methodKey: string;
  subjectKey?: string;
  resourceType?: string;
  resourceKey?: string;
  relationship?: string;
  issuedAt?: string;
  expiresAt?: string;
  revokedAt?: string;
}

export interface RuntimeCapabilityPolicy {
  id: string;
  version: number;
  capabilityKey: string;
  runtimeScopes: RuntimeScope[];
  effect: CapabilityAccessEffect;
  minimumIdentityAssurance?: string;
  requiredRelationships?: string[];
  requiredResourceBindings?: ResourceBindingRequirement[];
  acceptedProofMethods?: string[];
  permittedOutputFields?: string[];
  prohibitedOutputFields?: string[];
  fallback?: 'ask' | 'step_up' | 'human_review' | 'continue_without' | 'deny';
  purpose?: string;
}

export interface CapabilityAccessRequest {
  runtimeScope: RuntimeScope;
  capabilityKey: string;
  requestedOutputFields?: string[];
  claims?: AssuranceClaim[];
  now?: Date;
}

export interface MissingCapabilityRequirement {
  type: 'runtime_scope' | 'identity' | 'relationship' | 'resource_binding' | 'policy' | 'field';
  key: string;
  label: string;
}

export interface CapabilityAccessDecision {
  result: CapabilityAccessResult;
  policyId?: string;
  policyVersion?: number;
  capabilityKey: string;
  permittedOutputFields: string[];
  filteredOutputFields: string[];
  missingRequirements: MissingCapabilityRequirement[];
  acceptedProofMethods: string[];
  fallback: RuntimeCapabilityPolicy['fallback'];
  rationale: string;
}

const IDENTITY_ASSURANCE_RANK: Record<string, number> = {
  I0: 0,
  I1: 1,
  I2: 2,
  I3: 3,
  I4: 4,
  anonymous: 0,
  context_established: 1,
  matched_person: 2,
  verified_person: 3,
  strongly_verified: 4,
};

export function identityAssuranceRank(value: string | null | undefined): number {
  if (!value) return 0;
  return IDENTITY_ASSURANCE_RANK[value] ?? 0;
}

function activeClaim(claim: AssuranceClaim, now: Date): boolean {
  if (claim.revokedAt) return false;
  if (claim.expiresAt && Date.parse(claim.expiresAt) <= now.getTime()) return false;
  return true;
}

function strongestIdentity(claims: AssuranceClaim[]): number {
  return claims
    .filter((claim) => claim.claimType === 'identity')
    .reduce((strongest, claim) => Math.max(strongest, identityAssuranceRank(claim.strength)), 0);
}

function hasRelationship(claims: AssuranceClaim[], relationship: string): boolean {
  return claims.some((claim) =>
    claim.claimType === 'relationship'
    && (claim.scope === relationship || claim.relationship === relationship),
  );
}

function hasResourceBinding(claims: AssuranceClaim[], requirement: ResourceBindingRequirement): boolean {
  return claims.some((claim) => {
    if (claim.claimType !== 'resource_binding') return false;
    if (claim.resourceType !== requirement.resourceType) return false;
    if (requirement.resourceKey && claim.resourceKey !== requirement.resourceKey) return false;
    if (requirement.relationship && claim.relationship !== requirement.relationship && claim.scope !== requirement.relationship) return false;
    return true;
  });
}

function missingResult(policy: RuntimeCapabilityPolicy): CapabilityAccessResult {
  if (policy.effect === 'human_only' || policy.fallback === 'human_review') return 'human_review';
  if (policy.fallback === 'ask' || policy.fallback === 'step_up') return 'step_up';
  return 'deny';
}

export function evaluateRuntimeCapabilityAccess(
  policy: RuntimeCapabilityPolicy | null | undefined,
  request: CapabilityAccessRequest,
): CapabilityAccessDecision {
  const requestedFields = Array.from(new Set(request.requestedOutputFields ?? []));
  if (!policy || policy.capabilityKey !== request.capabilityKey) {
    return {
      result: 'deny',
      capabilityKey: request.capabilityKey,
      permittedOutputFields: [],
      filteredOutputFields: requestedFields,
      missingRequirements: [{ type: 'policy', key: request.capabilityKey, label: 'No published runtime access policy applies.' }],
      acceptedProofMethods: [],
      fallback: 'deny',
      rationale: 'Access is denied by default because no matching published policy was resolved.',
    };
  }

  if (policy.effect === 'deny') {
    return {
      result: 'deny',
      policyId: policy.id,
      policyVersion: policy.version,
      capabilityKey: request.capabilityKey,
      permittedOutputFields: [],
      filteredOutputFields: requestedFields,
      missingRequirements: [],
      acceptedProofMethods: [],
      fallback: policy.fallback ?? 'deny',
      rationale: 'The governing policy explicitly denies this capability.',
    };
  }

  const missing: MissingCapabilityRequirement[] = [];
  if (!policy.runtimeScopes.includes(request.runtimeScope)) {
    missing.push({ type: 'runtime_scope', key: request.runtimeScope, label: `Not available to the ${request.runtimeScope.replace(/_/g, ' ')} runtime.` });
  }

  const now = request.now ?? new Date();
  const claims = (request.claims ?? []).filter((claim) => activeClaim(claim, now));
  const requiredIdentity = policy.minimumIdentityAssurance ?? 'I0';
  if (strongestIdentity(claims) < identityAssuranceRank(requiredIdentity)) {
    missing.push({ type: 'identity', key: requiredIdentity, label: `Identity assurance ${requiredIdentity} is required.` });
  }

  for (const relationship of policy.requiredRelationships ?? []) {
    if (!hasRelationship(claims, relationship)) {
      missing.push({ type: 'relationship', key: relationship, label: `${relationship.replace(/[_-]/g, ' ')} relationship must be verified.` });
    }
  }

  for (const binding of policy.requiredResourceBindings ?? []) {
    if (!hasResourceBinding(claims, binding)) {
      const key = [binding.resourceType, binding.resourceKey].filter(Boolean).join(':');
      missing.push({ type: 'resource_binding', key, label: `${binding.resourceType.replace(/[_-]/g, ' ')} must be linked to this session.` });
    }
  }

  if (missing.length > 0) {
    return {
      result: missingResult(policy),
      policyId: policy.id,
      policyVersion: policy.version,
      capabilityKey: request.capabilityKey,
      permittedOutputFields: [],
      filteredOutputFields: requestedFields,
      missingRequirements: missing,
      acceptedProofMethods: policy.acceptedProofMethods ?? [],
      fallback: policy.fallback ?? 'deny',
      rationale: 'The capability cannot run until the missing scoped assurance requirements are resolved.',
    };
  }

  const prohibited = new Set(policy.prohibitedOutputFields ?? []);
  const allowList = new Set(policy.permittedOutputFields ?? []);
  const useAllowList = allowList.size > 0;
  const permitted = requestedFields.filter((field) => !prohibited.has(field) && (!useAllowList || allowList.has(field)));
  const filtered = requestedFields.filter((field) => !permitted.includes(field));
  const result: CapabilityAccessResult = filtered.length > 0 || policy.effect === 'allow_filtered'
    ? 'allow_filtered'
    : 'allow';

  return {
    result,
    policyId: policy.id,
    policyVersion: policy.version,
    capabilityKey: request.capabilityKey,
    permittedOutputFields: permitted,
    filteredOutputFields: filtered,
    missingRequirements: [],
    acceptedProofMethods: policy.acceptedProofMethods ?? [],
    fallback: policy.fallback ?? 'deny',
    rationale: filtered.length
      ? 'The capability is allowed with server-side field filtering.'
      : 'All capability, assurance and field-exposure requirements are satisfied.',
  };
}
