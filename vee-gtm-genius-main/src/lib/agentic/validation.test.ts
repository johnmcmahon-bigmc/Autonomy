import { describe, expect, it } from 'vitest';
import {
  validateAgentContract,
  validateCapabilityDefinition,
} from './validation';

const validContract = {
  id: 'repair-enquiry-agent',
  version: 1,
  status: 'draft',
  label: 'Resolve repair enquiry',
  objective: 'Resolve the resident enquiry or create the correct next action.',
  scope: {
    organisationId: 'org-1',
    serviceAreaId: 'housing',
    procedureReleaseId: 'procedure-release-1',
    caseBinding: 'current_case',
    personBinding: { source: 'trigger.residentId', requiredAuthentication: 'A2' },
    propertyBinding: { source: 'trigger.propertyId', requiredAuthentication: 'A1' },
    objectTypes: ['Tenancy', 'WorkOrder'],
    maximumRecords: 20,
  },
  capabilities: [
    {
      capabilityId: 'mri.read_current_repairs',
      capabilityVersion: '1.0.0',
      authority: 'inspect',
    },
  ],
  boundaries: {
    must: ['Use verified records.'],
    mustNot: ['Change repair priority.'],
  },
  limits: {
    maxActions: 12,
    maxCapabilityCalls: 10,
    maxClarificationTurns: 4,
    maxWrites: 0,
    maxDurationSeconds: 600,
    maxCredits: 100,
    maxConsecutiveErrors: 2,
  },
  completion: {
    criteria: [
      {
        id: 'resident-informed',
        description: 'The resident has been given a verified answer or next step.',
        verification: { type: 'state', path: 'residentInformed', equals: true },
        mandatory: true,
        onFailure: 'escalate',
      },
    ],
    terminalStates: ['resolved', 'escalated'],
  },
  escalation: {
    conditions: ['Records conflict.'],
    capabilityId: 'autonomy.request_officer_decision',
    timeoutSeconds: 86400,
  },
  modelProfile: 'balanced',
};

describe('validateAgentContract', () => {
  it('accepts a bounded read-only contract', () => {
    const result = validateAgentContract(validContract);
    expect(result.success).toBe(true);
  });

  it('rejects duplicate capability grants', () => {
    const result = validateAgentContract({
      ...validContract,
      capabilities: [validContract.capabilities[0], validContract.capabilities[0]],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.issues.some((issue) => issue.path === 'capabilities')).toBe(true);
    }
  });

  it('requires an approval policy for approval-required authority', () => {
    const result = validateAgentContract({
      ...validContract,
      capabilities: [{
        capabilityId: 'mri.cancel_repair',
        capabilityVersion: '1.0.0',
        authority: 'approval_required',
      }],
    });
    expect(result.success).toBe(false);
  });
});

describe('validateCapabilityDefinition', () => {
  it('rejects autonomous writes without idempotency', () => {
    const result = validateCapabilityDefinition({
      id: 'mri.append_note',
      version: '1.0.0',
      name: 'Append repair note',
      description: 'Append a factual note to the current repair.',
      provider: { type: 'connector', id: 'mri_housing' },
      effect: 'write',
      risk: 'medium',
      dataSensitivity: 'personal',
      minimumAuthentication: 'A2',
      defaultAuthority: 'perform',
      inputSchema: { type: 'object' },
      outputSchema: { type: 'object' },
      dryRunSupported: true,
      dryRunRequired: true,
      idempotent: false,
      certification: 'autonomous_ready',
    });
    expect(result.success).toBe(false);
  });
});
