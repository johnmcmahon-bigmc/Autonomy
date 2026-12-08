import { VEE_OBJECTS, canonicalObjectKey } from '@/lib/veeObjects';

/** Variable schema for the canvas variable picker */
export interface CanvasVariable {
  group: string;
  label: string;
  token: string; // e.g. {{hubspot.deal.value}}
  description?: string;
  /** Explicit data type for type-aware operator menus. Falls back to inferDataType() if omitted. */
  schemaType?: 'number' | 'text' | 'date' | 'list';
}

/** Static field schemas per data source system */
export const DATA_SOURCE_VARIABLES: Record<string, CanvasVariable[]> = {
  HubSpot: [
    { group: 'HubSpot', label: 'CRM Deals', token: '{{hubspot.crm_deals}}', schemaType: 'list' },
    { group: 'HubSpot', label: 'Deal Value', token: '{{hubspot.deal.value}}', schemaType: 'number' },
    { group: 'HubSpot', label: 'Deal Stage', token: '{{hubspot.deal.stage}}', schemaType: 'text' },
    { group: 'HubSpot', label: 'Company Name', token: '{{hubspot.company.name}}', schemaType: 'text' },
    { group: 'HubSpot', label: 'Contact Email', token: '{{hubspot.contact.email}}', schemaType: 'text' },
    { group: 'HubSpot', label: 'Closed Lost Reasons', token: '{{hubspot.closed_lost}}', schemaType: 'list' },
    { group: 'HubSpot', label: 'Objections', token: '{{hubspot.objections}}', schemaType: 'list' },
    { group: 'HubSpot', label: 'Content Performance', token: '{{hubspot.content_performance}}', schemaType: 'list' },
  ],
  Linear: [
    { group: 'Linear', label: 'Releases', token: '{{linear.releases}}', schemaType: 'list' },
    { group: 'Linear', label: 'Features', token: '{{linear.features}}', schemaType: 'list' },
    { group: 'Linear', label: 'Issue Title', token: '{{linear.issue.title}}', schemaType: 'text' },
    { group: 'Linear', label: 'Issue Status', token: '{{linear.issue.status}}', schemaType: 'text' },
    { group: 'Linear', label: 'Sprint Name', token: '{{linear.sprint.name}}', schemaType: 'text' },
  ],
  Productboard: [
    { group: 'Productboard', label: 'Features', token: '{{productboard.features}}', schemaType: 'list' },
    { group: 'Productboard', label: 'Releases', token: '{{productboard.releases}}', schemaType: 'list' },
    { group: 'Productboard', label: 'Notes / Insights', token: '{{productboard.notes}}', schemaType: 'list' },
    { group: 'Productboard', label: 'Objectives', token: '{{productboard.objectives}}', schemaType: 'list' },
    { group: 'Productboard', label: 'Initiatives', token: '{{productboard.initiatives}}', schemaType: 'list' },
    { group: 'Productboard', label: 'Feature Name', token: '{{productboard.feature.name}}', schemaType: 'text' },
    { group: 'Productboard', label: 'Feature Status', token: '{{productboard.feature.status}}', schemaType: 'text' },
    { group: 'Productboard', label: 'Release Date', token: '{{productboard.release.date}}', schemaType: 'date' },
    { group: 'Productboard', label: 'Feature Roadmap', token: '{{productboard.roadmap}}', schemaType: 'text' },
    { group: 'Productboard', label: 'Positioning', token: '{{productboard.positioning}}', schemaType: 'text' },
  ],
  // ── Vee tokens (deprecated static block) ────────────────────────────────
  // Vee tokens are emitted per-node-id at runtime by star-executor (see the
  // dataSourceNode vee branch). Use buildVeeTokensForNode() below to generate
  // a canvas-aware variable list, rather than hard-coding global tokens that
  // the executor never populates.
  Vee: [],
  Stripe: [
    { group: 'Stripe', label: 'MRR', token: '{{stripe.mrr}}', schemaType: 'number' },
    { group: 'Stripe', label: 'Churn Rate', token: '{{stripe.churn_rate}}', schemaType: 'number' },
    { group: 'Stripe', label: 'Revenue', token: '{{stripe.revenue}}', schemaType: 'number' },
    { group: 'Stripe', label: 'ARR', token: '{{stripe.arr}}', schemaType: 'number' },
  ],
};

