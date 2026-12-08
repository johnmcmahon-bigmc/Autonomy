import { describe, expect, it } from 'vitest';
import type { Edge, Node } from '@xyflow/react';
import {
  normaliseServiceSubmissionCanvas,
  serviceSubmissionReadiness,
  serviceSubmissionVariables,
  type ServiceSubmissionContext,
} from './serviceSubmissionNode';

const context: ServiceSubmissionContext = {
  enabled: true,
  serviceId: 'service-1',
  serviceName: 'Damp & Mould Report v2',
  procedureId: 'procedure-1',
  procedureKey: 'damp-mould-report-v2',
  contractId: 'contract-1',
  contractVersion: 3,
  assuranceLevel: 'property_match',
  facts: [
    { key: 'property.reference', label: 'Property', acquisition: 'confirm', required: true },
    { key: 'hazard.description', label: 'Problem description', acquisition: 'ask', required: true },
  ],
  evidenceCount: 1,
  mappingStatus: 'ready',
};

describe('Service submission Canvas entry', () => {
  it('converts a legacy citizen form trigger while preserving edges and allowing layout changes', () => {
    const nodes: Node[] = [
      { id: 'trigger-0', type: 'triggerNode', position: { x: 0, y: 100 }, data: { label: 'Citizen web form submitted', sublabel: 'citizen_form' } },
      { id: 'case-1', type: 'systemUpdateNode', position: { x: 280, y: 100 }, data: { label: 'Create Autonomy case' } },
    ];
    const edges: Edge[] = [{ id: 'e-1', source: 'trigger-0', target: 'case-1' }];
    const result = normaliseServiceSubmissionCanvas(nodes, edges, context);
    expect(result.nodes[0]).toMatchObject({ id: 'trigger-0', type: 'serviceSubmissionNode', deletable: false, draggable: true });
    expect(result.nodes[0].data).toMatchObject({ serviceName: 'Damp & Mould Report v2', contractVersion: 3, factCount: 2 });
    expect(result.edges).toEqual(edges);
  });

  it('preserves a designer-moved entry position during normalization', () => {
    const nodes: Node[] = [
      { id: 'service-submission-0', type: 'serviceSubmissionNode', position: { x: 420, y: 640 }, data: {} },
      { id: 'case-1', type: 'systemUpdateNode', position: { x: 700, y: 640 }, data: { label: 'Create Autonomy case' } },
    ];
    const result = normaliseServiceSubmissionCanvas(nodes, [{ id: 'e-1', source: 'service-submission-0', target: 'case-1' }], context);
    expect(result.nodes[0]).toMatchObject({ position: { x: 420, y: 640 }, deletable: false, draggable: true });
  });

  it('adds an entry and connects it to root nodes when no legacy trigger exists', () => {
    const nodes: Node[] = [{ id: 'case-1', type: 'systemUpdateNode', position: { x: 280, y: 100 }, data: { label: 'Create Autonomy case' } }];
    const result = normaliseServiceSubmissionCanvas(nodes, [], context);
    expect(result.nodes[0]).toMatchObject({ type: 'serviceSubmissionNode', deletable: false, draggable: true });
    expect(result.edges[0]).toMatchObject({ source: result.nodes[0].id, target: 'case-1' });
  });

  it('exposes semantic facts as ancestor variables', () => {
    const result = normaliseServiceSubmissionCanvas([], [], context);
    expect(serviceSubmissionVariables(result.nodes[0]).map((variable) => variable.id)).toContain('service-submission-0.facts.property.reference');
  });

  it('blocks an unpublished contract', () => {
    expect(serviceSubmissionReadiness([], { ...context, mappingStatus: 'unpublished' })).toEqual(expect.arrayContaining([
      expect.stringContaining('entry'),
      expect.stringContaining('Publish the Resident Experience contract'),
    ]));
  });
});
