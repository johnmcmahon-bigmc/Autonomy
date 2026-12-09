import { describe, expect, it } from 'vitest';

import type { CompiledFact, CompiledResidentExperience } from '@/lib/residentExperienceCompiler';
import { projectResidentExperienceFromServiceDesign } from '@/lib/serviceDesignResidentProjection';

function fact(overrides: Partial<CompiledFact> & Pick<CompiledFact, 'key' | 'label'>): CompiledFact {
  return {
    key: overrides.key,
    label: overrides.label,
    valueType: overrides.valueType ?? 'text',
    stage: overrides.stage ?? 'post_assurance',
    priority: overrides.priority ?? 10,
    blocking: overrides.blocking ?? true,
    residentAskable: overrides.residentAskable ?? true,
    acquisition: overrides.acquisition ?? { mode: 'ask' },
    decisionUses: overrides.decisionUses ?? [],
    caseMappings: overrides.caseMappings ?? [],
    provenanceRefs: overrides.provenanceRefs ?? [],
    confidence: overrides.confidence ?? 1,
    reviewState: overrides.reviewState ?? 'accepted',
    ...overrides,
  };
}

function compiled(facts: CompiledFact[]): CompiledResidentExperience {
  return {
    presentation: {
      residentLabel: 'Housing Complaints',
      residentDescription: 'Make a housing complaint',
      discoverable: true,
      featured: false,
      supportedChannels: ['web'],
      sortOrder: 100,
      intentExamples: [],
      exclusionExamples: [],
    },
    contract: {
      requiredFacts: facts,
      interactionPlan: { facts, groups: [{ key: 'old.group', factKeys: facts.map((item) => item.key) }] },
      completionPresentation: {},
    },
    informationPlan: [],
    provenance: {},
    readinessReport: {
      score: 90,
      errors: [{ key: 'fact:legacy', severity: 'blocking', label: 'Old fact problem' }],
      warnings: [],
      checks: [],
    },
    changeSummary: {},
    itemReviews: [],
    tests: [],
    summary: { questions: facts.length, retrieved: 0, confirmed: 0, derived: 0, staff: 0, humanReview: 0, setupGaps: 0 },
  };
}

