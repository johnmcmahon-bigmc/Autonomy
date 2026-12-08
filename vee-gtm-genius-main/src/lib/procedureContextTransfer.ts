export type TransferFactClassification = 'public' | 'operational' | 'personal' | 'sensitive' | 'restricted' | 'secret';
export type TransferClaimType = 'identity' | 'contact' | 'relationship' | 'resource_binding' | 'action_confirmation';

export interface TransferFact {
  key: string;
  value: unknown;
  classification: TransferFactClassification;
  purposes?: string[];
  source?: string;
  expiresAt?: string;
}

export interface TransferClaim {
  id?: string;
  claimType: TransferClaimType;
  scope: string;
  strength?: string;
  methodKey: string;
  resourceType?: string;
  resourceKey?: string;
  relationship?: string;
  expiresAt?: string;
  revokedAt?: string;
}

export interface ResourceBindingAcceptance {
  resourceType: string;
  resourceKey?: string;
  relationship?: string;
}

export interface ProcedureContextTransferContract {
  parentProcedureId: string;
  childProcedureId: string;
  allowedFactKeys: string[];
  allowedFactClassifications?: TransferFactClassification[];
  permittedPurposes?: string[];
  acceptedClaimTypes?: TransferClaimType[];
  minimumIdentityStrength?: string;
  acceptedRelationshipScopes?: string[];
  acceptedResourceBindings?: ResourceBindingAcceptance[];
  revalidateFactKeys?: string[];
  returnBehaviour?: 'return_to_parent' | 'continue_independently' | 'replace_parent' | 'end_conversation';
}

export interface ContextTransferExclusion {
  kind: 'fact' | 'claim';
  key: string;
  reason: 'self_invocation' | 'not_allowlisted' | 'classification' | 'purpose' | 'expired' | 'revoked' | 'claim_type' | 'strength' | 'scope' | 'resource_binding';
  detail: string;
}

export interface ContextTransferPlan {
  valid: boolean;
  facts: Record<string, unknown>;
  factKeysRequiringRevalidation: string[];
  claims: TransferClaim[];
  claimRefs: string[];
  exclusions: ContextTransferExclusion[];
  returnBehaviour: NonNullable<ProcedureContextTransferContract['returnBehaviour']>;
}

