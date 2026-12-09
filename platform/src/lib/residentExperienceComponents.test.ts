import { describe, expect, it } from 'vitest';
import { availableComponentsForFact, residentRuntimeSupportsCapability } from './residentExperienceComponents';
import type { EditableContractFact } from '@/hooks/useProcedureResidentExperience';

function fact(capabilityId?: string): EditableContractFact {
  return {
    key: 'repair.job_number',
    label: 'Which repair is this about?',
    valueType: 'text',
    stage: 'post_assurance',
    priority: 10,
    blocking: true,
    residentAskable: true,
    acquisition: capabilityId ? { mode: 'confirm', capabilityId } : { mode: 'ask' },
    decisionUses: [],
    caseMappings: [],
    provenanceRefs: [],
    reviewState: 'accepted',
  };
}

describe('resident connector component execution gating', () => {
  it('offers live record confirmation for the validated MRI repair search adapter', () => {
    const keys = availableComponentsForFact(fact('mri.repairs.search')).map((item) => item.key);
    expect(keys).toContain('record_confirmation');
    expect(residentRuntimeSupportsCapability('mri.repairs.search')).toBe(true);
  });

  it('does not advertise appointment selection for MRI appointment records', () => {
    const keys = availableComponentsForFact(fact('mri.appointments.search')).map((item) => item.key);
    expect(keys).not.toContain('appointment_selection');
    expect(keys).not.toContain('record_confirmation');
    expect(residentRuntimeSupportsCapability('mri.appointments.search')).toBe(false);
  });

  it('does not expose connector-backed components without an executable capability', () => {
    const keys = availableComponentsForFact(fact()).map((item) => item.key);
    expect(keys).not.toContain('record_confirmation');
    expect(keys).not.toContain('address_lookup');
    expect(keys).not.toContain('tenancy_lookup');
    expect(keys).not.toContain('property_match');
    expect(keys).not.toContain('appointment_selection');
  });
});
