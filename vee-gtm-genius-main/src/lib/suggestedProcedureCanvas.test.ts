import { describe, expect, it } from 'vitest';
import { generateSuggestedProcedureCanvas } from './suggestedProcedureCanvas';

const baseInput = {
  procedureId: 'procedure-1',
  procedureName: 'Report damp and mould',
  serviceAreaId: 'service-area-1',
  generatedAt: '2026-07-29T20:00:00.000Z',
  policyPack: {
    id: 'policy-pack-1',
    name: 'Housing Hazards',
    version: 4,
    modelId: 'decision-model-1',
    modelVersion: 2,
    modelHash: 'abc123',
  },
  decisions: [
    {
      key: 'hazard.immediate_risk',
      label: 'Check immediate risk',
      question: 'Is there an immediate risk to anyone in the home?',
    },
    {
      key: 'investigation.route',
      label: 'Choose the investigation route',
      question: 'Which investigation route applies?',
    },
  ],
  capabilities: [
    {
      id: 'property-lookup',
      capabilityKey: 'property.lookup',
      label: 'Retrieve property details',
      direction: 'read' as const,
      required: true,
      available: true,
      permitted: true,
    },
    {
      id: 'repair-create',
      capabilityKey: 'repair.create',
      label: 'Raise repair or inspection',
      direction: 'write' as const,
      required: true,
      available: true,
      permitted: true,
    },
  ],
  caseBehaviour: {
    enabled: true,
    caseTypeKey: 'housing-hazard',
  },
  communication: {
    enabled: true,
    channel: 'govuk_notify',
  },
};

describe('generateSuggestedProcedureCanvas', () => {
  it('creates an editable Canvas rather than a replacement blueprint artefact', () => {
    const result = generateSuggestedProcedureCanvas(baseInput);

    expect(result.canvas.nodes[0]?.type).toBe('triggerNode');
    expect(result.canvas.nodes.at(-1)?.type).toBe('endNode');
    expect(result.summary).toEqual({
      nodes: 10,
      policyChecks: 2,
      dataReads: 1,
      systemUpdates: 2,
      humanReviews: 2,
      communications: 1,
    });
    expect(result.canvas.nodes.every((node) => node.data.governance)).toBe(true);
    expect(result.canvas.nodes.every((node) => (node.data.governance as any).reviewState === 'suggested')).toBe(true);
  });

  it('routes every Policy check through Continue and Needs review paths', () => {
    const result = generateSuggestedProcedureCanvas(baseInput);
    const firstPolicy = result.canvas.nodes.find((node) => node.id === 'generated-policy-hazard-immediate-risk');
    const secondPolicy = result.canvas.nodes.find((node) => node.id === 'generated-policy-investigation-route');
    const firstReview = result.canvas.nodes.find((node) => node.id === 'generated-review-hazard-immediate-risk');
    const secondReview = result.canvas.nodes.find((node) => node.id === 'generated-review-investigation-route');

    expect(firstPolicy?.data.outcomeLabels).toEqual({ allow: 'Continue', deny: 'Needs review' });
    expect(result.canvas.edges).toContainEqual(expect.objectContaining({
      source: firstPolicy?.id,
      sourceHandle: 'allow',
      target: secondPolicy?.id,
      label: 'Continue',
    }));
    expect(result.canvas.edges).toContainEqual(expect.objectContaining({
      source: firstPolicy?.id,
      sourceHandle: 'deny',
      target: firstReview?.id,
      label: 'Needs review',
    }));
    expect(result.canvas.edges).toContainEqual(expect.objectContaining({
      source: firstReview?.id,
      target: secondPolicy?.id,
    }));
    expect(result.canvas.edges).toContainEqual(expect.objectContaining({
      source: secondPolicy?.id,
      sourceHandle: 'deny',
      target: secondReview?.id,
    }));
  });

  it('does not create fake executable nodes for unavailable or denied capabilities', () => {
    const result = generateSuggestedProcedureCanvas({
      ...baseInput,
      capabilities: [
        {
          id: 'rent-balance',
          capabilityKey: 'rent_account.read_balance',
          label: 'Read rent balance',
          direction: 'read',
          required: true,
          available: true,
          permitted: false,
        },
      ],
      caseBehaviour: undefined,
      communication: undefined,
    });

    expect(result.canvas.nodes.some((node) => node.data.capability === 'rent_account.read_balance')).toBe(false);
    expect(result.gaps).toContainEqual(expect.objectContaining({
      key: 'capability:rent_account.read_balance',
      severity: 'blocking',
    }));
  });

  it('uses stage-linked decisions when the policy analysis has scoped the procedure', () => {
    const result = generateSuggestedProcedureCanvas({
      ...baseInput,
      stages: [{ label: 'Investigation', targetDecisions: ['investigation.route'] }],
    });

    expect(result.summary.policyChecks).toBe(1);
    expect(result.canvas.nodes.some((node) => node.id === 'generated-policy-investigation-route')).toBe(true);
    expect(result.canvas.nodes.some((node) => node.id === 'generated-policy-hazard-immediate-risk')).toBe(false);
  });
});
