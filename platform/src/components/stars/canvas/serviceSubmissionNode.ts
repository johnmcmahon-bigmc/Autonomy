import type { Edge, Node } from '@xyflow/react';

export interface ServiceSubmissionFact {
  key: string;
  label: string;
  acquisition?: string;
  valueType?: string;
  required?: boolean;
  conditional?: boolean;
  sensitive?: boolean;
}

export interface ServiceSubmissionContext {
  enabled: boolean;
  serviceId: string;
  serviceName: string;
  serviceReleaseVersion?: number | null;
  procedureId: string;
  procedureKey: string;
  contractId?: string | null;
  contractVersion?: number | null;
  assuranceLevel?: string | null;
  facts: ServiceSubmissionFact[];
  evidenceCount: number;
  mappingStatus: 'ready' | 'incomplete' | 'unpublished';
}

export interface ServiceSubmissionNodeData extends Record<string, unknown> {
  kind: 'service_submission';
  systemManaged: true;
  label: string;
  serviceId: string;
  serviceName: string;
  serviceReleaseVersion?: number | null;
  procedureId: string;
  procedureKey: string;
  contractId?: string | null;
  contractVersion?: number | null;
  assuranceLevel?: string | null;
  availableFacts: ServiceSubmissionFact[];
  factCount: number;
  evidenceCount: number;
  mappingStatus: ServiceSubmissionContext['mappingStatus'];
}

const ENTRY_ID = 'service-submission-0';

function nodeData(context: ServiceSubmissionContext): ServiceSubmissionNodeData {
  return {
    kind: 'service_submission',
    systemManaged: true,
    label: `When ${context.serviceName} is submitted`,
    serviceId: context.serviceId,
    serviceName: context.serviceName,
    serviceReleaseVersion: context.serviceReleaseVersion,
    procedureId: context.procedureId,
    procedureKey: context.procedureKey,
    contractId: context.contractId,
    contractVersion: context.contractVersion,
    assuranceLevel: context.assuranceLevel,
    availableFacts: context.facts,
    factCount: context.facts.length,
    evidenceCount: context.evidenceCount,
    mappingStatus: context.mappingStatus,
  };
}

function isLegacyServiceTrigger(node: Node): boolean {
  if (node.type !== 'triggerNode') return false;
  const data = node.data as Record<string, unknown>;
  const sublabel = String(data.sublabel ?? data.eventSource ?? data.webhookSource ?? '').toLowerCase();
  const label = String(data.label ?? '').toLowerCase();
  return sublabel === 'citizen_form'
    || sublabel === 'service_submission'
    || label.includes('citizen web form')
    || label.includes('service submitted')
    || label.includes('form submitted');
}

function entryPosition(nodes: Node[]) {
  if (!nodes.length) return { x: 0, y: 100 };
  const minX = Math.min(...nodes.map((node) => node.position.x));
  const candidates = nodes.filter((node) => node.position.x === minX);
  const y = candidates.length ? candidates.reduce((sum, node) => sum + node.position.y, 0) / candidates.length : 100;
  return { x: minX - 280, y };
}

/**
 * Projects the authoritative Procedure relationship into the Canvas. Existing
 * legacy citizen-form trigger nodes retain their id and edges, so normalization
 * is additive and non-breaking. The resulting entry is system-managed: its
 * meaning/deletion are locked, but its visual position remains designer-owned.
 */
export function normaliseServiceSubmissionCanvas(
  nodes: Node[],
  edges: Edge[],
  context?: ServiceSubmissionContext | null,
): { nodes: Node[]; edges: Edge[] } {
  if (!context?.enabled) return { nodes, edges };

  const existing = nodes.find((node) => node.type === 'serviceSubmissionNode');
  if (existing) {
    return {
      nodes: nodes.map((node) => node.id === existing.id ? {
        ...node,
        type: 'serviceSubmissionNode',
        data: nodeData(context),
        deletable: false,
        draggable: true,
      } : node),
      edges,
    };
  }

  const legacy = nodes.find(isLegacyServiceTrigger);
  if (legacy) {
    return {
      nodes: nodes.map((node) => node.id === legacy.id ? {
        ...node,
        type: 'serviceSubmissionNode',
        data: nodeData(context),
        deletable: false,
        draggable: true,
      } : node),
      edges,
    };
  }

  const id = nodes.some((node) => node.id === ENTRY_ID) ? `${ENTRY_ID}-${context.procedureId}` : ENTRY_ID;
  const roots = nodes.filter((node) => !edges.some((edge) => edge.target === node.id));
  const entry: Node = {
    id,
    type: 'serviceSubmissionNode',
    position: entryPosition(nodes),
    data: nodeData(context),
    deletable: false,
    draggable: true,
  };
  const entryEdges = roots.map((root, index) => ({
    id: `e-${id}-${root.id}-${index}`,
    source: id,
    target: root.id,
    animated: true,
  }));
  return { nodes: [entry, ...nodes], edges: [...entryEdges, ...edges] };
}

export function serviceSubmissionVariables(node: Node): Array<{ id: string; label: string; sourceGroup: string }> {
  if (node.type !== 'serviceSubmissionNode') return [];
  const data = node.data as ServiceSubmissionNodeData;
  const facts = Array.isArray(data.availableFacts) ? data.availableFacts : [];
  return [
    { id: `${node.id}.submission_id`, label: 'Submission ID', sourceGroup: 'Service submission' },
    { id: `${node.id}.submitted_at`, label: 'Submitted at', sourceGroup: 'Service submission' },
    ...facts.map((fact) => ({
      id: `${node.id}.facts.${fact.key}`,
      label: fact.label || fact.key,
      sourceGroup: 'Resident experience',
    })),
  ];
}

export function serviceSubmissionReadiness(
  nodes: Node[],
  context?: ServiceSubmissionContext | null,
): string[] {
  if (!context?.enabled) return [];
  const entries = nodes.filter((node) => node.type === 'serviceSubmissionNode');
  const errors: string[] = [];
  if (entries.length === 0) errors.push('Add the system-managed Service submission entry to this Procedure.');
  if (entries.length > 1) errors.push('This Procedure can contain only one Service submission entry.');
  if (context.mappingStatus === 'unpublished') errors.push('Publish the Resident Experience contract before this Procedure can start from the Service.');
  if (context.mappingStatus === 'incomplete') errors.push('Complete the resident submission mapping before publishing this Procedure.');
  return errors;
}
