import { describe, expect, it } from 'vitest';
import { discoverReadCapabilities, exposableNodes, toRegistrySyncPayload } from './nodeCapabilityDiscovery';

describe('discoverReadCapabilities', () => {
  it('discovers data source and policy capabilities but not write nodes', () => {
    const capabilities = discoverReadCapabilities([
      { id: 'mri', type: 'dataSourceNode', data: { label: 'MRI Housing', source: 'mri_housing' } },
      { id: 'policy', type: 'policyGateNode', data: { label: 'Awaab controls', policyId: 'pack-v2' } },
      { id: 'update', type: 'systemUpdateNode', data: { label: 'Create repair' } },
    ]);

    expect(capabilities).toHaveLength(2);
    expect(capabilities.map((item) => item.effect)).toEqual(['read', 'read']);
    expect(capabilities.every((item) => item.certification === 'declared')).toBe(true);
  });

  it('exposes ancestor snapshots only when explicitly approved', () => {
    const capabilities = discoverReadCapabilities([
      { id: 'think-private', type: 'thinkNode', data: { label: 'Private reasoning' } },
      { id: 'triage', type: 'thinkNode', data: { label: 'Triage result', exposeToOutcomeAgent: true } },
    ]);

    expect(capabilities).toHaveLength(1);
    expect(capabilities[0].canvasNodeId).toBe('triage');
    expect(capabilities[0].sourceReference).toMatchObject({ mode: 'ancestor_snapshot' });
  });

  it('uses configured schemas without making them executable', () => {
    const capabilities = discoverReadCapabilities([
      {
        id: 'case-read',
        type: 'dataSourceNode',
        data: {
          label: 'Autonomy Cases',
          agentInputSchema: { type: 'object', required: ['caseId'], properties: { caseId: { type: 'string' } } },
          agentOutputSchema: { type: 'object', properties: { status: { type: 'string' } } },
        },
      },
    ]);

    expect(capabilities[0].inputSchema).toMatchObject({ required: ['caseId'] });
    expect(capabilities[0].certification).toBe('declared');
  });
});

describe('exposableNodes', () => {
  const canvas = [
    { id: 'mri', type: 'dataSourceNode', data: { label: 'MRI Housing' } },
    { id: 'triage', type: 'thinkNode', data: { label: 'Classify complaint' } },
    { id: 'case', type: 'systemUpdateNode', data: { label: 'Create Autonomy case', exposeToOutcomeAgent: true } },
    { id: 'notify', type: 'deliveryNode', data: { label: 'Send email' } },
  ];

  it('offers context-producing nodes and ignores delivery', () => {
    const candidates = exposableNodes(canvas);
    expect(candidates.map((item) => item.nodeId)).toEqual(['mri', 'triage', 'case']);
  });

  it('marks data sources as implicitly available and others as opt-in', () => {
    const candidates = exposableNodes(canvas);
    const byId = Object.fromEntries(candidates.map((item) => [item.nodeId, item]));
    expect(byId.mri).toMatchObject({ implicit: true, exposed: true });
    // Reading another step's working output is a decision a designer makes.
    expect(byId.triage).toMatchObject({ implicit: false, exposed: false });
    expect(byId.case).toMatchObject({ implicit: false, exposed: true });
  });
});

describe('toRegistrySyncPayload', () => {
  it('produces registry rows without asserting a certification', () => {
    // Discovery proposes; the registry certifies on registration. Anything that
    // let the canvas certify itself would make suspension meaningless.
    const payload = toRegistrySyncPayload(discoverReadCapabilities([
      { id: 'mri', type: 'dataSourceNode', data: { label: 'MRI Housing', source: 'mri_housing' } },
    ]));

    expect(payload).toHaveLength(1);
    expect(payload[0]).toMatchObject({
      capability_key: 'node.mri.read',
      provider_id: 'mri',
      data_sensitivity: 'personal',
    });
    expect(payload[0].source_reference).toMatchObject({ nodeId: 'mri', sourceLabel: 'MRI Housing' });
    expect(payload[0].certification).toBeUndefined();
    expect(String(payload[0].audit_behaviour)).toContain('redacted');
  });
});