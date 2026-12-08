import { describe, expect, it } from 'vitest';
import { planProcedureContextTransfer } from './procedureContextTransfer';

const benefitsContext = {
  facts: [
    { key: 'resident.preferred_name', value: 'Sam', classification: 'personal' as const, purposes: ['service_delivery'] },
    { key: 'benefits.claim_status', value: 'in_payment', classification: 'sensitive' as const, purposes: ['benefits'] },
    { key: 'case.internal_fraud_marker', value: true, classification: 'restricted' as const, purposes: ['internal_risk'] },
  ],
  claims: [
    { id: 'identity-claim', claimType: 'identity' as const, scope: 'person', strength: 'I4', methodKey: 'benefits_claim_match' },
    { id: 'benefits-relationship', claimType: 'relationship' as const, scope: 'benefits_claimant', methodKey: 'claim_reference' },
    { id: 'benefits-binding', claimType: 'resource_binding' as const, scope: 'benefits', resourceType: 'benefits_claim', resourceKey: 'CLM-48291', methodKey: 'claim_reference' },
  ],
};

describe('planProcedureContextTransfer', () => {
  it('reuses strong person identity but does not transfer Benefits entitlement into Housing', () => {
    const plan = planProcedureContextTransfer({
      parentProcedureId: 'benefits-claim-status',
      childProcedureId: 'housing-rent-balance',
      allowedFactKeys: ['resident.preferred_name'],
      permittedPurposes: ['service_delivery'],
      acceptedClaimTypes: ['identity', 'relationship', 'resource_binding'],
      minimumIdentityStrength: 'I3',
      acceptedRelationshipScopes: ['housing_tenant'],
      acceptedResourceBindings: [{ resourceType: 'rent_account' }],
    }, benefitsContext);

    expect(plan.valid).toBe(true);
    expect(plan.facts).toEqual({ 'resident.preferred_name': 'Sam' });
    expect(plan.claims).toEqual([expect.objectContaining({ id: 'identity-claim', claimType: 'identity' })]);
    expect(plan.exclusions).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'benefits-relationship', reason: 'scope' }),
      expect.objectContaining({ key: 'benefits-binding', reason: 'resource_binding' }),
    ]));
  });

  it('transfers an exact rent-account binding when the child procedure explicitly accepts it', () => {
    const plan = planProcedureContextTransfer({
      parentProcedureId: 'housing-account-overview',
      childProcedureId: 'housing-rent-payment',
      allowedFactKeys: [],
      acceptedClaimTypes: ['identity', 'relationship', 'resource_binding'],
      minimumIdentityStrength: 'I3',
      acceptedRelationshipScopes: ['housing_tenant'],
      acceptedResourceBindings: [{ resourceType: 'rent_account', resourceKey: 'RA-104829' }],
    }, {
      claims: [
        { id: 'person', claimType: 'identity', scope: 'person', strength: 'I4', methodKey: 'council_account' },
        { id: 'tenant', claimType: 'relationship', scope: 'housing_tenant', methodKey: 'rent_account_reference' },
        { id: 'rent-account', claimType: 'resource_binding', scope: 'housing', resourceType: 'rent_account', resourceKey: 'RA-104829', methodKey: 'rent_account_reference' },
      ],
    });

    expect(plan.claimRefs).toEqual(['person', 'tenant', 'rent-account']);
    expect(plan.exclusions).toHaveLength(0);
  });

  it('never transfers restricted or secret facts even when their keys are allowlisted', () => {
    const plan = planProcedureContextTransfer({
      parentProcedureId: 'procedure-a',
      childProcedureId: 'procedure-b',
      allowedFactKeys: ['case.internal_fraud_marker', 'connector.secret_token'],
      allowedFactClassifications: ['restricted', 'secret'],
    }, {
      facts: [
        { key: 'case.internal_fraud_marker', value: true, classification: 'restricted' },
        { key: 'connector.secret_token', value: 'not-transferable', classification: 'secret' },
      ],
    });

    expect(plan.facts).toEqual({});
    expect(plan.exclusions.every((item) => item.reason === 'classification')).toBe(true);
  });

  it('excludes expired and revoked claims', () => {
    const now = new Date('2026-07-29T20:00:00.000Z');
    const plan = planProcedureContextTransfer({
      parentProcedureId: 'procedure-a',
      childProcedureId: 'procedure-b',
      allowedFactKeys: [],
      acceptedClaimTypes: ['identity'],
      minimumIdentityStrength: 'I3',
    }, {
      claims: [
        { id: 'expired', claimType: 'identity', scope: 'person', strength: 'I4', methodKey: 'one_login', expiresAt: '2026-07-29T19:59:59.000Z' },
        { id: 'revoked', claimType: 'identity', scope: 'person', strength: 'I4', methodKey: 'one_login', revokedAt: '2026-07-29T19:00:00.000Z' },
      ],
    }, now);

    expect(plan.claims).toHaveLength(0);
    expect(plan.exclusions.map((item) => item.reason)).toEqual(['expired', 'revoked']);
  });

  it('marks facts for revalidation without discarding useful context', () => {
    const plan = planProcedureContextTransfer({
      parentProcedureId: 'repair-status',
      childProcedureId: 'repair-update',
      allowedFactKeys: ['property.address', 'contact.mobile'],
      revalidateFactKeys: ['contact.mobile'],
    }, {
      facts: [
        { key: 'property.address', value: '10 High Street', classification: 'personal' },
        { key: 'contact.mobile', value: '07000000000', classification: 'personal' },
      ],
    });

    expect(plan.facts).toEqual({
      'property.address': '10 High Street',
      'contact.mobile': '07000000000',
    });
    expect(plan.factKeysRequiringRevalidation).toEqual(['contact.mobile']);
  });

  it('rejects self-invocation before any context is transferred', () => {
    const plan = planProcedureContextTransfer({
      parentProcedureId: 'same-procedure',
      childProcedureId: 'same-procedure',
      allowedFactKeys: ['resident.preferred_name'],
    }, benefitsContext);

    expect(plan.valid).toBe(false);
    expect(plan.facts).toEqual({});
    expect(plan.claims).toEqual([]);
    expect(plan.exclusions[0]).toEqual(expect.objectContaining({ reason: 'self_invocation' }));
  });
});
