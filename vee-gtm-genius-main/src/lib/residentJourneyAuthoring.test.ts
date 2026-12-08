import { describe, expect, it } from 'vitest';
import {
  journeyAcquisition,
  moveFactInsideGroup,
  moveJourneyGroup,
  moveResidentFact,
  normaliseAcquisition,
  orderedResidentFacts,
  submissionDataRows,
} from './residentJourneyAuthoring';

const facts = [
  { key: 'safety', label: 'Immediate danger', stage: 'pre_assurance' as const, priority: 10, acquisition: { mode: 'ask' }, blocking: true },
  { key: 'description', label: 'Describe the problem', stage: 'post_assurance' as const, priority: 20, acquisition: { mode: 'ask' }, blocking: true },
  { key: 'vulnerability', label: 'Household vulnerability', stage: 'post_assurance' as const, priority: 10, acquisition: { mode: 'ask' }, blocking: false },
  { key: 'tenure', label: 'Tenure', stage: 'post_assurance' as const, priority: 5, acquisition: { mode: 'retrieve' }, residentAskable: false },
  { key: 'inspection.completed', label: 'Inspection completed', stage: 'post_assurance' as const, acquisition: { mode: 'staff' }, residentAskable: false },
];

describe('resident journey ordering', () => {
  it('orders resident interactions without turning retrieved facts into questions', () => {
    expect(orderedResidentFacts(facts, 'post_assurance').map((fact) => fact.key)).toEqual([
      'vulnerability',
      'description',
    ]);
  });

  it('moves an eligible fact within its stage', () => {
    const moved = moveResidentFact(facts, 'description', 'up');
    expect(orderedResidentFacts(moved, 'post_assurance').map((fact) => fact.key)).toEqual([
      'description',
      'vulnerability',
    ]);
    expect(orderedResidentFacts(moved, 'pre_assurance').map((fact) => fact.key)).toEqual(['safety']);
  });

  it('moves fields inside a grouped interaction', () => {
    const groups = [{ key: 'contact', title: 'Contact', stage: 'evidence', factKeys: ['email', 'mobile'] }];
    expect(moveFactInsideGroup(groups, 'contact', 'mobile', 'up')[0].factKeys).toEqual(['mobile', 'email']);
  });

  it('moves groups only inside the same stage', () => {
    const groups = [
      { key: 'a', title: 'A', stage: 'post_assurance', priority: 10, factKeys: [] },
      { key: 'b', title: 'B', stage: 'post_assurance', priority: 20, factKeys: [] },
      { key: 'c', title: 'C', stage: 'evidence', priority: 10, factKeys: [] },
    ];
    const moved = moveJourneyGroup(groups, 'b', 'up');
    expect(moved.find((group) => group.key === 'b')?.priority).toBe(10);
    expect(moved.find((group) => group.key === 'a')?.priority).toBe(20);
    expect(moved.find((group) => group.key === 'c')?.priority).toBe(10);
  });
});

describe('submission data projection', () => {
  it('normalises architect acquisition values', () => {
    expect(normaliseAcquisition('staff_capture')).toBe('staff');
    expect(normaliseAcquisition('retrieve-and-confirm')).toBe('confirm');
    expect(normaliseAcquisition('human review')).toBe('human_review');
  });

  it('treats an unbacked confirmation as resident input rather than an impossible connector read', () => {
    expect(journeyAcquisition({
      key: 'complaint.confirm_submission',
      label: 'I confirm the information is accurate',
      residentAskable: true,
      acquisition: { mode: 'confirm' },
    })).toBe('ask');

    expect(journeyAcquisition({
      key: 'tenancy.address',
      label: 'Confirm your address',
      residentAskable: true,
      acquisition: { mode: 'confirm', capabilityId: 'mri.tenancy.read' },
    })).toBe('confirm');
  });

  it('distinguishes data available at submission from later operational facts', () => {
    const rows = submissionDataRows([
      ...facts,
      {
        key: 'photos',
        label: 'Photographs',
        stage: 'evidence',
        valueType: 'attachment',
        acquisition: { mode: 'evidence' },
        sensitive: true,
        caseMappings: [{ caseTypeKey: 'damp_mould', propertyKey: 'evidence' }],
      },
    ]);
    expect(rows.find((row) => row.key === 'tenure')?.availability).toBe('always');
    expect(rows.find((row) => row.key === 'inspection.completed')?.availability).toBe('not_at_submission');
    expect(rows.find((row) => row.key === 'photos')).toMatchObject({
      acquisition: 'evidence',
      source: 'Resident',
      sensitive: true,
      editable: true,
    });
  });
});
