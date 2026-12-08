import { describe, expect, it } from 'vitest';
import {
  accessLabel, requiresVerification, serviceDesignOutstanding, suggestAccessRequirements,
} from './serviceAccessPresets';
import type { ServiceAccessRequirement } from '@/hooks/useServiceAccessDesign';

function saved(patch: Partial<ServiceAccessRequirement>): ServiceAccessRequirement {
  return {
    id: 'requirement',
    service_id: 'service',
    procedure_id: null,
    connector_key: 'mri_housing',
    dataset_key: null,
    capability_key: 'read_rent_account',
    label: 'Rent account',
    description: '',
    runtime_scope: 'resident',
    availability: 'available_filtered',
    minimum_identity_assurance: 'I2',
    required_relationships: [],
    required_resource_bindings: [{ resourceType: 'rent account' }],
    accepted_proof_methods: [],
    action_confirmation_required: false,
    permitted_output_fields: [],
    prohibited_output_fields: [],
    fallback: 'step_up',
    purpose: '',
    source: 'administrator',
    review_status: 'confirmed',
    ...patch,
  };
}

const suggestions = suggestAccessRequirements([], [
  { connectorKey: 'mri_housing', capabilityKey: 'read_rent_account', label: 'rent account balance' },
  { connectorKey: 'autonomy_cases', capabilityKey: 'report_repair', label: 'report a repair' },
], []);

describe('Access presets', () => {
  it('uses business language for each level', () => {
    expect(accessLabel('public')).toBe('No sign-in needed');
    expect(accessLabel('record')).toBe('Verify the person and link the record');
    expect(accessLabel('staff')).toBe('Staff only');
  });

  it('only treats identity-bearing presets as requiring verification', () => {
    expect(requiresVerification('public')).toBe(false);
    expect(requiresVerification('staff')).toBe(false);
    expect(requiresVerification('contact')).toBe(true);
    expect(requiresVerification('strong_record')).toBe(true);
  });

  it('suggests a record link for rent account data', () => {
    const rent = suggestions.find((item) => item.capabilityKey === 'read_rent_account')!;
    expect(rent.preset).toBe('record');
    expect(rent.resourceType).toBe('rent account');
  });
});

describe('Service design outstanding work', () => {
  it('counts unconfirmed access suggestions', () => {
    const outstanding = serviceDesignOutstanding({
      accessSuggestions: suggestions,
      savedAccess: [],
      interactionSuggestions: [],
      savedInteractions: [],
      authenticationMethodCount: 1,
    });
    expect(outstanding.unconfirmedAccessCount).toBe(2);
  });

  it('clears access work once every suggestion is saved', () => {
    const outstanding = serviceDesignOutstanding({
      accessSuggestions: suggestions,
      savedAccess: [
        saved({}),
        saved({ id: 'b', connector_key: 'autonomy_cases', capability_key: 'report_repair', availability: 'available', minimum_identity_assurance: 'I0', required_resource_bindings: [] }),
      ],
      interactionSuggestions: [],
      savedInteractions: [],
      authenticationMethodCount: 1,
    });
    expect(outstanding.unconfirmedAccessCount).toBe(0);
  });

  it('flags verification as unresolved when no way to verify someone exists', () => {
    const outstanding = serviceDesignOutstanding({
      accessSuggestions: suggestions,
      savedAccess: [],
      interactionSuggestions: [],
      savedInteractions: [],
      authenticationMethodCount: 0,
    });
    expect(outstanding.unresolvedVerificationCount).toBe(1);
  });

  it('counts unconfirmed experience controls', () => {
    const outstanding = serviceDesignOutstanding({
      accessSuggestions: [],
      savedAccess: [],
      interactionSuggestions: [{ requirementKey: 'evidence_upload' }, { requirementKey: 'appointment' }],
      savedInteractions: [{ requirement_key: 'evidence_upload' }],
      authenticationMethodCount: 1,
    });
    expect(outstanding.unconfirmedExperienceCount).toBe(1);
  });
});
