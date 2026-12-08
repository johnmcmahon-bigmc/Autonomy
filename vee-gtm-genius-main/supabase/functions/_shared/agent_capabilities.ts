export type CapabilityEffect = 'read' | 'transform' | 'communicate' | 'write' | 'financial' | 'human_request';

export interface AgentExecutionScope {
  organizationId: string;
  procedureReleaseId: string;
  executionId: string;
  agentRunId?: string;
  caseId?: string;
  personId?: string;
  propertyId?: string;
  authenticationLevel?: 'A0' | 'A1' | 'A2' | 'A3' | 'A4';
  allowedFields?: Record<string, string[]>;
  maximumRecords?: number;
}

export interface CapabilityInvocation {
  capabilityId: string;
  capabilityVersion: string;
  arguments: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface CapabilityObservation {
  status: 'completed' | 'blocked' | 'error';
  data?: unknown;
  summary: string;
  evidence?: Array<{ type: string; reference: string; metadata?: Record<string, unknown> }>;
  error?: { code: string; message: string; recoverable: boolean };
}

export interface ReadCapabilityContext {
  scope: AgentExecutionScope;
  runtimeContext: Record<string, unknown>;
  loadConfiguredDataSource: (
    nodeId: string,
    args: Record<string, unknown>,
    scope: AgentExecutionScope,
  ) => Promise<unknown>;
  loadPolicyControls: (
    policyId: string,
    scope: AgentExecutionScope,
  ) => Promise<unknown>;
}

export interface ReadCapabilityAdapter {
  id: string;
  effect: 'read';
  execute: (invocation: CapabilityInvocation, context: ReadCapabilityContext) => Promise<CapabilityObservation>;
}

function scopedAncestorValue(
  runtimeContext: Record<string, unknown>,
  nodeId: string,
): unknown {
  const value = runtimeContext[nodeId];
  if (value !== undefined) return value;

  for (const namespace of ['datasource', 'think', 'asset', 'aggregator', 'systemUpdate']) {
    const container = runtimeContext[namespace];
    if (container && typeof container === 'object' && nodeId in container) {
      return (container as Record<string, unknown>)[nodeId];
    }
  }
  return undefined;
}

export function createConfiguredDataSourceAdapter(nodeId: string): ReadCapabilityAdapter {
  return {
    id: `node.${nodeId}.read`,
    effect: 'read',
    async execute(invocation, context) {
      try {
        const data = await context.loadConfiguredDataSource(nodeId, invocation.arguments, context.scope);
        return {
          status: 'completed',
          data,
          summary: `Retrieved scoped data through configured node ${nodeId}.`,
          evidence: [{ type: 'capability_source', reference: nodeId, metadata: { mode: 'configured_data_source' } }],
        };
      } catch (error) {
        return {
          status: 'error',
          summary: `Could not retrieve data through configured node ${nodeId}.`,
          error: {
            code: 'data_source_failed',
            message: error instanceof Error ? error.message : String(error),
            recoverable: true,
          },
        };
      }
    },
  };
}

export function createPolicyControlsAdapter(nodeId: string, policyId: string): ReadCapabilityAdapter {
  return {
    id: `node.${nodeId}.policy_controls`,
    effect: 'read',
    async execute(_invocation, context) {
      try {
        const data = await context.loadPolicyControls(policyId, context.scope);
        return {
          status: 'completed',
          data,
          summary: `Retrieved controls bound to policy ${policyId}.`,
          evidence: [{ type: 'policy', reference: policyId, metadata: { nodeId } }],
        };
      } catch (error) {
        return {
          status: 'error',
          summary: `Could not retrieve controls for policy ${policyId}.`,
          error: {
            code: 'policy_retrieval_failed',
            message: error instanceof Error ? error.message : String(error),
            recoverable: false,
          },
        };
      }
    },
  };
}

export function createAncestorSnapshotAdapter(nodeId: string): ReadCapabilityAdapter {
  return {
    id: `node.${nodeId}.current_context`,
    effect: 'read',
    async execute(_invocation, context) {
      const data = scopedAncestorValue(context.runtimeContext, nodeId);
      if (data === undefined) {
        return {
          status: 'blocked',
          summary: `No completed ancestor output is available for ${nodeId}.`,
          error: { code: 'ancestor_output_unavailable', message: 'The source node has not produced an output in this execution.', recoverable: true },
        };
      }
      return {
        status: 'completed',
        data,
        summary: `Read the approved ancestor output from ${nodeId}.`,
        evidence: [{ type: 'node_output', reference: nodeId }],
      };
    },
  };
}

export class ReadCapabilityRegistry {
  private readonly adapters = new Map<string, ReadCapabilityAdapter>();

  register(adapter: ReadCapabilityAdapter): void {
    if (this.adapters.has(adapter.id)) throw new Error(`Capability adapter already registered: ${adapter.id}`);
    this.adapters.set(adapter.id, adapter);
  }

  has(capabilityId: string): boolean {
    return this.adapters.has(capabilityId);
  }

  list(): string[] {
    return [...this.adapters.keys()].sort();
  }

  async execute(invocation: CapabilityInvocation, context: ReadCapabilityContext): Promise<CapabilityObservation> {
    const adapter = this.adapters.get(invocation.capabilityId);
    if (!adapter) {
      return {
        status: 'blocked',
        summary: 'The capability is not registered in this runtime.',
        error: { code: 'capability_not_registered', message: invocation.capabilityId, recoverable: false },
      };
    }
    return adapter.execute(invocation, context);
  }
}