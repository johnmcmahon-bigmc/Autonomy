import type { CapabilityDefinition, JsonSchema } from '@/types/agentic';

export interface SystemUpdateNodeLike {
  id: string;
  type?: string;
  data?: Record<string, unknown>;
}

export interface ProposedSystemUpdateCapability extends CapabilityDefinition {
  capabilityKey: string;
  canvasNodeId: string;
  sourceReference: Record<string, unknown>;
  proposalOnly: true;
}

function slug(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function schema(value: unknown): JsonSchema {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as JsonSchema
    : { type: 'object', properties: {}, additionalProperties: false };
}

export function discoverProposeOnlySystemUpdateCapabilities(nodes: SystemUpdateNodeLike[]): ProposedSystemUpdateCapability[] {
  return nodes.flatMap((node) => {
    if (node.type !== 'systemUpdateNode') return [];
    const data = node.data ?? {};
    const label = typeof data.label === 'string' ? data.label : 'System update';
    const providerId = String(data.channel ?? data.connectorId ?? data.tool ?? node.id);
    const action = String(data.logicalAction ?? data.action ?? 'update');
    const object = String(data.primaryObject ?? data.object ?? 'record');
    const dryRunSupported = data.dryRunSupported === true || data.previewOnly === true || data.dryRun === true;

    return [{
      id: `node.${node.id}.propose`,
      version: '1',
      capabilityKey: `node.${slug(node.id)}.propose_${slug(action)}_${slug(object)}`,
      canvasNodeId: node.id,
      sourceReference: { nodeId: node.id, nodeType: node.type, providerId, action, object },
      proposalOnly: true as const,
      name: `Propose: ${label}`,
      description: `Prepare and validate the configured ${action} transaction for ${object}. This capability never executes the transaction.`,
      provider: { type: 'node' as const, id: node.id },
      effect: 'write' as const,
      risk: data.risk === 'high' || data.risk === 'critical' ? data.risk : 'medium',
      dataSensitivity: data.dataSensitivity === 'special_category' ? 'special_category' as const : 'personal' as const,
      minimumAuthentication: typeof data.minimumAuthentication === 'string' ? data.minimumAuthentication as CapabilityDefinition['minimumAuthentication'] : undefined,
      defaultAuthority: 'propose' as const,
      inputSchema: schema(data.inputSchema ?? data.payloadSchema),
      outputSchema: {
        type: 'object',
        required: ['valid', 'preview'],
        properties: {
          valid: { type: 'boolean' },
          preview: { type: 'object' },
          warnings: { type: 'array', items: { type: 'string' } },
          requiredApproval: { type: 'boolean' },
        },
      },
      dryRunSupported,
      dryRunRequired: true,
      idempotent: data.idempotent === true,
      reversible: data.reversible === true,
      timeoutSeconds: 30,
      certification: 'declared' as const,
      auditBehaviour: 'Record the mapped source values, validated transaction preview, warnings and approval requirement. Do not send the payload to the external system.',
    }];
  });
}

export interface ProposedTransaction {
  capabilityId: string;
  capabilityVersion: string;
  providerId: string;
  action: string;
  object: string;
  payload: Record<string, unknown>;
  valid: boolean;
  warnings: string[];
  requiredApproval: boolean;
  executable: false;
}

export function buildProposedTransaction(
  capability: ProposedSystemUpdateCapability,
  input: Record<string, unknown>,
): ProposedTransaction {
  const warnings: string[] = [];
  if (!capability.dryRunSupported) warnings.push('The connector does not currently support a verified dry run.');
  if (!capability.idempotent) warnings.push('The underlying write is not certified as idempotent.');
  const source = capability.sourceReference;
  return {
    capabilityId: capability.id,
    capabilityVersion: capability.version,
    providerId: String(source.providerId),
    action: String(source.action),
    object: String(source.object),
    payload: structuredClone(input),
    valid: Object.keys(input).length > 0,
    warnings,
    requiredApproval: true,
    executable: false,
  };
}