describe('projectResidentExperienceFromServiceDesign', () => {
  it('replaces legacy policy/case facts with the latest Service Design semantic fact set', () => {
    const current = compiled([
      fact({ key: 'housing.agreement.type', label: 'What type of housing agreement do you have?' }),
      fact({ key: 'housing.management.arrangement', label: 'Who manages your home?' }),
      fact({ key: 'property.defect.responsibility', label: 'Responsibility', residentAskable: false, blocking: false, acquisition: { mode: 'staff' } }),
      fact({ key: 'complaint.description', label: 'Old complaint wording' }),
    ]);

    const result = projectResidentExperienceFromServiceDesign(current, {
      generationId: 'service-plan-2',
      promptVersion: 'autonomy-service-architect-v4',
      plan: {
        facts: [
          { key: 'complaint.description', label: 'What happened?', acquisitionMethod: 'ask', required: true },
          { key: 'complaint.desired_outcome', label: 'What would you like us to do?', acquisitionMethod: 'ask', required: true },
          { key: 'complaint.occurred_at', label: 'When did this happen?', acquisitionMethod: 'ask', required: false },
        ],
        residentExperience: {
          components: [
            { type: 'structured_description', factKey: 'complaint.description', rationale: 'Capture the complaint in the resident’s own words.' },
          ],
        },
        readiness: { ready: true, blocking: [], warnings: [] },
      },
    });

    expect(result.contract.requiredFacts.map((item: CompiledFact) => item.key)).toEqual([
      'complaint.description',
      'complaint.desired_outcome',
      'complaint.occurred_at',
    ]);
    expect(result.contract.requiredFacts.map((item: CompiledFact) => item.label)).toEqual([
      'What happened?',
      'What would you like us to do?',
      'When did this happen?',
    ]);
    expect(result.contract.requiredFacts.some((item: CompiledFact) => item.key === 'housing.agreement.type')).toBe(false);
    expect(result.contract.requiredFacts.some((item: CompiledFact) => item.key === 'property.defect.responsibility')).toBe(false);
    expect(result.contract.interactionPlan.groups).toEqual([]);
    expect(result.provenance.serviceDesignProjection.generationId).toBe('service-plan-2');
    expect(result.changeSummary.serviceDesignProjection.removed).toContain('housing.agreement.type');
    expect(result.changeSummary.serviceDesignProjection.added).toContain('complaint.desired_outcome');
    expect(result.readinessReport.errors).toEqual([]);
  });

  it('uses Service Design acquisition methods while retaining a verified capability mapping for the same semantic fact', () => {
    const current = compiled([
      fact({
        key: 'property.address',
        label: 'Address',
        acquisition: { mode: 'retrieve', capabilityId: 'mri.property.read' },
        connectorSources: ['mri.property.read'],
        residentAskable: false,
      }),
    ]);

    const result = projectResidentExperienceFromServiceDesign(current, {
      generationId: 'service-plan-3',
      plan: {
        facts: [
          { key: 'property.address', label: 'Your home', acquisitionMethod: 'confirm', required: true, sourceSystem: 'MRI Housing' },
          { key: 'complaint.evidence', label: 'Add any evidence', acquisitionMethod: 'evidence', required: false },
          { key: 'complaint.classification', label: 'Complaint classification', acquisitionMethod: 'derive', required: true },
          { key: 'complaint.investigation_owner', label: 'Investigation owner', acquisitionMethod: 'staff_capture', required: true },
        ],
        residentExperience: {
          components: [
            { type: 'confirmation_card', factKey: 'property.address' },
            { type: 'evidence_upload', factKey: 'complaint.evidence' },
          ],
        },
        readiness: { ready: true, blocking: [], warnings: [] },
      },
    });

    const address = result.contract.requiredFacts.find((item: CompiledFact) => item.key === 'property.address') as CompiledFact;
    const evidence = result.contract.requiredFacts.find((item: CompiledFact) => item.key === 'complaint.evidence') as CompiledFact;
    const derived = result.contract.requiredFacts.find((item: CompiledFact) => item.key === 'complaint.classification') as CompiledFact;
    const staff = result.contract.requiredFacts.find((item: CompiledFact) => item.key === 'complaint.investigation_owner') as CompiledFact;

    expect(address.acquisition).toMatchObject({ mode: 'confirm', capabilityId: 'mri.property.read' });
    expect(address.residentAskable).toBe(true);
    expect(evidence.valueType).toBe('attachment');
    expect(evidence.stage).toBe('evidence');
    expect(evidence.acquisition.mode).toBe('ask');
    expect(derived.residentAskable).toBe(false);
    expect(derived.acquisition.mode).toBe('derive');
    expect(staff.residentAskable).toBe(false);
    expect(staff.acquisition.mode).toBe('staff');
  });

  it('carries Service Design readiness blockers into the Resident Experience draft', () => {
    const result = projectResidentExperienceFromServiceDesign(compiled([
      fact({ key: 'legacy.value', label: 'Legacy value' }),
    ]), {
      generationId: 'service-plan-blocked',
      plan: {
        facts: [{ key: 'complaint.description', label: 'What happened?', acquisitionMethod: 'ask', required: true }],
        readiness: {
          ready: false,
          blocking: [{ code: 'procedure_input_missing', message: 'A required Procedure input is not mapped.' }],
          warnings: ['Check the fallback contact route.'],
        },
      },
    });

    expect(result.readinessReport.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'procedure_input_missing', severity: 'blocking' }),
    ]));
    expect(result.readinessReport.warnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ severity: 'warning', label: 'Check the fallback contact route.' }),
    ]));
  });

  it('keeps review-and-submit confirmation out of semantic facts and the Procedure input contract', () => {
    const reviewKey = 'complaint.review_confirmation';
    const reviewCopy = 'Check your complaint details before submitting. I confirm that the information provided is correct and I wish to submit this complaint.';
    const current = compiled([
      fact({ key: 'complaint.description', label: 'What happened?' }),
      fact({ key: reviewKey, label: reviewCopy, acquisition: { mode: 'confirm' } }),
    ]);

    const result = projectResidentExperienceFromServiceDesign(current, {
      generationId: 'housing-complaints-review-regression',
      plan: {
        facts: [
          { key: 'complaint.description', label: 'What happened?', acquisitionMethod: 'ask', required: true },
          { key: reviewKey, label: reviewCopy, acquisitionMethod: 'confirm', required: true },
        ],
        residentExperience: {
          components: [
            { type: 'conversation', factKey: 'complaint.description' },
            { type: 'review', factKey: reviewKey, title: 'Review your complaint' },
          ],
        },
        readiness: { ready: true, blocking: [], warnings: [] },
      },
    });

    expect(result.contract.requiredFacts.map((item: CompiledFact) => item.key)).toEqual(['complaint.description']);
    expect(result.contract.interactionPlan.facts.map((item: CompiledFact) => item.key)).toEqual(['complaint.description']);
    expect(result.informationPlan.map((item) => item.key)).toEqual(['complaint.description']);
    expect(result.contract.interactionPlan.reviewBeforeSubmit).toMatchObject({ enabled: true, confirmLabel: 'Submit' });
    expect(result.provenance.serviceDesignProjection.excludedReviewBoundaryFactKeys).toContain(reviewKey);
    expect(result.changeSummary.serviceDesignProjection.removed).toContain(reviewKey);
  });

  it('does not confuse an explicit recorded attestation with the review-and-submit control', () => {
    const result = projectResidentExperienceFromServiceDesign(compiled([]), {
      generationId: 'attestation-regression',
      plan: {
        facts: [
          {
            key: 'resident.declaration.accepted',
            label: 'I make this declaration as part of my application.',
            acquisitionMethod: 'confirm',
            semanticRole: 'legal_attestation',
            recordAsFact: true,
            required: true,
          },
        ],
        residentExperience: {
          components: [{ type: 'confirmation_card', factKey: 'resident.declaration.accepted' }],
        },
        readiness: { ready: true, blocking: [], warnings: [] },
      },
    });

    expect(result.contract.requiredFacts.map((item: CompiledFact) => item.key)).toEqual(['resident.declaration.accepted']);
  });
});
