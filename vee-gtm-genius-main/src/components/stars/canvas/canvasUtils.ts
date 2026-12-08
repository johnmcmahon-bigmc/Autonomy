import { MarkerType, type Node, type Edge } from '@xyflow/react';
import type { StarDefinition, StarTriggerType, StarAutonomyLevel, ActionChainStep } from '@/types/stars';
import { normalizeNodeSource, getNodeLogo } from '@/lib/integrationIcons';
import type { ReporterFormat } from '@/types/reporterNode';

const ARROW = { type: MarkerType.ArrowClosed } as const;

const X_SPACING = 280;
const Y_START = 100;

const contextToSource: Record<string, string> = {
  crm_deals: 'HubSpot',
  closed_lost: 'HubSpot',
  competitors: 'HubSpot',
  releases: 'Linear',
  features: 'Linear',
  positioning: 'Productboard',
  personas: 'Productboard',
  messaging: 'Productboard',
  market_trends: 'HubSpot',
  content_performance: 'HubSpot',
  objections: 'HubSpot',
};

/** Convert a StarDefinition into React Flow nodes & edges */
export function starToFlow(star: StarDefinition): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  let col = 0;

  // 1. Trigger node — hydrate all per-type config fields so the sidebar shows them correctly
  const triggerId = 'trigger-0';
  const cfg = star.trigger_config as any;
  const triggerSub = (star.trigger_type === 'webhook' || star.trigger_type === 'event')
    ? cfg?.source ?? null
    : null;
  const triggerNodeData: Record<string, unknown> = {
    triggerType: star.trigger_type,
    label: 'Trigger',
    sublabel: triggerSub,
  };
  if (star.trigger_type === 'schedule') {
    triggerNodeData.triggerFrequency = cfg?.frequency ?? 'weekly';
    triggerNodeData.triggerDay       = cfg?.day;
    triggerNodeData.triggerMonthDay  = cfg?.month_day;
    triggerNodeData.triggerTime      = cfg?.time ?? '09:00';
    triggerNodeData.triggerTimezone  = cfg?.timezone ?? 'Europe/London';
    triggerNodeData.triggerCron      = cfg?.cron;
  } else if (star.trigger_type === 'webhook') {
    triggerNodeData.webhookSource     = cfg?.source;
    triggerNodeData.webhookEndpoint   = cfg?.endpoint_url;
    const rawMap = cfg?.payload_mapping;
    triggerNodeData.webhookPayloadMap = Array.isArray(rawMap)
      ? rawMap
      : rawMap && typeof rawMap === 'object'
        ? Object.entries(rawMap).map(([key, type]) => ({ key, type }))
        : [];
  } else if (star.trigger_type === 'event') {
    triggerNodeData.eventSource      = cfg?.source;
    triggerNodeData.eventObjectType  = cfg?.object_type;
    triggerNodeData.eventCondition   = cfg?.condition ?? 'status_changed_to';
    triggerNodeData.eventTargetValue = cfg?.target_value;
    // Twilio-specific fields
    triggerNodeData.twilioChannel    = cfg?.channel;
    triggerNodeData.twilioFromFilter = cfg?.fromNumber;
  } else if (star.trigger_type === 'manual') {
    triggerNodeData.manualButtonLabel  = cfg?.button_label ?? 'Run STAR';
    triggerNodeData.manualInputSchema  = cfg?.input_schema ?? [];
  }
  nodes.push({
    id: triggerId,
    type: 'triggerNode',
    position: { x: col * X_SPACING, y: Y_START },
    data: triggerNodeData,
  });
  col++;

  // 2. Data source nodes — group by system
  // Resolution order for each scope string:
  //   1. explicit map (contextToSource) — handles legacy semantic tokens
  //   2. normalizeNodeSource() — recognises object-type aliases like "deals"→"HubSpot Sales"
  //   3. raw scope as the last-resort system label
  const sourceGroups: Record<string, string[]> = {};
  for (const scope of star.context_scope ?? []) {
    const sys = contextToSource[scope] ?? normalizeNodeSource(scope) ?? scope;
    if (!sourceGroups[sys]) sourceGroups[sys] = [];
    sourceGroups[sys].push(scope);
  }
  const sourceIds: string[] = [];
  const sourceEntries = Object.entries(sourceGroups);
  sourceEntries.forEach(([sys, objects], i) => {
    const id = `source-${i}`;
    sourceIds.push(id);
    const yOffset = sourceEntries.length > 1 ? (i - (sourceEntries.length - 1) / 2) * 120 : 0;
    const logoUrl = getNodeLogo(sys);
    nodes.push({
      id,
      type: 'dataSourceNode',
      position: { x: col * X_SPACING, y: Y_START + yOffset },
      data: { label: sys, source: sys, objects, ...(logoUrl ? { logo: logoUrl } : {}) },
    });
    edges.push({ id: `e-trigger-${id}`, source: triggerId, target: id, animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeWidth: 2 } });
  });
  if (sourceIds.length > 0) col++;

  // 3. Intelligence / action chain nodes
  const actionIds: string[] = [];
  const chain = star.action_chain ?? [];
  chain.forEach((step, i) => {
    const id = `action-${i}`;
    actionIds.push(id);
    const yOffset = chain.length > 1 ? (i - (chain.length - 1) / 2) * 120 : 0;
    nodes.push({
      id,
      type: 'thinkNode',
      position: { x: col * X_SPACING, y: Y_START + yOffset },
      data: { label: step.label, tool: (step.config as any)?.tool ?? 'openai' },
    });
    // Connect from all sources (or trigger) to each action
    const upstreamIds = sourceIds.length > 0 ? sourceIds : [triggerId];
    upstreamIds.forEach(sid => {
      edges.push({ id: `e-${sid}-${id}`, source: sid, target: id, animated: true, markerEnd: { ...ARROW, color: '#0D4BA8' }, style: { stroke: '#0D4BA8', strokeWidth: 2 } });
    });
  });
  if (actionIds.length > 0) col++;

  // 3b. Aggregator node — when multiple action nodes feed into the next step
  let aggregatorId: string | null = null;
  if (actionIds.length > 1) {
    aggregatorId = 'aggregator-0';
    nodes.push({
      id: aggregatorId,
      type: 'aggregatorNode',
      position: { x: col * X_SPACING, y: Y_START },
      data: {
        label: 'Merge Inputs',
        description: `${actionIds.length} inputs → unified context`,
        inputCount: actionIds.length,
      },
    });
    actionIds.forEach((aid, i) => {
      edges.push({
        id: `e-${aid}-agg`,
        source: aid,
        target: aggregatorId!,
        targetHandle: `target-${i}`,
        animated: true,
        markerEnd: { ...ARROW, color: '#594CE8' },
        style: { stroke: '#594CE8', strokeWidth: 2 },
      });
    });
    col++;
  }

  // 4. Gatekeeper node (if autonomy != auto)
  let gatekeeperId: string | null = null;
  if (star.autonomy_level !== 'auto') {
    gatekeeperId = 'gatekeeper-0';
    nodes.push({
      id: gatekeeperId,
      type: 'gatekeeperNode',
      position: { x: col * X_SPACING, y: Y_START },
      data: { autonomyLevel: star.autonomy_level },
    });
    // Wire from aggregator → gatekeeper if aggregator present, else from actions
    const upstreamIds = aggregatorId
      ? [aggregatorId]
      : actionIds.length > 0 ? actionIds : sourceIds.length > 0 ? sourceIds : [triggerId];
    upstreamIds.forEach(uid => {
      edges.push({ id: `e-${uid}-gk`, source: uid, target: gatekeeperId!, animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeWidth: 2 } });
    });
    col++;
  }

  // 5. Delivery nodes
  const channels = star.delivery_channels ?? [];
  channels.forEach((ch, i) => {
    const id = `delivery-${i}`;
    const yOffset = channels.length > 1 ? (i - (channels.length - 1) / 2) * 120 : 0;
    nodes.push({
      id,
      type: 'deliveryNode',
      position: { x: col * X_SPACING, y: Y_START + yOffset },
      data: { label: `Deliver to ${ch}`, channel: ch },
    });
    const upstreamIds = gatekeeperId
      ? [gatekeeperId]
      : aggregatorId
        ? [aggregatorId]
        : actionIds.length > 0 ? actionIds : sourceIds.length > 0 ? sourceIds : [triggerId];
    upstreamIds.forEach(uid => {
      edges.push({ id: `e-${uid}-${id}`, source: uid, target: id, animated: true, markerEnd: { ...ARROW, color: '#594CE8' }, style: { stroke: '#594CE8', strokeWidth: 2 } });
    });
  });

  return { nodes, edges };
}

