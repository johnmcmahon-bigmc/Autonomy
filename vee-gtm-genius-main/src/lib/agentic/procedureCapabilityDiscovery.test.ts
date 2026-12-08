import { describe, expect, it } from 'vitest';
import { publishedProcedureToDraftCapability } from './procedureCapabilityDiscovery';

const release = {
  starDefinitionId: 'star-1',
  procedureReleaseId: 'repair-enquiry-release',
  procedureVersion: 3,
  name: 'Resolve repair enquiry',
  organizationId: 'org-1',
  status: 'published' as const,
  inputSchema: {
    type: 'object',
    required: ['caseId'],
    properties: { caseId: { type: 'string' } },
  },
  outputSchema: {
    type: 'object',
    required: ['status'],
    properties: { status: { type: 'string' }, evidenceIds: { type: 'array', items: { type: 'string' } } },
  },
};

describe('publishedProcedureToDraftCapability', () => {
  it('creates a declared, propose-only procedure capability', () => {
    const capability = publishedProcedureToDraftCapability(release);

    expect(capability).toMatchObject({
      capabilityKey: 'procedure.repair_enquiry_release.v3',
      provider: { type: 'procedure', id: 'repair-enquiry-release' },
      effect: 'write',
      defaultAuthority: 'propose',
      certification: 'declared',
      dryRunRequired: true,
      idempotent: true,
      bindingDefaults: { maximumNestedDepth: 3, timeoutSeconds: 900, enabled: false },
    });
  });

  it('requires typed object schemas', () => {
    expect(() => publishedProcedureToDraftCapability({
      ...release,
      inputSchema: { type: 'string' },
    })).toThrow('inputSchema must declare type=object');
  });

  it('rejects unbounded nesting', () => {
    expect(() => publishedProcedureToDraftCapability({
      ...release,
      maximumNestedDepth: 6,
    })).toThrow('maximumNestedDepth must be between 1 and 5');
  });

  it('never enables the database binding automatically', () => {
    const capability = publishedProcedureToDraftCapability({ ...release, maximumNestedDepth: 1 });
    expect(capability.bindingDefaults.enabled).toBe(false);
    expect(capability.certification).toBe('declared');
  });
});