/** Variables always available regardless of data sources */
export const UPSTREAM_VARIABLES: CanvasVariable[] = [
  { group: 'Flow', label: 'Upstream Output', token: '{{upstream_output}}', description: 'Output from the previous connected node', schemaType: 'text' },
  { group: 'Flow', label: 'Aggregated Context', token: '{{aggregated_context}}', description: 'Merged output from all upstream nodes', schemaType: 'text' },
  { group: 'Trigger', label: 'Trigger Event ID', token: '{{trigger.id}}', schemaType: 'text' },
  { group: 'Trigger', label: 'Trigger Source', token: '{{trigger.source}}', schemaType: 'text' },
  { group: 'Trigger', label: 'Trigger Timestamp', token: '{{trigger.timestamp}}', schemaType: 'date' },
  { group: 'Trigger', label: 'Trigger Payload', token: '{{trigger.payload}}', schemaType: 'text' },
];

type CanvasNodeLike = { id: string; type?: string; data?: Record<string, unknown> };

/**
 * Build the canvas-aware token list contributed by a single Vee Data Source
 * node. Uses the canonical VEE_OBJECTS registry to surface typed leaf paths
 * (`{{datasource.<nodeId>.firmographics.industries}}`) plus the raw
 * `{{datasource.<nodeId>.output}}` JSON blob and `count`.
 *
 * Imported lazily to avoid a TS path-alias cycle when this file is consumed
 * by other lib utilities.
 */
export function buildVeeTokensForNode(
  objectKey: string,
  nodeId: string,
  nodeLabel?: string,
): CanvasVariable[] {
  const canonical = canonicalObjectKey(objectKey);
  if (!canonical) return [];
  const spec = VEE_OBJECTS[canonical];
  const group = `Vee · ${nodeLabel ?? spec.shortLabel}`;
  const out: CanvasVariable[] = [
    {
      group,
      label: 'Raw output (JSON)',
      token: `{{datasource.${nodeId}.output}}`,
      schemaType: 'text',
      description: 'Full JSON of all returned records',
    },
    {
      group,
      label: 'Record count',
      token: `{{datasource.${nodeId}.count}}`,
      schemaType: 'number',
    },
  ];
  for (const t of spec.tokens) {
    out.push({
      group,
      label: t.label,
      token: `{{datasource.${nodeId}.${t.path}}}`,
      schemaType: t.schemaType === 'object' ? 'text' : t.schemaType as CanvasVariable['schemaType'],
      description: t.description,
    });
  }
  return out;
}

/**
 * Canvas-aware variant: given the list of nodes on the canvas, expand
 * Vee Data Source nodes into typed per-node token suggestions.
 */
export function buildVeeTokensFromCanvas(
  nodes: CanvasNodeLike[],
): CanvasVariable[] {
  const out: CanvasVariable[] = [];
  for (const n of nodes) {
    if (n.type !== 'dataSourceNode') continue;
    const data = n.data ?? {};
    const source = String(data.source ?? '').toLowerCase();
    if (source !== 'vee') continue;
    const veeQuery = (data.veeQueryConfig ?? {}) as { object?: string };
    const objectKey = veeQuery.object
      ?? (data.primaryObject as string | undefined)
      ?? (data.objectType as string | undefined);
    if (!objectKey) continue;
    out.push(...buildVeeTokensForNode(objectKey, n.id, data.label as string | undefined));
  }
  return out;
}

/**
 * Outcome Agent runs persist their declared deliverables and the executor then
 * publishes them into the normal node-output map. Surface those declared
 * outputs in every canvas variable picker that already passes its upstream
 * nodes to getAvailableVariables().
 *
 * Written artefacts default to their `.body` field, while the full structured
 * artefact remains available explicitly. This prevents a downstream Think or
 * Delivery node from having to know an opaque node id/token shape by hand.
 */