/** Convert React Flow nodes & edges back into StarDefinition fields */
export function flowToStar(nodes: Node[], _edges: Edge[]): Partial<StarDefinition> {
  const triggerNode = nodes.find(n => n.type === 'triggerNode');
  const serviceSubmissionNode = nodes.find(n => n.type === 'serviceSubmissionNode');
  const dataSourceNodes = nodes.filter(n => n.type === 'dataSourceNode');
  const intelligenceNodes = nodes.filter(n => n.type === 'intelligenceNode' || n.type === 'thinkNode');
  const assetNodes = nodes.filter(n => n.type === 'assetNode');
  const gatekeeperNode = nodes.find(n => n.type === 'gatekeeperNode');
  const deliveryNodes = nodes.filter(n => n.type === 'deliveryNode');

  // Trigger — extract per-type config with structured output_variables
  let trigger_type: StarTriggerType = 'webhook';
  let trigger_config: Record<string, unknown> = {};
  if (serviceSubmissionNode) {
    const d = serviceSubmissionNode.data as any;
    const facts = Array.isArray(d.availableFacts) ? d.availableFacts : [];
    trigger_type = 'event';
    trigger_config = {
      source: 'service_submission',
      service_id: d.serviceId,
      service_name: d.serviceName,
      contract_id: d.contractId,
      contract_version: d.contractVersion,
      output_variables: Object.fromEntries([
        ['submission_id', 'uuid'],
        ['submitted_at', 'iso_string'],
        ...facts.filter((fact: any) => fact?.key).map((fact: any) => [`facts.${fact.key}`, fact.valueType || 'string']),
      ]),
    };
  } else if (triggerNode) {
    const d = triggerNode.data as any;
    trigger_type = d.triggerType ?? 'webhook';

    if (trigger_type === 'schedule') {
      trigger_config = {
        frequency:  d.triggerFrequency ?? 'weekly',
        day:        d.triggerDay,
        month_day:  d.triggerMonthDay,
        time:       d.triggerTime ?? '09:00',
        timezone:   d.triggerTimezone ?? 'Europe/London',
        cron:       d.triggerCron,
        output_variables: { run_id: 'uuid', timestamp: 'iso_string', scheduled_at: 'iso_string' },
      };
    } else if (trigger_type === 'webhook') {
      const rawPM = d.webhookPayloadMap;
      const payloadMap: { key: string; type: string }[] = Array.isArray(rawPM)
        ? rawPM
        : rawPM && typeof rawPM === 'object'
          ? Object.entries(rawPM).map(([key, type]) => ({ key, type: type as string }))
          : [];
      trigger_config = {
        source:           d.webhookSource ?? d.sublabel,
        endpoint_url:     d.webhookEndpoint,
        payload_mapping:  Object.fromEntries(payloadMap.filter(e => e.key).map(e => [e.key, e.type])),
        output_variables: Object.fromEntries([
          ['timestamp', 'iso_string'],
          ...payloadMap.filter(e => e.key).map(e => [e.key, e.type]),
        ]),
      };
    } else if (trigger_type === 'event') {
      const source = d.eventSource ?? d.sublabel ?? '';
      const outputVars: Record<string, string> =
        source === 'hubspot'
          ? { deal_id: 'string', deal_name: 'string', deal_value: 'number', loss_reason: 'string', close_date: 'iso_string', owner: 'string' }
          : source === 'linear' || source === 'jira'
            ? { issue_id: 'string', issue_title: 'string', status: 'string', assignee: 'string', priority: 'string' }
            : source === 'prodpad'
              ? { feature_id: 'string', feature_name: 'string', status: 'string', votes: 'number' }
              : source === 'twilio'
                ? { from_number: 'string', to_number: 'string', body: 'string', channel: 'string', message_sid: 'string', timestamp: 'iso_string', media_urls: 'array' }
                : { event_id: 'string', event_type: 'string', source: 'string', timestamp: 'iso_string' };
      trigger_config = {
        source:           source,
        object_type:      d.eventObjectType,
        condition:        d.eventCondition ?? 'status_changed_to',
        target_value:     d.eventTargetValue,
        output_variables: outputVars,
        ...(source === 'twilio' ? {
          channel:    d.twilioChannel ?? '*',
          fromNumber: d.twilioFromFilter ?? '',
        } : {}),
      };
    } else if (trigger_type === 'manual') {
      const rawSchema = d.manualInputSchema;
      const schema: { name: string; type: string }[] = Array.isArray(rawSchema)
        ? rawSchema
        : rawSchema && typeof rawSchema === 'object'
          ? Object.entries(rawSchema).map(([name, type]) => ({ name, type: type as string }))
          : [];
      trigger_config = {
        button_label:     d.manualButtonLabel ?? 'Run STAR',
        input_schema:     schema,
        output_variables: Object.fromEntries([
          ['run_id', 'uuid'],
          ['triggered_by', 'string'],
          ...schema.filter(f => f.name).map(f => [f.name, f.type]),
        ]),
      };
    } else if (d.sublabel) {
      trigger_config = { source: d.sublabel };
    }
  }

  // Context scope — collect from dataSourceNode.data.objects arrays
  const context_scope = dataSourceNodes.flatMap((n) => {
    const d = n.data as any;
    return Array.isArray(d.objects) ? (d.objects as string[]) : [];
  });

  // Action chain — order intelligence + asset nodes left-to-right by x position
  const ordered = [
    ...intelligenceNodes,
    ...assetNodes,
  ].sort((a, b) => a.position.x - b.position.x);

  const action_chain: ActionChainStep[] = ordered.map((node) => {
    const d = node.data as any;
    if (node.type === 'assetNode' && d.tool === 'gamma') {
      return {
        type: 'gamma_deliver' as const,
        label: d.label || 'Gamma Slides',
        config: { tool: d.tool, assetType: d.assetType },
      };
    }
    return {
      type: 'ai_generate' as const,
      label: d.label || 'AI Processing',
      config: {
        tool: d.tool ?? 'openai',
        ...(d.assetType ? { assetType: d.assetType } : {}),
        ...(d.promptTemplate ? { promptTemplate: d.promptTemplate } : {}),
      },
    };
  });

  // Autonomy level from gatekeeper; default auto if no gatekeeper node
  const autonomy_level: StarAutonomyLevel = gatekeeperNode
    ? ((gatekeeperNode.data as any).autonomyLevel ?? 'approve') as StarAutonomyLevel
    : 'auto';

  // Delivery channels
  const delivery_channels = deliveryNodes
    .map((n) => (n.data as any).channel as string)
    .filter(Boolean);

  // Routine nodes — serialise as execution-ready nested action chain entries.
  // Each routine contains its own sub-chain derived from its internal nodes,
  // preserving the full routine data for canvas reconstruction AND providing
  // a flattened `sub_chain` for the execution engine to process sequentially.
  const routineNodes = nodes.filter(n => n.type === 'routineNode');
  for (const rn of routineNodes) {
    const rd = rn.data as any;
    const internalNodes: any[] = rd.routineNodes ?? [];
    const internalEdges: any[] = rd.routineEdges ?? [];

    // Build a sub-chain by ordering internal nodes topologically (left-to-right by x).
    // The execution engine can iterate this array in order.
    const orderedInternal = [...internalNodes]
      .filter((n: any) => n.type !== 'triggerNode') // triggers don't execute inside routines
      .sort((a: any, b: any) => (a.position?.x ?? 0) - (b.position?.x ?? 0));

    const sub_chain: ActionChainStep[] = orderedInternal.map((node: any) => {
      const d = node.data ?? {};
      // Recursively handle nested routines
      if (node.type === 'routineNode') {
        return {
          type: 'routine' as const,
          label: d.label || 'Nested Routine',
          config: {
            routineNodes: d.routineNodes ?? [],
            routineEdges: d.routineEdges ?? [],
            inputPorts: d.inputPorts ?? [],
            outputPorts: d.outputPorts ?? [],
            nodeCount: d.nodeCount ?? 0,
            routineLibraryId: d.routineLibraryId ?? null,
            pinnedVersion: d.pinnedVersion ?? null,
          },
        };
      }
      return {
        type: 'ai_generate' as const,
        label: d.label || node.type || 'Step',
        config: {
          originalNodeType: node.type,
          tool: d.tool ?? 'openai',
          ...(d.assetType ? { assetType: d.assetType } : {}),
          ...(d.promptTemplate ? { promptTemplate: d.promptTemplate } : {}),
          ...(d.channel ? { channel: d.channel } : {}),
        },
      };
    });

    // Detect if this routine's input comes from an array source (fan-out pattern).
    // When multiple edges feed into the routine's input ports, mark it for
    // parallel execution by the backend orchestrator.
    const incomingEdgeCount = _edges.filter(e => e.target === rn.id).length;
    const parallel = incomingEdgeCount > 1;

    action_chain.push({
      type: 'routine' as const,
      label: rd.label || 'Routine',
      config: {
        routineNodes: rd.routineNodes ?? [],
        routineEdges: rd.routineEdges ?? [],
        inputPorts: rd.inputPorts ?? [],
        outputPorts: rd.outputPorts ?? [],
        nodeCount: rd.nodeCount ?? 0,
        routineLibraryId: rd.routineLibraryId ?? null,
        pinnedVersion: rd.pinnedVersion ?? null,
        sub_chain,
        parallel,
      },
    });
  }

  return { trigger_type, trigger_config, context_scope, action_chain, autonomy_level, delivery_channels };
}

