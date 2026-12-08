import { describe, expect, it } from 'vitest';
import { clampCompilerProposal, createSafeCompilerFallback, type AgentCompilerInput } from './compiler';

const input: AgentCompilerInput = {
  organisationId: 'org-1',
  serviceAreaId: 'housing',
  procedureReleaseId: 'release-1',
  label: 'Resolve repair enquiry',
  objective: 'Resolve an existing repair enquiry or escalate it safely.',
  availableCapabilities: [
    {
      id: 'read-repair', version: '1', name: 'Read repair', description: '', provider: { type: 'connector', id: 'mri' },
      effect: 'read', risk: 'low', dataSensitivity: 'personal', inputSchema: {}, outputSchema: {}, certification: 'read_ready', auditBehaviour: 'Log reads.',
    },
    {
      id: 'close-repair', version: '1', name: 'Close repair', description: '', provider: { type: 'connector', id: 'mri' },
      effect: 'write', risk: 'high', dataSensitivity: 'personal', inputSchema: {}, outputSchema: {}, certification: 'autonomous_ready', idempotent: true, auditBehaviour: 'Log writes.',
    },
  ],
};

describe('Agent Contract compiler safeguards', () => {
  it('builds a read-only conservative fallback', () => {
    const proposal = createSafeCompilerFallback(input);
    expect(proposal.contract.limits.maxWrites).toBe(0);
    expect(proposal.contract.capabilities).toEqual([
      expect.objectContaining({ capabilityId: 'read-repair', authority: 'inspect' }),
      expect.objectContaining({ capabilityId: 'close-repair', authority: 'prohibited' }),
    ]);
  });

  it('removes unknown tools and clamps excessive authority', () => {
    const baseline = createSafeCompilerFallback(input);
    const candidate = structuredClone(baseline);
    candidate.contract.scope.organisationId = 'other-org';
    candidate.contract.limits.maxWrites = 50;
    candidate.contract.capabilities = [
      { capabilityId: 'read-repair', capabilityVersion: '1', authority: 'perform' },
      { capabilityId: 'unknown', capabilityVersion: '1', authority: 'perform' },
    ];

    const clamped = clampCompilerProposal(input, candidate);
    expect(clamped.contract.scope.organisationId).toBe('org-1');
    expect(clamped.contract.limits.maxWrites).toBe(0);
    expect(clamped.contract.capabilities).toEqual([
      expect.objectContaining({ capabilityId: 'read-repair', authority: 'inspect' }),
    ]);
  });
});