import { describe, expect, it } from 'vitest';
import {
  evaluateRuntimeCapabilityAccess,
  type AssuranceClaim,
  type RuntimeCapabilityPolicy,
} from './runtimeCapabilityAccess';

const rentBalancePolicy: RuntimeCapabilityPolicy = {
  id: 'policy-rent-balance',
  version: 3,
  capabilityKey: 'rent_account.read_balance',
  runtimeScopes: ['resident_experience', 'procedure', 'staff'],
  effect: 'allow_filtered',
  minimumIdentityAssurance: 'I3',
  requiredRelationships: ['housing_tenant'],
  requiredResourceBindings: [{ resourceType: 'rent_account' }],
  acceptedProofMethods: ['rent_account_reference', 'council_account', 'staff_assisted'],
  permittedOutputFields: ['rent_account.balance', 'rent_account.payment_due_date'],
  prohibitedOutputFields: ['rent_account.internal_recovery_notes'],
  fallback: 'step_up',
};

const strongBenefitsClaims: AssuranceClaim[] = [
  { claimType: 'identity', scope: 'person', strength: 'I4', methodKey: 'benefits_claim_match' },
  { claimType: 'relationship', scope: 'benefits_claimant', methodKey: 'benefits_claim_match' },
  { claimType: 'resource_binding', scope: 'benefits', resourceType: 'benefits_claim', resourceKey: 'CLM-48291', methodKey: 'claim_reference' },
];

describe('runtime capability access', () => {
  it('does not treat strong Benefits authentication as Housing rent-account entitlement', () => {
    const decision = evaluateRuntimeCapabilityAccess(rentBalancePolicy, {
      runtimeScope: 'resident_experience',
      capabilityKey: 'rent_account.read_balance',
      requestedOutputFields: ['rent_account.balance'],
      claims: strongBenefitsClaims,
    });

    expect(decision.result).toBe('step_up');
    expect(decision.missingRequirements.map((requirement) => requirement.type)).toEqual([
      'relationship',
      'resource_binding',
    ]);
    expect(decision.acceptedProofMethods).toContain('rent_account_reference');
  });

  it('reuses person identity and asks only for the missing Housing proof', () => {
    const decision = evaluateRuntimeCapabilityAccess(rentBalancePolicy, {
      runtimeScope: 'resident_experience',
      capabilityKey: 'rent_account.read_balance',
      requestedOutputFields: ['rent_account.balance'],
      claims: [
        ...strongBenefitsClaims,
        { claimType: 'relationship', scope: 'housing_tenant', methodKey: 'rent_account_reference' },
      ],
    });

    expect(decision.result).toBe('step_up');
    expect(decision.missingRequirements).toEqual([
      expect.objectContaining({ type: 'resource_binding', key: 'rent_account' }),
    ]);
    expect(decision.missingRequirements.some((requirement) => requirement.type === 'identity')).toBe(false);
  });

  it('allows the bound rent account but filters prohibited fields', () => {
    const decision = evaluateRuntimeCapabilityAccess(rentBalancePolicy, {
      runtimeScope: 'resident_experience',
      capabilityKey: 'rent_account.read_balance',
      requestedOutputFields: [
        'rent_account.balance',
        'rent_account.payment_due_date',
        'rent_account.internal_recovery_notes',
      ],
      claims: [
        ...strongBenefitsClaims,
        { claimType: 'relationship', scope: 'housing_tenant', methodKey: 'rent_account_reference' },
        { claimType: 'resource_binding', scope: 'housing', resourceType: 'rent_account', resourceKey: 'RA-104829', methodKey: 'rent_account_reference' },
      ],
    });

    expect(decision.result).toBe('allow_filtered');
    expect(decision.permittedOutputFields).toEqual([
      'rent_account.balance',
      'rent_account.payment_due_date',
    ]);
    expect(decision.filteredOutputFields).toEqual(['rent_account.internal_recovery_notes']);
  });

  it('denies a capability by default when no published policy is resolved', () => {
    const decision = evaluateRuntimeCapabilityAccess(null, {
      runtimeScope: 'resident_experience',
      capabilityKey: 'case.internal_notes.read',
      requestedOutputFields: ['case.internal_notes'],
      claims: strongBenefitsClaims,
    });

    expect(decision.result).toBe('deny');
    expect(decision.missingRequirements[0]?.type).toBe('policy');
  });

  it('does not allow a resident runtime merely because the procedure runtime is permitted', () => {
    const procedureOnly: RuntimeCapabilityPolicy = {
      ...rentBalancePolicy,
      id: 'procedure-only',
      runtimeScopes: ['procedure'],
      requiredRelationships: [],
      requiredResourceBindings: [],
      minimumIdentityAssurance: 'I0',
    };

    const decision = evaluateRuntimeCapabilityAccess(procedureOnly, {
      runtimeScope: 'resident_experience',
      capabilityKey: procedureOnly.capabilityKey,
      requestedOutputFields: ['rent_account.balance'],
      claims: [],
    });

    expect(decision.result).toBe('step_up');
    expect(decision.missingRequirements).toContainEqual(expect.objectContaining({ type: 'runtime_scope' }));
  });
});