export function buildOutcomeAgentTokensFromCanvas(
  nodes: CanvasNodeLike[],
): CanvasVariable[] {
  const out: CanvasVariable[] = [];

  for (const node of nodes) {
    if (node.type !== 'outcomeAgentNode') continue;
    const data = node.data ?? {};
    const agentLabel = String(data.label ?? 'Outcome Agent').trim() || 'Outcome Agent';
    const group = 'Agent Outputs';

    out.push(
      {
        group,
        label: `${agentLabel} · Outcome summary`,
        token: `{{${node.id}.outcome.outcome}}`,
        schemaType: 'text',
        description: 'The agent run completion summary.',
      },
      {
        group,
        label: `${agentLabel} · Full outcome`,
        token: `{{${node.id}.outcome}}`,
        schemaType: 'text',
        description: 'The structured completion result, including evidence and any remaining uncertainty.',
      },
      {
        group,
        label: `${agentLabel} · Full agent result`,
        token: `{{${node.id}}}`,
        schemaType: 'text',
        description: 'The complete persisted output from the Outcome Agent node.',
      },
    );

    const deliverables = Array.isArray(data.deliverables) ? data.deliverables : [];
    for (const deliverable of deliverables) {
      if (!deliverable || typeof deliverable !== 'object') continue;
      const record = deliverable as Record<string, unknown>;
      const key = String(record.key ?? '').trim();
      if (!key) continue;
      const label = String(record.label ?? key).trim() || key;
      const format = String(record.format ?? 'markdown');
      const prose = format === 'markdown' || format === 'text';

      if (prose) {
        out.push({
          group,
          label: `${agentLabel} · ${label}`,
          token: `{{${node.id}.${key}.body}}`,
          schemaType: 'text',
          description: 'The written content of this agent deliverable.',
        });
        out.push({
          group,
          label: `${agentLabel} · ${label} (full artefact)`,
          token: `{{${node.id}.${key}}}`,
          schemaType: 'text',
          description: 'The complete structured deliverable, including evidence and uncertainty fields.',
        });
      } else {
        out.push({
          group,
          label: `${agentLabel} · ${label}`,
          token: `{{${node.id}.${key}}}`,
          schemaType: 'text',
          description: 'The structured agent deliverable.',
        });
      }
    }
  }

  return out;
}

/**
 * Collect all available variables given which data source systems are in the
 * canvas. Pass `canvasNodes` to also include typed Vee tokens and declared
 * Outcome Agent outputs contributed by upstream canvas nodes.
 */
export function getAvailableVariables(
  dataSources: string[],
  canvasNodes?: CanvasNodeLike[],
): CanvasVariable[] {
  const vars: CanvasVariable[] = [...UPSTREAM_VARIABLES];
  for (const source of dataSources) {
    // When canvasNodes is provided, skip the static Vee block — it's empty
    // anyway after the phantom-token removal, but the canvas walk below
    // will provide the real per-node tokens instead.
    if (canvasNodes && source.toLowerCase() === 'vee') continue;
    const sourceVars = DATA_SOURCE_VARIABLES[source];
    if (sourceVars) vars.push(...sourceVars);
  }
  if (canvasNodes) {
    vars.push(...buildVeeTokensFromCanvas(canvasNodes));
    vars.push(...buildOutcomeAgentTokensFromCanvas(canvasNodes));
  }
  return vars;
}

/**
 * @deprecated Use `getAvailableVariables(dataSources, canvasNodes)` instead.
 * Kept as a thin shim for any external callers.
 */
export function getAvailableVariablesFromCanvas(
  nodes: CanvasNodeLike[],
  dataSources: string[] = [],
): CanvasVariable[] {
  return getAvailableVariables(dataSources, nodes);
}

/**
 * Look up the explicit schemaType for a variable token from the available
 * variable list.  Falls back to inferDataType() from routerNode.ts if no
 * explicit type is found.
 */
export function getSchemaType(
  variableToken: string,
  availableVars: CanvasVariable[],
): 'number' | 'text' | 'date' | 'list' {
  const match = availableVars.find(v => v.token === variableToken);
  if (match?.schemaType) return match.schemaType;
  // Fallback to regex-based inference
  const id = variableToken.replace(/^\{\{/, '').replace(/\}\}$/, '');
  if (/value|mrr|arr|revenue|amount|price|cost|count|votes|score|size/i.test(id)) return 'number';
  if (/date|timestamp|_at$|created|updated|closed/i.test(id)) return 'date';
  return 'text';
}

/** Replace {{variable.path}} tokens with values from a context object */
export function resolveVariables(
  template: string,
  context: Record<string, unknown>
): string {
  return template.replace(/\{\{([^}]+)\}\}/g, (match, path: string) => {
    const keys = path.trim().split('.');
    let value: unknown = context;
    for (const key of keys) {
      if (value == null || typeof value !== 'object') return match;
      value = (value as Record<string, unknown>)[key];
    }
    if (value == null) return match;
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  });
}

/** Extract all {{token}} variable names from a template string */
export function extractVariableTokens(template: string): string[] {
  return (template.match(/\{\{([^}]+)\}\}/g) ?? []).map(m => m.slice(2, -2).trim());
}

/**
 * Validate that all variable tokens in a prompt have a matching source
 * in the given available variable tokens. Returns unresolved tokens.
 */