/** BFS backward walk — returns all node IDs that are strict ancestors of targetNodeId */
export function getUpstreamNodeIds(
  targetNodeId: string,
  edges: Edge[]
): Set<string> {
  const ancestors = new Set<string>();
  const queue = [targetNodeId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.target === current && !ancestors.has(edge.source)) {
        ancestors.add(edge.source);
        queue.push(edge.source);
      }
    }
  }
  return ancestors;
}

/** BFS forward walk — returns all node IDs that are strict descendants of sourceNodeId */
export function getDownstreamNodeIds(
  sourceNodeId: string,
  edges: Edge[]
): Set<string> {
  const descendants = new Set<string>();
  const queue = [sourceNodeId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.source === current && !descendants.has(edge.target)) {
        descendants.add(edge.target);
        queue.push(edge.target);
      }
    }
  }
  return descendants;
}

/**
 * Inspect the immediate downstream edge(s) of a Reporter node and infer the
 * destination format the report should be rendered for.
 *
 * - Slack delivery → slack_blocks
 * - Teams delivery → teams_cards
 * - Email delivery → html
 * - Notion / GitHub / Linear-comment style targets → mermaid (markdown w/ native blocks)
 * - generic webhook / unmapped → markdown (PRD fallback)
 *
 * Returns 'auto' if there is no downstream node (canvas is mid-build).
 */
