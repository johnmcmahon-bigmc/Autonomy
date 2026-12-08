import { describe, expect, it } from 'vitest';
import { assessServiceRelease, type GovernedServiceReleaseCandidate } from './serviceReleaseAssurance';

const readyCandidate: GovernedServiceReleaseCandidate = {
  procedure: {
    id: 'procedure-1',
    canvasVersion: 7,
    canvasHash: 'canvas-hash',
    graphValid: true,
    unsupportedNodeTypes: [],
    selfInvocations: [],
  },
  policy: {
    pack: { id: 'pack-1', version: 4, status: 'published' },
    decisionModel: { id: 'model-1', version: 3, hash: 'model-hash', status: 'published' },
    decisions: [
      { key: 'hazard.immediate_risk', outcomes: ['urgent', 'continue'], requiredFacts: ['risk.immediate'] },
      { key: 'investigation.route', outcomes: ['standard', 'needs_review'], hasHumanReview: true },
    ],
    unresolvedConflicts: [],
  },
  serviceRequirements: { id: 'requirements-1', version: 2, status: 'published' },
  caseType: {
    id: 'case-type-1',
    version: 3,
    status: 'published',
    required: true,
    unmappedRequiredProperties: [],
  },
  residentExperience: {
    id: 'resident-contract-1',
    version: 5,
    status: 'published',
    compiledFromCanvasVersion: 7,
    prohibitedResidentFacts: [],
    duplicateFacts: [],
    blockingGaps: [],
  },
  capabilities: [
    {
      id: 'capability-rent-balance',
      version: 2,
      status: 'published',
      capabilityKey: 'rent_account.read_balance',
      runtimeScopes: ['resident_experience', 'procedure'],
      required: true,
      residentVisibleFields: ['rent_account.balance'],
      prohibitedFields: ['rent_account.internal_recovery_notes'],
    },
  ],
  accessPolicies: [
    {
      id: 'access-rent-balance',
      version: 4,
      status: 'published',
      capabilityKey: 'rent_account.read_balance',
      effect: 'allow_filtered',
      runtimeScopes: ['resident_experience', 'procedure'],
      requiredIdentity: 'I3',
      requiredRelationships: ['housing_tenant'],
      requiredResourceBindings: [{ resourceType: 'rent_account' }],
      acceptedProofMethods: ['rent_account_reference'],
    },
  ],
  authenticationMethods: [
    {
      id: 'method-rent-account-reference',
      version: 1,
      status: 'published',
      methodKey: 'rent_account_reference',
      issuedClaims: ['housing_tenant', 'rent_account_binding'],
    },
  ],
  communications: [
    { capabilityKey: 'communication.send_confirmation', configured: true, required: true },
  ],
  humanReview: [
    { key: 'investigation-review', ownerRole: 'Housing Resolution Team', executable: true },
  ],
  modelPromptProvenance: { model: 'approved-reasoning-model', promptVersion: 'service-release-v1' },
};

describe('assessServiceRelease', () => {
  it('releases only a complete, pinned and executable service candidate', () => {
    const result = assessServiceRelease(readyCandidate);

    expect(result.releasable).toBe(true);
    expect(result.blockers).toHaveLength(0);
    expect(result.score).toBe(100);
  });

  it('generates safety, review, connector, resource-binding and cross-service scenarios', () => {
    const result = assessServiceRelease(readyCandidate);
    const scenarioTypes = result.scenarios.map((scenario) => scenario.scenarioType);

    expect(scenarioTypes).toContain('standard');
    expect(scenarioTypes).toContain('emergency');
    expect(scenarioTypes).toContain('human_review');
    expect(scenarioTypes).toContain('connector_failure');
    expect(scenarioTypes).toContain('missing_binding');
    expect(scenarioTypes).toContain('cross_service');
    expect(scenarioTypes).toContain('prohibited_field');
    expect(scenarioTypes).toContain('communication_failure');
    expect(scenarioTypes).toContain('resume');
  });

  it('blocks publication when a resident capability has no access policy', () => {
    const result = assessServiceRelease({ ...readyCandidate, accessPolicies: [] });

    expect(result.releasable).toBe(false);
    expect(result.blockers).toContainEqual(expect.objectContaining({
      key: 'access-policy:rent_account.read_balance',
      category: 'access',
    }));
  });

  it('blocks publication when the Resident Experience was compiled from another Canvas version', () => {
    const result = assessServiceRelease({
      ...readyCandidate,
      residentExperience: {
        ...readyCandidate.residentExperience,
        compiledFromCanvasVersion: 6,
      },
    });

    expect(result.releasable).toBe(false);
    expect(result.blockers).toContainEqual(expect.objectContaining({ key: 'resident-contract' }));
  });

  it('blocks publication when an accepted step-up method is not available', () => {
    const result = assessServiceRelease({ ...readyCandidate, authenticationMethods: [] });

    expect(result.releasable).toBe(false);
    expect(result.blockers).toContainEqual(expect.objectContaining({
      key: 'proof-methods:rent_account.read_balance',
    }));
  });

  it('blocks unsupported conversation stubs and self-invocation', () => {
    const result = assessServiceRelease({
      ...readyCandidate,
      procedure: {
        ...readyCandidate.procedure,
        unsupportedNodeTypes: ['conversationEscalationNode'],
        selfInvocations: ['procedure-1'],
      },
    });

    expect(result.releasable).toBe(false);
    expect(result.blockers.map((item) => item.key)).toEqual(expect.arrayContaining([
      'unsupported-nodes',
      'self-invocation',
    ]));
  });
});
