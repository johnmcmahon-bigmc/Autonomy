import type { Edge, Node } from '@xyflow/react';
import { getAvailableVariables, type CanvasVariable } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';

export type ConnectorValueMapping = { mode: 'variable' | 'literal'; value: unknown };

export interface ConnectorCapabilityConfig {
  capabilityId: string;
  operation: string;
  inputMappings: Record<string, ConnectorValueMapping>;
  requiredInputs: string[];
  outputFields: Array<{ key: string; label: string; schemaType: string; sensitive?: boolean }>;
  objectKeys: string[];
  runtimeSupport?: 'live' | 'profile_required';
}

function candidateFields(node: Node) {
  const data = (node.data ?? {}) as Record<string, any>;
  const result: Array<{ key: string; label: string }> = [];

  // An Outcome Agent's fields are the artefacts it promised to hand back, so a
  // downstream node can pick "Draft Stage 1 response" from the variable list
  // instead of someone having to know the token by heart.
  //
  // Written artefacts point at `.body` rather than the artefact object: a
  // delivery node interpolating the whole object would put raw JSON — including
  // the agent's own caveats — into a resident's email.
  if (Array.isArray(data.deliverables)) {
    for (const deliverable of data.deliverables) {
      if (!deliverable || typeof deliverable !== 'object') continue;
      const key = String(deliverable.key ?? '');
      if (!key) continue;
      const label = String(deliverable.label ?? key);
      const prose = deliverable.format === 'markdown' || deliverable.format === 'text';
      result.push({ key: prose ? `${key}.body` : key, label });
      if (prose) result.push({ key, label: `${label} (full artefact)` });
    }
  }

  for (const value of [data.outputFields, data.selectedFields, data.availableFields, data.fields]) {
    if (!Array.isArray(value)) continue;
    for (const field of value) {
      if (typeof field === 'string') result.push({ key: field, label: field });
      else if (field && typeof field === 'object') {
        const key = String(field.key ?? field.semanticKey ?? field.id ?? field.name ?? '');
        if (key) result.push({ key, label: String(field.label ?? field.title ?? key) });
      }
    }
  }
  return result;
}

/**
 * Group an ancestor node under a *system or capability* heading (the Think
 * node pattern) rather than its free-text label, so the sidebar never shows
 * raw node ids like "gatekeepernode 1786036521521".
 */
function ancestorGroup(node: Node): string {
  const data = (node.data ?? {}) as Record<string, any>;
  const system = String(data.source ?? data.channel ?? data.provider ?? data.connector ?? '').trim();
  switch (node.type) {
    case 'thinkNode':
    case 'intelligenceNode':
      return 'Think Outputs';
    case 'aggregatorNode':
      return 'Aggregator';
    case 'triggerNode':
    case 'conversationTriggerNode':
      return 'Trigger';
    case 'gatekeeperNode':
    case 'policyGateNode':
      return 'Approvals';
    case 'outcomeAgentNode':
      return 'Agent Outputs';
    case 'reporterNode':
      return 'Reports';
    default:
      return system || 'Flow Steps';
  }
}

function nodeLabel(node: Node): string {
  const data = (node.data ?? {}) as Record<string, any>;
  const label = String(data.taskLabel ?? data.label ?? '').trim();
  if (label && !/^\w*node[\s_-]*\d{6,}$/i.test(label)) return label;
  return 'Step output';
}

export function connectorAncestorVariables(node: Node | null, nodes: Node[], edges: Edge[]): CanvasVariable[] {
  if (!node) return [];
  const upstreamIds = getUpstreamNodeIds(node.id, edges);
  const upstream = nodes.filter((candidate) => upstreamIds.has(candidate.id));
  const sources = upstream
    .filter((candidate) => candidate.type === 'dataSourceNode')
    .map((candidate) => String((candidate.data as any)?.source ?? ''))
    .filter(Boolean);
  const variables = [...getAvailableVariables(sources, upstream as any)];

  for (const ancestor of upstream) {
    const group = ancestorGroup(ancestor);
    const label = nodeLabel(ancestor);
    variables.push({
      group,
      label,
      token: `{{${ancestor.id}}}`,
      schemaType: 'text',
      description: 'Complete output from this earlier step.',
    });
    for (const field of candidateFields(ancestor)) {
      variables.push({ group, label: `${label} · ${field.label}`, token: `{{${ancestor.id}.${field.key}}}`, schemaType: 'text' });
    }
    if (ancestor.type === 'conversationTriggerNode' || ancestor.type === 'triggerNode') {
      for (const field of candidateFields(ancestor)) {
        variables.push({ group: 'Trigger', label: field.label, token: `{{trigger.${field.key}}}`, schemaType: 'text' });
      }
    }
    if (ancestor.type === 'dataSourceNode') {
      for (const field of candidateFields(ancestor)) {
        variables.push({ group, label: field.label, token: `{{datasource.${ancestor.id}.${field.key}}}`, schemaType: 'text' });
      }
    }
  }

  const seen = new Set<string>();
  return variables.filter((variable) => !seen.has(variable.token) && Boolean(seen.add(variable.token)));
}


export function groupedConnectorVariables(variables: CanvasVariable[]) {
  return variables.reduce<Record<string, CanvasVariable[]>>((groups, variable) => {
    (groups[variable.group] ??= []).push(variable);
    return groups;
  }, {});
}
