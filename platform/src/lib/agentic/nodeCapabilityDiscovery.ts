import type { CapabilityDefinition, JsonSchema } from '@/types/agentic';

export interface CanvasCapabilityNode {
  id: string;
  type?: string;
  data?: Record<string, unknown>;
}

export interface DiscoveredCapability extends CapabilityDefinition {
  capabilityKey: string;
  canvasNodeId: string;
  sourceLabel: string;
  sourceReference: Record<string, unknown>;
}

const EMPTY_INPUT: JsonSchema = {
  type: 'object',
  properties: {},
  additionalProperties: false,
};

const GENERIC_OUTPUT: JsonSchema = {
  type: 'object',
  properties: {
    records: { type: 'array', items: { type: 'object' } },
    data: { type: 'object' },
  },
};

function slug(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function nodeLabel(node: CanvasCapabilityNode): string {
  const label = node.data?.label;
  return typeof label === 'string' && label.trim() ? label.trim() : node.type ?? 'Capability';
}

function sourceId(node: CanvasCapabilityNode): string {
  const source = node.data?.source ?? node.data?.channel ?? node.data?.policyId;
  return typeof source === 'string' && source.trim() ? source.trim() : node.id;
}

function discoverDataSource(node: CanvasCapabilityNode): DiscoveredCapability {
  const label = nodeLabel(node);
  const source = sourceId(node);
  return {
    id: `node.${node.id}.read`,
    version: '1',
    capabilityKey: `node.${slug(node.id)}.read`,
    canvasNodeId: node.id,
    sourceLabel: label,
    name: `Read from ${label}`,
    description: `Retrieve the data configured by the ${label} node within the current procedure and execution scope.`,
    provider: { type: 'node', id: node.id },
    effect: 'read',
    risk: 'low',
    dataSensitivity: 'personal',
    defaultAuthority: 'inspect',
    inputSchema: isSchema(node.data?.agentInputSchema) ? node.data!.agentInputSchema as JsonSchema : EMPTY_INPUT,
    outputSchema: isSchema(node.data?.agentOutputSchema) ? node.data!.agentOutputSchema as JsonSchema : GENERIC_OUTPUT,
    dryRunSupported: true,
    dryRunRequired: false,
    idempotent: true,
    reversible: true,
    timeoutSeconds: 30,
    certification: 'declared',
    auditBehaviour: 'Record the scoped query, returned record count, source node and redacted result summary.',
    sourceReference: { nodeId: node.id, nodeType: node.type, source },
  };
}

function discoverPolicy(node: CanvasCapabilityNode): DiscoveredCapability {
  const label = nodeLabel(node);
  const policyId = sourceId(node);
  return {
    id: `node.${node.id}.policy_controls`,
    version: '1',
    capabilityKey: `node.${slug(node.id)}.retrieve_policy_controls`,
    canvasNodeId: node.id,
    sourceLabel: label,
    name: `Retrieve controls from ${label}`,
    description: 'Retrieve the controls and provenance already bound to this procedure. This capability does not decide whether the controls are satisfied.',
    provider: { type: 'node', id: node.id },
    effect: 'read',
    risk: 'low',
    dataSensitivity: 'operational',
    defaultAuthority: 'inspect',
    inputSchema: EMPTY_INPUT,
    outputSchema: {
      type: 'object',
      required: ['controls'],
      properties: {
        controls: { type: 'array', items: { type: 'object' } },
        policyVersion: { type: 'string' },
      },
    },
    dryRunSupported: true,
    idempotent: true,
    reversible: true,
    timeoutSeconds: 15,
    certification: 'declared',
    auditBehaviour: 'Record policy pack, release, control identifiers and provenance returned to the agent.',
    sourceReference: { nodeId: node.id, nodeType: node.type, policyId },
  };
}

function discoverCurrentContext(node: CanvasCapabilityNode): DiscoveredCapability {
  const label = nodeLabel(node);
  return {
    id: `node.${node.id}.current_context`,
    version: '1',
    capabilityKey: `node.${slug(node.id)}.read_current_context`,
    canvasNodeId: node.id,
    sourceLabel: label,
    name: `Read ${label} context`,
    description: 'Read the already-produced output of an ancestor node. This never re-executes that node or expands the agent scope.',
    provider: { type: 'node', id: node.id },
    effect: 'read',
    risk: 'low',
    dataSensitivity: 'personal',
    defaultAuthority: 'inspect',
    inputSchema: EMPTY_INPUT,
    outputSchema: GENERIC_OUTPUT,
    dryRunSupported: true,
    idempotent: true,
    reversible: true,
    timeoutSeconds: 5,
    certification: 'declared',
    auditBehaviour: 'Record the ancestor node identifier and the fields disclosed to the agent.',
    sourceReference: { nodeId: node.id, nodeType: node.type, mode: 'ancestor_snapshot' },
  };
}

function isSchema(value: unknown): value is JsonSchema {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function discoverReadCapabilities(nodes: CanvasCapabilityNode[]): DiscoveredCapability[] {
  return nodes.flatMap((node) => {
    if (node.type === 'dataSourceNode') return [discoverDataSource(node)];
    if (node.type === 'policyGateNode') return [discoverPolicy(node)];
    if (node.data?.exposeToOutcomeAgent === true) return [discoverCurrentContext(node)];
    return [];
  });
}

/** Node types whose output an Outcome Agent could usefully read, once exposed. */
const EXPOSABLE_NODE_TYPES = new Set([
  'dataSourceNode',
  'thinkNode',
  'intelligenceNode',
  'policyGateNode',
  'serviceSubmissionNode',
  'conversationTriggerNode',
  'triggerNode',
  'systemUpdateNode',
  'aggregatorNode',
  'captureClarifyNode',
]);

export interface ExposableNode {
  nodeId: string;
  nodeType: string;
  label: string;
  /** Already marked readable by the agent. */
  exposed: boolean;
  /** Discovered without needing an explicit opt-in (data sources, policy gates). */
  implicit: boolean;
}

/**
 * Upstream nodes a designer may offer to the agent. Discovery deliberately
 * requires an opt-in for most node types — reading another step's working output
 * is a governance decision, not a default — so the modal needs the candidates
 * as well as the ones already approved.
 */
export function exposableNodes(nodes: CanvasCapabilityNode[]): ExposableNode[] {
  return nodes.flatMap((node) => {
    const type = node.type ?? '';
    if (!EXPOSABLE_NODE_TYPES.has(type)) return [];
    const implicit = type === 'dataSourceNode' || type === 'policyGateNode';
    return [{
      nodeId: node.id,
      nodeType: type,
      label: nodeLabel(node),
      exposed: implicit || node.data?.exposeToOutcomeAgent === true,
      implicit,
    }];
  });
}

/**
 * Registry rows for the capabilities a Procedure's canvas implies. Discovery
 * proposes; `capability-registry` certifies on registration. Keeping those two
 * steps distinct is what lets a workspace administrator suspend a capability
 * without the canvas quietly re-enabling it.
 */
export function toRegistrySyncPayload(capabilities: DiscoveredCapability[]): Array<Record<string, unknown>> {
  return capabilities.map((capability) => ({
    name: capability.name,
    capability_key: capability.capabilityKey,
    description: capability.description,
    provider_id: capability.canvasNodeId,
    data_sensitivity: capability.dataSensitivity,
    input_schema: capability.inputSchema,
    output_schema: capability.outputSchema,
    audit_behaviour: capability.auditBehaviour,
    source_reference: { ...capability.sourceReference, sourceLabel: capability.sourceLabel },
  }));
}

export function agentReadableAncestorNodeIds(nodes: CanvasCapabilityNode[]): Set<string> {
  return new Set(discoverReadCapabilities(nodes).map((capability) => capability.canvasNodeId));
}