export function findUnresolvedTokens(
  template: string,
  availableTokens: string[]
): string[] {
  const used = extractVariableTokens(template);
  return used.filter(t => !availableTokens.some(a => a === t || t.startsWith(a.replace(/^\{\{/, '').replace(/\}\}$/, ''))));
}

// ── Router v2 structured condition evaluation ─────────────────────────────────

/**
 * Evaluate a single RouterConditionRow against a resolved value string.
 * Called by evaluateRouterBranch.
 */
export function evaluateConditionRow(
  row: import('@/types/routerNode').RouterConditionRow,
  resolvedValue: string,
): boolean {
  const v = resolvedValue.trim();
  const t = row.value.trim();
  const t2 = (row.valueTo ?? '').trim();

  switch (row.operator) {
    case 'is_more_than':     return parseFloat(v) > parseFloat(t);
    case 'is_less_than':     return parseFloat(v) < parseFloat(t);
    case 'is_at_least':      return parseFloat(v) >= parseFloat(t);
    case 'is_at_most':       return parseFloat(v) <= parseFloat(t);
    case 'is_exactly_num':   return parseFloat(v) === parseFloat(t);
    case 'is_between':       return parseFloat(v) >= parseFloat(t) && parseFloat(v) <= parseFloat(t2);
    case 'is_exactly_text':  return v.toLowerCase() === t.toLowerCase();
    case 'contains_text':    return v.toLowerCase().includes(t.toLowerCase());
    case 'starts_with':      return v.toLowerCase().startsWith(t.toLowerCase());
    case 'is_not':           return v.toLowerCase() !== t.toLowerCase();
    case 'is_before':        return new Date(v) < new Date(t);
    case 'is_after':         return new Date(v) > new Date(t);
    case 'was_in_last_days': {
      const cutoff = new Date(Date.now() - parseInt(t, 10) * 86_400_000);
      return new Date(v) >= cutoff;
    }
    case 'is_any_of':   return t.split(',').map(s => s.trim().toLowerCase()).includes(v.toLowerCase());
    case 'is_none_of':  return !t.split(',').map(s => s.trim().toLowerCase()).includes(v.toLowerCase());
    case 'has_any_value': return v !== '' && v !== 'null' && v !== 'undefined';
    default: return false;
  }
}

/**
 * Evaluate all conditions in a RouterBranch against a map of resolved values.
 * Returns true if the branch's conditions are met (AND = all, OR = any).
 * Always returns false for an empty conditions array (branch never fires until configured).
 */
export function evaluateRouterBranch(
  branch: import('@/types/routerNode').RouterBranch,
  resolvedValues: Record<string, string>,
): boolean {
  if (branch.conditions.length === 0) return false;
  const results = branch.conditions.map(row =>
    evaluateConditionRow(row, resolvedValues[row.variableId] ?? ''),
  );
  return branch.conditionLogic === 'AND' ? results.every(Boolean) : results.some(Boolean);
}

// ── Legacy free-text condition evaluator ──────────────────────────────────────

/**
 * Safe condition evaluator for Router nodes.
 * Supports: > < >= <= === !== includes
 */
export function evaluateCondition(resolved: string): boolean {
  const s = resolved.trim();
  const ops = [
    { re: /^(.+?)\s*>=\s*(.+)$/, fn: (a: string, b: string) => parseFloat(a) >= parseFloat(b) },
    { re: /^(.+?)\s*<=\s*(.+)$/, fn: (a: string, b: string) => parseFloat(a) <= parseFloat(b) },
    { re: /^(.+?)\s*>\s*(.+)$/, fn: (a: string, b: string) => parseFloat(a) > parseFloat(b) },
    { re: /^(.+?)\s*<\s*(.+)$/, fn: (a: string, b: string) => parseFloat(a) < parseFloat(b) },
    { re: /^(.+?)\s*===\s*(.+)$/, fn: (a: string, b: string) => a.trim() === b.trim().replace(/^['"]|['"]$/g, '') },
    { re: /^(.+?)\s*!==\s*(.+)$/, fn: (a: string, b: string) => a.trim() !== b.trim().replace(/^['"]|['"]$/g, '') },
    { re: /^(.+?)\s+includes\s+['"](.+?)['"]$/i, fn: (a: string, b: string) => a.toLowerCase().includes(b.toLowerCase()) },
  ];
  for (const { re, fn } of ops) {
    const m = s.match(re);
    if (m) {
      try { return fn(m[1].trim(), m[2].trim()); } catch { return false; }
    }
  }
  // Boolean fallback
  return s === 'true' || s === '1';
}
