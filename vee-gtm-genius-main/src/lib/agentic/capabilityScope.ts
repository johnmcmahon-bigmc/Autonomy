import type { CapabilityRegistryRecord } from '@/services/capabilityRegistryService';

export interface ScopedCapability {
  capability: CapabilityRegistryRecord;
  /** Why this capability is approved for the current procedure. */
  provenance: 'canvas_node' | 'procedure_release' | 'scope_template';
  /** Present when the capability may not be offered as a usable tool. */
  issue?: string;
}

export interface CapabilityScopeInput {
  capabilities: CapabilityRegistryRecord[];
  procedureReleaseId?: string;
  /** Canvas node ids available in this procedure. */
  nodeIds: string[];
  /** Node ids reachable upstream of the agent node. */
  ancestorNodeIds?: string[];
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function readReference(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = text(record[key]);
    if (value) return value;
  }
  return '';
}

/**
 * Restrict the workspace capability registry to the capabilities genuinely
 * approved for this procedure. Anything unavailable, stale or uncertified is
 * returned with an explicit issue rather than presented as a usable tool.
 */
export function scopeCapabilitiesToProcedure({
  capabilities,
  procedureReleaseId,
  nodeIds,
  ancestorNodeIds,
}: CapabilityScopeInput): ScopedCapability[] {
  const canvasNodes = new Set(nodeIds);
  const ancestors = ancestorNodeIds ? new Set(ancestorNodeIds) : null;

  const scoped: ScopedCapability[] = [];

  for (const capability of capabilities) {
    const source = (capability.sourceReference ?? {}) as Record<string, unknown>;
    const scopeTemplate = (capability.scopeTemplate ?? {}) as Record<string, unknown>;
    const sourceNodeId = readReference(source, ['nodeId', 'node_id', 'canvasNodeId', 'canvas_node_id']);
    const sourceRelease = readReference(source, ['procedureReleaseId', 'procedure_release_id']);
    const templateRelease = readReference(scopeTemplate, ['procedureReleaseId', 'procedure_release_id', 'procedure']);

    let provenance: ScopedCapability['provenance'] | null = null;
    if (sourceNodeId && canvasNodes.has(sourceNodeId)) provenance = 'canvas_node';
    else if (procedureReleaseId && (sourceRelease === procedureReleaseId
      || (capability.provider?.type === 'procedure' && capability.provider?.id === procedureReleaseId))) provenance = 'procedure_release';
    else if (procedureReleaseId && templateRelease === procedureReleaseId) provenance = 'scope_template';

    if (!provenance) {
      // Stale node binding: it claims a canvas node that no longer exists here.
      if (sourceNodeId) {
        scoped.push({
          capability,
          provenance: 'canvas_node',
          issue: 'This capability references a node that is not on this canvas.',
        });
      }
      continue;
    }

    let issue: string | undefined;
    if (!capability.enabled) issue = 'This capability is disabled in the registry.';
    else if (capability.certification === 'declared' && capability.effect !== 'read') {
      issue = 'This capability is not certified for anything beyond inspection.';
    } else if (provenance === 'canvas_node' && ancestors && !ancestors.has(sourceNodeId)) {
      issue = 'The node providing this capability does not run before the agent.';
    }

    scoped.push({ capability, provenance, issue });
  }

  return scoped;
}

/** Node ids upstream of the given node, following edge direction. */
export function ancestorNodeIds(nodeId: string, edges: Array<{ source: string; target: string }>): string[] {
  const incoming = new Map<string, string[]>();
  for (const edge of edges) {
    incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), edge.source]);
  }
  const seen = new Set<string>();
  const queue = [...(incoming.get(nodeId) ?? [])];
  while (queue.length) {
    const current = queue.shift()!;
    if (seen.has(current)) continue;
    seen.add(current);
    queue.push(...(incoming.get(current) ?? []));
  }
  return [...seen];
}