const IDENTITY_RANK: Record<string, number> = {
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

function identityRank(value: string | undefined): number {
  return value ? (IDENTITY_RANK[value] ?? 0) : 0;
}

function activeAt(expiresAt: string | undefined, now: Date): boolean {
  return !expiresAt || Date.parse(expiresAt) > now.getTime();
}

function purposeCompatible(fact: TransferFact, permittedPurposes: Set<string>): boolean {
  if (permittedPurposes.size === 0) return true;
  return (fact.purposes ?? []).some((purpose) => permittedPurposes.has(purpose));
}

function resourceBindingAccepted(
  claim: TransferClaim,
  accepted: ResourceBindingAcceptance[],
): boolean {
  return accepted.some((requirement) => {
    if (claim.resourceType !== requirement.resourceType) return false;
    if (requirement.resourceKey && claim.resourceKey !== requirement.resourceKey) return false;
    if (requirement.relationship && claim.relationship !== requirement.relationship && claim.scope !== requirement.relationship) return false;
    return true;
  });
}

export function planProcedureContextTransfer(
  contract: ProcedureContextTransferContract,
  source: { facts?: TransferFact[]; claims?: TransferClaim[] },
  now = new Date(),
): ContextTransferPlan {
  const exclusions: ContextTransferExclusion[] = [];
  const result: ContextTransferPlan = {
    valid: contract.parentProcedureId !== contract.childProcedureId,
    facts: {},
    factKeysRequiringRevalidation: [],
    claims: [],
    claimRefs: [],
    exclusions,
    returnBehaviour: contract.returnBehaviour ?? 'return_to_parent',
  };

  if (!result.valid) {
    exclusions.push({
      kind: 'claim',
      key: contract.childProcedureId,
      reason: 'self_invocation',
      detail: 'A procedure cannot hand off to itself.',
    });
    return result;
  }

  const allowedFactKeys = new Set(contract.allowedFactKeys);
  const allowedClassifications = new Set(contract.allowedFactClassifications ?? ['public', 'operational', 'personal', 'sensitive']);
  const permittedPurposes = new Set(contract.permittedPurposes ?? []);
  const revalidate = new Set(contract.revalidateFactKeys ?? []);

  for (const fact of source.facts ?? []) {
    if (!allowedFactKeys.has(fact.key)) {
      exclusions.push({ kind: 'fact', key: fact.key, reason: 'not_allowlisted', detail: 'The child procedure did not request this fact.' });
      continue;
    }
    if (!allowedClassifications.has(fact.classification) || fact.classification === 'restricted' || fact.classification === 'secret') {
      exclusions.push({ kind: 'fact', key: fact.key, reason: 'classification', detail: `${fact.classification} facts are not transferable under this contract.` });
      continue;
    }
    if (!purposeCompatible(fact, permittedPurposes)) {
      exclusions.push({ kind: 'fact', key: fact.key, reason: 'purpose', detail: 'The original fact purpose is not compatible with the child procedure.' });
      continue;
    }
    if (!activeAt(fact.expiresAt, now)) {
      exclusions.push({ kind: 'fact', key: fact.key, reason: 'expired', detail: 'The fact is no longer current enough to transfer.' });
      continue;
    }
    result.facts[fact.key] = fact.value;
    if (revalidate.has(fact.key)) result.factKeysRequiringRevalidation.push(fact.key);
  }

  const acceptedClaimTypes = new Set(contract.acceptedClaimTypes ?? ['identity']);
  const acceptedRelationships = new Set(contract.acceptedRelationshipScopes ?? []);
  const acceptedBindings = contract.acceptedResourceBindings ?? [];

  for (const claim of source.claims ?? []) {
    const key = claim.id ?? `${claim.claimType}:${claim.scope}:${claim.resourceType ?? ''}:${claim.resourceKey ?? ''}`;
    if (claim.revokedAt) {
      exclusions.push({ kind: 'claim', key, reason: 'revoked', detail: 'The claim has been revoked.' });
      continue;
    }
    if (!activeAt(claim.expiresAt, now)) {
      exclusions.push({ kind: 'claim', key, reason: 'expired', detail: 'The claim has expired.' });
      continue;
    }
    if (!acceptedClaimTypes.has(claim.claimType)) {
      exclusions.push({ kind: 'claim', key, reason: 'claim_type', detail: `The child procedure does not accept ${claim.claimType} claims.` });
      continue;
    }

    if (claim.claimType === 'identity') {
      const minimum = contract.minimumIdentityStrength ?? 'I0';
      if (identityRank(claim.strength) < identityRank(minimum)) {
        exclusions.push({ kind: 'claim', key, reason: 'strength', detail: `Identity strength ${claim.strength ?? 'I0'} does not meet ${minimum}.` });
        continue;
      }
    }

    if (claim.claimType === 'relationship' && !acceptedRelationships.has(claim.scope) && !acceptedRelationships.has(claim.relationship ?? '')) {
      exclusions.push({ kind: 'claim', key, reason: 'scope', detail: 'This service relationship is not accepted by the child procedure.' });
      continue;
    }

    if (claim.claimType === 'resource_binding' && !resourceBindingAccepted(claim, acceptedBindings)) {
      exclusions.push({ kind: 'claim', key, reason: 'resource_binding', detail: 'This binding does not identify an accepted child-procedure resource.' });
      continue;
    }

    result.claims.push(claim);
    if (claim.id) result.claimRefs.push(claim.id);
  }

  return result;
}
