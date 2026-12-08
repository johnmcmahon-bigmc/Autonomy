import { describe, expect, it } from 'vitest';
import {
  defaultTriggerConfig,
  procedurePublicationCopy,
  procedureRelationshipLabel,
  procedureTriggerLabel,
  validateProcedureInput,
  validateProcedureSetup,
  type CreateProcedureInput,
  type ProcedureAuthoringProfile,
} from './procedureAuthoring';

const valid: CreateProcedureInput = {
  name: 'Prepare weekly stalled repairs report',
  intent: 'Identify stalled repairs and provide an evidenced management report.',
  relationship: 'standalone',
  serviceId: null,
  triggerType: 'manual',
  triggerConfig: {},
};

function profile(patch: Partial<ProcedureAuthoringProfile> = {}): ProcedureAuthoringProfile {
  return {
    procedure_id: 'procedure',
    service_id: null,
    service_name: null,
    relationship: 'standalone',
    trigger_type: 'manual',
    trigger_config: {},
    ...patch,
  };
}

describe('Procedure creation validation', () => {
  it('accepts a complete standalone manual Procedure', () => {
    expect(validateProcedureInput(valid)).toEqual([]);
  });

  it('requires an outcome as well as a name', () => {
    expect(validateProcedureInput({ ...valid, name: '', intent: '' })).toEqual([
      'Give the Procedure a name.',
      'Describe what the Procedure should achieve.',
    ]);
  });

  it('requires a Service for a linked Procedure', () => {
    expect(validateProcedureInput({ ...valid, relationship: 'service_linked' })).toContain(
      'Choose the Service this Procedure supports.',
    );
  });

  it('requires complete schedule details', () => {
    const errors = validateProcedureInput({
      ...valid,
      triggerType: 'schedule',
      triggerConfig: { cadence: 'weekly', timezone: 'Europe/London' },
    });
    expect(errors).toContain('Choose what time it should run.');
    expect(errors).toContain('Choose the day of the week.');
  });

  it('requires a named system event', () => {
    expect(validateProcedureInput({ ...valid, triggerType: 'system_event', triggerConfig: {} })).toContain(
      'Describe the system event that starts the Procedure.',
    );
  });

  it('requires an explicit caller for invoked Procedures', () => {
    expect(validateProcedureSetup({
      relationship: 'service_linked',
      serviceId: 'service',
      triggerType: 'invoked',
      triggerConfig: {},
    })).toContain('Choose what calls the Procedure.');
  });

  it('only allows Service submission triggers on Service-linked Procedures', () => {
    expect(validateProcedureSetup({
      relationship: 'standalone',
      serviceId: null,
      triggerType: 'invoked',
      triggerConfig: { invokedBy: 'service' },
    })).toContain('Link the Procedure to a Service before it can start from a Service submission.');
  });

  it('defaults linked invoked Procedures to Service submission', () => {
    expect(defaultTriggerConfig('invoked', 'service_linked')).toEqual({ invokedBy: 'service' });
    expect(defaultTriggerConfig('invoked', 'standalone')).toEqual({ invokedBy: 'procedure' });
  });
});

describe('Procedure business language', () => {
  it('describes standalone and Service-linked relationships', () => {
    expect(procedureRelationshipLabel(profile())).toBe('Standalone Procedure');
    expect(procedureRelationshipLabel(profile({ relationship: 'service_linked', service_id: 'service', service_name: 'Damp & Mould Report V2' }))).toBe('Supports Damp & Mould Report V2');
  });

  it('renders a weekly schedule without technical syntax', () => {
    expect(procedureTriggerLabel(profile({
      trigger_type: 'schedule',
      trigger_config: { cadence: 'weekly', day: 'Friday', time: '09:00', timezone: 'Europe/London' },
    }))).toBe('Every Friday at 09:00');
  });

  it('names the linked Service submission trigger explicitly', () => {
    expect(procedureTriggerLabel(profile({
      relationship: 'service_linked',
      service_id: 'service',
      service_name: 'Housing Complaints',
      trigger_type: 'invoked',
      trigger_config: { invokedBy: 'service' },
    }))).toBe('When Housing Complaints is submitted');
  });

  it('distinguishes Procedure calls from Service submissions', () => {
    expect(procedureTriggerLabel(profile({
      trigger_type: 'invoked',
      trigger_config: { invokedBy: 'procedure' },
    }))).toBe('Called by another Procedure');
  });

  it('distinguishes independent publication from Service publication', () => {
    expect(procedurePublicationCopy('live', profile())).toContain('Published independently');
    expect(procedurePublicationCopy('live', profile({ relationship: 'service_linked', service_id: 'service' }))).toContain('available to the Service release');
  });
});