export function resolveOutputFormat(
  reporterNodeId: string,
  nodes: Node[],
  edges: Edge[]
): ReporterFormat {
  const oneHop = edges.filter((e) => e.source === reporterNodeId).map((e) => e.target);
  if (oneHop.length === 0) return 'auto';

  const targetNodes = oneHop
    .map((id) => nodes.find((n) => n.id === id))
    .filter((n): n is Node => !!n);

  // Prefer delivery nodes; fall back to system update; fall back to first hit.
  const delivery = targetNodes.find((n) => n.type === 'deliveryNode');
  if (delivery) {
    const ch = String((delivery.data as any)?.channel ?? '').toLowerCase();
    if (ch === 'slack') return 'slack_blocks';
    if (ch === 'teams') return 'teams_cards';
    if (ch === 'email') return 'html';
    if (ch === 'linkedin' || ch === 'whatsapp' || ch === 'sms') return 'markdown';
    return 'markdown';
  }

  const systemUpdate = targetNodes.find((n) => n.type === 'systemUpdateNode');
  if (systemUpdate) {
    const channel = String((systemUpdate.data as any)?.channel ?? '').toLowerCase();
    if (channel === 'notion') return 'mermaid';
    if (channel === 'github') return 'mermaid';
    return 'markdown';
  }

  return 'markdown';
}

/**
 * Human-readable destination label used in the Reporter node's "sniff chip"
 * (e.g. "Slack: Block Kit", "Email: HTML", "Markdown (override)").
 */
export function describeResolvedFormat(
  format: ReporterFormat,
  isOverride: boolean
): string {
  const map: Record<ReporterFormat, string> = {
    auto: 'Connect a downstream node',
    slack_blocks: 'Slack: Block Kit',
    teams_cards: 'Teams: Adaptive Card',
    html: 'Email: HTML',
    markdown: 'Markdown',
    mermaid: 'Markdown + Mermaid',
  };
  return isOverride ? `${map[format]} (override)` : map[format];
}
