import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";
import { z } from "https://esm.sh/zod@3.22.4";
import { resolveThinkRoute, thinkTierForModel } from "../_shared/think-provider-routing.ts";
import {
  VEE_OBJECTS,
  VeeObjectKey,
  SelectorSpec,
  isVeeObjectKey,
  canonicalObjectKey,
  lookbackToCutoffIso,
} from "../_shared/veeObjects.ts";

// ── Inline variable resolver ──────────────────────────────────────────────────
function resolveVariables(template: string, context: Record<string, unknown>): string {
  return template.replace(/\{\{([^}]+)\}\}/g, (match, path: string) => {
    const keys = path.trim().split(".");
    let value: unknown = context;
    for (const key of keys) {
      if (value == null || typeof value !== "object") return match;
      value = (value as Record<string, unknown>)[key];
    }
    if (value == null) return match;
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  });
}

type RuntimeCaseMapping = { mode?: 'variable' | 'literal'; value?: unknown };

function traverseRuntimeValue(value: unknown, keys: string[]): unknown {
  let current = value;
  for (const key of keys) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function runtimePathValue(path: string, context: Record<string, unknown>): unknown {
  const clean = path.trim().replace(/^\{\{/, '').replace(/\}\}$/, '');
  if (!clean) return undefined;
  const parts = clean.split('.');
  const direct = traverseRuntimeValue(context, parts);
  if (direct !== undefined) return direct;

  const namespaces = new Set(['datasource', 'think', 'asset', 'aggregator', 'systemUpdate']);
  if (parts.length >= 3 && namespaces.has(parts[0])) {
    const nodeOutput = context[parts[1]];
    const remaining = parts.slice(2);
    const native = traverseRuntimeValue(nodeOutput, remaining);
    if (native !== undefined) return native;
    const dataValue = traverseRuntimeValue((nodeOutput as Record<string, unknown> | undefined)?.data, remaining);
    if (dataValue !== undefined) return dataValue;
    const records = (nodeOutput as Record<string, unknown> | undefined)?.records;
    if (Array.isArray(records) && records.length === 1) {
      const recordValue = traverseRuntimeValue(records[0], remaining);
      if (recordValue !== undefined) return recordValue;
    }
  }

  if (parts.length >= 2) {
    const nodeOutput = context[parts[0]] as Record<string, unknown> | undefined;
    const remaining = parts.slice(1);
    const dataValue = traverseRuntimeValue(nodeOutput?.data, remaining);
    if (dataValue !== undefined) return dataValue;
    const records = nodeOutput?.records;
    if (Array.isArray(records) && records.length === 1) {
      const recordValue = traverseRuntimeValue(records[0], remaining);
      if (recordValue !== undefined) return recordValue;
    }
  }
  return undefined;
}

function resolveRuntimeCaseMapping(
  mapping: RuntimeCaseMapping | undefined,
  context: Record<string, unknown>,
): unknown {
  if (!mapping) return undefined;
  if (mapping.mode === 'literal') {
    if (typeof mapping.value === 'string' && mapping.value.includes('{{')) {
      const resolved = resolveVariables(mapping.value, context);
      return /\{\{[^}]+\}\}/.test(resolved) ? undefined : resolved;
    }
    return mapping.value;
  }
  if (typeof mapping.value !== 'string' || !mapping.value.trim()) return undefined;
  const native = runtimePathValue(mapping.value, context);
  if (native !== undefined) return native;
  const resolved = resolveVariables(mapping.value, context);
  return /\{\{[^}]+\}\}/.test(resolved) ? undefined : resolved;
}

function coerceCasePropertyValue(value: unknown, dataType: string): unknown {
  if (value === undefined || value === null) return value;
  if (dataType === 'boolean') {
    if (typeof value === 'boolean') return value;
    if (String(value).toLowerCase() === 'true') return true;
    if (String(value).toLowerCase() === 'false') return false;
    throw new Error(`Expected a boolean value but received ${JSON.stringify(value)}`);
  }
  if (['integer', 'decimal', 'currency', 'duration'].includes(dataType)) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) throw new Error(`Expected a numeric value but received ${JSON.stringify(value)}`);
    return dataType === 'integer' ? Math.trunc(numeric) : numeric;
  }
  if (dataType === 'multi_select') {
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* comma-separated fallback */ }
      return value.split(',').map((item) => item.trim()).filter(Boolean);
    }
  }
  return value;
}

// ── Segment → token helper ───────────────────────────────────────────────────
// Pill segments have evolved over time:
//   - Newer pills carry an explicit `resolvedPath: "{{namespace.nodeId.field}}"`
//   - Older pills (e.g. the "Intelligence" sourceGroup) only carry
//     `variableId` and may omit the namespace prefix entirely (e.g.
//     "thinkNode-XXX.output" instead of "think.thinkNode-XXX.output").
// This helper normalises any segment shape into a renderable token string so
// downstream `resolveVariables` can do its job.
type AnySegment = {
  type: string;
  value?: string;
  resolvedPath?: string;
  variableId?: string;
  sourceGroup?: string;
};
function tokenFromSegment(s: AnySegment): string {
  if (s.type === "text") return s.value ?? "";
  if (s.resolvedPath && s.resolvedPath.includes("{{")) return s.resolvedPath;
  if (s.resolvedPath && !s.resolvedPath.includes("{{")) return `{{${s.resolvedPath}}}`;
  if (!s.variableId) return "";
  let path = s.variableId;
  // If variableId lacks a namespace prefix, infer one from the node-id prefix
  // or the sourceGroup label. Order matters — node-id prefix is the most
  // reliable signal because labels can be edited.
  const hasKnownNamespace = /^(think|asset|aggregator|datasource|trigger|hubspot|linear|productboard|notion|systemUpdate|formatter|reporter)\./.test(path);
  if (!hasKnownNamespace) {
    if (/^thinkNode-/.test(path)) path = `think.${path}`;
    else if (/^assetNode-/.test(path)) path = `asset.${path}`;
    else if (/^aggregatorNode-/.test(path)) path = `aggregator.${path}`;
    else if (/^dataSourceNode-/.test(path)) path = `datasource.${path}`;
    else if (/^systemUpdateNode-/.test(path)) path = `systemUpdate.${path}`;
    else {
      const sg = (s.sourceGroup ?? "").toLowerCase();
      if (sg === "intelligence" || sg === "think outputs") path = `think.${path}`;
      else if (sg === "assets") path = `asset.${path}`;
      else if (sg === "aggregator") path = `aggregator.${path}`;
    }
  }
  return `{{${path}}}`;
}
function segmentsToTemplate(segs: AnySegment[] | undefined): string {
  if (!segs?.length) return "";
  return segs.map(tokenFromSegment).join("");
}

// ── Safe condition evaluator ──────────────────────────────────────────────────
function evaluateCondition(resolved: string): boolean {
  const s = resolved.trim();
  const ops = [
    { re: /^(.+?)\s*>=\s*(.+)$/, fn: (a: string, b: string) => parseFloat(a) >= parseFloat(b) },
    { re: /^(.+?)\s*<=\s*(.+)$/, fn: (a: string, b: string) => parseFloat(a) <= parseFloat(b) },
    { re: /^(.+?)\s*>\s*(.+)$/, fn: (a: string, b: string) => parseFloat(a) > parseFloat(b) },
    { re: /^(.+?)\s*<\s*(.+)$/, fn: (a: string, b: string) => parseFloat(a) < parseFloat(b) },
    { re: /^(.+?)\s*===\s*(.+)$/, fn: (a: string, b: string) => a.trim() === b.trim().replace(/^['"]|['"]$/g, "") },
    { re: /^(.+?)\s*!==\s*(.+)$/, fn: (a: string, b: string) => a.trim() !== b.trim().replace(/^['"]|['"]$/g, "") },
    { re: /^(.+?)\s+includes\s+['"](.+?)['"]$/i, fn: (a: string, b: string) => a.toLowerCase().includes(b.toLowerCase()) },
  ];
  for (const { re, fn } of ops) {
    const m = s.match(re);
    if (m) {
      try { return fn(m[1].trim(), m[2].trim()); } catch { return false; }
    }
  }
  return s === "true" || s === "1";
}

// ── Router v2 structured condition evaluation (ported from variableResolver.ts) ─
// Evaluates a single RouterConditionRow against a resolved string value.
function evaluateConditionRow(
  row: { operator: string; value: string; valueTo?: string },
  resolvedValue: string,
): boolean {
  const v = resolvedValue.trim();
  const t = (row.value ?? '').trim();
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

// Evaluate all conditions in a RouterBranch.
// Returns true if conditions are met (AND = all, OR = any).
function evaluateRouterBranch(
  branch: { conditionLogic: 'AND' | 'OR'; conditions: Array<{ variableId: string; variableToken?: string; operator: string; value: string; valueTo?: string }> },
  runtimeContext: Record<string, unknown>,
): boolean {
  if (!branch.conditions || branch.conditions.length === 0) return false;
  const results = branch.conditions.map(row => {
    // Resolve the variable token (e.g. "{{datasource.nodeId.output}}") to its value
    const token = row.variableToken ?? `{{${row.variableId}}}`;
    const resolved = resolveVariables(token, runtimeContext);
    // If variable didn't resolve (still contains {{), treat as empty
    const val = resolved.includes('{{') ? '' : resolved;
    return evaluateConditionRow(row, val);
  });
  return branch.conditionLogic === 'AND' ? results.every(Boolean) : results.some(Boolean);
}

// ── Branch gating — determine if a node should be skipped ────────────────────
// A node is skipped when ALL its incoming edges come from dead paths (either the
// source was itself skipped, or the source is a condition/router and the edge's
// sourceHandle doesn't match the branch that was taken).
function shouldSkipNode(
  nodeId: string,
  edges: Array<{ source: string; target: string; sourceHandle?: string | null }>,
  skippedNodes: Set<string>,
  outputs: Record<string, unknown>,
  nodeMap: Map<string, { id: string; type: string; data: Record<string, unknown> }>,
): boolean {
  const incoming = edges.filter(e => e.target === nodeId);
  if (incoming.length === 0) return false; // root node — always runs

  let hasLiveEdge = false;

  for (const edge of incoming) {
    // If the source node was skipped, this path is dead
    if (skippedNodes.has(edge.source)) continue;

    // If the source is a condition/router, check if this edge is on the taken branch
    const sourceNode = nodeMap.get(edge.source);
    if (sourceNode && (sourceNode.type === 'conditionsNode' || sourceNode.type === 'routerNode' || sourceNode.type === 'policyGateNode' || sourceNode.type === 'paymentNode')) {
      const srcOut = outputs[edge.source] as Record<string, unknown> | undefined;
      const takenBranch = srcOut?.branch as string | undefined;
      const handle = typeof edge.sourceHandle === 'string' ? edge.sourceHandle : null;

      console.log(`[branch-gate] node=${nodeId} ← edge.source=${edge.source} sourceHandle=${JSON.stringify(edge.sourceHandle)} takenBranch=${takenBranch}`);

      if (takenBranch && handle && handle !== takenBranch) {
        // This edge is on a non-taken branch — dead path
        continue;
      }
      // If handle is null/missing but condition completed, we can't determine
      // which branch this edge is on — treat as live (safe fallback)
    }

    hasLiveEdge = true;
    break;
  }

  if (!hasLiveEdge) {
    console.log(`[branch-gate] SKIPPING node=${nodeId} — all incoming edges are dead`);
  }
  return !hasLiveEdge;
}

// ── Flatten routine nodes into the DAG before execution ─────────────────────
// Replaces each routineNode with its internal nodes/edges, rewiring boundary
// edges via the routine's input/output ports back to the original internal
// nodes (using port.originalNodeId + originalHandleId).
//
// Returns:
//   - flatNodes / flatEdges: canvas with routines inlined
//   - parentMap: innerNodeId → parentRoutineId (for node_executions.parent_node_id)
//   - routineWrappers: original routineNodes (to persist as wrapper rows after their internals complete)
//
// Recursively expands nested routines, capped at MAX_ROUTINE_DEPTH.
const MAX_ROUTINE_DEPTH = 5;

interface FlatCanvas {
  flatNodes: Array<{ id: string; type: string; data: Record<string, unknown> }>;
  flatEdges: Array<{ id: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }>;
  parentMap: Map<string, string>;
  routineWrappers: Array<{ id: string; type: string; data: Record<string, unknown>; childIds: string[] }>;
}

function flattenRoutines(
  nodes: Array<{ id: string; type: string; data: Record<string, unknown> }>,
  edges: Array<{ id: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }>,
  parentRoutineId: string | null = null,
  depth = 0,
): FlatCanvas {
  if (depth > MAX_ROUTINE_DEPTH) {
    throw new Error(`Routine nesting exceeds maximum depth of ${MAX_ROUTINE_DEPTH}`);
  }

  const flatNodes: FlatCanvas["flatNodes"] = [];
  const flatEdges: FlatCanvas["flatEdges"] = [...edges];
  const parentMap = new Map<string, string>();
  const routineWrappers: FlatCanvas["routineWrappers"] = [];

  for (const node of nodes) {
    if (node.type !== "routineNode") {
      flatNodes.push(node);
      if (parentRoutineId) parentMap.set(node.id, parentRoutineId);
      continue;
    }

    // ── Routine: inline its internals ──────────────────────────────────────
    const rd = node.data as {
      routineNodes?: Array<{ id: string; type: string; data: Record<string, unknown>; position?: { x: number; y: number } }>;
      routineEdges?: Array<{ id: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null }>;
      inputPorts?: Array<{ id: string; originalHandleId: string | null; originalNodeId?: string }>;
      outputPorts?: Array<{ id: string; originalHandleId: string | null; originalNodeId?: string }>;
    };

    const internalNodes = rd.routineNodes ?? [];
    const internalEdges = rd.routineEdges ?? [];
    const inputPorts = rd.inputPorts ?? [];
    const outputPorts = rd.outputPorts ?? [];

    // Recurse to flatten any nested routines inside this one
    const inner = flattenRoutines(internalNodes, internalEdges, node.id, depth + 1);

    // Add internal nodes (with parent_node_id pointing at this routine, transitively)
    flatNodes.push(...inner.flatNodes);
    for (const [childId] of inner.parentMap) {
      // Direct children of this routine: parent = this routine
      // Grand-children: parent = inner routine wrapper (already correct)
    }
    // Direct children that aren't already mapped get this routine as parent
    for (const innerNode of inner.flatNodes) {
      if (!inner.parentMap.has(innerNode.id)) {
        parentMap.set(innerNode.id, node.id);
      } else {
        // grandchildren — propagate inner's mapping
        parentMap.set(innerNode.id, inner.parentMap.get(innerNode.id)!);
      }
    }

    // Add internal edges (already flattened by recursion)
    flatEdges.push(...inner.flatEdges.filter(e => !flatEdges.some(existing => existing.id === e.id)));

    // Rewire boundary edges (external→routine port, routine port→external) via
    // originalNodeId. Legacy routines (grouped before originalNodeId was added)
    // fall back to first/last internal node so the flow stays connected.
    const firstInternalId = internalNodes[0]?.id;
    const lastInternalId = internalNodes[internalNodes.length - 1]?.id;
    const rewired: typeof flatEdges = [];
    for (const edge of flatEdges) {
      if (edge.target === node.id) {
        const port = inputPorts.find(p => p.id === edge.targetHandle);
        const targetId = port?.originalNodeId ?? firstInternalId;
        if (targetId) {
          rewired.push({
            ...edge,
            id: `${edge.id}-flat`,
            target: targetId,
            targetHandle: port?.originalHandleId ?? null,
          });
        }
      } else if (edge.source === node.id) {
        const port = outputPorts.find(p => p.id === edge.sourceHandle);
        const sourceId = port?.originalNodeId ?? lastInternalId;
        if (sourceId) {
          rewired.push({
            ...edge,
            id: `${edge.id}-flat`,
            source: sourceId,
            sourceHandle: port?.originalHandleId ?? null,
          });
        }
      }
    }
    // Remove old edges connected to the routine and add the rewired ones
    for (let i = flatEdges.length - 1; i >= 0; i--) {
      if (flatEdges[i].source === node.id || flatEdges[i].target === node.id) {
        flatEdges.splice(i, 1);
      }
    }
    flatEdges.push(...rewired);

    // Track this routine as a wrapper to persist after its internals complete
    routineWrappers.push({
      id: node.id,
      type: node.type,
      data: node.data,
      childIds: inner.flatNodes.map(n => n.id),
    });
    routineWrappers.push(...inner.routineWrappers);

    // If this routine is itself nested inside another, record that hierarchy
    // so the wrapper row gets the correct parent_node_id.
    if (parentRoutineId) {
      parentMap.set(node.id, parentRoutineId);
    }
  }

  return { flatNodes, flatEdges, parentMap, routineWrappers };
}

// ── Kahn's Algorithm: topological sort → parallel execution levels ────────────
// Returns array of levels; nodes within the same level have no mutual dependencies
// and can be safely executed in parallel.
function buildExecutionLevels(
  nodes: Array<{ id: string }>,
  edges: Array<{ source: string; target: string; sourceHandle?: string | null }>,
): string[][] {
  // Gatekeeper "rejected" edges are conceptual back-routes (rejection feedback
  // routing to an earlier node), not part of the forward DAG. Including them
  // would create cycles in the topological sort.
  const dagEdges = edges.filter((e) => e.sourceHandle !== "rejected");

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();

  for (const n of nodes) {
    inDegree.set(n.id, 0);
    dependents.set(n.id, []);
  }
  for (const e of dagEdges) {
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    dependents.get(e.source)?.push(e.target);
  }

  const levels: string[][] = [];
  let ready = nodes.map((n) => n.id).filter((id) => (inDegree.get(id) ?? 0) === 0);

  while (ready.length > 0) {
    levels.push([...ready]);
    const next: string[] = [];
    for (const id of ready) {
      for (const dep of (dependents.get(id) ?? [])) {
        const d = (inDegree.get(dep) ?? 1) - 1;
        inDegree.set(dep, d);
        if (d === 0) next.push(dep);
      }
    }
    ready = next;
  }
  return levels;
}

// ── Token cost per model (USD per 1M tokens) ──────────────────────────────────
const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  // OpenAI (current gateway-supported models)
  "openai/gpt-5":                     { input: 5.00,   output: 20.00  },
  "openai/gpt-5-mini":                { input: 0.40,   output: 1.60   },
  "openai/gpt-5-nano":                { input: 0.10,   output: 0.40   },
  "openai/gpt-5.2":                   { input: 8.00,   output: 30.00  },
  "openai/gpt-5.6-luna":              { input: 0.20,   output: 1.20   },
  "openai/gpt-5.6-terra":             { input: 2.00,   output: 12.00  },
  "openai/gpt-5.6-sol":               { input: 5.00,   output: 30.00  },
  // OpenAI (legacy names — kept for cost tracking on older configs)
  "openai/gpt-4o":                    { input: 5.00,   output: 15.00  },
  "openai/gpt-4o-mini":               { input: 0.15,   output: 0.60   },
  "openai/gpt-4.1":                   { input: 2.00,   output: 8.00   },
  "openai/gpt-4.1-mini":              { input: 0.40,   output: 1.60   },
  // Anthropic
  "anthropic/claude-haiku-3-5":       { input: 0.80,   output: 4.00   },
  "anthropic/claude-haiku-4-5-20251001": { input: 1.00, output: 5.00 },
  "anthropic/claude-sonnet-4-6":      { input: 3.00,   output: 15.00  },
  "anthropic/claude-opus-4-6":        { input: 15.00,  output: 75.00  },
  "anthropic/claude-opus-4-7":        { input: 15.00,  output: 75.00  },
  // Google (current gateway-supported models)
  "google/gemini-2.5-pro":            { input: 1.25,   output: 10.00  },
  "google/gemini-2.5-flash":          { input: 0.075,  output: 0.30   },
  "google/gemini-2.5-flash-lite":     { input: 0.04,   output: 0.15   },
  "google/gemini-3-flash-preview":    { input: 0.075,  output: 0.30   },
  // Google (legacy names)
  "google/gemini-2-0-flash":          { input: 0.10,   output: 0.40   },
  "google/gemini-2-0":                { input: 1.25,   output: 5.00   },
  "google/gemini-2-0-pro":            { input: 1.25,   output: 10.00  },
};

function calculateCost(model: string, inputTokens: number, outputTokens: number): number {
  const rates = MODEL_COSTS[model] ?? { input: 5.00, output: 15.00 };
  return (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000;
}

// ── Zod output schemas per node type ─────────────────────────────────────────
const AINodeOutput = z.object({
  status: z.enum(["completed", "error"]),
  content: z.string().optional(),
  model: z.string().optional(),
});
const AssetNodeOutput = z.object({
  status: z.enum(["completed", "error", "awaiting_async"]),
  assetUrl: z.string().optional(),
  assetType: z.string().optional(),
});
const DeliveryNodeOutput = z.object({
  status: z.enum(["completed", "pending_delivery", "error"]),
  channel: z.string(),
});

// ── UK brand voice ────────────────────────────────────────────────────────────
const UK_BRAND_VOICE_INSTRUCTION =
  "Write in British English throughout. Use UK spelling (e.g. 'optimise', 'behaviour', 'colour'), UK idioms, and UK grammar conventions. Do not use American English spellings or phrases.";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ── AI tier mapping (PRD §23.4 / credit_rules table) ─────────────────────────
// User-facing pricing is flat per-tier (Fast 2 / Balanced 10 / Smart 40
// credits per call). Token-based USD cost lives separately in MODEL_PRICING
// for internal margin tracking. Keep this in sync with the credit_rules
// seed in 20260515000003_credit_rules_and_consume.sql.
function aiTierForModel(model: string): "fast" | "balanced" | "smart" {
  return thinkTierForModel(model);
}

function creditsForTier(tier: "fast" | "balanced" | "smart"): number {
  if (tier === "fast") return 2;
  if (tier === "balanced") return 10;
  return 40;
}

// Provider tag derived from "<provider>/<model>" path used by the gateway.
function providerForModel(model: string): string | null {
  const idx = model.indexOf("/");
  return idx > 0 ? model.slice(0, idx) : null;
}

// ── AI Gateway wrapper — logs tokens, enforces circuit breaker ────────────────
async function callAI(opts: {
  model: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  nodeId: string;
  executionId: string;
  supabase: any;
  lovableApiKey: string;
  orgId?: string | null;
  userId?: string | null;
  starId?: string | null;
}): Promise<string> {
  const { model, messages, temperature, nodeId, executionId, supabase, lovableApiKey, orgId, userId, starId } = opts;

  // Stream the gateway call. A buffered (non-streaming) request to a reasoning
  // model such as gpt-5 can hold a silent HTTP connection open for minutes; the
  // platform severs it at ~2 minutes and the node was left stuck on "running"
  // forever with no error. Streaming keeps bytes flowing, and the abort guard
  // below converts a genuine hang into a real node failure.
  const abort = new AbortController();
  const AI_TIMEOUT_MS = 240_000;
  const timeoutHandle = setTimeout(() => abort.abort(), AI_TIMEOUT_MS);

  let aiResponse: Response;
  try {
    aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      signal: abort.signal,
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify((() => {
        // gpt-5, o1, o3 series only accept the default temperature (1); sending
        // any other value returns HTTP 400. Omit the field entirely for these models.
        const supportsTemperature = !/gpt-5|\/o1|\/o3/.test(model);
        const t = temperature ?? 0.7;
        const base: Record<string, unknown> = { model, messages, stream: true, stream_options: { include_usage: true } };
        if (supportsTemperature) base.temperature = t;
        return base;
      })()),
    });
  } catch (err) {
    clearTimeout(timeoutHandle);
    if ((err as Error)?.name === "AbortError") {
      throw new Error(`AI gateway timed out after ${AI_TIMEOUT_MS / 1000}s for model ${model}`);
    }
    throw err;
  }

  if (!aiResponse.ok) {
    clearTimeout(timeoutHandle);
    const errText = await aiResponse.text();
    throw new Error(`AI gateway returned ${aiResponse.status}: ${errText}`);
  }

  let content = "";
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    if (!aiResponse.body) throw new Error("AI gateway returned an empty stream");
    const reader = aiResponse.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newlineIndex: number;
      while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const chunk = JSON.parse(payload);
          const delta = chunk?.choices?.[0]?.delta?.content;
          if (typeof delta === "string") content += delta;
          // Some gateways emit the whole message on the final chunk instead.
          const whole = chunk?.choices?.[0]?.message?.content;
          if (!delta && typeof whole === "string") content += whole;
          if (chunk?.usage) {
            inputTokens = chunk.usage.prompt_tokens ?? inputTokens;
            outputTokens = chunk.usage.completion_tokens ?? outputTokens;
          }
        } catch {
          // Ignore malformed keep-alive fragments.
        }
      }
    }
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw new Error(`AI gateway stream timed out after ${AI_TIMEOUT_MS / 1000}s for model ${model}`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutHandle);
  }

  const cost = calculateCost(model, inputTokens, outputTokens);


  // Log token usage
  await supabase.from("token_usage_logs").insert({
    execution_id: executionId,
    node_id: nodeId,
    model_id: model,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    total_cost_usd: cost,
  });

  // Subscription credit consumption (PRD §10, §23.4). Best-effort: if the
  // org has no active subscription_credit_balances row (e.g. local dev with
  // no Stripe setup) we log and continue rather than block execution.
  if (orgId) {
    const tier = aiTierForModel(model);
    const credits = creditsForTier(tier);
    try {
      await supabase.rpc("consume_credits", {
        p_organization_id: orgId,
        p_team_id: null,
        p_user_id: userId ?? null,
        p_action_type: "think_node_ai_call",
        p_credits_consumed: credits,
        p_provider: providerForModel(model),
        p_model: model,
        p_agent_id: starId ?? null,
        p_workflow_id: null,
        p_metadata: {
          tier,
          execution_id: executionId,
          node_id: nodeId,
          input_tokens: inputTokens,
          output_tokens: outputTokens,
          provider_cost_usd: cost,
        },
      });
      // Mirror the debit onto star_executions so XFlow renders the same
      // number without re-summing the ledger.
      await supabase.rpc("increment_execution_credits", {
        p_execution_id: executionId,
        p_credits: credits,
      });
    } catch (err) {
      console.warn("[callAI] consume_credits failed (non-fatal):", err);
    }
  }

  // Update running total and check circuit breaker
  const { data: execRow } = await supabase
    .from("star_executions")
    .select("total_cost_usd, budget_usd")
    .eq("id", executionId)
    .single();

  const newTotal = ((execRow?.total_cost_usd as number) ?? 0) + cost;
  await supabase
    .from("star_executions")
    .update({ total_cost_usd: newTotal })
    .eq("id", executionId);

  const budget = (execRow?.budget_usd as number) ?? 10.0;
  if (newTotal > budget) {
    await supabase
      .from("star_executions")
      .update({ status: "failed" })
      .eq("id", executionId);
    throw new Error(`BUDGET_EXCEEDED: Workflow suspended at $${newTotal.toFixed(4)} (budget: $${budget})`);
  }

  return content;
}

// ── Direct Anthropic wrapper ─────────────────────────────────────────────────
// Claude THINK nodes intentionally bypass the Lovable gateway. This preserves
// the provider selected by the user and uses the existing ANTHROPIC_API_KEY.
async function callAnthropicDirect(opts: {
  model: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  nodeId: string;
  executionId: string;
  supabase: any;
  orgId?: string | null;
  userId?: string | null;
  starId?: string | null;
}): Promise<string> {
  const { model, messages, temperature, nodeId, executionId, supabase, orgId, userId, starId } = opts;
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY not configured for Claude THINK nodes");
  }

  const system = messages
    .filter((message) => message.role === "system")
    .map((message) => message.content)
    .join("\n\n");
  const anthropicMessages = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content,
    }));

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 8192,
      system,
      messages: anthropicMessages,
      temperature: temperature ?? 0.7,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Anthropic API returned ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const content = Array.isArray(data?.content)
    ? data.content.filter((block: { type?: string }) => block?.type === "text").map((block: { text?: string }) => block.text ?? "").join("")
    : "";
  const inputTokens = Number(data?.usage?.input_tokens ?? 0);
  const outputTokens = Number(data?.usage?.output_tokens ?? 0);
  const costModel = `anthropic/${model}`;
  const cost = calculateCost(costModel, inputTokens, outputTokens);

  await supabase.from("token_usage_logs").insert({
    execution_id: executionId,
    node_id: nodeId,
    model_id: costModel,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    total_cost_usd: cost,
  });

  if (orgId) {
    const tier = aiTierForModel(model);
    const credits = creditsForTier(tier);
    try {
      await supabase.rpc("consume_credits", {
        p_organization_id: orgId,
        p_team_id: null,
        p_user_id: userId ?? null,
        p_action_type: "think_node_ai_call",
        p_credits_consumed: credits,
        p_provider: "anthropic",
        p_model: model,
        p_agent_id: starId ?? null,
        p_workflow_id: null,
        p_metadata: {
          tier,
          execution_id: executionId,
          node_id: nodeId,
          input_tokens: inputTokens,
          output_tokens: outputTokens,
          provider_cost_usd: cost,
          execution_route: "direct_anthropic",
        },
      });
      await supabase.rpc("increment_execution_credits", {
        p_execution_id: executionId,
        p_credits: credits,
      });
    } catch (err) {
      console.warn("[callAnthropicDirect] consume_credits failed (non-fatal):", err);
    }
  }

  const { data: execRow } = await supabase
    .from("star_executions")
    .select("total_cost_usd, budget_usd")
    .eq("id", executionId)
    .single();
  const newTotal = ((execRow?.total_cost_usd as number) ?? 0) + cost;
  await supabase.from("star_executions").update({ total_cost_usd: newTotal }).eq("id", executionId);
  const budget = (execRow?.budget_usd as number) ?? 10.0;
  if (newTotal > budget) {
    await supabase.from("star_executions").update({ status: "failed" }).eq("id", executionId);
    throw new Error(`BUDGET_EXCEEDED: Workflow suspended at $${newTotal.toFixed(4)} (budget: $${budget})`);
  }

  return content;
}

// ── Re-populate runtimeContext + outputs from a single cached snapshot ─────
// Used on resume / retry / idempotency cache-hit to put a previously-completed
// node's output back into the namespaces downstream nodes reference (e.g.
// {{think.nodeId.output}}, {{asset.nodeId.url}}, {{aggregator.nodeId.output}}).
function hydrateNodeIntoRuntimeContext(
  runtimeContext: Record<string, unknown>,
  outputs: Record<string, unknown>,
  nodeId: string,
  nodeType: string,
  snapshot: Record<string, unknown>,
): { lastAiOutput: string | null } {
  outputs[nodeId] = snapshot;
  runtimeContext[nodeId] = snapshot;

  let lastAiOutput: string | null = null;
  if (typeof snapshot?.content === "string") {
    if (nodeType === "thinkNode" || nodeType === "intelligenceNode") {
      lastAiOutput = snapshot.content as string;
      const thinkCtx = (runtimeContext["think"] as Record<string, unknown>) ?? {};
      thinkCtx[nodeId] = { output: lastAiOutput };
      runtimeContext["think"] = thinkCtx;
    }
  }
  if (nodeType === "dataSourceNode") {
    const dsCtx = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
    const records = snapshot?.records as unknown[] | undefined;
    const data = snapshot?.data as unknown;
    if (Array.isArray(records)) {
      dsCtx[nodeId] = { output: JSON.stringify(records, null, 2), count: records.length };
    } else if (data !== undefined) {
      dsCtx[nodeId] = { output: JSON.stringify(data, null, 2) };
    } else if (typeof snapshot?.content === "string") {
      dsCtx[nodeId] = { output: snapshot.content as string };
    } else {
      dsCtx[nodeId] = { output: JSON.stringify(snapshot, null, 2) };
    }
    runtimeContext["datasource"] = dsCtx;
  }
  if (nodeType === "systemUpdateNode" && snapshot?.pageUrl) {
    const suCtx = (runtimeContext["systemUpdate"] as Record<string, unknown>) ?? {};
    suCtx[nodeId] = { pageUrl: snapshot.pageUrl, pageId: snapshot.pageId, title: snapshot.title };
    runtimeContext["systemUpdate"] = suCtx;
  }
  if (nodeType === "aggregatorNode" && typeof snapshot?.content === "string") {
    const aggCtx = (runtimeContext["aggregator"] as Record<string, unknown>) ?? {};
    aggCtx[nodeId] = { output: snapshot.content as string };
    runtimeContext["aggregator"] = aggCtx;
    runtimeContext.aggregated_context = snapshot.content;
  }
  if (nodeType === "assetNode" && snapshot?.assetUrl) {
    const assetCtx = (runtimeContext["asset"] as Record<string, unknown>) ?? {};
    assetCtx[nodeId] = { url: snapshot.assetUrl };
    runtimeContext["asset"] = assetCtx;
  }
  return { lastAiOutput };
}

// ── Persist a node execution row ──────────────────────────────────────────────
//
// Instrumented (2026-05-25): previously this awaited the upsert but discarded
// the `{ data, error }` response — so any PostgREST error (RLS denial, missing
// constraint, type mismatch, network glitch) vanished silently. Symptom was
// runs completing with `star_executions.outputs` populated but
// `node_executions` empty, leaving the XFlow timeline blank.
//
// We now:
//   1. Destructure and inspect the error
//   2. Log it to console.error with enough context to diagnose
//   3. Re-attempt once on the supabase client (covers transient network errors)
//   4. NEVER throw — persistence failure must not break flow execution
//
// Also exposes a global counter that the top-level handler logs at flow end
// so we can see "wrote X/Y nodes" in a single line per run.
let __persistAttempts = 0;
let __persistFailures = 0;
function __resetPersistCounters() {
  __persistAttempts = 0;
  __persistFailures = 0;
}

async function persistNodeExecution(
  supabase: any,
  executionId: string,
  nodeId: string,
  nodeType: string,
  status: string,
  output: unknown,
  input?: unknown,
  error?: string,
  parentNodeId?: string | null,
) {
  __persistAttempts++;
  const row = {
    execution_id: executionId,
    node_id: nodeId,
    node_type: nodeType,
    status,
    input_snapshot: input ?? null,
    output_snapshot: output ?? null,
    error_message: error ?? null,
    parent_node_id: parentNodeId ?? null,
    started_at: status === "running" ? new Date().toISOString() : undefined,
    completed_at: ["completed", "failed", "cached", "awaiting_async"].includes(status)
      ? new Date().toISOString()
      : undefined,
  };

  try {
    const { error: upsertErr } = await supabase
      .from("node_executions")
      .upsert(row, { onConflict: "execution_id,node_id" });

    if (upsertErr) {
      __persistFailures++;
      console.error(
        `[persistNodeExecution] upsert FAILED exec=${executionId} node=${nodeId} type=${nodeType} status=${status}`,
        JSON.stringify({
          message: upsertErr.message,
          code: (upsertErr as { code?: string }).code,
          details: (upsertErr as { details?: string }).details,
          hint: (upsertErr as { hint?: string }).hint,
        }),
      );

      // One retry — covers transient PostgREST/connection blips
      const { error: retryErr } = await supabase
        .from("node_executions")
        .upsert(row, { onConflict: "execution_id,node_id" });
      if (retryErr) {
        console.error(
          `[persistNodeExecution] retry FAILED exec=${executionId} node=${nodeId}`,
          JSON.stringify({ message: retryErr.message, code: (retryErr as { code?: string }).code }),
        );
      } else {
        __persistFailures--;
        console.warn(`[persistNodeExecution] retry SUCCEEDED exec=${executionId} node=${nodeId}`);
      }
    }
  } catch (thrown) {
    __persistFailures++;
    console.error(
      `[persistNodeExecution] threw exec=${executionId} node=${nodeId}`,
      thrown instanceof Error ? thrown.message : String(thrown),
    );
  }
}

// ── Legacy model name → gateway format (intelligenceNode) ────────────────────
const MODEL_MAP: Record<string, string> = {
  // Current OpenAI models (gateway-supported)
  "gpt-5":                "openai/gpt-5",
  "gpt-5-mini":           "openai/gpt-5-mini",
  "gpt-5-nano":           "openai/gpt-5-nano",
  "gpt-5.2":              "openai/gpt-5.2",
  // Legacy OpenAI names → remapped to supported equivalents
  "gpt-4o":               "openai/gpt-5-mini",
  "gpt-4o-mini":          "openai/gpt-5-nano",
  "gpt-4.1":              "openai/gpt-5",
  "gpt-4.1-mini":         "openai/gpt-5-mini",
  // Anthropic → remap to supported equivalents (gateway does not support Anthropic)
  "claude-haiku-3-5":     "openai/gpt-5-nano",
  "claude-sonnet-4-6":    "openai/gpt-5-mini",
  "claude-opus-4-6":      "openai/gpt-5",
  // Google (current)
  "gemini-2.5-pro":       "google/gemini-2.5-pro",
  "gemini-2.5-flash":     "google/gemini-2.5-flash",
  "gemini-2.5-flash-lite": "google/gemini-2.5-flash-lite",
};

// ── Public-sector connectors (Autonomy platform, fixture-backed) ─────────────
// No real connector exists yet for these back-office systems — see Phase 10
// in the Autonomy backend build-out plan for the reference connector work.
// dataSourceNode / systemUpdateNode branches below use these so a
// public-sector procedure's canvas (Housing, Victims of Crime Support) can
// execute end to end today, with clearly-flagged fixture data.
const PUBLIC_SECTOR_DATA_SOURCES = new Set([
  "nec_housing", "cjs_common_platform", "witness_management", "victim_support_crm",
]);
const PUBLIC_SECTOR_UPDATE_CHANNELS = new Set([
  "nec_housing", "witness_management", "victim_support_crm",
]);
const PUBLIC_SECTOR_FIXTURES: Record<string, Record<string, unknown>> = {
  nec_housing: {
    tenancy: { tenancyRef: "TEN-88421", type: "Secure", startDate: "2018-03-01" },
    property: { uprn: "100023456789", address: "12 Rowan House, Camden Town", type: "Flat" },
    work_order: { workOrderRef: "WO-55210", status: "awaiting_inspection", raisedAt: "2026-07-13T08:18:00Z" },
    vulnerability_flag: { declared: true, category: "asthma", source: "resident_declared" },
  },
  cjs_common_platform: {
    criminal_case: { caseRef: "VS-2025-02415", stage: "post_plea", nextHearing: "2026-07-22" },
    hearing: { hearingRef: "H-33210", date: "2026-07-22", venue: "Manchester Magistrates' Court", type: "trial" },
    victim: { victimRef: "V-88421", codeEligible: true },
  },
  witness_management: {
    victim: { victimRef: "V-88421", assignedWco: "S. Ahmed" },
    criminal_case: { caseRef: "VS-2025-02415", stage: "post_plea" },
    victim_personal_statement: { status: "not_started" },
    contact_preference: { channel: "unconfirmed", safeToContact: false },
    special_measures_request: { status: "not_requested" },
  },
  victim_support_crm: {
    victim: { victimRef: "V-88421" },
    support_referral: { status: "none" },
    safe_contact_preference: { channel: "unconfirmed", safeToContact: false },
  },
};

// ── ThinkNode: provider/modelId → gateway model string ───────────────────────
// Gateway-supported models only. Any model not in this map falls back to gpt-5-mini.
// Allowed: openai/gpt-5-mini, openai/gpt-5, openai/gpt-5-nano, openai/gpt-5.2,
//          google/gemini-2.5-pro, google/gemini-2.5-flash, google/gemini-2.5-flash-lite,
//          google/gemini-2.5-flash-image, google/gemini-3-flash-preview,
//          google/gemini-3-pro-image-preview, google/gemini-3.1-pro-preview,
//          google/gemini-3.1-flash-image-preview
const THINK_GATEWAY_MAP: Record<string, string> = {
  // ── OpenAI (current) ─────────────────────────────────────────────
  "openai/gpt-5":                        "openai/gpt-5",
  "openai/gpt-5-mini":                   "openai/gpt-5-mini",
  "openai/gpt-5-nano":                   "openai/gpt-5-nano",
  "openai/gpt-5.2":                      "openai/gpt-5.2",
  // ── OpenAI legacy → nearest supported equivalent ─────────────────
  "openai/gpt-4.1":                      "openai/gpt-5",
  "openai/gpt-4.1-mini":                 "openai/gpt-5-mini",
  "openai/gpt-4o":                       "openai/gpt-5-mini",
  "openai/gpt-4o-mini":                  "openai/gpt-5-nano",
  "openai/o3":                           "openai/gpt-5",
  // ── Google (current) ─────────────────────────────────────────────
  "google/gemini-2.5-pro":               "google/gemini-2.5-pro",
  "google/gemini-2.5-flash":             "google/gemini-2.5-flash",
  "google/gemini-2.5-flash-lite":        "google/gemini-2.5-flash-lite",
  "google/gemini-2.5-flash-image":       "google/gemini-2.5-flash-image",
  "google/gemini-3-flash-preview":       "google/gemini-3-flash-preview",
  "google/gemini-3-pro-image-preview":   "google/gemini-3-pro-image-preview",
  "google/gemini-3.1-pro-preview":       "google/gemini-3.1-pro-preview",
  "google/gemini-3.1-flash-image-preview": "google/gemini-3.1-flash-image-preview",
  // ── Google legacy → nearest supported equivalent ──────────────────
  "google/gemini-2-0-flash":             "google/gemini-2.5-flash",
  "google/gemini-2-0":                   "google/gemini-2.5-flash",
  "google/gemini-2-0-pro":               "google/gemini-2.5-pro",
  // ── Anthropic → remap to supported equivalents (gateway does not support Anthropic) ──
  "anthropic/claude-haiku-3-5":          "openai/gpt-5-nano",
  "anthropic/claude-sonnet-4-6":         "openai/gpt-5-mini",
  "anthropic/claude-opus-4-6":           "openai/gpt-5",
};

// ── ThinkNode: tool/iconKey string → provider ────────────────────────────────
const TOOL_TO_PROVIDER_MAP: Record<string, string> = {
  claude: "anthropic", anthropic: "anthropic",
  openai: "openai",    gpt: "openai",
  gemini: "google",    google: "google",
};

// ── ThinkNode: default model per provider ────────────────────────────────────
const DEFAULT_MODEL_MAP: Record<string, string> = {
  anthropic: "claude-sonnet-4-6",
  openai:    "gpt-5.6-terra",
  google:    "gemini-3.6-flash",
};

// ── AES-GCM helpers (encrypt + decrypt stored integration tokens) ────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const bytesToB64 = (buf: Uint8Array) => btoa(String.fromCharCode(...buf));

async function decryptSecret(encryptedData: string): Promise<string> {
  if (!encryptedData.includes(":")) return encryptedData;
  const keyB64 = Deno.env.get("ENCRYPTION_KEY");
  if (!keyB64) throw new Error("ENCRYPTION_KEY not set");
  const [ivB64, ctB64] = encryptedData.split(":");
  const key = await crypto.subtle.importKey("raw", b64ToBytes(keyB64), "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b64ToBytes(ivB64) },
    key,
    b64ToBytes(ctB64),
  );
  return new TextDecoder().decode(plain);
}

async function encryptForStorage(plain: string): Promise<string> {
  const keyB64 = Deno.env.get("ENCRYPTION_KEY");
  if (!keyB64) return plain; // no key → store plaintext (decryptSecret handles this)
  const key = await crypto.subtle.importKey("raw", b64ToBytes(keyB64), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plain),
  ));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

// ── HubSpot token manager: expiry check + automatic OAuth refresh ─────────────
// Industry-standard pattern: check token_expires_at with a 5-minute buffer.
// If expiring/expired, use the stored refresh_token to get a new access token
// and persist the result before returning. Callers always get a valid token.
async function getValidHubSpotToken(
  supabase: any,
  integrationId: string,
): Promise<string> {
  // Read expiry + both tokens in parallel
  const [{ data: intRow }, { data: secret }] = await Promise.all([
    supabase.from("integrations").select("token_expires_at").eq("id", integrationId).single(),
    supabase.from("integration_secrets")
      .select("encrypted_access_token, encrypted_refresh_token")
      .eq("integration_id", integrationId)
      .maybeSingle(),
  ]);

  if (!secret?.encrypted_access_token) {
    throw new Error("HubSpot access token not configured");
  }

  const BUFFER_MS = 5 * 60 * 1000; // 5-minute buffer before expiry
  const expiresAt = intRow?.token_expires_at ? new Date(intRow.token_expires_at as string) : null;
  const isExpired = !expiresAt || (expiresAt.getTime() - Date.now()) < BUFFER_MS;

  if (!isExpired) {
    console.log("[hubspot-token] Token valid, expires", expiresAt?.toISOString());
    return await decryptSecret(secret.encrypted_access_token as string);
  }

  // Token expired or expiring soon — attempt refresh
  console.log("[hubspot-token] Token expired/expiring, attempting refresh...");

  const refreshEnc = secret.encrypted_refresh_token;
  if (!refreshEnc) {
    console.warn("[hubspot-token] No refresh token stored — using existing token");
    return await decryptSecret(secret.encrypted_access_token as string);
  }

  const refreshToken = await decryptSecret(refreshEnc as string);
  const clientId = Deno.env.get("HUBSPOT_CLIENT_ID");
  const clientSecret = Deno.env.get("HUBSPOT_CLIENT_SECRET");

  if (!clientId || !clientSecret) {
    console.warn("[hubspot-token] HUBSPOT_CLIENT_ID/SECRET not set — using existing token");
    return await decryptSecret(secret.encrypted_access_token as string);
  }

  const refreshRes = await fetch("https://api.hubapi.com/oauth/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  });

  if (!refreshRes.ok) {
    const errBody = await refreshRes.text();
    throw new Error(
      `HubSpot token refresh failed (${refreshRes.status}): ${errBody}. ` +
      `Please reconnect HubSpot in the Integrations page.`
    );
  }

  const refreshData = await refreshRes.json();
  const newAccessToken = refreshData.access_token as string;
  const newRefreshToken = (refreshData.refresh_token as string) || refreshToken;
  const expiresIn = (refreshData.expires_in as number) ?? 1800;

  // Persist new tokens
  const [encAccess, encRefresh] = await Promise.all([
    encryptForStorage(newAccessToken),
    encryptForStorage(newRefreshToken),
  ]);
  await Promise.all([
    supabase.from("integration_secrets").update({
      encrypted_access_token: encAccess,
      encrypted_refresh_token: encRefresh,
    }).eq("integration_id", integrationId),
    supabase.from("integrations").update({
      token_expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
    }).eq("id", integrationId),
  ]);

  console.log("[hubspot-token] Refreshed successfully, new expiry in", expiresIn, "seconds");
  return newAccessToken;
}

// ── HubSpot engagement content cleaner ───────────────────────────────────────
// Strips HTML tags, collapses whitespace, and removes common email signature
// noise before the text is passed to an LLM for sentiment analysis.
function cleanEngagementContent(raw: string): string {
  if (!raw) return "";
  // Strip HTML
  let text = raw.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"');
  // Strip typical signature delimiters
  text = text.replace(/[-_]{3,}[\s\S]*$/, ""); // --- or ___ onwards
  text = text.replace(/^(From|Sent|To|Subject|Date):.*$/gim, ""); // email headers
  // Collapse whitespace
  return text.replace(/\s+/g, " ").trim();
}

// ── Integration lookup helper ─────────────────────────────────────────────────
// Finds an integration row by traversing organizations → teams → portfolios → products → integrations.
// Falls back to org-level search when productId is null or mismatched.
async function findIntegrationId(
  supabase: any,
  integrationType: string,
  productId: string | null,
  orgId: string | null,
): Promise<string | null> {
  // Primary: exact product_id match
  if (productId) {
    const { data } = await supabase
      .from("integrations")
      .select("id")
      .eq("product_id", productId)
      .eq("integration_type", integrationType)
      .limit(1)
      .maybeSingle();
    if (data?.id) return data.id as string;
  }
  // Fallback: traverse org → teams → portfolios → products
  if (!orgId) return null;
  const { data: orgTeams } = await supabase
    .from("teams")
    .select("id")
    .eq("organization_id", orgId);
  if (!orgTeams?.length) return null;
  const { data: portfolios } = await supabase
    .from("portfolios")
    .select("id")
    .in("team_id", orgTeams.map((t: any) => t.id));
  if (!portfolios?.length) return null;
  const { data: products } = await supabase
    .from("products")
    .select("id")
    .in("portfolio_id", portfolios.map((p: any) => p.id));
  if (!products?.length) return null;
  const { data } = await supabase
    .from("integrations")
    .select("id")
    .in("product_id", products.map((p: any) => p.id))
    .eq("integration_type", integrationType)
    .limit(1)
    .maybeSingle();
  return (data?.id as string) ?? null;
}

const directionLabel: Record<string, string> = {
  product_to_sales: "Product → Sales",
  sales_to_product: "Sales → Product",
  marketing_to_product: "Marketing → Product",
  product_to_marketing: "Product → Marketing",
  cross_functional: "Cross-functional",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Reset per-invocation persistence counters. These are logged at the end of
  // each run so we can see at a glance how many node_executions rows the run
  // actually wrote vs attempted.
  __resetPersistCounters();
  const __invocationId = crypto.randomUUID().slice(0, 8);
  console.log(`[star-executor] invocation=${__invocationId} method=${req.method} url=${req.url}`);

  // Declared at outer scope so the crash-proof catch can update it even if the
  // inner try block fails before executionId is assigned.
  let executionId: string | null = null;
  // Supabase client initialised here for the same reason.
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const outerSupabase = createClient(supabaseUrl, supabaseKey);

  try {
    const body = await req.json();
    const {
      star_id,
      trigger_event_id,
      user_id,
      resume_from_node,
      retry_from_node,
      rejection_reason,
      // Nested procedure-capability invocation metadata. Informational only:
      // it never confers workspace authority, which is always derived from the
      // STAR definition's organisation and the acting user's permissions.
      procedure_capability_invocation_id,
      parent_agent_run_id,
      procedure_input,
    } = body;

    if (!star_id) {
      return new Response(JSON.stringify({ error: "star_id is required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY") ?? "";
    const supabase = outerSupabase;

    // ── 1. Fetch STAR definition ───────────────────────────────────────────
    const { data: star, error: starErr } = await supabase
      .from("star_definitions")
      .select("*")
      .eq("id", star_id)
      .single();

    if (starErr || !star) {
      return new Response(JSON.stringify({ error: "STAR not found", details: starErr?.message }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── 2. Insert or reuse execution record ───────────────────────────────
    let executionId: string;
    let existingOutputs: Record<string, unknown> = {};
    let executionPolicyPin: Record<string, unknown> | null = null;
    // Set when rejection feedback should re-enter the DAG at a specific upstream
    // node (the target of the gatekeeper's wired "rejected" edge). Read later by
    // the DAG-loop startLevel logic to resume from that node's level.
    let rejectionRouteTarget: string | null = null;

    if (resume_from_node || retry_from_node) {
      // Called by star-executor-resume after async node completes, rejection re-run,
      // or step-level retry from the XFlow UI.
      const resumeExecutionId = body.execution_id as string;
      if (!resumeExecutionId) {
        return new Response(JSON.stringify({ error: "execution_id required for resume/retry" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      executionId = resumeExecutionId;

      // Fetch existing outputs for context continuity
      const { data: execRow } = await supabase
        .from("star_executions")
        .select("outputs, policy_pack_id, service_decision_model_id, decision_model_hash")
        .eq("id", executionId)
        .single();
      existingOutputs = (execRow?.outputs as Record<string, unknown>) ?? {};
      executionPolicyPin = execRow ? {
        policy_pack_id: execRow.policy_pack_id ?? null,
        service_decision_model_id: execRow.service_decision_model_id ?? null,
        decision_model_hash: execRow.decision_model_hash ?? null,
      } : null;

      // If resuming after rejection with feedback — re-route execution.
      // If the gatekeeper's "rejected" handle is wired to an upstream node,
      // reset that node + its DAG descendants and re-enter from there. Otherwise
      // fall back to the historical blanket reset of all AI-type nodes.
      if (rejection_reason) {
        const gatekeeperNodeId = (resume_from_node as string | null) ?? null;
        const canvas = star.canvas_data as
          | {
              nodes: Array<{ id: string }>;
              edges: Array<{ source: string; target: string; sourceHandle?: string | null }>;
            }
          | null;

        const rejectedEdge = gatekeeperNodeId && canvas?.edges
          ? canvas.edges.find(
              (e) => e.source === gatekeeperNodeId && e.sourceHandle === "rejected",
            )
          : null;

        if (rejectedEdge && canvas?.nodes?.length) {
          // Targeted route: reset the wired target + its DAG descendants.
          const levels = buildExecutionLevels(canvas.nodes, canvas.edges);
          const startLvl = levels.findIndex((lvl) => lvl.includes(rejectedEdge.target));
          if (startLvl >= 0) {
            const nodeIdsToReset = levels.slice(startLvl).flat();
            await supabase
              .from("node_executions")
              .update({
                status: "pending",
                error_message: null,
                output_snapshot: null,
                completed_at: null,
              })
              .eq("execution_id", executionId)
              .in("node_id", nodeIdsToReset);
            for (const nid of nodeIdsToReset) {
              delete existingOutputs[nid];
            }
            rejectionRouteTarget = rejectedEdge.target;
          }
        } else {
          // Fallback: no rejected edge wired — preserve historical behavior.
          await supabase
            .from("node_executions")
            .update({ status: "pending" })
            .eq("execution_id", executionId)
            .in("node_type", ["intelligenceNode", "assetNode", "deliveryNode"]);
        }
      }

      // Step-level retry: reset the target node and all downstream nodes to "pending"
      // so the idempotency check re-runs them. Also clear stale outputs for those nodes.
      if (retry_from_node) {
        const retryCanvas = (await supabase
          .from("star_definitions").select("canvas_data").eq("id", star_id).single()
        ).data?.canvas_data as { nodes: Array<{ id: string }>; edges: Array<{ source: string; target: string }> } | null;

        if (retryCanvas?.nodes?.length) {
          const retryLevels = buildExecutionLevels(retryCanvas.nodes, retryCanvas.edges);
          const retryLevel = retryLevels.findIndex((lvl) => lvl.includes(retry_from_node));
          if (retryLevel >= 0) {
            const nodeIdsToReset = retryLevels.slice(retryLevel).flat();
            await supabase
              .from("node_executions")
              .update({ status: "pending", error_message: null, output_snapshot: null, completed_at: null })
              .eq("execution_id", executionId)
              .in("node_id", nodeIdsToReset);

            // Remove stale outputs for the reset nodes so runtimeContext stays clean
            for (const nid of nodeIdsToReset) {
              delete existingOutputs[nid];
            }
          }
        }
      }

      // Re-open the execution
      await supabase
        .from("star_executions")
        .update({ status: "running", awaiting_async_node: null, rejection_reason: rejection_reason ?? null })
        .eq("id", executionId);
    } else {
      // Guard: prevent duplicate concurrent executions for the same star
      const { data: activeExec } = await supabase
        .from("star_executions")
        .select("id, status")
        .eq("star_id", star.id)
        .in("status", ["pending", "running", "awaiting_approval", "awaiting_async"])
        .limit(1)
        .maybeSingle();

      if (activeExec) {
        console.log(`[star-executor] Skipping duplicate: star ${star.id} already has active execution ${activeExec.id} (${activeExec.status})`);
        return new Response(
          JSON.stringify({ skipped: true, reason: "active_execution_exists", execution_id: activeExec.id, status: activeExec.status }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      // Fresh execution — save trigger type and payload for Trace observability
      const { data: execution, error: execInsertErr } = await supabase
        .from("star_executions")
        .insert({
          star_id: star.id,
          trigger_event_id: trigger_event_id ?? null,
          status: "running",
          outputs: {},
          started_at: new Date().toISOString(),
          trigger_type: (star.trigger_type as string | undefined) ?? "manual",
          trigger_payload: (body as Record<string, unknown>).trigger_payload ?? null,
        })
        .select()
        .single();

      if (execInsertErr || !execution) {
        const details = execInsertErr?.message ?? "Execution insert returned no row.";
        const governedPolicyFailure = details.includes("GOVERNED_POLICY_MODEL_MISSING");
        return new Response(JSON.stringify({
          error: governedPolicyFailure
            ? "This governed procedure cannot start because no validated published Train policy model is available."
            : "Failed to create execution record",
          details,
        }), {
          status: governedPolicyFailure ? 409 : 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      executionId = execution.id;
      executionPolicyPin = {
        policy_pack_id: execution.policy_pack_id ?? null,
        service_decision_model_id: execution.service_decision_model_id ?? null,
        decision_model_hash: execution.decision_model_hash ?? null,
      };
    }
    // Promote to outer scope for crash-proof handler
    executionId = executionId!;

    // ── 3. Pull product context ────────────────────────────────────────────
    const contextScope: string[] = (star.context_scope as string[]) ?? [];
    const productId = star.product_id as string | null;
    const orgId = star.organization_id as string;
    const context: Record<string, unknown> = { direction: star.direction };

    if (productId) {
      const contextPromises: Array<PromiseLike<void>> = [];

      if (contextScope.includes("personas")) {
        contextPromises.push(
          supabase.from("personas")
            .select("name, role_title, goals, pain_points, responsibilities")
            .eq("product_id", productId).limit(10)
            .then(({ data }) => { context.personas = data ?? []; }),
        );
      }
      if (contextScope.includes("competitors")) {
        contextPromises.push(
          supabase.from("competitors")
            .select("name, description, category, threat_score, tags")
            .eq("product_id", productId).limit(10)
            .then(({ data }) => { context.competitors = data ?? []; }),
        );
      }
      if (contextScope.includes("positioning")) {
        contextPromises.push(
          supabase.from("positioning_canvas_versions")
            .select("canvas_data, status")
            .eq("product_id", productId).eq("status", "active").limit(1)
            .then(({ data }) => { context.positioning = data?.[0] ?? null; }),
        );
      }
      if (contextScope.includes("features") || contextScope.includes("releases")) {
        contextPromises.push(
          supabase.from("launches")
            .select("name, description, launch_date, status")
            .eq("product_id", productId).order("launch_date", { ascending: false }).limit(5)
            .then(({ data }) => { context.launches = data ?? []; }),
        );
      }

      await Promise.all(contextPromises);
    }

    const brandVoice: boolean = !!(star as Record<string, unknown>).brand_voice_uk;

    // Nested procedure-capability metadata, bound as a read-only namespace.
    const procedureCapabilityContext = {
      invocation_id: (procedure_capability_invocation_id as string | null) ?? null,
      parent_agent_run_id: (parent_agent_run_id as string | null) ?? null,
      is_nested_invocation: Boolean(procedure_capability_invocation_id),
    };
    const procedureInputNamespace =
      procedure_input && typeof procedure_input === "object" && !Array.isArray(procedure_input)
        ? (procedure_input as Record<string, unknown>)
        : {};

    // Runtime context accumulates outputs across all nodes
    const runtimeContext: Record<string, unknown> = {
      ...context,
      ...existingOutputs,
      policy_execution: {
        execution_id: executionId,
        ...(executionPolicyPin ?? {}),
      },
      procedure_capability: procedureCapabilityContext,
      procedure_input: procedureInputNamespace,
      upstream_output: "",
      aggregated_context: "",
    };

    const outputs: Record<string, unknown> = { ...existingOutputs };
    let lastAiOutput = "";
    let suspendedForAsync = false;

    // Track which nodes are skipped due to branch gating (condition/router).
    // Hoisted out of the DAG block so the failure rollup below can exclude them.
    const skippedNodes = new Set<string>();

    // ── Resume hydration: rebuild runtimeContext namespaces from completed
    // node_executions BEFORE the loop starts. Critical for async resumes
    // (e.g. HeyGen poll-completed → star-executor-resume → here): the loop
    // starts at resumeLevel + 1, so the per-node cache-restore at the top of
    // the loop never runs for nodes in earlier levels. Without this, tokens
    // like {{asset.X.url}} and {{think.X.output}} silently fail to resolve in
    // downstream nodes (Notion title falls back, aggregator drops rows, etc).
    if (resume_from_node || retry_from_node) {
      const { data: completedRows } = await supabase
        .from("node_executions")
        .select("node_id, node_type, output_snapshot")
        .eq("execution_id", executionId)
        .in("status", ["completed", "cached"]);
      let hydratedCount = 0;
      for (const row of completedRows ?? []) {
        if (!row.output_snapshot) continue;
        const result = hydrateNodeIntoRuntimeContext(
          runtimeContext,
          outputs,
          row.node_id as string,
          row.node_type as string,
          row.output_snapshot as Record<string, unknown>,
        );
        if (result.lastAiOutput) lastAiOutput = result.lastAiOutput;
        hydratedCount++;
      }
      console.log(`[star-executor] resume-hydrate: rehydrated ${hydratedCount} completed nodes for execution ${executionId}`);
    }

    // ── 4. CHOOSE EXECUTION PATH ──────────────────────────────────────────
    const canvasData = star.canvas_data as { nodes: Array<{ id: string; type: string; data: Record<string, unknown> }>; edges: Array<{ id: string; source: string; target: string; sourceHandle?: string; targetHandle?: string }> } | null;
    const hasCanvas = (canvasData?.nodes?.length ?? 0) > 0;

    if (hasCanvas) {
      // ════════════════════════════════════════════════════════════════════
      // DAG PATH — topological sort + parallel execution
      // ════════════════════════════════════════════════════════════════════
      // Flatten routines: replace each routineNode with its inner nodes/edges,
      // rewiring boundary edges via originalNodeId/originalHandleId. This lets
      // routine internals participate in the normal DAG dispatch unchanged.
      const flat = flattenRoutines(canvasData!.nodes, canvasData!.edges);
      const nodes = flat.flatNodes;
      const edges = flat.flatEdges;
      const parentNodeMap = flat.parentMap;
      const routineWrappers = flat.routineWrappers;
      const nodeMap = new Map(nodes.map((n) => [n.id, n]));

      const levels = buildExecutionLevels(nodes, edges);

      // If resuming, find which level the resume node is on and start from the NEXT level.
      // If retrying, start from the SAME level (node was reset to "pending" above).
      // If rejection routed to an upstream target, also start from its SAME level.
      let startLevel = 0;
      if (retry_from_node) {
        const retryLevel = levels.findIndex((level) => level.includes(retry_from_node));
        startLevel = retryLevel >= 0 ? retryLevel : 0;
      } else if (rejectionRouteTarget) {
        const rejectLevel = levels.findIndex((level) => level.includes(rejectionRouteTarget!));
        startLevel = rejectLevel >= 0 ? rejectLevel : 0;
      } else if (resume_from_node) {
        const resumeLevel = levels.findIndex((level) => level.includes(resume_from_node));
        startLevel = resumeLevel >= 0 ? resumeLevel + 1 : 0;
      }

      for (let li = startLevel; li < levels.length; li++) {
        const level = levels[li];

        // Execute all nodes in this level in parallel
        const levelResults = await Promise.allSettled(
          level.map(async (nodeId) => {
            const node = nodeMap.get(nodeId);
            if (!node) return;

            const nodeType = node.type;
            const nodeData = node.data ?? {};

            // ── Branch gating: skip nodes on non-taken branches ───────
            if (shouldSkipNode(nodeId, edges, skippedNodes, outputs, nodeMap)) {
              skippedNodes.add(nodeId);
              const skipOut = { status: "skipped", reason: "Branch not taken" };
              outputs[nodeId] = skipOut;
              runtimeContext[nodeId] = skipOut;
              await persistNodeExecution(supabase, executionId, nodeId, nodeType, "skipped", skipOut, nodeData);
              return;
            }

            // ── Idempotency: skip if already completed ─────────────────
            const { data: cached } = await supabase
              .from("node_executions")
              .select("output_snapshot, status")
              .eq("execution_id", executionId)
              .eq("node_id", nodeId)
              .in("status", ["completed", "cached"])
              .maybeSingle();

            if (cached?.output_snapshot) {
              const snap = cached.output_snapshot as Record<string, unknown>;
              const result = hydrateNodeIntoRuntimeContext(
                runtimeContext, outputs, nodeId, nodeType, snap,
              );
              // Preserve the broader pre-refactor behaviour: any cached node
              // with a `content` string seeds lastAiOutput / upstream_output
              // (used as a fallback for downstream nodes whose tokens fail to
              // resolve). The helper only touches the think namespace.
              if (typeof snap?.content === "string") {
                lastAiOutput = snap.content as string;
                runtimeContext.upstream_output = lastAiOutput;
              } else if (result.lastAiOutput) {
                lastAiOutput = result.lastAiOutput;
                runtimeContext.upstream_output = lastAiOutput;
              }
              return;
            }

            await persistNodeExecution(supabase, executionId, nodeId, nodeType, "running", null, nodeData);

            try {
              // ── triggerNode ───────────────────────────────────────────
              if (nodeType === "triggerNode") {
                // Spread trigger_payload into output so downstream nodes can access
                // {{trigger.from_number}}, {{trigger.body}}, etc. via resolveVariables()
                const trigPayload = ((body as Record<string, unknown>).trigger_payload as Record<string, unknown>) ?? {};
                const out = { status: "completed", label: nodeData.label ?? "Trigger", ...trigPayload };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                // Also alias as "trigger" so {{trigger.field}} works in variable resolution
                runtimeContext["trigger"] = out;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── conversationTriggerNode (Autonomy platform, Phase 5e) ──
              // Same trigger_payload spread as triggerNode above — a
              // procedure invoked by procedure-orchestrator carries the
              // conversation's captured_fields in trigger_payload, so
              // {{trigger.field}} tokens resolve in the operational lane's
              // dataSourceNode/thinkNode just like an SMS trigger's
              // {{trigger.body}} does today.
              if (nodeType === "conversationTriggerNode") {
                const trigPayload = ((body as Record<string, unknown>).trigger_payload as Record<string, unknown>) ?? {};
                const out = { status: "completed", label: nodeData.label ?? "Conversation trigger", ...trigPayload };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                runtimeContext["trigger"] = out;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── intentRouterNode / captureClarifyNode (Phase 5e) ──────
              // By the time star-executor runs a procedure, the citizen's
              // intent has already been routed and their information already
              // captured by procedure-orchestrator (that's the whole point
              // of Recommendation 2 — these two node types' real runtime
              // model is multi-turn conversational pause/resume, which
              // doesn't fit this engine's single-pass loop). These stubs
              // exist only so the execution trace reads as "handled
              // upstream" rather than "Unknown node type" for legitimate,
              // expected nodes.
              if (nodeType === "intentRouterNode" || nodeType === "captureClarifyNode") {
                const out = {
                  status: "completed",
                  delegated: true,
                  note: "Handled by procedure-orchestrator prior to invocation.",
                };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── procedureInvocationNode (Phase 5e) ─────────────────────
              // Marks where procedure-orchestrator decided enough was known
              // to invoke this star_definitions row as a real execution —
              // by definition, if star-executor is running this canvas at
              // all, that invocation already happened. No-op marker so the
              // trace shows it, rather than "Unknown node type".
              if (nodeType === "procedureInvocationNode") {
                const out = { status: "completed", delegated: true, note: "Invocation already occurred — this run is the result." };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── conversationHandbackNode / conversationEscalationNode ──
              // (Phase 5e stub) A real handback ("ask the resident for
              // photos") or escalation is itself a citizen round-trip —
              // genuinely async, same family as the capture/clarify nodes
              // above. No conversational pause/resume exists for the
              // operational lane yet (only for the pre-invocation capture
              // stage), so for now these complete immediately with a flag
              // marking them as not-yet-real, rather than blocking the rest
              // of the governed procedure from running.
              if (nodeType === "conversationHandbackNode" || nodeType === "conversationEscalationNode") {
                const out = {
                  status: "completed",
                  stub: true,
                  note: "Citizen round-trip not yet wired into the operational lane — recorded but not sent.",
                };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── outcomeAgentNode ──────────────────────────────────────
              // Bounded agentic step. All reasoning, capability selection,
              // authority enforcement and audit persistence live in the
              // governed `outcome-agent-runtime` Edge Function; the executor
              // only supplies scope and maps the terminal status back onto
              // the DAG.
              if (nodeType === "outcomeAgentNode") {
                const agentContractId = (nodeData.contractId ?? nodeData.agentContractId) as string | undefined;
                if (!agentContractId) {
                  throw new Error("This Outcome Agent has no published Agent Contract. Compile and publish it on the canvas first.");
                }
                const actingUserId = user_id ?? (star.created_by as string | null) ?? null;
                if (!actingUserId) throw new Error("Outcome Agent execution requires an authenticated user.");

                // Procedure capability metadata declared on the node is bound
                // into the runtime context so nested procedure capabilities
                // resolve against `invoke-procedure-capability`.
                const procedureCapabilities = Array.isArray(nodeData.procedureCapabilities)
                  ? nodeData.procedureCapabilities
                  : [];

                // The agent's own read capabilities resolve against upstream
                // node outputs. They are forwarded in memory below, and also
                // flushed to the execution row so a resumed slice — which is a
                // fresh invocation with no memory of this one — can still see
                // everything produced so far.
                try {
                  await supabase.from("star_executions").update({ outputs }).eq("id", executionId);
                } catch (flushErr) {
                  console.error("[star-executor] output flush before agent run failed:", flushErr);
                }

                const agentBody = {
                  organization_id: orgId,
                  user_id: actingUserId,
                  internal_invocation: "star-executor",
                  star_execution_id: executionId,
                  parent_node_id: nodeId,
                  agent_contract_id: agentContractId,
                  procedure_capabilities: procedureCapabilities,
                  parent_agent_run_id: procedureCapabilityContext.parent_agent_run_id,
                  procedure_capability_invocation_id: procedureCapabilityContext.invocation_id,
                  runtime_context: {
                    starId: star.id,
                    nodeId,
                    serviceAreaId: nodeData.serviceAreaId ?? null,
                    caseId: (runtimeContext as Record<string, unknown>).case_id ?? null,
                    procedure_capability: procedureCapabilityContext,
                    procedure_input: procedureInputNamespace,
                    upstream: outputs,
                  },
                };

                // A useful investigation outruns any single function
                // invocation, and the platform severs a silent request at
                // ~2 minutes. The runtime therefore executes the agent as a
                // series of wall-clock slices against one durable run row and
                // returns "continue" while budget remains; the executor simply
                // re-invokes. State lives in agent_runs/agent_actions, so a
                // slice boundary is invisible to the agent's own reasoning.
                const AGENT_SLICE_CEILING = 12;
                let agentData: Record<string, unknown> | null = null;
                for (let slice = 1; slice <= AGENT_SLICE_CEILING; slice++) {
                  const { data: sliceData, error: agentError } = await supabase.functions.invoke("outcome-agent-runtime", {
                    // The executor calls with the service-role key; the explicit
                    // internal marker is what authorises the runtime to accept
                    // `user_id` as the acting identity.
                    headers: { "x-internal-invocation": "star-executor" },
                    // Only slices after the first continue an existing run. A
                    // re-run of this node after an approval or a reset starts
                    // fresh, and the runtime must be able to tell them apart.
                    body: { ...agentBody, continue_run: slice > 1 },
                  });
                  if (agentError) throw new Error(`Outcome Agent failed: ${agentError.message ?? JSON.stringify(agentError)}`);
                  if (sliceData?.error) throw new Error(`Outcome Agent failed: ${sliceData.error.message ?? sliceData.error}`);
                  agentData = sliceData as Record<string, unknown>;
                  if (String(agentData?.status ?? "") !== "continue") break;
                  console.log(`[star-executor] outcome agent ${nodeId} slice ${slice} complete, continuing`);
                  if (slice === AGENT_SLICE_CEILING) {
                    throw new Error("The Outcome Agent did not reach a terminal decision within its slice allowance.");
                  }
                }

                const agentStatus = String(agentData?.status ?? "failed");
                const agentDeliverables = (agentData?.deliverables ?? {}) as Record<string, unknown>;
                const agentOut = {
                  // Deliverables are flattened first so a key that collides with
                  // the run's own fields can never mask the agent's real status.
                  ...agentDeliverables,
                  status: agentStatus,
                  agent_run_id: agentData?.agentRunId ?? null,
                  agent_contract_id: agentContractId,
                  outcome: agentData?.outcome ?? null,
                  actions_taken: agentData?.actionsTaken ?? 0,
                  capability_calls: agentData?.capabilityCalls ?? 0,
                  writes_performed: agentData?.writesPerformed ?? 0,
                  records_read: agentData?.recordsRead ?? 0,
                  systems_accessed: agentData?.systemsAccessed ?? [],
                  credits_used: agentData?.creditsUsed ?? 0,
                  cost_usd: agentData?.costUsd ?? 0,
                  capability_drift: agentData?.capabilityDrift ?? [],
                  evidence_action_ids: agentData?.evidenceActionIds ?? [],
                  // Artefacts the agent drafted, addressable by downstream nodes
                  // as {{<agentNodeId>.<key>}} or {{<agentNodeId>.deliverables.<key>}}.
                  // Every one is a proposal until a person accepts it.
                  deliverables: agentDeliverables,
                };

                // Result is addressable both by node ID and under the agent
                // namespace so downstream prompts can reference either form.
                outputs[nodeId] = agentOut;
                runtimeContext[nodeId] = agentOut;
                const agentNamespace = (runtimeContext.agent ?? {}) as Record<string, unknown>;
                agentNamespace[nodeId] = agentOut;
                runtimeContext.agent = agentNamespace;

                if (agentStatus === "awaiting_input" || agentStatus === "awaiting_approval") {
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "awaiting_async", agentOut, nodeData);
                  await supabase
                    .from("star_executions")
                    .update({ status: "awaiting_approval", awaiting_async_node: nodeId, outputs })
                    .eq("id", executionId);
                  suspendedForAsync = true;
                  return;
                }
                const agentOutcomeReason = String(
                  (agentData?.outcome as Record<string, unknown> | null | undefined)?.reason
                    ?? "The Outcome Agent run failed.",
                );
                if (agentStatus === "failed") throw new Error(agentOutcomeReason);

                // `blocked` means the agent was stopped before reaching the
                // outcome and escalation is switched off on the contract. There
                // is no result for downstream nodes to act on, so the node
                // fails rather than reporting a success it never achieved.
                if (agentStatus === "blocked") {
                  await persistNodeExecution(
                    supabase, executionId, nodeId, nodeType, "failed", agentOut, nodeData, agentOutcomeReason,
                  );
                  throw new Error(`Outcome Agent blocked: ${agentOutcomeReason}`);
                }

                // `completed` and `escalated` both leave a complete, auditable
                // node execution and the XFlow agent sub-timeline renders the
                // reason. An escalated run has usually not drafted its required
                // artefacts, so any downstream node templating a missing
                // deliverable fails on unresolved tokens — which is the correct
                // fail-safe: nothing is sent to a resident on a run a person
                // still has to pick up.
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", agentOut, nodeData);
                return;
              }

              // ── dataSourceNode ────────────────────────────────────────
              if (nodeType === "dataSourceNode") {
                const source = (nodeData.source as string ?? "").toLowerCase();

                // ── HubSpot CRM query ──────────────────────────────────
                if (source === "hubspot" || source === "hubspot_crm" || source === "hubspot crm") {
                  // Accepts both the new frontend shape { object, depth, lookback, conditions }
                  // and the legacy shape { objectType, maxResults, lookbackDays, conditions }
                  const rawConfig = nodeData.queryConfig as {
                    object?: string;
                    depth?: number;
                    lookback?: string | number;
                    conditions?: Array<{ field: string; fieldLabel?: string; operator: string; value: string; logic?: "AND" | "OR" }>;
                    // legacy keys
                    maxResults?: number;
                    lookbackDays?: number | null;
                  } | undefined;

                  // ── Token resolution (with automatic OAuth refresh) ──
                  let hubspotToken = Deno.env.get("HUBSPOT_ACCESS_TOKEN") ?? "";
                  try {
                    const integrationId = await findIntegrationId(supabase, "hubspot", productId, orgId);
                    console.log("[hubspot-lookup] productId:", productId, "orgId:", orgId, "integrationId:", integrationId);
                    if (integrationId) {
                      // getValidHubSpotToken checks expiry and auto-refreshes if needed
                      hubspotToken = await getValidHubSpotToken(supabase, integrationId);
                    }
                  } catch (tokenErr) {
                    throw new Error(
                      `HubSpot token error: ${tokenErr instanceof Error ? tokenErr.message : String(tokenErr)}`
                    );
                  }
                  if (!hubspotToken) throw new Error("HubSpot access token not configured");

                  // ── Normalize config (handle both frontend shapes) ──
                  const objectType = (rawConfig?.object ?? nodeData.objectType as string | undefined ?? "deals").toLowerCase();

                  const lookbackDays = (() => {
                    const raw = rawConfig?.lookback ?? rawConfig?.lookbackDays;
                    if (!raw) return null;
                    if (typeof raw === "number") return raw;
                    const m = String(raw).match(/(\d+)/);
                    return m ? parseInt(m[1]) : null;
                  })();

                  const maxResults = Math.min(
                    rawConfig?.depth ?? rawConfig?.maxResults ?? 25,
                    100,
                  );

                  const conditions = rawConfig?.conditions ?? [];

                  // ── Field name translation: local DB column → HubSpot API property ──
                  const FIELD_MAP: Record<string, string> = {
                    deal_name:        "dealname",
                    deal_stage_label: "dealstage",
                    pipeline_label:   "pipeline",
                    close_date:       "closedate",
                    deal_type:        "dealtype",
                    owner_name:       "hubspot_owner_id",
                    lead_source:      "hs_lead_status",
                    utm_campaign:     "hs_campaign",
                    utm_source:       "hs_analytics_source",
                    amount:           "amount",
                    description:      "description",
                  };

                  // Enum fields: CONTAINS_TOKEN is invalid, must use EQ + ID resolution
                  const ENUM_FIELDS = new Set(["dealstage", "pipeline", "dealtype", "hs_lead_status", "lifecyclestage"]);

                  // ── JIT Pipeline/Stage label → internal ID resolver ──
                  // Fetched once per node execution, cached in closures.
                  // _stageCacheByPipeline prevents cross-pipeline stage ID collisions:
                  // multiple pipelines can have a stage labelled "Qualified" with different IDs.
                  let _pipelineCache: Record<string, string> | null = null;
                  let _stageCache: Record<string, string> | null = null;
                  let _stageCacheByPipeline: Record<string, Record<string, string>> | null = null;

                  const buildEnumCaches = async () => {
                    if (_pipelineCache) return;
                    _pipelineCache = {};
                    _stageCache = {};
                    _stageCacheByPipeline = {};
                    try {
                      const pRes = await fetch(
                        `https://api.hubapi.com/crm/v3/pipelines/${objectType}`,
                        { headers: { Authorization: `Bearer ${hubspotToken}` } },
                      );
                      if (pRes.ok) {
                        const pData = await pRes.json();
                        for (const pl of pData.results ?? []) {
                          const plLabel = (pl.label as string ?? "").toLowerCase();
                          const plId: string = pl.id;
                          _pipelineCache![plLabel] = plId;
                          _pipelineCache![plId] = plId; // passthrough if already an ID
                          _stageCacheByPipeline![plId] = {};
                          for (const st of pl.stages ?? []) {
                            const stLabel = (st.label as string ?? "").toLowerCase();
                            const stId: string = st.id;
                            // Pipeline-scoped cache — avoids cross-pipeline collisions
                            _stageCacheByPipeline![plId][stLabel] = stId;
                            _stageCacheByPipeline![plId][stId] = stId;
                            // Global fallback — first pipeline's stage wins (do not overwrite)
                            if (!_stageCache![stLabel]) _stageCache![stLabel] = stId;
                            _stageCache![stId] = stId;
                          }
                        }
                      }
                    } catch { /* leave caches empty */ }
                  };

                  const resolvePipelineEnum = async (
                    prop: string,
                    label: string,
                    partialMatch = false,
                    scopedPipelineId?: string,
                  ): Promise<string> => {
                    await buildEnumCaches();
                    const lowerLabel = label.toLowerCase();

                    if (prop === "pipeline") {
                      const cache = _pipelineCache!;
                      if (cache[lowerLabel]) return cache[lowerLabel];
                      if (partialMatch) {
                        for (const [key, id] of Object.entries(cache)) {
                          if (key.includes(lowerLabel) || lowerLabel.includes(key)) return id;
                        }
                      }
                      return label;
                    }

                    if (prop === "dealstage") {
                      // Prefer pipeline-scoped lookup to avoid cross-pipeline stage ID collisions
                      const scoped = scopedPipelineId ? (_stageCacheByPipeline![scopedPipelineId] ?? {}) : {};
                      if (scoped[lowerLabel]) return scoped[lowerLabel];
                      if (partialMatch) {
                        for (const [key, id] of Object.entries(scoped)) {
                          if (key.includes(lowerLabel) || lowerLabel.includes(key)) return id;
                        }
                      }
                      // Fallback to global stage cache
                      const global = _stageCache!;
                      if (global[lowerLabel]) return global[lowerLabel];
                      if (partialMatch) {
                        for (const [key, id] of Object.entries(global)) {
                          if (key.includes(lowerLabel) || lowerLabel.includes(key)) return id;
                        }
                      }
                    }

                    return label;
                  };

                  // ── Operator map ────────────────────────────────────
                  const OP_MAP: Record<string, string> = {
                    EQ: "EQ", NEQ: "NEQ",
                    GT: "GTE", LT: "LTE",
                    CONTAINS: "CONTAINS_TOKEN",
                    HAS: "HAS_PROPERTY",
                  };

                  // ── Build filterGroups ───────────────────────────────
                  const filterGroups: Array<{ filters: Array<Record<string, string>> }> = [];
                  let currentFilters: Array<Record<string, string>> = [];
                  // Track the resolved pipeline ID so dealstage lookup is scoped to the right pipeline
                  let resolvedPipelineId: string | undefined;

                  for (let ci = 0; ci < conditions.length; ci++) {
                    const cond = conditions[ci];
                    const hsProp = FIELD_MAP[cond.field] ?? cond.field;
                    const isEnum = ENUM_FIELDS.has(hsProp);

                    // CONTAINS_TOKEN is illegal on enum fields — coerce to EQ
                    let hsOperator = OP_MAP[cond.operator] ?? "EQ";
                    if (isEnum && hsOperator === "CONTAINS_TOKEN") hsOperator = "EQ";

                    // Resolve enum label → internal HubSpot ID
                    let hsValue = cond.value;
                    if (isEnum && cond.operator !== "HAS" && hsValue) {
                      const isPartial = cond.operator === "CONTAINS";
                      if (hsProp === "pipeline") {
                        hsValue = await resolvePipelineEnum("pipeline", hsValue, isPartial);
                        resolvedPipelineId = hsValue; // remember for scoped stage resolution
                      } else if (hsProp === "dealstage") {
                        // Pass resolved pipeline ID so stage lookup is scoped to the right pipeline
                        hsValue = await resolvePipelineEnum("dealstage", hsValue, isPartial, resolvedPipelineId);
                      }
                    }

                    const filter: Record<string, string> = {
                      propertyName: hsProp,
                      operator: hsOperator,
                    };
                    if (cond.operator !== "HAS") filter.value = hsValue;

                    if (ci === 0 || cond.logic !== "OR") {
                      currentFilters.push(filter);
                    } else {
                      if (currentFilters.length > 0) filterGroups.push({ filters: currentFilters });
                      currentFilters = [filter];
                    }
                  }
                  if (currentFilters.length > 0) filterGroups.push({ filters: currentFilters });
                  if (filterGroups.length === 0) filterGroups.push({ filters: [] });

                  // NOTE: lookbackDays is intentionally NOT injected into the deal search
                  // filterGroups. Deals can be created at any time — the lookback window
                  // only applies to engagement hydration (notes/emails batch reads below).

                  // ── Step 1: Shallow search ───────────────────────────
                  const propMap: Record<string, string[]> = {
                    deals:     ["dealname", "amount", "dealstage", "closedate", "pipeline", "hubspot_owner_id", "hs_deal_stage_probability", "description", "hs_last_sales_activity_timestamp"],
                    contacts:  ["firstname", "lastname", "email", "company", "jobtitle", "lifecyclestage", "phone"],
                    companies: ["name", "domain", "industry", "numberofemployees", "annualrevenue", "city", "country"],
                  };
                  const properties = propMap[objectType] ?? propMap["deals"];

                  const searchBody: Record<string, unknown> = {
                    filterGroups,
                    properties,
                    limit: maxResults,
                    sorts: [{ propertyName: "createdate", direction: "DESCENDING" }],
                  };
                  console.log("[hubspot-search] filterGroups:", JSON.stringify(filterGroups));
                  const hsRes = await fetch(
                    `https://api.hubapi.com/crm/v3/objects/${objectType}/search`,
                    {
                      method: "POST",
                      headers: { Authorization: `Bearer ${hubspotToken}`, "Content-Type": "application/json" },
                      body: JSON.stringify(searchBody),
                    },
                  );
                  const hsData = await hsRes.json();
                  if (!hsRes.ok) {
                    throw new Error(`HubSpot Search API ${hsRes.status}: ${JSON.stringify(hsData.message ?? hsData.error ?? hsData)}`);
                  }

                  const dealResults = (hsData.results ?? []) as Array<Record<string, unknown>>;

                  // ── Steps 2+3: 30-day engagement hydration (deals only) ──
                  const hydrationWindowDays = Math.max(lookbackDays ?? 30, 30);
                  const engagementCutoff = new Date(Date.now() - hydrationWindowDays * 86_400_000).toISOString();
                  const engagementsByDealId: Record<string, { notes: string[]; emails: string[] }> = {};

                  if (objectType === "deals") {
                    const BATCH_SIZE = 100;
                    const allNoteIds: string[] = [];
                    const allEmailIds: string[] = [];

                    // Step 2: fetch association IDs via v4 batch API
                    // (the v3 search endpoint does not support associations in the request body)
                    const dealNoteIds: Record<string, string[]> = {};
                    const dealEmailIds: Record<string, string[]> = {};
                    const dealIdInputs = dealResults.map(d => ({ id: d.id as string }));
                    try {
                      const naRes = await fetch("https://api.hubapi.com/crm/v4/associations/deals/notes/batch/read", {
                        method: "POST",
                        headers: { Authorization: `Bearer ${hubspotToken}`, "Content-Type": "application/json" },
                        body: JSON.stringify({ inputs: dealIdInputs }),
                      });
                      if (naRes.ok) {
                        const naData = await naRes.json();
                        for (const item of naData.results ?? []) {
                          const dId = String(item.from?.id ?? "");
                          for (const a of item.to ?? []) {
                            const nId = String(a.toObjectId);
                            (dealNoteIds[dId] ??= []).push(nId);
                            allNoteIds.push(nId);
                          }
                        }
                      }
                    } catch (e) { console.warn("[hubspot-hydration] Note association batch failed:", e); }
                    try {
                      const eaRes = await fetch("https://api.hubapi.com/crm/v4/associations/deals/emails/batch/read", {
                        method: "POST",
                        headers: { Authorization: `Bearer ${hubspotToken}`, "Content-Type": "application/json" },
                        body: JSON.stringify({ inputs: dealIdInputs }),
                      });
                      if (eaRes.ok) {
                        const eaData = await eaRes.json();
                        for (const item of eaData.results ?? []) {
                          const dId = String(item.from?.id ?? "");
                          for (const a of item.to ?? []) {
                            const eId = String(a.toObjectId);
                            (dealEmailIds[dId] ??= []).push(eId);
                            allEmailIds.push(eId);
                          }
                        }
                      }
                    } catch (e) { console.warn("[hubspot-hydration] Email association batch failed:", e); }

                    // Step 3a: Batch-read notes (100 per request, graceful on 429)
                    const hydratedNotes = new Map<string, string>();
                    for (let i = 0; i < allNoteIds.length; i += BATCH_SIZE) {
                      try {
                        const bRes = await fetch("https://api.hubapi.com/crm/v3/objects/notes/batch/read", {
                          method: "POST",
                          headers: { Authorization: `Bearer ${hubspotToken}`, "Content-Type": "application/json" },
                          body: JSON.stringify({
                            inputs: allNoteIds.slice(i, i + BATCH_SIZE).map(id => ({ id })),
                            properties: ["hs_note_body", "hs_createdate"],
                          }),
                        });
                        if (bRes.status === 429) { console.warn("[hubspot-hydration] Notes rate-limited — partial results"); break; }
                        if (bRes.ok) {
                          const bData = await bRes.json();
                          for (const n of bData.results ?? []) {
                            const created = (n.properties?.hs_createdate as string) ?? "";
                            if (created >= engagementCutoff) {
                              const cleaned = cleanEngagementContent((n.properties?.hs_note_body as string) ?? "");
                              if (cleaned) hydratedNotes.set(n.id as string, cleaned);
                            }
                          }
                        }
                      } catch (bErr) { console.warn("[hubspot-hydration] Notes batch error (non-fatal):", bErr); }
                    }

                    // Step 3b: Batch-read emails (graceful on 429)
                    const hydratedEmails = new Map<string, string>();
                    for (let i = 0; i < allEmailIds.length; i += BATCH_SIZE) {
                      try {
                        const bRes = await fetch("https://api.hubapi.com/crm/v3/objects/emails/batch/read", {
                          method: "POST",
                          headers: { Authorization: `Bearer ${hubspotToken}`, "Content-Type": "application/json" },
                          body: JSON.stringify({
                            inputs: allEmailIds.slice(i, i + BATCH_SIZE).map(id => ({ id })),
                            properties: ["hs_email_text", "hs_email_html", "hs_createdate"],
                          }),
                        });
                        if (bRes.status === 429) { console.warn("[hubspot-hydration] Emails rate-limited — partial results"); break; }
                        if (bRes.ok) {
                          const bData = await bRes.json();
                          for (const e of bData.results ?? []) {
                            const created = (e.properties?.hs_createdate as string) ?? "";
                            if (created >= engagementCutoff) {
                              const raw = (e.properties?.hs_email_text as string) || (e.properties?.hs_email_html as string) || "";
                              const cleaned = cleanEngagementContent(raw);
                              if (cleaned) hydratedEmails.set(e.id as string, cleaned);
                            }
                          }
                        }
                      } catch (bErr) { console.warn("[hubspot-hydration] Emails batch error (non-fatal):", bErr); }
                    }

                    // Attach hydrated engagement content back to each deal
                    for (const deal of dealResults) {
                      const dealId = deal.id as string;
                      engagementsByDealId[dealId] = {
                        notes: (dealNoteIds[dealId] ?? []).flatMap(id => hydratedNotes.has(id) ? [hydratedNotes.get(id)!] : []),
                        emails: (dealEmailIds[dealId] ?? []).flatMap(id => hydratedEmails.has(id) ? [hydratedEmails.get(id)!] : []),
                      };
                    }
                  }

                  // ── Compose final records ────────────────────────────
                  const records = dealResults.map((r: Record<string, unknown>) => {
                    const base: Record<string, unknown> = {
                      id: r.id,
                      ...((r.properties as Record<string, unknown>) ?? {}),
                    };
                    if (objectType === "deals") {
                      const eng = engagementsByDealId[r.id as string];
                      if (eng && (eng.notes.length > 0 || eng.emails.length > 0)) {
                        base.engagement_summary = [...eng.notes, ...eng.emails].join("\n\n---\n\n");
                        base.engagement_note_count = eng.notes.length;
                        base.engagement_email_count = eng.emails.length;
                      }
                    }
                    return base;
                  });

                  const out = {
                    status: "completed",
                    source: "hubspot",
                    objectType,
                    count: records.length,
                    records,
                    summary: `Retrieved ${records.length} HubSpot ${objectType}${objectType === "deals" ? " with engagement content" : ""}.`,
                    query_sent: {
                      filterGroups,
                      properties,
                      limit: maxResults,
                    },
                  };
                  outputs[nodeId] = out;
                  runtimeContext[nodeId] = out;
                  const dsCtx = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
                  dsCtx[nodeId] = { output: JSON.stringify(records, null, 2), count: records.length };
                  runtimeContext["datasource"] = dsCtx;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                  return;
                }

                // ── Linear query ──────────────────────────────────────
                if (source === "linear") {
                  const linIntegrationId = await findIntegrationId(supabase, "linear", productId, orgId);
                  if (!linIntegrationId) {
                    throw new Error("Linear integration not found. Connect Linear at /integrations/linear.");
                  }

                  // Sync fresh data from Linear before querying
                  await supabase.functions.invoke("linear-sync", {
                    body: { integration_id: linIntegrationId },
                  });

                  const pq = nodeData.parsedQuery as {
                    object?: string;
                    conditions?: Array<{ field: string; operator: string; value: string; linearStateGroup?: string }>;
                    maxResults?: number;
                    dateField?: string;
                    temporalBounds?: { from?: string; to?: string };
                    relationalDepth?: number;
                    isDelayed?: boolean;
                  } | undefined;

                  const linObject = (pq?.object ?? "Issues").toLowerCase();
                  const linLimit = Math.min(pq?.maxResults ?? 50, 500);

                  // ── Projects ────────────────────────────────────────────
                  if (linObject === "projects") {
                    let q = supabase
                      .from("linear_projects")
                      .select("*")
                      .eq("integration_id", linIntegrationId)
                      .limit(linLimit);

                    for (const cond of (pq?.conditions ?? [])) {
                      if (cond.field === "Status") {
                        const g = cond.linearStateGroup;
                        if (g === "completed")       q = q.eq("status", "completed");
                        else if (g === "started")    q = q.eq("status", "started");
                        else if (g === "unstarted")  q = q.in("status", ["planned", "backlog"]);
                        else if (g === "paused")     q = q.eq("status", "paused");
                        else if (g === "canceled")   q = q.eq("status", "canceled");
                        else if (g !== "delayed")    q = q.ilike("status", `%${cond.value}%`);
                        // "delayed" handled by isDelayed below
                      }
                      if (cond.field === "Team" && cond.value) {
                        const { data: linTeam } = await supabase
                          .from("linear_teams")
                          .select("linear_id")
                          .eq("integration_id", linIntegrationId)
                          .ilike("name", `%${cond.value}%`)
                          .maybeSingle();
                        if (linTeam?.linear_id) q = q.eq("team_id", linTeam.linear_id);
                      }
                    }

                    if (pq?.isDelayed) {
                      q = q
                        .not("status", "in", '("completed","canceled")')
                        .lt("target_date", new Date().toISOString().slice(0, 10));
                    }

                    const safeProjectCols: Record<string, string> = {
                      completed_at: "completed_at",
                      target_date: "target_date",
                      created_at: "created_at",
                      start_date: "start_date",
                    };
                    if (pq?.temporalBounds && pq?.dateField) {
                      const col = safeProjectCols[pq.dateField] ?? "created_at";
                      if (pq.temporalBounds.from) q = q.gte(col, pq.temporalBounds.from);
                      if (pq.temporalBounds.to)   q = q.lte(col, pq.temporalBounds.to);
                    }

                    const { data: linProjects, error: projErr } = await q.order("created_at", { ascending: false });
                    if (projErr) throw projErr;

                    let linRecords: any[] = linProjects ?? [];

                    // Relational depth: attach child issues to each project
                    if ((pq?.relationalDepth ?? 0) >= 1 && linRecords.length > 0) {
                      const projLinearIds = linRecords.map((p: any) => p.linear_id);
                      const { data: childIssues } = await supabase
                        .from("linear_issues")
                        .select("*")
                        .eq("integration_id", linIntegrationId)
                        .in("project_id", projLinearIds);
                      const issuesByProj: Record<string, any[]> = {};
                      for (const iss of (childIssues ?? [])) {
                        (issuesByProj[iss.project_id] ??= []).push(iss);
                      }
                      linRecords = linRecords.map((p: any) => ({
                        ...p,
                        issues: issuesByProj[p.linear_id] ?? [],
                      }));
                    }

                    const linOut = {
                      status: "completed",
                      source: "linear",
                      object: "projects",
                      records: linRecords,
                      count: linRecords.length,
                      summary: `${linRecords.length} Linear project${linRecords.length !== 1 ? "s" : ""} retrieved`,
                    };
                    outputs[nodeId] = linOut;
                    runtimeContext[nodeId] = linOut;
                    const dsCtxProj = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
                    dsCtxProj[nodeId] = { output: JSON.stringify(linRecords, null, 2), count: linRecords.length };
                    runtimeContext["datasource"] = dsCtxProj;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", linOut, nodeData);
                    return;
                  }

                  // ── Cycles (stored in linear_releases) ─────────────────
                  if (linObject === "cycles") {
                    let q = supabase
                      .from("linear_releases")
                      .select("*")
                      .eq("integration_id", linIntegrationId)
                      .limit(linLimit);

                    for (const cond of (pq?.conditions ?? [])) {
                      if (cond.field === "Status") {
                        const g = cond.linearStateGroup;
                        if (g === "started")        q = q.eq("status", "active");
                        else if (g === "completed") q = q.eq("status", "completed");
                        else if (g === "unstarted") q = q.eq("status", "upcoming");
                        else                        q = q.ilike("status", `%${cond.value}%`);
                      }
                      if (cond.field === "Team" && cond.value) {
                        const { data: linTeam } = await supabase
                          .from("linear_teams").select("linear_id")
                          .eq("integration_id", linIntegrationId).ilike("name", `%${cond.value}%`).maybeSingle();
                        if (linTeam?.linear_id) q = q.eq("team_id", linTeam.linear_id);
                      }
                    }

                    const safeCycleCols: Record<string, string> = {
                      start_date: "start_date", target_date: "target_date",
                      completed_at: "released_at", created_at: "created_at",
                    };
                    if (pq?.temporalBounds && pq?.dateField) {
                      const col = safeCycleCols[pq.dateField] ?? "start_date";
                      if (pq.temporalBounds.from) q = q.gte(col, pq.temporalBounds.from);
                      if (pq.temporalBounds.to)   q = q.lte(col, pq.temporalBounds.to);
                    }

                    const { data: linCycles, error: cycErr } = await q.order("start_date", { ascending: false, nullsFirst: false });
                    if (cycErr) throw cycErr;

                    const linCycleRecords = linCycles ?? [];
                    const linCycOut = {
                      status: "completed", source: "linear", object: "cycles",
                      records: linCycleRecords, count: linCycleRecords.length,
                      summary: `${linCycleRecords.length} Linear cycle${linCycleRecords.length !== 1 ? "s" : ""} retrieved`,
                    };
                    outputs[nodeId] = linCycOut;
                    runtimeContext[nodeId] = linCycOut;
                    const dsCtxCyc = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
                    dsCtxCyc[nodeId] = { output: JSON.stringify(linCycleRecords, null, 2), count: linCycleRecords.length };
                    runtimeContext["datasource"] = dsCtxCyc;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", linCycOut, nodeData);
                    return;
                  }

                  // ── Initiatives ─────────────────────────────────────────
                  if (linObject === "initiatives") {
                    let q = supabase
                      .from("linear_initiatives")
                      .select("*")
                      .eq("integration_id", linIntegrationId)
                      .limit(linLimit);

                    for (const cond of (pq?.conditions ?? [])) {
                      if (cond.field === "Status") {
                        const g = cond.linearStateGroup;
                        if (g === "completed")      q = q.or("status.ilike.%complete%,status.ilike.%done%,status.ilike.%finish%");
                        else if (g === "started")   q = q.or("status.ilike.%progress%,status.ilike.%active%");
                        else if (g === "unstarted") q = q.or("status.ilike.%plan%,status.ilike.%upcoming%");
                        else if (g === "canceled")  q = q.ilike("status", "%cancel%");
                        else if (g === "paused")    q = q.or("status.ilike.%pause%,status.ilike.%hold%");
                        else                        q = q.ilike("status", `%${cond.value}%`);
                      }
                    }

                    if (pq?.isDelayed) {
                      q = q.not("status", "ilike", "%complete%")
                           .lt("target_date", new Date().toISOString().slice(0, 10));
                    }

                    const safeInitCols: Record<string, string> = {
                      target_date: "target_date", completed_at: "completed_at", created_at: "created_at",
                    };
                    if (pq?.temporalBounds && pq?.dateField) {
                      const col = safeInitCols[pq.dateField] ?? "created_at";
                      if (pq.temporalBounds.from) q = q.gte(col, pq.temporalBounds.from);
                      if (pq.temporalBounds.to)   q = q.lte(col, pq.temporalBounds.to);
                    }

                    const { data: linInits, error: initErr } = await q.order("created_at", { ascending: false });
                    if (initErr) throw initErr;

                    const linInitRecords = linInits ?? [];
                    const linInitOut = {
                      status: "completed", source: "linear", object: "initiatives",
                      records: linInitRecords, count: linInitRecords.length,
                      summary: `${linInitRecords.length} Linear initiative${linInitRecords.length !== 1 ? "s" : ""} retrieved`,
                    };
                    outputs[nodeId] = linInitOut;
                    runtimeContext[nodeId] = linInitOut;
                    const dsCtxInit = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
                    dsCtxInit[nodeId] = { output: JSON.stringify(linInitRecords, null, 2), count: linInitRecords.length };
                    runtimeContext["datasource"] = dsCtxInit;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", linInitOut, nodeData);
                    return;
                  }

                  // ── Issues ──────────────────────────────────────────────
                  {
                    let q = supabase
                      .from("linear_issues")
                      .select("*")
                      .eq("integration_id", linIntegrationId)
                      .limit(linLimit);

                    for (const cond of (pq?.conditions ?? [])) {
                      if (cond.field === "Status") {
                        const g = cond.linearStateGroup;
                        // Prefer state_type column when available (more reliable than display name)
                        if (g === "completed")      q = q.or("state_type.eq.completed,status.ilike.%complete%,status.ilike.%done%,status.ilike.%shipped%,status.ilike.%finished%");
                        else if (g === "started")   q = q.or("state_type.eq.started,status.ilike.%progress%,status.ilike.%active%,status.ilike.%review%,status.ilike.%development%");
                        else if (g === "unstarted") q = q.or("state_type.eq.unstarted,state_type.eq.backlog,status.ilike.%todo%,status.ilike.%backlog%,status.ilike.%planned%,status.ilike.%open%");
                        else if (g === "canceled")  q = q.or("state_type.eq.cancelled,status.ilike.%cancel%");
                        else                        q = q.ilike("status", `%${cond.value}%`);
                      }
                      if (cond.field === "Priority" && cond.value) {
                        const pMap: Record<string, number> = { urgent: 1, high: 2, medium: 3, low: 4 };
                        const p = pMap[cond.value.toLowerCase()];
                        if (p !== undefined) q = q.eq("priority", p);
                      }
                      if (cond.field === "Team" && cond.value) {
                        const { data: linTeam } = await supabase
                          .from("linear_teams").select("linear_id")
                          .eq("integration_id", linIntegrationId).ilike("name", `%${cond.value}%`).maybeSingle();
                        if (linTeam?.linear_id) q = q.eq("team_id", linTeam.linear_id);
                      }
                    }

                    // Delayed issues: due_date < today AND state_type not completed/cancelled
                    if (pq?.isDelayed) {
                      q = q
                        .not("state_type", "in", '("completed","cancelled")')
                        .lt("due_date", new Date().toISOString().slice(0, 10));
                    }

                    if (pq?.temporalBounds && pq?.dateField) {
                      const safeIssueCols: Record<string, string> = {
                        linear_created_at: "linear_created_at",
                        updated_at: "linear_updated_at",
                        due_date: "due_date",
                        created_at: "created_at",
                      };
                      const col = safeIssueCols[pq.dateField] ?? "linear_created_at";
                      if (pq.temporalBounds.from) q = q.gte(col, pq.temporalBounds.from);
                      if (pq.temporalBounds.to)   q = q.lte(col, pq.temporalBounds.to);
                    }

                    const { data: linIssues, error: issErr } = await q.order("linear_created_at", { ascending: false, nullsFirst: false });
                    if (issErr) throw issErr;

                    const linIssRecords = linIssues ?? [];
                    const linIssOut = {
                      status: "completed", source: "linear", object: "issues",
                      records: linIssRecords, count: linIssRecords.length,
                      summary: `${linIssRecords.length} Linear issue${linIssRecords.length !== 1 ? "s" : ""} retrieved`,
                    };
                    outputs[nodeId] = linIssOut;
                    runtimeContext[nodeId] = linIssOut;
                    const dsCtxIss = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
                    dsCtxIss[nodeId] = { output: JSON.stringify(linIssRecords, null, 2), count: linIssRecords.length };
                    runtimeContext["datasource"] = dsCtxIss;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", linIssOut, nodeData);
                    return;
                  }
                }

                // ── Productboard query ──────────────────────────────────
                if (source === "productboard" || source === "productboard_product") {
                  const pbIntegrationId = await findIntegrationId(supabase, "productboard", productId, orgId);
                  if (!pbIntegrationId) {
                    throw new Error("Productboard integration not found. Connect Productboard at /integrations/productboard.");
                  }

                  const rawConfig = nodeData.queryConfig as {
                    object?: string;
                    conditions?: Array<{ field: string; operator: string; value: string }>;
                    lookback?: string | number;
                    maxResults?: number;
                  } | undefined;

                  const parsedQuery = nodeData.parsedQuery as {
                    object?: string;
                    conditions?: Array<{ field: string; operator: string; value: string }>;
                    lookback?: string | number;
                  } | undefined;
                  const pbObject = (rawConfig?.object ?? parsedQuery?.object ?? "features").toLowerCase();
                  const pbLimit = Math.min(rawConfig?.maxResults ?? 100, 500);

                  // Parse lookback into a cutoff date
                  let lookbackCutoff: string | null = null;
                  const lookbackRaw = rawConfig?.lookback ?? parsedQuery?.lookback;
                  if (lookbackRaw) {
                    const lookbackStr = String(lookbackRaw);
                    const daysMatch = lookbackStr.match(/(\d+)\s*(?:day|d)/i);
                    const monthMatch = lookbackStr.match(/(\d+)\s*(?:month|mo)/i);
                    const weeksMatch = lookbackStr.match(/(\d+)\s*(?:week|w)/i);
                    let days = 30; // default
                    if (daysMatch) days = parseInt(daysMatch[1], 10);
                    else if (monthMatch) days = parseInt(monthMatch[1], 10) * 30;
                    else if (weeksMatch) days = parseInt(weeksMatch[1], 10) * 7;
                    else if (!isNaN(Number(lookbackRaw))) days = Number(lookbackRaw);
                    lookbackCutoff = new Date(Date.now() - days * 86_400_000).toISOString();
                  }

                  const conditions = rawConfig?.conditions ?? parsedQuery?.conditions ?? [];

                  // Helper: apply common conditions to a Supabase query
                  function applyPbConditions(q: any, conds: any[], dateCol: string) {
                    for (const c of conds) {
                      const field = c.field?.toLowerCase();
                      const val = c.value;
                      if (!field || !val) continue;
                      if (field === "status") q = q.ilike("status", `%${val}%`);
                      else if (field === "priority") q = q.eq("priority", parseInt(val, 10) || val);
                      else if (field === "name" || field === "title") q = q.ilike("name", `%${val}%`);
                      else if (field === "component" || field === "component_id") {
                        // Look up component by name
                        q = q.ilike("component_id", `%${val}%`);
                      }
                      else if (field === "keyword") q = q.or(`name.ilike.%${val}%,description.ilike.%${val}%`);
                      else if (field === "tag") q = q.contains("tags", [val]);
                      else if (field === "sentiment") q = q.ilike("sentiment", `%${val}%`);
                      else if (field === "source" || field === "source_origin") q = q.ilike("source_origin", `%${val}%`);
                    }
                    if (lookbackCutoff) q = q.gte(dateCol, lookbackCutoff);
                    return q;
                  }

                  let pbRecords: any[] = [];

                  if (pbObject === "features") {
                    let q = supabase
                      .from("productboard_features")
                      .select("*")
                      .eq("integration_id", pbIntegrationId)
                      .limit(pbLimit);
                    q = applyPbConditions(q, conditions, "productboard_updated_at");
                    const { data, error: qErr } = await q.order("productboard_updated_at", { ascending: false, nullsFirst: false });
                    if (qErr) throw qErr;
                    pbRecords = data ?? [];
                  } else if (pbObject === "releases") {
                    let q = supabase
                      .from("productboard_releases")
                      .select("*")
                      .eq("integration_id", pbIntegrationId)
                      .limit(pbLimit);
                    for (const c of conditions) {
                      const field = c.field?.toLowerCase();
                      if (field === "status" && c.value) q = q.ilike("status", `%${c.value}%`);
                      if (field === "name" && c.value) q = q.ilike("name", `%${c.value}%`);
                    }
                    // For releases, lookback applies to release_date (forward-looking too)
                    if (lookbackCutoff) q = q.gte("release_date", lookbackCutoff);
                    const { data, error: qErr } = await q.order("release_date", { ascending: false, nullsFirst: false });
                    if (qErr) throw qErr;
                    pbRecords = data ?? [];
                  } else if (pbObject === "notes" || pbObject === "insights") {
                    let q = supabase
                      .from("productboard_notes")
                      .select("*")
                      .eq("integration_id", pbIntegrationId)
                      .limit(pbLimit);
                    q = applyPbConditions(q, conditions, "productboard_created_at");
                    const { data, error: qErr } = await q.order("productboard_created_at", { ascending: false, nullsFirst: false });
                    if (qErr) throw qErr;
                    pbRecords = data ?? [];
                  } else if (pbObject === "objectives") {
                    let q = supabase
                      .from("productboard_objectives")
                      .select("*")
                      .eq("integration_id", pbIntegrationId)
                      .limit(pbLimit);
                    for (const c of conditions) {
                      if (c.field?.toLowerCase() === "status" && c.value) q = q.ilike("status", `%${c.value}%`);
                      if (c.field?.toLowerCase() === "name" && c.value) q = q.ilike("name", `%${c.value}%`);
                    }
                    const { data, error: qErr } = await q.order("name");
                    if (qErr) throw qErr;
                    pbRecords = data ?? [];
                  } else if (pbObject === "initiatives") {
                    let q = supabase
                      .from("productboard_initiatives")
                      .select("*")
                      .eq("integration_id", pbIntegrationId)
                      .limit(pbLimit);
                    for (const c of conditions) {
                      if (c.field?.toLowerCase() === "status" && c.value) q = q.ilike("status", `%${c.value}%`);
                      if (c.field?.toLowerCase() === "name" && c.value) q = q.ilike("name", `%${c.value}%`);
                    }
                    if (lookbackCutoff) q = q.gte("timeframe_end", lookbackCutoff);
                    const { data, error: qErr } = await q.order("name");
                    if (qErr) throw qErr;
                    pbRecords = data ?? [];
                  } else if (pbObject === "components") {
                    let q = supabase
                      .from("productboard_components")
                      .select("*")
                      .eq("integration_id", pbIntegrationId)
                      .limit(pbLimit);
                    for (const c of conditions) {
                      if (c.field?.toLowerCase() === "name" && c.value) q = q.ilike("name", `%${c.value}%`);
                    }
                    const { data, error: qErr } = await q.order("name");
                    if (qErr) throw qErr;
                    pbRecords = data ?? [];
                  } else {
                    // Fallback: try features
                    const { data } = await supabase
                      .from("productboard_features")
                      .select("*")
                      .eq("integration_id", pbIntegrationId)
                      .limit(pbLimit)
                      .order("productboard_updated_at", { ascending: false, nullsFirst: false });
                    pbRecords = data ?? [];
                  }

                  const pbOut = {
                    status: "completed",
                    source: "productboard",
                    object: pbObject,
                    records: pbRecords,
                    count: pbRecords.length,
                    summary: `${pbRecords.length} Productboard ${pbObject} retrieved`,
                  };
                  outputs[nodeId] = pbOut;
                  runtimeContext[nodeId] = pbOut;
                  const dsCtxPb = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
                  dsCtxPb[nodeId] = { output: JSON.stringify(pbRecords, null, 2), count: pbRecords.length };
                  runtimeContext["datasource"] = dsCtxPb;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", pbOut, nodeData);
                  return;
                }

                // ── Vee internal GTM HQ read ───────────────────────────
                if (source === "vee") {
                  const veeQueryConfig = (nodeData.veeQueryConfig ?? {}) as {
                    object?: string;
                    recordSelector?: SelectorSpec;
                    fieldMask?: string[];
                    lookback?: string;
                    maxResults?: number;
                  };
                  const rawObjectKey = veeQueryConfig.object
                    ?? (nodeData.primaryObject as string | undefined)
                    ?? (nodeData.objectType as string | undefined);
                  const objectKey = rawObjectKey ? canonicalObjectKey(rawObjectKey) : null;

                  if (!objectKey) {
                    throw new Error(
                      `Vee Data Source: object '${rawObjectKey}' is not a valid VeeObjectKey. ` +
                      `Expected one of: icp, personas, positioning, value_proposition, messaging, battlecards, launch_plans, enablement, market_overview.`,
                    );
                  }
                  const spec = VEE_OBJECTS[objectKey];

                  // Resolve selector tokens (e.g. {{trigger.competitor_id}})
                  let selector: SelectorSpec = veeQueryConfig.recordSelector
                    ?? (spec.read.cardinality === "singleton" ? { kind: "singleton" } : { kind: "singleton" });
                  if (selector.kind === "token") {
                    const resolved = resolveVariables(selector.token, runtimeContext);
                    if (resolved && !resolved.includes("{{")) {
                      // If the resolved value looks like a UUID, treat as by_id; otherwise singleton fallback
                      selector = /^[0-9a-f]{8}-[0-9a-f]{4}/i.test(resolved)
                        ? { kind: "by_id", id: resolved }
                        : { kind: "by_field", field: "name", value: resolved };
                    } else {
                      throw new Error(
                        `Vee Data Source selector token '${selector.token}' could not be resolved`,
                      );
                    }
                  }

                  let veeRecords: Record<string, unknown>[] = [];

                  if (spec.read.cardinality === "derived") {
                    // Market overview — assemble from knowledge_entities
                    const lookbackIso = lookbackToCutoffIso(veeQueryConfig.lookback ?? null);
                    let kq = supabase
                      .from("knowledge_entities")
                      .select("*")
                      .eq("product_id", productId)
                      .limit(veeQueryConfig.maxResults ?? 50);
                    if (spec.read.activeFilter) {
                      for (const [k, v] of Object.entries(spec.read.activeFilter)) {
                        kq = kq.eq(k, v as never);
                      }
                    }
                    if (lookbackIso && spec.read.lookbackField) {
                      kq = kq.gte(spec.read.lookbackField, lookbackIso);
                    }
                    const { data: kData, error: kErr } = await kq.order("created_at", { ascending: false });
                    if (kErr) throw new Error(`Vee market_overview read: ${kErr.message}`);
                    veeRecords = (kData ?? []) as Record<string, unknown>[];
                  } else {
                    // Standard table read
                    let q = supabase.from(spec.read.table).select("*").eq("product_id", productId);
                    if (spec.read.activeFilter) {
                      for (const [k, v] of Object.entries(spec.read.activeFilter)) {
                        q = q.eq(k, v as never);
                      }
                    }
                    if (selector.kind === "by_id") {
                      q = q.eq(spec.read.primaryKey, selector.id);
                    } else if (selector.kind === "by_field") {
                      // Field equality (use ilike for text comparisons to make matching forgiving)
                      const fieldDef = spec.read.filterableFields.find((f) => f.field === selector.field);
                      if (fieldDef?.schemaType === "text") {
                        q = q.ilike(selector.field, selector.value);
                      } else {
                        q = q.eq(selector.field, selector.value as never);
                      }
                    }
                    const lookbackIso = lookbackToCutoffIso(veeQueryConfig.lookback ?? null);
                    if (lookbackIso && spec.read.lookbackField) {
                      q = q.gte(spec.read.lookbackField, lookbackIso);
                    }
                    q = q.limit(veeQueryConfig.maxResults ?? 50);
                    if (spec.read.lookbackField) {
                      q = q.order(spec.read.lookbackField, { ascending: false });
                    }
                    const { data, error: qErr } = await q;
                    if (qErr) throw new Error(`Vee ${objectKey} read: ${qErr.message}`);
                    veeRecords = (data ?? []) as Record<string, unknown>[];

                    // Hydrate child tables (e.g. battlecards → comp_battlecards + sections)
                    if (spec.read.childTables && veeRecords.length > 0) {
                      const parentIds = veeRecords
                        .map((r) => r[spec.read.primaryKey] as string | undefined)
                        .filter((id): id is string => Boolean(id));
                      for (const child of spec.read.childTables) {
                        const { data: childData } = await supabase
                          .from(child.table)
                          .select("*")
                          .in(child.parentKey, parentIds);
                        const grouped = new Map<string, Record<string, unknown>[]>();
                        for (const row of (childData ?? []) as Record<string, unknown>[]) {
                          const pid = row[child.parentKey] as string;
                          if (!pid) continue;
                          if (!grouped.has(pid)) grouped.set(pid, []);
                          grouped.get(pid)!.push(row);
                        }
                        for (const parent of veeRecords) {
                          const pid = parent[spec.read.primaryKey] as string;
                          const matches = grouped.get(pid) ?? [];
                          parent[child.alias] = child.cardinality === "one" ? (matches[0] ?? null) : matches;
                        }
                      }
                    }
                  }

                  // Build typed runtime context: first record's fields are spread for {{datasource.<id>.<field>}}
                  const first = veeRecords[0] ?? {};
                  const veeOut = {
                    status: "completed",
                    source: "vee",
                    object: objectKey,
                    records: veeRecords,
                    count: veeRecords.length,
                    summary: `${veeRecords.length} ${spec.label} record(s) retrieved`,
                  };
                  outputs[nodeId] = veeOut;
                  runtimeContext[nodeId] = { ...first, records: veeRecords, count: veeRecords.length };
                  const dsCtxVee = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
                  dsCtxVee[nodeId] = {
                    output: JSON.stringify(veeRecords, null, 2),
                    count: veeRecords.length,
                    records: veeRecords,
                    ...first, // typed leaf access: {{datasource.<id>.firmographics.industries}}
                  };
                  runtimeContext["datasource"] = dsCtxVee;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", veeOut, nodeData);
                  return;
                }

                // ── MRI Housing / AccuServ real adapter ───────────────────────
                if (source === 'mri_housing') {
                  type ConnectorMapping = { mode?: 'variable' | 'literal'; value?: unknown };
                  type CapabilityConfig = { capabilityId?: string; operation?: string; inputMappings?: Record<string, ConnectorMapping>; requiredInputs?: string[]; objectKeys?: string[]; outputFields?: Array<{ key?: string; label?: string; schemaType?: string }> };
                  const capabilityConfig = (nodeData.capabilityConfig ?? {}) as CapabilityConfig;
                  const connectorInputs: Record<string, unknown> = {};
                  for (const [semanticKey, mapping] of Object.entries(capabilityConfig.inputMappings ?? {})) {
                    const resolved = resolveRuntimeCaseMapping(mapping, runtimeContext);
                    if (resolved !== undefined) connectorInputs[semanticKey] = resolved;
                  }
                  const missingInputs = (capabilityConfig.requiredInputs ?? []).filter((semanticKey) => {
                    const value = connectorInputs[semanticKey];
                    return value === undefined || value === null || String(value).trim() === '';
                  });
                  if (missingInputs.length) throw new Error(`MISSING_CONNECTOR_INPUT: MRI Housing requires ${missingInputs.join(', ')}.`);
                  const { data: mriData, error: mriError } = await supabase.functions.invoke('mri-housing-execute', {
                    body: { organization_id: orgId, direction: 'read', operation: capabilityConfig.operation ?? nodeData.connectorOperation, inputs: connectorInputs, execution_id: executionId, node_id: nodeId },
                  });
                  if (mriError) throw new Error(`MRI Housing read failed: ${mriError.message ?? JSON.stringify(mriError)}`);
                  if (mriData?.error) throw new Error(`MRI Housing read failed: ${mriData.error}`);
                  const canonicalData = (mriData?.data ?? {}) as Record<string, unknown>;
                  const mriOut = { status: 'completed', source: 'mri_housing', connector_id: 'mri_housing', capability: capabilityConfig.capabilityId ?? nodeData.capability ?? null, operation: capabilityConfig.operation ?? nodeData.connectorOperation ?? null, request: { inputs: connectorInputs }, output_fields: capabilityConfig.outputFields ?? nodeData.outputFields ?? [], data: canonicalData, fixture: false };
                  outputs[nodeId] = mriOut;
                  runtimeContext[nodeId] = { ...mriOut, ...canonicalData };
                  const dsCtxMri = (runtimeContext['datasource'] as Record<string, unknown>) ?? {};
                  dsCtxMri[nodeId] = { output: JSON.stringify(canonicalData, null, 2), data: canonicalData, request: { inputs: connectorInputs }, ...canonicalData };
                  runtimeContext['datasource'] = dsCtxMri;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, 'completed', mriOut, { ...nodeData, resolvedConnectorInputs: connectorInputs });
                  return;
                }

                // ── Public-sector data sources (capability-bound, fixture-backed) ──
                // The resident experience supplies semantic facts. This node maps
                // them to a connector capability; a real adapter will translate the
                // same canonical contract to the vendor API. Until that adapter is
                // installed, deterministic fixtures prove the end-to-end wiring and
                // are explicitly marked fixture=true.
                if (PUBLIC_SECTOR_DATA_SOURCES.has(source)) {
                  type ConnectorMapping = { mode?: 'variable' | 'literal'; value?: unknown };
                  type CapabilityConfig = {
                    capabilityId?: string;
                    operation?: string;
                    inputMappings?: Record<string, ConnectorMapping>;
                    requiredInputs?: string[];
                    objectKeys?: string[];
                    outputFields?: Array<{ key?: string; label?: string; schemaType?: string }>;
                  };
                  const capabilityConfig = (nodeData.capabilityConfig ?? {}) as CapabilityConfig;
                  const inputMappings = capabilityConfig.inputMappings ?? {};
                  const connectorInputs: Record<string, unknown> = {};
                  const missingInputs: string[] = [];

                  for (const [semanticKey, mapping] of Object.entries(inputMappings)) {
                    const resolved = resolveRuntimeCaseMapping(mapping, runtimeContext);
                    if (resolved !== undefined) connectorInputs[semanticKey] = resolved;
                  }
                  for (const semanticKey of capabilityConfig.requiredInputs ?? []) {
                    const value = connectorInputs[semanticKey];
                    if (value === undefined || value === null || String(value).trim() === '') {
                      missingInputs.push(semanticKey);
                    }
                  }
                  if (missingInputs.length > 0) {
                    throw new Error(
                      `MISSING_CONNECTOR_INPUT: ${source} capability ${capabilityConfig.capabilityId ?? 'read'} ` +
                      `requires ${missingInputs.join(', ')}. Map these fields from ancestor nodes or fixed values.`,
                    );
                  }

                  const requestedObjects = capabilityConfig.objectKeys?.length
                    ? capabilityConfig.objectKeys
                    : ((nodeData.objects as string[] | undefined) ?? Object.keys(PUBLIC_SECTOR_FIXTURES[source] ?? {}));
                  const psData: Record<string, unknown> = {};
                  for (const obj of requestedObjects) {
                    const val = PUBLIC_SECTOR_FIXTURES[source]?.[obj];
                    if (val) psData[obj] = val;
                  }

                  // Canonical aliases are stable across vendor adapters. Existing
                  // fixture object names remain available for backward compatibility.
                  if (source === 'nec_housing') {
                    const tenancy = psData.tenancy as Record<string, unknown> | undefined;
                    const property = psData.property as Record<string, unknown> | undefined;
                    const vulnerability = psData.vulnerability_flag as Record<string, unknown> | undefined;
                    const workOrder = psData.work_order as Record<string, unknown> | undefined;
                    if (tenancy) psData.tenancy = {
                      ...tenancy,
                      tenancy_ref: tenancy.tenancyRef,
                    };
                    if (property) psData.property = property;
                    if (vulnerability) psData.resident = {
                      vulnerability_flags: [vulnerability],
                    };
                    if (workOrder) psData.repair = {
                      latest: {
                        reference: workOrder.workOrderRef,
                        status: workOrder.status,
                        raised_at: workOrder.raisedAt,
                      },
                    };
                  }

                  const psOut = {
                    status: "completed",
                    source,
                    connector_id: nodeData.connectorId ?? source,
                    capability: capabilityConfig.capabilityId ?? nodeData.capability ?? null,
                    operation: capabilityConfig.operation ?? nodeData.connectorOperation ?? null,
                    request: { inputs: connectorInputs },
                    objects: requestedObjects,
                    output_fields: capabilityConfig.outputFields ?? nodeData.outputFields ?? [],
                    data: psData,
                    fixture: true,
                  };
                  outputs[nodeId] = psOut;
                  runtimeContext[nodeId] = { ...psOut, ...psData };
                  runtimeContext[`data_${source.replace(/\s/g, "_")}`] = psData;
                  const dsCtxPublicSector = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
                  dsCtxPublicSector[nodeId] = {
                    output: JSON.stringify(psData, null, 2),
                    data: psData,
                    request: { inputs: connectorInputs },
                    ...psData,
                  };
                  runtimeContext["datasource"] = dsCtxPublicSector;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", psOut, {
                    ...nodeData,
                    resolvedConnectorInputs: connectorInputs,
                  });
                  return;
                }

                // ── Non-HubSpot: surface pre-loaded product context ────
                const out = {
                  status: "completed",
                  source: nodeData.source ?? "unknown",
                  objects: nodeData.objects ?? [],
                  data: context,
                };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                runtimeContext[`data_${source.replace(/\s/g, "_")}`] = context;
                const dsCtx2 = (runtimeContext["datasource"] as Record<string, unknown>) ?? {};
                dsCtx2[nodeId] = { output: JSON.stringify(context, null, 2), data: context };
                runtimeContext["datasource"] = dsCtx2;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── intelligenceNode ──────────────────────────────────────
              if (nodeType === "intelligenceNode") {
                if (!lovableApiKey) {
                  throw new Error("LOVABLE_API_KEY not configured");
                }
                const tool = nodeData.tool as string ?? "openai";
                const configuredModel = (nodeData.model as string | undefined) ?? "gpt-5-mini";
                const model = MODEL_MAP[configuredModel] ?? "google/gemini-3-flash-preview";

                const configuredSystemPrompt = (nodeData.systemPrompt as string | undefined)?.trim();
                let systemPrompt = configuredSystemPrompt
                  ? configuredSystemPrompt
                  : `You are Vee, an AI assistant for Go-to-Market alignment. You produce high-quality, actionable content for ${directionLabel[star.direction as string] ?? "cross-functional"} workflows. Be concise, structured, and action-oriented.`;

                // Inject HITL correction if this is a re-run after rejection
                if (rejection_reason) {
                  systemPrompt = `CORRECTION REQUIRED: A reviewer rejected the previous output with this feedback: "${rejection_reason}". Please revise accordingly.\n\n${systemPrompt}`;
                }
                if (brandVoice) {
                  systemPrompt = `${UK_BRAND_VOICE_INSTRUCTION}\n\n${systemPrompt}`;
                }

                const promptTemplate = nodeData.promptTemplate as string | undefined;
                runtimeContext.upstream_output = lastAiOutput || "[No upstream output]";
                const userPrompt = promptTemplate?.trim()
                  ? resolveVariables(promptTemplate, runtimeContext)
                  : `Generate ${nodeData.label ?? "content"} for STAR "${star.name}".\nContext: ${JSON.stringify(context, null, 2)}\nProduce structured, actionable output in markdown format.`;

                const content = await callAI({
                  model, messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt },
                  ],
                  temperature: (nodeData.temperature as number | undefined) ?? 0.7,
                  nodeId, executionId, supabase, lovableApiKey,
                  orgId, userId: user_id, starId: star.id,
                });

                const out = { status: "completed", content, label: nodeData.label, model, tool };
                const validation = AINodeOutput.safeParse(out);
                if (!validation.success) {
                  throw new Error(`Output validation failed: ${JSON.stringify(validation.error.issues)}`);
                }
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                lastAiOutput = content;
                runtimeContext.upstream_output = content;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── thinkNode ─────────────────────────────────────────────
              if (nodeType === "thinkNode") {
                // Serialise instructionSegments → template string with {{tokens}}
                // PillSegments store their resolved token path in `resolvedPath`
                type RawSeg = { type: string; value?: string; resolvedPath?: string };
                const segments = nodeData.instructionSegments as RawSeg[] | undefined;
                let instructionTemplate = "";
                if (segments?.length) {
                  instructionTemplate = segments
                    .map((s) => s.type === "text" ? (s.value ?? "") : (s.resolvedPath ?? ""))
                    .join("");
                } else {
                  // Legacy fallback
                  instructionTemplate =
                    (nodeData.userPrompt as string | undefined) ??
                    (nodeData.instruction as string | undefined) ??
                    "";
                }

                runtimeContext.upstream_output = lastAiOutput || "[No upstream output]";
                const resolvedInstruction = resolveVariables(instructionTemplate, runtimeContext);

                // Persist the resolved (or partially-resolved) prompt immediately so the
                // NodeDebugDrawer can surface it even if validation below fails. We spread
                // nodeData at top-level so drawer fields like systemBrief/instructionSegments
                // keep resolving, and we add resolvedPrompt + instructionTemplate alongside.
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "running", null, {
                  ...nodeData,
                  instructionTemplate,
                  resolvedPrompt: resolvedInstruction,
                });

                // Strict validation: if any pill is still unresolved, halt with a clear error
                // rather than letting the LLM hallucinate content for missing data.
                const unresolvedPills = [...resolvedInstruction.matchAll(/\{\{([^}]+)\}\}/g)].map((m) => m[1]);
                if (unresolvedPills.length > 0) {
                  // Surface which datasource/think node keys ARE present so the user can
                  // spot mismatches between the pill's nodeId and the actual upstream nodeId.
                  const dsKeys = Object.keys((runtimeContext["datasource"] as Record<string, unknown>) ?? {});
                  const thinkKeys = Object.keys((runtimeContext["think"] as Record<string, unknown>) ?? {});
                  throw new Error(
                    `MISSING_CONTEXT: Required variables not resolved: ${unresolvedPills.join(", ")}. ` +
                    `Available datasource nodes: [${dsKeys.join(", ") || "none"}]. ` +
                    `Available think nodes: [${thinkKeys.join(", ") || "none"}]. ` +
                    `Ensure the upstream node is connected, has completed, and its nodeId matches the pill token.`,
                  );
                }

                // System prompt
                let thinkSystemPrompt =
                  (nodeData.systemBrief as string | undefined)?.trim() ||
                  (nodeData.systemPrompt as string | undefined)?.trim() ||
                  `You are Vee, an expert AI assistant for Go-to-Market alignment. Produce high-quality, structured, actionable content. Be concise and precise.`;

                // Inject real date so LLM doesn't hallucinate
                const now = new Date();
                const dateStr = now.toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                });
                thinkSystemPrompt = `Today's date is ${dateStr}.\n\n${thinkSystemPrompt}`;

                if (rejection_reason) {
                  thinkSystemPrompt = `CORRECTION REQUIRED: A reviewer rejected the previous output with this feedback: "${rejection_reason}". Please revise accordingly.\n\n${thinkSystemPrompt}`;
                }
                if (brandVoice) {
                  thinkSystemPrompt = `${UK_BRAND_VOICE_INSTRUCTION}\n\n${thinkSystemPrompt}`;
                }

                // Preserve the provider selected in the node. Claude uses the
                // direct Anthropic API; OpenAI and Google use the Lovable gateway.
                const route = resolveThinkRoute(
                  nodeData.provider as string | undefined,
                  (nodeData.model as string | undefined) ?? undefined,
                  nodeData.tool as string | undefined,
                );
                const creativity = Math.max(0, Math.min(1, (nodeData.creativity as number | undefined) ?? 0.7));
                const messages = [
                  { role: "system", content: thinkSystemPrompt },
                  { role: "user", content: resolvedInstruction || `Generate content for: ${nodeData.label ?? "Think step"}` },
                ];

                const thinkContent = route.route === "direct_anthropic"
                  ? await callAnthropicDirect({
                      model: route.model,
                      messages,
                      temperature: creativity,
                      nodeId, executionId, supabase,
                      orgId, userId: user_id, starId: star.id,
                    })
                  : await (async () => {
                      if (!lovableApiKey) throw new Error("LOVABLE_API_KEY not configured for OpenAI/Google THINK nodes");
                      return await callAI({
                        model: route.model,
                        messages,
                        temperature: creativity,
                        nodeId, executionId, supabase, lovableApiKey,
                        orgId, userId: user_id, starId: star.id,
                      });
                    })();

                const thinkOut = {
                  status: "completed",
                  content: thinkContent,
                  label: nodeData.label,
                  model: route.model,
                  provider: route.provider,
                  execution_route: route.route,
                };
                outputs[nodeId] = thinkOut;
                runtimeContext[nodeId] = thinkOut;
                // Populate {{think.nodeId.output}} token path
                const thinkCtx = (runtimeContext["think"] as Record<string, unknown>) ?? {};
                thinkCtx[nodeId] = { output: thinkContent };
                runtimeContext["think"] = thinkCtx;
                lastAiOutput = thinkContent;
                runtimeContext.upstream_output = thinkContent;
                // Enrich input_snapshot with resolved prompt so NodeDebugDrawer can surface it
                const thinkInput = {
                  nodeConfig: nodeData,
                  resolvedPrompt: resolvedInstruction,
                  systemPrompt: thinkSystemPrompt,
                };
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", thinkOut, thinkInput);
                return;
              }

              // ── assetNode ─────────────────────────────────────────────
              if (nodeType === "assetNode") {
                const tool = (nodeData.tool as string) || (nodeData.provider as string) || "";
                const assetType = nodeData.assetType as string ?? "document";

                if (tool === "heygen") {
                  // Async suspension — fire HeyGen and suspend
                  const callbackId = `${executionId}:${nodeId}`;
                  const heygenApiKey = Deno.env.get("HEYGEN_API_KEY") ?? "";
                  if (!heygenApiKey) throw new Error("HEYGEN_API_KEY not configured as an edge function secret");

                  // Resolve script from nodeData.scriptSegments (pill-aware), falling back
                  // to nodeData.script, then lastAiOutput (the think node's output).
                  type ScriptSeg = { type: string; value?: string; resolvedPath?: string };
                  const scriptSegs = nodeData.scriptSegments as ScriptSeg[] | undefined;
                  let scriptTemplate = "";
                  if (scriptSegs?.length) {
                    scriptTemplate = scriptSegs
                      .map((s) => s.type === "text" ? (s.value ?? "") : (s.resolvedPath ?? ""))
                      .join("");
                  } else {
                    scriptTemplate = (nodeData.script as string | undefined) ?? lastAiOutput ?? "";
                  }
                  const resolvedScript = resolveVariables(scriptTemplate, runtimeContext);
                  // If any {{...}} tokens remain unresolved (e.g. thinkNode was cached and
                  // think namespace wasn't hydrated), fall back to lastAiOutput so HeyGen
                  // receives real content rather than a raw token string.
                  const finalScript = /\{\{[^}]+\}\}/.test(resolvedScript) && lastAiOutput
                    ? lastAiOutput
                    : resolvedScript;

                  // Resolve avatar & voice defaults from org HeyGen settings
                  let fallbackAvatarId = "";
                  const fallbackVoiceId = "007e1378fc454a9f976db570ba6164a7"; // Female English GB
                  const { data: heygenSettings } = await supabase
                    .from("heygen_org_settings")
                    .select("default_avatar_id, allowed_avatar_ids")
                    .eq("organization_id", orgId)
                    .maybeSingle();
                  if (heygenSettings?.default_avatar_id) {
                    fallbackAvatarId = heygenSettings.default_avatar_id;
                  } else if (heygenSettings?.allowed_avatar_ids?.length) {
                    fallbackAvatarId = heygenSettings.allowed_avatar_ids[0];
                  }
                  // Detect mock / placeholder IDs that are not valid HeyGen identifiers
                  const isMockId = (id: string | undefined) => !id || /^(av\d+|v\d+|el\d+|default)$/.test(id);
                  const rawAvatarId = nodeData.avatarId as string | undefined;
                  const rawVoiceId = nodeData.voiceId as string | undefined;
                  const resolvedAvatarId = (!isMockId(rawAvatarId) ? rawAvatarId! : "") || fallbackAvatarId;
                  const resolvedVoiceId = (!isMockId(rawVoiceId) ? rawVoiceId! : "") || fallbackVoiceId;
                  if (!resolvedAvatarId) {
                    throw new Error("No HeyGen avatar configured. Set a default in HeyGen integration settings or configure avatarId on the asset node.");
                  }
                  console.log("[heygen] raw avatar:", rawAvatarId, "raw voice:", rawVoiceId, "resolved avatar:", resolvedAvatarId, "resolved voice:", resolvedVoiceId);

                  let heygenVideoId: string | null = null;
                  let heygenError: string | null = null;
                  try {
                    const heygenRes = await fetch("https://api.heygen.com/v2/video/generate", {
                      method: "POST",
                      headers: {
                        "X-Api-Key": heygenApiKey,
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        callback_id: callbackId,
                        test: false,
                        video_inputs: [{
                          character: {
                            type: "avatar",
                            avatar_id: resolvedAvatarId,
                            avatar_style: "normal",
                          },
                          voice: {
                            type: "text",
                            input_text: finalScript.slice(0, 1500),
                            voice_id: resolvedVoiceId,
                          },
                        }],
                        dimension: { width: 1280, height: 720 },
                      }),
                    });
                    const heygenBody = await heygenRes.json().catch(() => ({}));
                    heygenVideoId = heygenBody?.data?.video_id ?? null;
                    if (!heygenRes.ok) heygenError = heygenBody?.error ?? heygenBody?.message ?? `HTTP ${heygenRes.status}`;
                    // Log full response for diagnostics
                    console.log("[heygen] full response:", JSON.stringify(heygenBody));
                    console.log("[heygen] parsed:", { status: heygenRes.status, video_id: heygenVideoId, error: heygenError });
                  } catch (heyErr) {
                    heygenError = heyErr instanceof Error ? heyErr.message : String(heyErr);
                    console.warn("HeyGen request failed:", heygenError);
                  }

                  // If HeyGen returned 200 but no video_id, treat as error
                  if (!heygenVideoId && !heygenError) {
                    heygenError = "HeyGen returned OK but no video_id — check avatar/voice configuration.";
                  }

                  // If there's an error, fail the node immediately instead of suspending
                  if (heygenError) {
                    const errorInput = {
                      nodeConfig: nodeData,
                      resolvedScript: finalScript.slice(0, 200) + "...",
                      resolved_avatar: resolvedAvatarId,
                      resolved_voice: resolvedVoiceId,
                      heygen_error: heygenError,
                    };
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "failed", null, errorInput, heygenError);
                    await supabase
                      .from("star_executions")
                      .update({ status: "failed", error: `HeyGen error: ${heygenError}` })
                      .eq("id", executionId);
                    return;
                  }

                  // Fire-and-forget: start polling HeyGen for video completion.
                  // We don't await the chain (it would exceed the function timeout)
                  // but we DO await the first invocation enough to log its accept-status,
                  // so silent failures (auth, URL, region) surface in logs immediately.
                  if (heygenVideoId && !heygenError) {
                    const pollResumeUrl = `${supabaseUrl}/functions/v1/heygen-poll-resume`;
                    fetch(pollResumeUrl, {
                      method: "POST",
                      headers: {
                        Authorization: `Bearer ${supabaseKey}`,
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify({
                        execution_id: executionId,
                        node_id: nodeId,
                        video_id: heygenVideoId,
                        attempt: 1,
                        // 60 attempts × 30s = 30 min wall clock. Bumped
                        // from 40 (20 min) after a flow timed out at
                        // attempt 40/40 with HeyGen still at "processing"
                        // 91% complete. 30 min should cover the long tail
                        // of HeyGen renders without leaving flows stuck.
                        max_attempts: 60,
                        delay_ms: 30_000,
                      }),
                    })
                      .then((r) => r.text().then((b) => console.log(`[heygen] poll-resume fired for video ${heygenVideoId}: HTTP ${r.status} ${b.slice(0, 200)}`)))
                      .catch((err: unknown) => console.error("[heygen] FAILED to fire poll-resume:", err));
                  }

                  // Persist with resolved script so the trace shows what HeyGen actually received
                  const heygenInput = {
                    nodeConfig: nodeData,
                    resolvedScript: finalScript.slice(0, 1500),
                    scriptSource: /\{\{[^}]+\}\}/.test(resolvedScript) ? "fallback_lastAiOutput" : "resolved_template",
                    heygen_video_id: heygenVideoId,
                    heygen_error: heygenError,
                    callback_id: callbackId,
                  };

                  // Suspend execution — mark node and execution as awaiting async
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "awaiting_async", null, heygenInput);
                  await supabase
                    .from("star_executions")
                    .update({ status: "awaiting_async", awaiting_async_node: nodeId })
                    .eq("id", executionId);

                  suspendedForAsync = true;
                  return; // Stop processing further levels
                }

                if (tool === "elevenlabs") {
                  // ── ElevenLabs TTS — synchronous audio generation ──────
                  // 1. Resolve script
                  type ELSeg = { type: string; value?: string; resolvedPath?: string };
                  const elSegs = nodeData.elScriptSegments as ELSeg[] | undefined;
                  let elTemplate = "";
                  if (elSegs?.length) {
                    elTemplate = elSegs
                      .map((s) => s.type === "text" ? (s.value ?? "") : (s.resolvedPath ?? ""))
                      .join("");
                  } else {
                    elTemplate = (nodeData.elScript as string | undefined) ?? lastAiOutput ?? "";
                  }
                  const elResolved = resolveVariables(elTemplate, runtimeContext);
                  const elFinalScript = /\{\{[^}]+\}\}/.test(elResolved) && lastAiOutput
                    ? lastAiOutput
                    : elResolved;

                  if (!elFinalScript.trim()) {
                    throw new Error("ElevenLabs node received an empty script. Ensure an upstream Think node produces output or write a script directly.");
                  }

                  // 2. Get API key from vault
                  const elIntegrationId = await findIntegrationId(supabase, "elevenlabs", productId, orgId);
                  if (!elIntegrationId) {
                    throw new Error("ElevenLabs integration not connected. Add your API key in Integrations → ElevenLabs.");
                  }
                  const { data: elSecret } = await supabase
                    .from("integration_secrets")
                    .select("encrypted_access_token")
                    .eq("integration_id", elIntegrationId)
                    .single();
                  if (!elSecret?.encrypted_access_token) {
                    throw new Error("ElevenLabs API key not found in vault.");
                  }
                  let elApiKey: string;
                  try {
                    elApiKey = await decryptSecret(elSecret.encrypted_access_token);
                  } catch (decErr: any) {
                    console.error(`[elevenlabs] Decryption failed for integration ${elIntegrationId}:`, decErr);
                    throw new Error(`ElevenLabs key decryption failed (${decErr.message}). Try disconnecting and reconnecting ElevenLabs in Integrations.`);
                  }
                  const encFormat = elSecret.encrypted_access_token.includes(':') ? 'AES-GCM' : 'plaintext';
                  console.log(`[elevenlabs] Integration ID: ${elIntegrationId}, format: ${encFormat}, key: ${elApiKey.slice(0, 6)}...${elApiKey.slice(-4)} (${elApiKey.length} chars)`);

                  // Validate key looks reasonable before calling ElevenLabs
                  if (!elApiKey || elApiKey.length < 20) {
                    throw new Error(`ElevenLabs key appears corrupted after decryption (length=${elApiKey?.length ?? 0}, format=${encFormat}). Reconnect in Integrations → ElevenLabs.`);
                  }

                  // 3. Resolve voice + model + settings
                  const isMockElId = (id: string | undefined) => !id || /^(el\d+|default)$/.test(id);
                  const elVoiceId = isMockElId(nodeData.elVoiceId as string) ? "21m00Tcm4TlvDq8ikWAM" : (nodeData.elVoiceId as string); // fallback: Rachel
                  const elModelId = (nodeData.elModel as string) === "low-latency" ? "eleven_turbo_v2_5" : "eleven_multilingual_v2";
                  const elStability = ((nodeData.elStability as number) ?? 50) / 100;
                  const elClarity = ((nodeData.elClarity as number) ?? 75) / 100;
                  const elStyle = ((nodeData.elStyle as number) ?? 0) / 100;

                  // 4. Call ElevenLabs TTS API — per docs, all keys use xi-api-key header
                  console.log(`[elevenlabs] Calling TTS: voice=${elVoiceId}, model=${elModelId}, script=${elFinalScript.length} chars`);
                  const ttsRes = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${elVoiceId}`, {
                    method: "POST",
                    headers: {
                      "Accept": "audio/mpeg",
                      "Content-Type": "application/json",
                      "xi-api-key": elApiKey,
                    },
                    body: JSON.stringify({
                      text: elFinalScript,
                      model_id: elModelId,
                      voice_settings: {
                        stability: elStability,
                        similarity_boost: elClarity,
                        style: elStyle,
                      },
                    }),
                  });

                  if (!ttsRes.ok) {
                    const errBody = await ttsRes.text();
                    console.error(`[elevenlabs] TTS API error: HTTP ${ttsRes.status}, body: ${errBody}, key used: ${elApiKey.slice(0, 6)}...${elApiKey.slice(-4)}`);
                    let detailMsg = `HTTP ${ttsRes.status}`;
                    let detailStatus = "";
                    try {
                      const parsed = JSON.parse(errBody);
                      detailMsg = parsed?.detail?.message ?? parsed?.detail ?? parsed?.message ?? detailMsg;
                      detailStatus = parsed?.detail?.status ?? "";
                    } catch { /* use default */ }
                    let errMsg = `ElevenLabs API error (${detailMsg})`;
                    if (ttsRes.status === 401) {
                      // Preserve ElevenLabs' actual reason — common cases:
                      //  - missing_permissions  → key lacks text_to_speech scope
                      //  - invalid_api_key      → key truly invalid/revoked
                      //  - voice_not_found      → voiceId not in this account
                      const keyDiag = `Key used: ${elApiKey.slice(0, 6)}...${elApiKey.slice(-4)} (${elApiKey.length} chars, ${encFormat})`;
                      errMsg = `ElevenLabs auth failed: ${detailMsg}. ${keyDiag}.`;
                      if (detailStatus === "missing_permissions" || /permission/i.test(detailMsg)) {
                        errMsg += ` Regenerate the key with the text_to_speech scope enabled at elevenlabs.io → Profile → API Keys.`;
                      } else {
                        errMsg += ` Update your key in Integrations → ElevenLabs.`;
                      }
                      // Only flag auth_error when the key itself is rejected — not for
                      // scope/voice issues, which are config problems on a valid key.
                      if (detailStatus === "invalid_api_key") {
                        supabase
                          .from("integrations")
                          .update({
                            connection_data: { voice_count: 0, auth_error: true, auth_error_at: new Date().toISOString() },
                          })
                          .eq("id", elIntegrationId)
                          .then(() => {});
                      }
                    }
                    if (ttsRes.status === 429) errMsg = "ElevenLabs quota exceeded. Check your plan limits.";
                    throw new Error(errMsg);
                  }

                  // 5. Read binary audio and upload to Supabase Storage
                  const audioBuffer = await ttsRes.arrayBuffer();
                  const audioBytes = new Uint8Array(audioBuffer);
                  const storagePath = `${orgId || "default"}/audio/${executionId}_${nodeId}.mp3`;

                  const { error: uploadErr } = await supabase.storage
                    .from("documents")
                    .upload(storagePath, audioBytes, {
                      contentType: "audio/mpeg",
                      upsert: true,
                    });

                  if (uploadErr) {
                    console.error("[elevenlabs] Storage upload failed:", uploadErr);
                    throw new Error(`Failed to upload audio file: ${uploadErr.message}`);
                  }

                  // 6. Get public URL
                  const { data: urlData } = supabase.storage
                    .from("documents")
                    .getPublicUrl(storagePath);
                  const fileUrl = urlData?.publicUrl ?? "";

                  console.log(`[elevenlabs] Audio uploaded: ${storagePath}, URL: ${fileUrl}, size: ${audioBytes.length} bytes`);

                  // 7. Emit node output
                  const elOut = {
                    status: "completed",
                    asset_type: "audio",
                    assetUrl: fileUrl,
                    provider: "elevenlabs",
                    file_size_bytes: audioBytes.length,
                    model_id: elModelId,
                    voice_id: elVoiceId,
                  };
                  outputs[nodeId] = elOut;
                  runtimeContext[nodeId] = elOut;
                  // Populate {{asset.nodeId.url}} for downstream nodes
                  const elAssetCtx = (runtimeContext["asset"] as Record<string, unknown>) ?? {};
                  elAssetCtx[nodeId] = { url: fileUrl };
                  runtimeContext["asset"] = elAssetCtx;

                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", elOut, {
                    nodeConfig: nodeData,
                    resolvedScript: elFinalScript.slice(0, 500),
                    scriptSource: /\{\{[^}]+\}\}/.test(elResolved) ? "fallback_lastAiOutput" : "resolved_template",
                  });
                  return;
                }

                if (tool === "powerpoint") {
                  // ── PowerPoint — synchronous deck generation ───────────
                  // Template-faithful path: the `pptx-generate` edge
                  // function clones the admin-uploaded master's own
                  // layouts as slides and fills them in. Runs synchronously
                  // — Claude plan + XML rewrite typically completes in
                  // under 30 s for a 10-slide deck.
                  type PillSeg = { type: string; value?: string; resolvedPath?: string };

                  const promptSegs = nodeData.promptSegments as PillSeg[] | undefined;
                  let promptTemplate = "";
                  if (promptSegs?.length) {
                    promptTemplate = promptSegs
                      .map((s) => s.type === "text" ? (s.value ?? "") : (s.resolvedPath ?? ""))
                      .join("");
                  } else {
                    promptTemplate = (nodeData.prompt as string | undefined) ?? "";
                  }
                  const resolvedPrompt = resolveVariables(promptTemplate, runtimeContext);
                  const finalPrompt = /\{\{[^}]+\}\}/.test(resolvedPrompt) && lastAiOutput
                    ? `${resolvedPrompt}\n\nUpstream AI output:\n${lastAiOutput}`
                    : resolvedPrompt;

                  const templateVersionId = nodeData.templateVersionId as string | undefined;
                  if (!templateVersionId) {
                    throw new Error("PowerPoint asset node is missing a templateVersionId — pick a template in the node modal.");
                  }

                  const slideRange = (nodeData.slideRange as { min: number; max: number } | undefined)
                    ?? { min: 6, max: 12 };

                  // Image URLs can themselves contain {{...}} tokens (e.g.
                  // a hero image sourced from an upstream datasource).
                  const rawImages = Array.isArray(nodeData.images) ? nodeData.images as Array<{ url: string; caption?: string; preferredPlacement?: string }> : [];
                  const resolvedImages = rawImages
                    .map((img) => ({
                      url: resolveVariables(img.url ?? "", runtimeContext),
                      caption: img.caption,
                      preferredPlacement: img.preferredPlacement,
                    }))
                    .filter((img) => img.url && /^https?:\/\//i.test(img.url));

                  // Route to v2 (Plan/Map/Inject + optional QA) or v1
                  // (legacy single-pass) based on the node's
                  // pipelineVersion. V2 is now the default; v1 stays
                  // available as an explicit opt-out. V2 falls back to v1
                  // server-side when no template profile is ready, so
                  // flipping the default is safe for existing flows.
                  const pipelineVersion = (nodeData.pipelineVersion as string | undefined) ?? "v2";
                  const useV2 = pipelineVersion === "v2";
                  const pptxEndpoint = useV2 ? "pptx-generate-v2" : "pptx-generate";

                  const pptxRequestBody: Record<string, unknown> = {
                    templateVersionId,
                    prompt: finalPrompt || "Create a deck from the upstream context.",
                    audience: nodeData.audience ?? undefined,
                    tone: nodeData.tone ?? undefined,
                    slideRange,
                    inputs: {
                      // Pass a pruned snapshot so Claude has the upstream
                      // data without bloating the prompt. Callers can
                      // drop individual keys by not wiring them in the
                      // modal, but sending the full context here is
                      // useful for autonomous layout choice.
                      trigger: runtimeContext["trigger"] ?? null,
                      think: runtimeContext["think"] ?? null,
                      datasource: runtimeContext["datasource"] ?? null,
                      lastAiOutput,
                    },
                    images: resolvedImages,
                    starExecutionId: executionId,
                    orgId,
                    // Output naming — drives the Content-Disposition
                    // filename on the signed URL so downloads land as
                    // "Weekly Competitor Research - W18 - 04052026.pptx"
                    // instead of an opaque UUID.
                    starName: star.name,
                    filenamePattern: typeof nodeData.filenamePattern === "string"
                      ? nodeData.filenamePattern
                      : undefined,
                  };

                  if (useV2) {
                    pptxRequestBody.deckType = nodeData.deckType ?? "general";
                    if (Array.isArray(nodeData.sourceNodes)) {
                      pptxRequestBody.sourceNodes = nodeData.sourceNodes;
                    }
                  }

                  const pptxRes = await fetch(`${supabaseUrl}/functions/v1/${pptxEndpoint}`, {
                    method: "POST",
                    headers: {
                      Authorization: `Bearer ${supabaseKey}`,
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify(pptxRequestBody),
                  });
                  const pptxBody = await pptxRes.json().catch(() => ({}));
                  if (!pptxRes.ok) {
                    throw new Error(`${pptxEndpoint} failed: ${pptxBody?.error ?? `HTTP ${pptxRes.status}`}${pptxBody?.detail ? ` — ${pptxBody.detail}` : ""}`);
                  }

                  const pptxOut = {
                    status: "completed",
                    assetType: "presentation",
                    assetUrl: pptxBody.assetUrl as string,
                    provider: "powerpoint",
                    storagePath: pptxBody.storagePath as string,
                    slideCount: pptxBody.slideCount as number,
                    deckPlan: pptxBody.deckPlan,
                    pipelineVersion: pptxBody.meta?.pipelineVersion ?? pipelineVersion,
                    qa: pptxBody.qa ?? null,
                    tokens: pptxBody.meta,
                  };
                  outputs[nodeId] = pptxOut;
                  runtimeContext[nodeId] = pptxOut;
                  const pptxAssetCtx = (runtimeContext["asset"] as Record<string, unknown>) ?? {};
                  pptxAssetCtx[nodeId] = { url: pptxBody.assetUrl };
                  runtimeContext["asset"] = pptxAssetCtx;

                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", pptxOut, {
                    nodeConfig: nodeData,
                    resolvedPrompt: finalPrompt.slice(0, 500),
                    templateVersionId,
                    slideRange,
                    imageCount: resolvedImages.length,
                  });
                  return;
                }

                if (tool === "gamma") {
                  // Fire gamma and suspend (gamma can take minutes)
                  const priorContent = Object.values(outputs)
                    .filter((o: unknown) => o && typeof o === "object" && "content" in (o as Record<string, unknown>))
                    .map((o: unknown) => (o as Record<string, unknown>).content as string)
                    .join("\n\n");

                  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
                  const boardMarkdown = `# ${star.name}: Executive Alignment Summary\n\n## Strategic Context | ${today}\n${priorContent || "_No prior AI output_"}\n\n# Key Insights\n_Derived from analysis above._\n\n# Cross-Functional Impact\n\n# Recommended GTM Pivots\n\n## Executive Action Plan`;

                  const callbackId = `${executionId}:${nodeId}`;
                  try {
                    const gammaRes = await fetch(`${supabaseUrl}/functions/v1/gamma-service`, {
                      method: "POST",
                      headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                      body: JSON.stringify({
                        product_id: productId,
                        star_id: star.id,
                        organization_id: orgId,
                        title: `${star.name}: Executive Alignment Summary`,
                        source_content: boardMarkdown,
                        callback_id: callbackId,
                        template_id: nodeData.template_id ?? null,
                        notify_user_id: nodeData.notify_user_id ?? null,
                      }),
                    });
                    const gammaData = await gammaRes.json();
                    if (gammaRes.ok && gammaData.gamma_url) {
                      // Gamma completed synchronously (fast path)
                      const out = {
                        status: "completed",
                        assetType: "slides",
                        assetUrl: gammaData.gamma_url,
                        gamma_id: gammaData.gamma_id,
                        thumbnail_url: gammaData.thumbnail_url,
                        asset_id: gammaData.asset_id,
                      };
                      const validation = AssetNodeOutput.safeParse(out);
                      if (!validation.success) console.warn("Gamma output mild validation:", validation.error.issues);
                      outputs[nodeId] = out;
                      runtimeContext[nodeId] = out;
                      // Populate {{asset.nodeId.url}} token path
                      const assetCtx = (runtimeContext["asset"] as Record<string, unknown>) ?? {};
                      assetCtx[nodeId] = { url: gammaData.gamma_url };
                      runtimeContext["asset"] = assetCtx;
                      await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                      return;
                    }
                  } catch (gammaErr) {
                    console.warn("Gamma immediate response failed, suspending:", gammaErr);
                  }
                  // Gamma is taking too long — suspend
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "awaiting_async", null, nodeData);
                  await supabase
                    .from("star_executions")
                    .update({ status: "awaiting_async", awaiting_async_node: nodeId })
                    .eq("id", executionId);
                  suspendedForAsync = true;
                  return;
                }

                // Other asset types — placeholder
                const out = { status: "completed", assetType, tool, label: nodeData.label };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── gatekeeperNode ────────────────────────────────────────
              if (nodeType === "gatekeeperNode") {
                const autonomyLevel = nodeData.autonomyLevel as string;

                // "auto" = fully autonomous — skip HITL pause, mark completed and continue
                if (autonomyLevel === "auto") {
                  const out = { status: "approved", autonomyLevel: "auto", autoApproved: true };
                  outputs[nodeId] = out;
                  runtimeContext[nodeId] = out;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                  return; // inside level.map() — return exits this node's callback, not the outer loop
                }

                // "approve" / "review" — Pause for HITL, resume via star-executor-resume
                const out = {
                  status: "awaiting_approval",
                  autonomyLevel,
                  reviewCriteria: (nodeData.reviewCriteria as string) ?? '',
                };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "awaiting_async", out, nodeData);
                // The pause state MUST land on the execution row, otherwise the
                // run looks "running" for ever and human approval cannot resume
                // it. The `outputs` blob is the fragile part (large/invalid JSON
                // can be rejected), so write it separately and never let it stop
                // the status write.
                const { error: pauseErr } = await supabase
                  .from("star_executions")
                  .update({ status: "awaiting_approval", awaiting_async_node: nodeId, outputs })
                  .eq("id", executionId);
                if (pauseErr) {
                  console.error("[star-executor] gatekeeper pause write failed with outputs; retrying without outputs:", pauseErr.message);
                  const { error: retryErr } = await supabase
                    .from("star_executions")
                    .update({ status: "awaiting_approval", awaiting_async_node: nodeId })
                    .eq("id", executionId);
                  if (retryErr) {
                    console.error("[star-executor] gatekeeper pause write failed again:", retryErr.message);
                  }
                }
                suspendedForAsync = true;

                // ── Proactive notification: alert team via Teams/Slack ────
                try {
                  const deliveryChannels = (star.delivery_channels as string[]) ?? [];
                  const notifMessage = `⚡ STAR "${star.name}" is awaiting your approval.\n\nReview it in the Human in the Loop dashboard.`;

                  if (deliveryChannels.includes("teams")) {
                    const teamsIntId = await findIntegrationId(supabase, "teams", productId, orgId) ?? undefined;
                    if (teamsIntId) {
                      await fetch(`${supabaseUrl}/functions/v1/teams-messaging`, {
                        method: "POST",
                        headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                        body: JSON.stringify({
                          integration_id: teamsIntId,
                          content: { title: `🛡️ Approval Required: ${star.name}`, content: notifMessage },
                        }),
                      });
                    }
                  }
                  if (deliveryChannels.includes("slack")) {
                    await fetch(`${supabaseUrl}/functions/v1/slack-messaging`, {
                      method: "POST",
                      headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                      body: JSON.stringify({ product_id: productId, message: notifMessage, title: `🛡️ Approval Required: ${star.name}` }),
                    });
                  }
                } catch (notifErr) {
                  console.warn("Gatekeeper proactive notification failed (non-fatal):", notifErr);
                }

                return;
              }

              // ── policyGateNode (Autonomy platform, Phase 8) ───────────
              // Real evaluation against policy-evaluate / policy_rules,
              // replacing the Phase 5d stub (which always resolved
              // "allow" — no rule data existed yet). branch-gating contract
              // is unchanged: `out.branch` = "allow" | "deny", matching the
              // canvas's sourceHandle values (shouldSkipNode already treats
              // policyGateNode as a branch source, added in Phase 5d).
              // "needs_review" maps to the "deny" edge — a policy gate has
              // no third route on the canvas, and routing an uncertain
              // decision to the same place as a denial (typically an
              // escalation node) is the conservative choice.
              if (nodeType === "policyGateNode") {
                const policyKey = (nodeData.policyId as string) ?? null;
                let decision: "allow" | "deny" | "needs_review" = "needs_review";
                let reason = "No published Train policy target is configured on this node — routed to review.";
                let policyName = (nodeData.policyName as string) ?? null;
                let evaluationEvidence: Record<string, unknown> = {};

                if (policyKey) {
                  try {
                    const evalRes = await fetch(`${supabaseUrl}/functions/v1/policy-evaluate`, {
                      method: "POST",
                      headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                      body: JSON.stringify({
                        organization_id: orgId,
                        execution_id: executionId,
                        policy_key: policyKey,
                        context: runtimeContext,
                      }),
                    });
                    if (evalRes.ok) {
                      const evalJson = await evalRes.json();
                      decision = evalJson.decision ?? "needs_review";
                      reason = evalJson.reason ?? "No reasoning provided.";
                      policyName = evalJson.policy_name ?? policyName;
                      evaluationEvidence = {
                        pinned: evalJson.pinned === true,
                        executionId: evalJson.execution_id ?? executionId,
                        targetDecision: evalJson.target_decision ?? null,
                        policyPack: evalJson.policy_pack ?? null,
                        decisionModel: evalJson.decision_model ?? null,
                        rulesEvaluated: evalJson.rules_evaluated ?? [],
                        sourceRefs: evalJson.source_refs ?? [],
                        missingFacts: evalJson.missing_facts ?? [],
                        decisionOutputs: evalJson.decision_outputs ?? {},
                      };
                    } else {
                      const evalError = await evalRes.json().catch(() => ({}));
                      decision = "needs_review";
                      reason = evalError.error
                        ? `Policy evaluation failed: ${evalError.error}`
                        : `policy-evaluate returned ${evalRes.status} — routed to review as a precaution.`;
                    }
                  } catch (evalErr) {
                    console.error("policyGateNode: policy-evaluate call failed:", evalErr);
                    decision = "needs_review";
                    reason = "policy-evaluate call failed — routed to review as a precaution.";
                  }
                }

                const out = {
                  status: "completed",
                  branch: decision === "allow" ? "allow" : "deny",
                  decision,
                  policyId: policyKey,
                  policyName,
                  severity: (nodeData.severity as string) ?? null,
                  onViolation: (nodeData.onViolation as string) ?? null,
                  reason,
                  ...evaluationEvidence,
                };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                await persistNodeExecution(
                  supabase,
                  executionId,
                  nodeId,
                  nodeType,
                  "completed",
                  out,
                  { ...nodeData, executionPolicyPin },
                );
                return;
              }

              // ── paymentNode (Autonomy platform, Phase 10) ─────────────
              // Real GOV.UK Pay integration per docs/prds/govuk-pay-node-
              // design.md: create a payment, deliver the pay link to the
              // citizen via GOV.UK Notify (reusing govuk-notify-send —
              // there's no live browser to redirect from inside this
              // engine, so "web" return_url redirection is a frontend
              // follow-up, not built here), then suspend. GOV.UK Pay is
              // inherently async — the citizen pays on a hosted page
              // outside this app entirely — so this follows the exact
              // same awaiting_async pause/resume shape as the HeyGen
              // async-render node and gatekeeperNode, resumed by
              // govuk-pay-webhook calling star-executor-resume once the
              // payment reaches a terminal state.
              if (nodeType === "paymentNode") {
                // Only GOV.UK Pay has a real handler today — the Payment
                // node category also offers Adelante/Civica Pay/Pay360 in
                // the palette ahead of their own connectors (see
                // nodeLibrary.ts). Fail clearly rather than silently taking
                // a GOV.UK Pay payment under a node the author configured
                // for a different provider.
                const provider = (nodeData.provider as string | undefined) ?? "govuk_pay";
                if (provider !== "govuk_pay") {
                  const failOut = {
                    status: "failed",
                    channel: provider,
                    error: `The "${provider}" payment provider isn't wired up yet — only GOV.UK Pay has a real handler today.`,
                  };
                  outputs[nodeId] = failOut;
                  runtimeContext[nodeId] = failOut;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "failed", failOut, nodeData, failOut.error);
                  return;
                }

                // Amount: a fixed pence value, or a {{token}} resolved at runtime
                // (authors enter it in pounds).
                const amountMode = (nodeData.amountMode as string | undefined) ?? "fixed";
                let amountPence: number;
                if (amountMode === "variable") {
                  const pounds = parseFloat(resolveVariables(String(nodeData.amountExpression ?? ""), runtimeContext).trim());
                  amountPence = Number.isFinite(pounds) ? Math.round(pounds * 100) : NaN;
                } else {
                  const rawAmount = nodeData.amountPence;
                  amountPence = typeof rawAmount === "number"
                    ? rawAmount
                    : parseInt(resolveVariables(String(rawAmount ?? ""), runtimeContext), 10);
                }

                if (!amountPence || !Number.isFinite(amountPence) || amountPence <= 0) {
                  const failOut = { status: "failed", channel: "govuk_pay", error: "No valid payment amount resolved on this node." };
                  outputs[nodeId] = failOut;
                  runtimeContext[nodeId] = failOut;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "failed", failOut, nodeData, failOut.error);
                  return;
                }

                const description = resolveVariables((nodeData.description as string | undefined) ?? "Payment", runtimeContext);
                const referencePrefix = (nodeData.referencePrefix as string | undefined) ?? "payment";
                const reference = `${referencePrefix}:${executionId}:${nodeId}`;
                const siteUrl = Deno.env.get("SITE_URL") || "http://localhost:5173";
                const returnUrl = `${siteUrl}/public-services/payment-complete?ref=${encodeURIComponent(reference)}`;

                // Build the Create-a-payment request. Standard "web" payments send a
                // return_url and may prefill/email/set_up_agreement; "agreement"
                // payments charge an existing recurring agreement and MUST NOT send
                // return_url/email/prefill (per the GOV.UK Pay API reference).
                const paymentType = (nodeData.paymentType as string | undefined) === "agreement" ? "agreement" : "web";
                const language = (nodeData.language as string | undefined) === "cy" ? "cy" : "en";
                const isResolved = (v: string) => v.length > 0 && !/\{\{[^}]+\}\}/.test(v);

                const payReq: Record<string, unknown> = {
                  amount_pence: amountPence,
                  reference,
                  description,
                  language,
                  star_execution_id: executionId,
                  node_id: nodeId,
                  organization_id: orgId,
                };
                if (nodeData.delayedCapture === true) payReq.delayed_capture = true;
                if (nodeData.moto === true) payReq.moto = true;

                const metaPairs = Array.isArray(nodeData.metadata)
                  ? (nodeData.metadata as { key?: string; value?: string }[]) : [];
                if (metaPairs.length) {
                  const metadata: Record<string, string> = {};
                  for (const m of metaPairs.slice(0, 15)) {
                    const k = (m?.key ?? "").trim().slice(0, 30);
                    if (k) metadata[k] = resolveVariables(String(m?.value ?? ""), runtimeContext).slice(0, 100);
                  }
                  if (Object.keys(metadata).length) payReq.metadata = metadata;
                }

                if (paymentType === "agreement") {
                  payReq.authorisation_mode = "agreement";
                  payReq.agreement_id = resolveVariables(String(nodeData.agreementId ?? ""), runtimeContext).trim();
                } else {
                  payReq.return_url = returnUrl;
                  if (nodeData.setUpAgreement === true) {
                    const setUp = resolveVariables(String(nodeData.setUpAgreementId ?? ""), runtimeContext).trim();
                    if (setUp) payReq.set_up_agreement = setUp;
                  }
                  const emailPrefill = resolveVariables(String(nodeData.emailPrefill ?? ""), runtimeContext).trim();
                  if (isResolved(emailPrefill)) payReq.email = emailPrefill;
                  const cardholderName = resolveVariables(String(nodeData.cardholderName ?? ""), runtimeContext).trim();
                  const billing: Record<string, string> = {};
                  for (const [k, field] of [["line1", "billingLine1"], ["line2", "billingLine2"], ["city", "billingCity"], ["postcode", "billingPostcode"], ["country", "billingCountry"]] as const) {
                    const val = resolveVariables(String(nodeData[field] ?? ""), runtimeContext).trim();
                    if (isResolved(val)) billing[k] = val;
                  }
                  const prefill: Record<string, unknown> = {};
                  if (isResolved(cardholderName)) prefill.cardholder_name = cardholderName;
                  if (Object.keys(billing).length) prefill.billing_address = billing;
                  if (Object.keys(prefill).length) payReq.prefilled_cardholder_details = prefill;
                }

                let paymentError: string | null = null;
                let paymentId: string | null = null;
                let nextUrl: string | null = null;

                try {
                  const payRes = await fetch(`${supabaseUrl}/functions/v1/govuk-pay-create-payment`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                    body: JSON.stringify(payReq),
                  });
                  const payBody = await payRes.json().catch(() => ({}));
                  if (!payRes.ok) {
                    paymentError = payBody.error ?? `GOV.UK Pay create-payment returned HTTP ${payRes.status}`;
                  } else {
                    paymentId = payBody.payment_id ?? null;
                    nextUrl = payBody.next_url ?? null;
                  }
                } catch (payErr) {
                  paymentError = payErr instanceof Error ? payErr.message : String(payErr);
                }

                // Agreement (recurring) payments authorise the card on file and
                // have no next_url — only web payments need one.
                if (paymentError || !paymentId || (paymentType === "web" && !nextUrl)) {
                  const failOut = { status: "failed", channel: "govuk_pay", error: paymentError ?? "GOV.UK Pay did not return a payment_id/next_url." };
                  outputs[nodeId] = failOut;
                  runtimeContext[nodeId] = failOut;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "failed", failOut, nodeData, failOut.error);
                  return;
                }

                // Deliver the pay link via GOV.UK Notify — best-effort; a
                // failed delivery doesn't fail the node (the payment itself
                // was created and is trackable), it's just flagged in output
                // for a caseworker to notice and follow up manually.
                let deliveryNote = paymentType === "agreement"
                  ? "Recurring agreement payment submitted — no pay link needed."
                  : "No GOV.UK Notify template configured for the pay link — payment created but not sent.";
                const notifyTemplateId = nodeData.notifyTemplateId as string | undefined;
                if (paymentType === "web" && notifyTemplateId) {
                  const notifyChannel = (nodeData.notifyChannel as string | undefined) === "email" ? "email" : "sms";
                  const rawRecipient = (nodeData.notifyRecipient as string | undefined) ?? "{{trigger.citizen_identifier}}";
                  const recipient = resolveVariables(rawRecipient, runtimeContext);
                  if (recipient && !/\{\{[^}]+\}\}/.test(recipient)) {
                    try {
                      const notifyRes = await fetch(`${supabaseUrl}/functions/v1/govuk-notify-send`, {
                        method: "POST",
                        headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                        body: JSON.stringify({
                          channel: notifyChannel,
                          template_id: notifyTemplateId,
                          ...(notifyChannel === "sms" ? { phone_number: recipient } : { email_address: recipient }),
                          personalisation: { message: description, pay_link: nextUrl },
                          reference: `${reference}:notify`,
                          star_execution_id: executionId,
                          node_id: nodeId,
                          organization_id: orgId,
                        }),
                      });
                      deliveryNote = notifyRes.ok
                        ? "Pay link sent via GOV.UK Notify."
                        : `Payment created but the pay-link notification failed (HTTP ${notifyRes.status}).`;
                    } catch (notifyErr) {
                      deliveryNote = `Payment created but the pay-link notification failed: ${notifyErr instanceof Error ? notifyErr.message : String(notifyErr)}`;
                    }
                  } else {
                    deliveryNote = "No resolved recipient for the pay-link notification — payment created but not sent.";
                  }
                }

                const suspendOut = {
                  status: "awaiting_async", channel: "govuk_pay", payment_id: paymentId, next_url: nextUrl, note: deliveryNote,
                };
                outputs[nodeId] = suspendOut;
                runtimeContext[nodeId] = suspendOut;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "awaiting_async", null, { ...nodeData, ...suspendOut });
                await supabase
                  .from("star_executions")
                  .update({ status: "awaiting_async", awaiting_async_node: nodeId })
                  .eq("id", executionId);
                suspendedForAsync = true;
                return;
              }

              // ── deliveryNode ──────────────────────────────────────────
              if (nodeType === "deliveryNode") {
                const channel = nodeData.channel as string ?? "vee";

                // Resolve messageSegments (pill-aware) → content string, identical pattern
                // to thinkNode instructionSegments. Falls back to nodeData.message then lastAiOutput.
                type MsgSeg = { type: string; value?: string; resolvedPath?: string };
                const msgSegs = nodeData.messageSegments as MsgSeg[] | undefined;
                let msgTemplate = "";
                if (msgSegs?.length) {
                  msgTemplate = msgSegs
                    .map((s) => s.type === "text" ? (s.value ?? "") : (s.resolvedPath ?? ""))
                    .join("");
                } else {
                  msgTemplate = (nodeData.message as string | undefined) ?? lastAiOutput ?? (runtimeContext.aggregated_context as string) ?? "";
                }
                const contentToDeliver = resolveVariables(msgTemplate, runtimeContext);

                const unresolvedInContent = [...contentToDeliver.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
                if (unresolvedInContent.length > 0) {
                  throw new Error(
                    `Delivery message (${channel}) contains unresolved tokens: ${unresolvedInContent.join(", ")}. ` +
                    `Ensure this node is connected downstream of all referenced nodes in the canvas.`,
                  );
                }

                if (channel === "vee" || channel === "content_library") {
                  try {
                    await supabase.from("content_library").insert({
                      organization_id: orgId,
                      product_id: productId ?? null,
                      title: `${star.name} — ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`,
                      content: contentToDeliver,
                      source: "star_workflow",
                      star_id: star.id,
                      execution_id: executionId,
                      created_at: new Date().toISOString(),
                    });
                    const out = { status: "completed", channel: "vee", registered_to_library: true };
                    const validation = DeliveryNodeOutput.safeParse(out);
                    if (!validation.success) console.warn("Delivery output validation:", validation.error.issues);
                    outputs[nodeId] = out;
                    runtimeContext[nodeId] = out;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                  } catch (veeErr) {
                    console.warn("Content Library insert failed:", veeErr);
                    const out = { status: "pending_delivery", channel: "vee" };
                    outputs[nodeId] = out;
                    runtimeContext[nodeId] = out;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                  }
                } else if (channel === "slack" || channel === "teams") {
                  try {
                    if (channel === "slack") {
                      const slackRes = await fetch(`${supabaseUrl}/functions/v1/slack-messaging`, {
                        method: "POST",
                        headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                        body: JSON.stringify({ product_id: productId, message: contentToDeliver, title: star.name }),
                      });
                      if (!slackRes.ok) {
                        const slackBody = await slackRes.json().catch(() => ({}));
                        throw new Error(`Slack delivery failed (${slackRes.status}): ${JSON.stringify(slackBody.message ?? slackBody)}`);
                      }
                    } else {
                      // Teams: use findIntegrationId for org-level fallback when product_id is null
                      const teamsIntegrationId = await findIntegrationId(supabase, "teams", productId, orgId);
                      if (!teamsIntegrationId) throw new Error("No active Teams integration for this organisation");
                      const teamsRes = await fetch(`${supabaseUrl}/functions/v1/teams-messaging`, {
                        method: "POST",
                        headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                        body: JSON.stringify({
                          integration_id: teamsIntegrationId,
                          content: { title: (nodeData.label as string | undefined) ?? star.name, content: contentToDeliver },
                          team_id: (nodeData.teamsTeamId as string | undefined) ?? null,
                          channel_id: (nodeData.teamsChannelId as string | undefined) ?? null,
                        }),
                      });
                      const teamsBody = await teamsRes.json().catch(() => ({}));
                      if (!teamsRes.ok) {
                        throw new Error(`Teams delivery failed (${teamsRes.status}): ${JSON.stringify(teamsBody.message ?? teamsBody)}`);
                      }
                    }
                    const out = { status: "completed", channel };
                    outputs[nodeId] = out;
                    runtimeContext[nodeId] = out;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                  } catch (msgErr) {
                    const errMsg = msgErr instanceof Error ? msgErr.message : String(msgErr);
                    console.warn(`${channel} delivery failed:`, errMsg);
                    const failOut = { status: "failed", channel, error: errMsg };
                    outputs[nodeId] = failOut;
                    runtimeContext[nodeId] = failOut;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "failed", failOut, nodeData, errMsg);
                  }
                } else if (channel === "linkedin") {
                  // ── LinkedIn delivery ─────────────────────────────────
                  // Gatekeeper enforcement: require human approval before posting
                  const { data: gatekeeperTrace } = await supabase
                    .from("node_executions")
                    .select("status")
                    .eq("execution_id", executionId)
                    .eq("node_type", "gatekeeperNode")
                    .eq("status", "completed")
                    .limit(1);
                  if (!gatekeeperTrace?.length) {
                    throw new Error("LinkedIn posts require human approval via a Gatekeeper node. Add one upstream of the LinkedIn delivery.");
                  }

                  // Fetch LinkedIn integration
                  const { data: liIntegration } = await supabase
                    .from("integrations")
                    .select("id, connection_data")
                    .eq("product_id", productId)
                    .eq("integration_type", "linkedin")
                    .maybeSingle();
                  if (!liIntegration) throw new Error("LinkedIn not connected for this product. Connect it in Integrations settings.");

                  const personUrn = liIntegration.connection_data?.person_urn;
                  if (!personUrn) throw new Error("LinkedIn person URN not found. Please reconnect LinkedIn.");

                  // Resolve media reference if this is an image or video post
                  const linkedinPostType = (nodeData.linkedinPostType as string | undefined) || "text";
                  const linkedinMediaRef = nodeData.linkedinMediaRef as string | undefined;
                  let mediaUrl: string | null = null;
                  if ((linkedinPostType === "image" || linkedinPostType === "video") && linkedinMediaRef) {
                    mediaUrl = resolveVariables(linkedinMediaRef, runtimeContext) || null;
                    if (mediaUrl) {
                      const unresolvedInMedia = [...mediaUrl.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
                      if (unresolvedInMedia.length > 0) {
                        throw new Error(
                          `LinkedIn media URL contains unresolved tokens: ${unresolvedInMedia.join(", ")}. ` +
                          `Ensure this node is connected downstream of all referenced nodes in the canvas.`,
                        );
                      }
                    }
                  }

                  try {
                    const liRes = await fetch(`${supabaseUrl}/functions/v1/linkedin-post`, {
                      method: "POST",
                      headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                      body: JSON.stringify({
                        integration_id: liIntegration.id,
                        person_urn: personUrn,
                        commentary: contentToDeliver,
                        visibility: (nodeData.linkedinVisibility as string | undefined) || "PUBLIC",
                        post_type: linkedinPostType,
                        media_url: mediaUrl,
                      }),
                    });
                    const liBody = await liRes.json().catch(() => ({}));
                    if (!liRes.ok) {
                      console.error("[linkedin] Post failed:", liBody);
                      throw new Error(liBody.error || `LinkedIn post failed: HTTP ${liRes.status}`);
                    }
                    console.log("[linkedin] Post created:", liBody.post_urn);
                  } catch (liErr) {
                    console.error("[linkedin] delivery error:", liErr);
                    throw liErr;
                  }

                  const out = { status: "completed", channel: "linkedin" };
                  outputs[nodeId] = out;
                  runtimeContext[nodeId] = out;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                } else if (channel === "whatsapp" || channel === "sms") {
                  // ── Twilio WhatsApp / SMS delivery ────────────────────
                  try {
                    const twilioIntegrationId = await findIntegrationId(supabase, "twilio", productId, orgId);
                    if (!twilioIntegrationId) throw new Error("No active Twilio integration for this organisation. Connect Twilio in Integrations settings.");

                    // Resolve destination phone number (supports {{trigger.phone_number}} etc.)
                    const rawTo = (nodeData.twilioTo as string | undefined) ?? "";
                    const resolvedTo = resolveVariables(rawTo, runtimeContext);
                    const unresolvedInTo = [...resolvedTo.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
                    if (unresolvedInTo.length > 0) {
                      throw new Error(
                        `Twilio destination phone number contains unresolved tokens: ${unresolvedInTo.join(", ")}. ` +
                        `Ensure this node is connected downstream of all referenced nodes in the canvas.`,
                      );
                    }
                    if (!resolvedTo) throw new Error("No destination phone number configured for Twilio delivery. Set twilioTo in the delivery node.");

                    // Truncation
                    const charLimit = channel === "whatsapp" ? 4096 : 1600;
                    let msgBody = contentToDeliver;
                    if (msgBody.length > charLimit) {
                      msgBody = msgBody.slice(0, charLimit - 14) + "...[Truncated]";
                    }

                    // Check for upstream media URLs
                    let mediaUrl: string | null = null;
                    for (const upId of Object.keys(runtimeContext)) {
                      const ctx = runtimeContext[upId];
                      if (ctx && typeof ctx === "object" && (ctx as any).asset_url) {
                        mediaUrl = (ctx as any).asset_url;
                        break;
                      }
                    }

                    const twilioRes = await fetch(`${supabaseUrl}/functions/v1/twilio-messaging`, {
                      method: "POST",
                      headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                      body: JSON.stringify({
                        integration_id: twilioIntegrationId,
                        to: resolvedTo,
                        channel,
                        body: msgBody,
                        media_url: mediaUrl,
                        ...(nodeData.twilioFromNumberId ? { from_number_id: nodeData.twilioFromNumberId } : {}),
                      }),
                    });
                    const twilioBody = await twilioRes.json().catch(() => ({}));
                    if (!twilioRes.ok) {
                      throw new Error(twilioBody.error || `Twilio delivery failed: HTTP ${twilioRes.status}`);
                    }
                    console.log(`[${channel}] Message sent: ${twilioBody.message_sid}`);

                    const out = { status: "completed", message_sid: twilioBody.message_sid, channel, to: resolvedTo };
                    outputs[nodeId] = out;
                    runtimeContext[nodeId] = out;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                  } catch (twilioErr) {
                    const errMsg = twilioErr instanceof Error ? twilioErr.message : String(twilioErr);
                    console.warn(`${channel} delivery failed:`, errMsg);
                    const failOut = { status: "failed", channel, error: errMsg };
                    outputs[nodeId] = failOut;
                    runtimeContext[nodeId] = failOut;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "failed", failOut, nodeData, errMsg);
                  }
                } else if (channel === "email") {
                  // ── SendGrid email delivery ───────────────────────────
                  // Looks up the product's SendGrid integration (with org-level
                  // fallback via findIntegrationId), resolves recipients + mode,
                  // and invokes the sendgrid-send edge function. On failure we
                  // write status:'failed' so the execution timeline rolls up
                  // to Failed rather than silently Completed (the PR #265
                  // status-vocabulary fix already handles this).
                  try {
                    const sendgridIntegrationId = await findIntegrationId(supabase, "sendgrid", productId, orgId);
                    if (!sendgridIntegrationId) {
                      throw new Error("No active SendGrid integration for this organisation. Connect SendGrid in Integrations settings.");
                    }

                    // Mode — default to standard if not explicitly set
                    const emailMode: "standard" | "template" =
                      (nodeData.emailMode as string | undefined) === "template" ? "template" : "standard";

                    // Recipients: comma-separated list, tokens resolved
                    const rawRecipients = (nodeData.emailRecipients as string | undefined) ?? "";
                    const resolvedRecipients = resolveVariables(rawRecipients, runtimeContext);
                    const unresolvedInRecipients = [...resolvedRecipients.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
                    if (unresolvedInRecipients.length > 0) {
                      throw new Error(
                        `Email recipients contain unresolved tokens: ${unresolvedInRecipients.join(", ")}. ` +
                        `Ensure this node is connected downstream of all referenced nodes in the canvas.`,
                      );
                    }
                    const toList = resolvedRecipients
                      .split(",")
                      .map((e) => e.trim())
                      .filter(Boolean);
                    if (toList.length === 0) {
                      throw new Error("No email recipients configured. Set emailRecipients on the Delivery node.");
                    }

                    // Common fields (from override, reply-to, categories, cc/bcc)
                    const fromOverride = (nodeData.emailFromOverride as string | undefined) || undefined;
                    const replyTo = (nodeData.emailReplyTo as string | undefined) || undefined;
                    const categories = Array.isArray(nodeData.emailCategories)
                      ? (nodeData.emailCategories as string[])
                      : undefined;
                    const rawCc = (nodeData.emailCc as string | undefined) ?? "";
                    const rawBcc = (nodeData.emailBcc as string | undefined) ?? "";
                    const ccList = rawCc.split(",").map((e) => e.trim()).filter(Boolean);
                    const bccList = rawBcc.split(",").map((e) => e.trim()).filter(Boolean);

                    // Build the per-mode payload
                    let sendPayload: Record<string, unknown>;
                    if (emailMode === "template") {
                      const templateId = (nodeData.emailTemplateId as string | undefined) ?? null;
                      if (!templateId) {
                        throw new Error("Dynamic Template mode requires emailTemplateId on the Delivery node.");
                      }
                      // Resolve the variable mapping: each entry binds a
                      // template variable key to an @-token (or literal text)
                      // that we run through resolveVariables.
                      const varMap = (nodeData.emailVariableMap as Record<string, string> | undefined) ?? {};
                      const dynamicData: Record<string, unknown> = {};
                      for (const [k, v] of Object.entries(varMap)) {
                        if (typeof v !== "string") continue;
                        const resolvedV = resolveVariables(v, runtimeContext);
                        const unresolvedInV = [...resolvedV.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
                        if (unresolvedInV.length > 0) {
                          throw new Error(
                            `Email template variable "${k}" contains unresolved tokens: ${unresolvedInV.join(", ")}. ` +
                            `Ensure this node is connected downstream of all referenced nodes in the canvas.`,
                          );
                        }
                        dynamicData[k] = resolvedV;
                      }
                      sendPayload = {
                        integration_id: sendgridIntegrationId,
                        mode: "template",
                        to: toList,
                        template_id: templateId,
                        dynamic_template_data: dynamicData,
                        from: fromOverride,
                        reply_to: replyTo,
                        categories,
                        cc: ccList,
                        bcc: bccList,
                      };
                    } else {
                      // Standard mode — subject + plain-text body
                      const rawSubject = (nodeData.emailSubject as string | undefined) ?? star.name;
                      const subject = resolveVariables(rawSubject, runtimeContext);
                      const unresolvedInSubject = [...subject.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
                      if (unresolvedInSubject.length > 0) {
                        throw new Error(
                          `Email subject contains unresolved tokens: ${unresolvedInSubject.join(", ")}. ` +
                          `Ensure this node is connected downstream of all referenced nodes in the canvas.`,
                        );
                      }
                      sendPayload = {
                        integration_id: sendgridIntegrationId,
                        mode: "standard",
                        to: toList,
                        subject,
                        body: contentToDeliver,
                        from: fromOverride,
                        reply_to: replyTo,
                        categories,
                        cc: ccList,
                        bcc: bccList,
                      };
                    }

                    const sgRes = await fetch(`${supabaseUrl}/functions/v1/sendgrid-send`, {
                      method: "POST",
                      headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                      body: JSON.stringify(sendPayload),
                    });
                    const sgBody = await sgRes.json().catch(() => ({}));
                    if (!sgRes.ok || sgBody?.success !== true) {
                      throw new Error(sgBody?.error || `SendGrid delivery failed: HTTP ${sgRes.status}`);
                    }
                    console.log(`[email] Message sent: ${sgBody.message_id ?? "(no id)"} to ${toList.length} recipient(s)`);

                    const out = {
                      status: "completed",
                      channel: "email",
                      message_id: sgBody.message_id ?? null,
                      to: toList,
                      mode: emailMode,
                    };
                    outputs[nodeId] = out;
                    runtimeContext[nodeId] = out;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                  } catch (sgErr) {
                    const errMsg = sgErr instanceof Error ? sgErr.message : String(sgErr);
                    console.warn("email delivery failed:", errMsg);
                    const failOut = { status: "failed", channel: "email", error: errMsg };
                    outputs[nodeId] = failOut;
                    runtimeContext[nodeId] = failOut;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "failed", failOut, nodeData, errMsg);
                  }
                } else if (channel === "govuk_notify") {
                  // ── GOV.UK Notify delivery (Autonomy platform, Phase 9b) ──
                  // Every seeded procedure's deliveryNode already carries a
                  // veeDestinations array (["sms","email"], etc.) — the same
                  // field this branch reads to decide which of Notify's
                  // three channels to send on this node. Each destination is
                  // attempted independently: missing per-destination config
                  // (no template id configured, no resolved recipient) is a
                  // skip, not a failure — same graceful-degradation posture
                  // as every other "not configured yet" gap in this
                  // codebase. The node only fails if a destination that WAS
                  // attempted actually errored.
                  const TEMPLATE_FIELD: Record<string, string> = {
                    sms: "govukNotifySmsTemplateId",
                    email: "govukNotifyEmailTemplateId",
                    letter: "govukNotifyLetterTemplateId",
                  };
                  const RECIPIENT_FIELD: Record<string, string> = {
                    sms: "govukNotifySmsRecipient",
                    email: "govukNotifyEmailRecipient",
                  };
                  const destinations = ((nodeData.veeDestinations as string[] | undefined) ?? [])
                    .filter((d) => d === "sms" || d === "email" || d === "letter");
                  const destResults: Record<string, unknown>[] = [];
                  let anyFailed = false;

                  for (const dest of destinations) {
                    const templateId = (nodeData[TEMPLATE_FIELD[dest]] as string | undefined) ?? null;
                    if (!templateId) {
                      destResults.push({ destination: dest, status: "skipped", reason: `No GOV.UK Notify template configured for ${dest}.` });
                      continue;
                    }

                    let recipient: string | null = null;
                    const personalisation: Record<string, string> = { message: contentToDeliver };

                    if (dest === "letter") {
                      const rawAddress = (nodeData.govukNotifyLetterAddress as string | undefined) ?? "";
                      const addressLines = resolveVariables(rawAddress, runtimeContext)
                        .split("\n").map((l) => l.trim()).filter(Boolean);
                      if (addressLines.length === 0) {
                        destResults.push({ destination: dest, status: "skipped", reason: "No postal address configured for GOV.UK Notify letter." });
                        continue;
                      }
                      addressLines.forEach((line, i) => { personalisation[`address_line_${i + 1}`] = line; });
                    } else {
                      const rawRecipient = (nodeData[RECIPIENT_FIELD[dest]] as string | undefined) ?? "{{trigger.citizen_identifier}}";
                      recipient = resolveVariables(rawRecipient, runtimeContext);
                      if (!recipient || /\{\{[^}]+\}\}/.test(recipient)) {
                        destResults.push({ destination: dest, status: "skipped", reason: `No resolved ${dest === "sms" ? "phone number" : "email address"} for GOV.UK Notify.` });
                        continue;
                      }
                    }

                    try {
                      const notifyRes = await fetch(`${supabaseUrl}/functions/v1/govuk-notify-send`, {
                        method: "POST",
                        headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                        body: JSON.stringify({
                          channel: dest,
                          template_id: templateId,
                          ...(dest === "sms" ? { phone_number: recipient } : {}),
                          ...(dest === "email" ? { email_address: recipient } : {}),
                          personalisation,
                          reference: `${executionId}:${nodeId}:${dest}`,
                          star_execution_id: executionId,
                          node_id: nodeId,
                          organization_id: orgId,
                        }),
                      });
                      const notifyBody = await notifyRes.json().catch(() => ({}));
                      if (!notifyRes.ok) {
                        anyFailed = true;
                        destResults.push({ destination: dest, status: "failed", error: notifyBody.error ?? `HTTP ${notifyRes.status}` });
                      } else {
                        destResults.push({ destination: dest, status: "sent", notification_id: notifyBody.id ?? null });
                      }
                    } catch (notifyErr) {
                      anyFailed = true;
                      destResults.push({ destination: dest, status: "failed", error: notifyErr instanceof Error ? notifyErr.message : String(notifyErr) });
                    }
                  }

                  const out = { status: anyFailed ? "failed" : "completed", channel: "govuk_notify", destinations: destResults };
                  outputs[nodeId] = out;
                  runtimeContext[nodeId] = out;
                  await persistNodeExecution(
                    supabase, executionId, nodeId, nodeType, anyFailed ? "failed" : "completed", out, nodeData,
                    anyFailed ? "One or more GOV.UK Notify destinations failed" : undefined,
                  );
                } else {
                  const out = { status: "pending_delivery", channel };
                  outputs[nodeId] = out;
                  runtimeContext[nodeId] = out;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                }
                return;
              }

              // ── conditionsNode / routerNode ───────────────────────────
              if (nodeType === "conditionsNode" || nodeType === "routerNode") {
                const isAgentic = nodeData.agenticMode === true;

                if (isAgentic) {
                  // Serialize agenticSegments to prompt string (with token resolution)
                  type Seg = { type: string; value?: string; resolvedPath?: string };
                  const segs = nodeData.agenticSegments as Seg[] | undefined;
                  const rawPrompt = segs?.length
                    ? segs.map(s => s.type === 'text' ? (s.value ?? '') : (s.resolvedPath ?? '')).join('')
                    : ((nodeData.agenticPrompt as string) ?? '');
                  const resolvedPrompt = resolveVariables(rawPrompt, runtimeContext);

                  // Build context snapshot for the LLM.
                  // Pre-compute metadata (record counts, data types) so the LLM
                  // doesn't have to parse/count large arrays itself.
                  const contextSnapshot: Record<string, string> = {};
                  for (const [k, v] of Object.entries(runtimeContext)) {
                    if (typeof v === 'string') contextSnapshot[k] = v;
                    else if (typeof v === 'object' && v !== null) {
                      const snap = v as Record<string, unknown>;
                      // Use JSON.stringify for non-string values so arrays/objects
                      // are serialized correctly (String() produces "[object Object]")
                      if (snap.content) {
                        contextSnapshot[k] = typeof snap.content === 'string'
                          ? snap.content
                          : JSON.stringify(snap.content);
                      } else if (snap.output) {
                        contextSnapshot[k] = typeof snap.output === 'string'
                          ? snap.output
                          : JSON.stringify(snap.output);
                      }
                      // Surface pre-computed count so the LLM can reason about
                      // array sizes without parsing the full payload.
                      if (typeof snap.count === 'number') {
                        contextSnapshot[`${k}._record_count`] = String(snap.count);
                      }
                    }
                  }

                  let agenticResult = false;
                  let reasoning = '';
                  try {
                    const agRes = await fetch(`${supabaseUrl}/functions/v1/agentic-condition-eval`, {
                      method: 'POST',
                      headers: { Authorization: `Bearer ${supabaseKey}`, 'Content-Type': 'application/json' },
                      body: JSON.stringify({ prompt: resolvedPrompt, context: contextSnapshot }),
                    });
                    if (agRes.ok) {
                      const agJson = await agRes.json();
                      agenticResult = agJson.result === true;
                      reasoning = agJson.reasoning ?? '';
                    } else {
                      console.warn('agentic-condition-eval returned', agRes.status);
                    }
                  } catch (agErr) {
                    console.warn('agentic-condition-eval failed (non-fatal):', agErr);
                  }

                  const out = {
                    status: 'completed',
                    agenticMode: true,
                    prompt: resolvedPrompt,
                    result: agenticResult,
                    reasoning,
                    branch: agenticResult ? 'true' : 'false',
                  };
                  outputs[nodeId] = out;
                  runtimeContext[nodeId] = out;
                  runtimeContext[`router_${nodeId}`] = agenticResult ? 'true' : 'false';
                  console.log(`[branch-gate] Condition/Router ${nodeId} (agentic) resolved branch=${out.branch}`);
                  // Log outgoing edges so we can verify sourceHandle values
                  const outEdgesAg = edges.filter(e => e.source === nodeId);
                  for (const oe of outEdgesAg) {
                    console.log(`[branch-gate]   outgoing edge → ${oe.target} sourceHandle=${JSON.stringify((oe as any).sourceHandle)}`);
                  }
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, 'completed', out, nodeData);
                  return;
                }

                // ── Router v2 multi-branch evaluation ──────────────────
                // If the node has structured `branches` data, evaluate each
                // branch in order and route to the first match (or "otherwise").
                const branches = nodeData.branches as Array<{
                  id: string;
                  handleLabel: string;
                  isOtherwise?: boolean;
                  conditionLogic?: 'AND' | 'OR';
                  conditions?: Array<{ variableId: string; variableToken?: string; operator: string; value: string; valueTo?: string }>;
                }> | undefined;

                if (branches && branches.length > 0) {
                  let matchedIndex = -1;
                  const branchResults: Array<{ label: string; matched: boolean }> = [];

                  for (let bi = 0; bi < branches.length; bi++) {
                    const br = branches[bi];
                    if (br.isOtherwise) {
                      branchResults.push({ label: br.handleLabel, matched: false });
                      continue; // evaluate non-otherwise branches first
                    }
                    const matched = evaluateRouterBranch(
                      br as { conditionLogic: 'AND' | 'OR'; conditions: Array<{ variableId: string; variableToken?: string; operator: string; value: string; valueTo?: string }> },
                      runtimeContext,
                    );
                    branchResults.push({ label: br.handleLabel, matched });
                    if (matched && matchedIndex < 0) matchedIndex = bi;
                  }

                  // If no branch matched, take the "otherwise" branch (last one)
                  if (matchedIndex < 0) {
                    matchedIndex = branches.length - 1;
                    branchResults[matchedIndex] = { ...branchResults[matchedIndex], matched: true };
                  }

                  const takenHandle = `route-${matchedIndex}`;
                  const out = {
                    status: 'completed',
                    branch: takenHandle,
                    matchedBranch: matchedIndex,
                    matchedLabel: branches[matchedIndex]?.handleLabel ?? '',
                    branchResults,
                  };
                  outputs[nodeId] = out;
                  runtimeContext[nodeId] = out;
                  runtimeContext[`router_${nodeId}`] = takenHandle;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, 'completed', out, nodeData);
                  return;
                }

                // Legacy rule-based: deterministic evaluation (conditionsNode with free-text condition)
                const condition = (nodeData.condition as string | undefined) ?? "true";
                const resolved = resolveVariables(condition, runtimeContext);
                const result = evaluateCondition(resolved);
                const out = { status: "completed", condition, resolved, result, branch: result ? "true" : "false" };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                runtimeContext[`router_${nodeId}`] = result ? "true" : "false";
                console.log(`[branch-gate] Condition/Router ${nodeId} (legacy) resolved branch=${out.branch}`);
                const outEdgesLeg = edges.filter(e => e.source === nodeId);
                for (const oe of outEdgesLeg) {
                  console.log(`[branch-gate]   outgoing edge → ${oe.target} sourceHandle=${JSON.stringify((oe as any).sourceHandle)}`);
                }
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── aggregatorNode ────────────────────────────────────────
              // Only pull from this aggregator's actual incoming edges, and
              // skip any upstream node that was gated out by an if/else.
              // Previously this walked the entire `outputs` map, which
              // merged content from unrelated parallel branches and
              // produced "both branches executed" confusion when a
              // not-taken branch sibling happened to share a content field.
              if (nodeType === "aggregatorNode") {
                // Two paths:
                //   (a) "Content Assembler" — user-defined `rows` of segments
                //       with explicit separators. This is the modern UX.
                //   (b) Legacy edge-walk — concatenate `content` of each
                //       upstream output. Kept as fallback for nodes saved
                //       before the assembler shipped.
                type AggRow = { id?: string; segments?: AnySegment[]; separator?: string };
                const rows = nodeData.rows as AggRow[] | undefined;

                let merged: string;
                let mergeMode: "rows" | "edges";

                if (rows?.length) {
                  mergeMode = "rows";
                  const sepFor = (sep?: string): string => {
                    switch (sep) {
                      case "hr":      return "\n\n---\n\n";
                      case "newline": return "\n\n";
                      case "bullet":  return "\n";
                      case "none":
                      default:         return "";
                    }
                  };
                  // Render each row by joining its segment templates and
                  // resolving tokens. Drop rows that resolve to nothing so
                  // the output doesn't get peppered with empty separators
                  // when an upstream node failed (e.g. ElevenLabs auth) —
                  // the user still gets a usable assembled doc.
                  const renderedRows = rows.map((row) => {
                    const tpl = segmentsToTemplate(row.segments);
                    const resolved = resolveVariables(tpl, runtimeContext);
                    // Strip any unresolved {{tokens}} so they never leak into delivery.
                    const unresolved = [...resolved.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
                    if (unresolved.length > 0) {
                      console.warn(`[aggregator] row dropped — unresolved tokens: ${unresolved.join(", ")}`);
                      return "";
                    }
                    // For bullet separator, prefix the row content with "- "
                    return row.separator === "bullet" ? `- ${resolved}` : resolved;
                  });
                  // Stitch rows together using each row's own separator.
                  merged = renderedRows
                    .map((content, i) => content ? content + sepFor(rows[i].separator) : "")
                    .join("")
                    .replace(/(\n\n---\n\n|\n\n|\n)+$/g, "")
                    .trim();
                } else {
                  mergeMode = "edges";
                  const incoming = edges
                    .filter((e) => e.target === nodeId)
                    .map((e) => e.source)
                    .filter((srcId) => !skippedNodes.has(srcId));
                  const priorOutputs = incoming
                    .map((srcId) => outputs[srcId])
                    .filter((o): o is Record<string, unknown> => !!o && typeof o === "object" && "content" in o)
                    .map((o) => o.content as string);
                  merged = priorOutputs.join("\n\n---\n\n");
                }

                console.log(`[aggregator] mode=${mergeMode}, rows=${rows?.length ?? 0}, output_chars=${merged.length}`);

                const out = {
                  status: "completed",
                  merged_count: rows?.length ?? 0,
                  merge_mode: mergeMode,
                  content: merged,
                };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                // Populate {{aggregator.nodeId.output}} token path
                const aggCtx = (runtimeContext["aggregator"] as Record<string, unknown>) ?? {};
                aggCtx[nodeId] = { output: merged };
                runtimeContext["aggregator"] = aggCtx;
                runtimeContext.aggregated_context = merged;
                lastAiOutput = merged;
                runtimeContext.upstream_output = merged;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── delayNode ─────────────────────────────────────────────
              if (nodeType === "delayNode") {
                const delayMs = ((nodeData.delayMinutes as number | undefined) ?? 0) * 60 * 1000;
                if (delayMs > 0 && delayMs <= 60_000) {
                  await new Promise((r) => setTimeout(r, Math.min(delayMs, 30_000)));
                }
                const out = { status: "completed", delayMinutes: nodeData.delayMinutes ?? 0 };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── dataFormatterNode ────────────────────────────────────
              if (nodeType === "dataFormatterNode") {
                const formatMode = (nodeData.formatMode as string) ?? "message";

                // ── Extract Specific Data mode ──────────────────────────
                if (formatMode === "schema_mapper") {
                  const selectedFields = (nodeData.selectedFields as string[]) ?? [];

                  if (selectedFields.length > 0) {
                    // Find upstream records from incoming edges
                    const inEdges = edges.filter((e: { target: string }) => e.target === nodeId);
                    let inputRecords: Record<string, unknown>[] = [];
                    for (const edge of inEdges) {
                      const upOut = outputs[edge.source] as Record<string, unknown> | undefined;
                      if (upOut) {
                        const arr = (upOut as any).records ?? (upOut as any).data;
                        if (Array.isArray(arr)) {
                          inputRecords = arr as Record<string, unknown>[];
                          break;
                        }
                      }
                    }

                    // Pluck only selected fields from each record
                    const extracted = inputRecords.map((record: Record<string, unknown>) => {
                      const slim: Record<string, unknown> = {};
                      for (const key of selectedFields) {
                        if (key in record) slim[key] = record[key];
                      }
                      return slim;
                    });

                    const out = {
                      status: "completed",
                      records: extracted,
                      count: extracted.length,
                      selectedFields,
                      formatted: JSON.stringify(extracted, null, 2),
                    };
                    outputs[nodeId] = out;
                    runtimeContext[nodeId] = out;
                    lastAiOutput = out.formatted;
                    runtimeContext.upstream_output = out.formatted;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                    return;
                  }
                  // Fallback: no selectedFields → use legacy template approach
                }

                // ── Default: message template resolution ────────────────
                const template = nodeData.template as string ?? "";
                const formatted = resolveVariables(template, runtimeContext);
                const out = { status: "completed", formatted };
                outputs[nodeId] = out;
                runtimeContext[nodeId] = out;
                lastAiOutput = formatted;
                runtimeContext.upstream_output = formatted;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                return;
              }

              // ── reporterNode ──────────────────────────────────────────
              // Synthesises an upstream payload into an audience-aware,
              // destination-aware report. Delegates the heavy lifting (LLM
              // call, chart rendering, format assembly) to the
              // reporter-synthesise edge function and persists the rendered
              // output so the downstream delivery node can pick it up.
              if (nodeType === "reporterNode") {
                // 1. Pull the upstream payload. Prefer a single upstream
                //    with `records` / `data` / `content`; otherwise bundle
                //    all upstreams keyed by node id.
                const incomingEdges = edges.filter((e) => e.target === nodeId);
                let upstreamPayload: unknown = null;
                if (incomingEdges.length === 1) {
                  const src = outputs[incomingEdges[0].source];
                  if (src && typeof src === "object") {
                    const snap = src as Record<string, unknown>;
                    upstreamPayload = snap.records ?? snap.data ?? snap.content ?? snap.formatted ?? snap;
                  }
                } else if (incomingEdges.length > 1) {
                  const bundle: Record<string, unknown> = {};
                  for (const e of incomingEdges) {
                    bundle[e.source] = outputs[e.source];
                  }
                  upstreamPayload = bundle;
                }

                // 2. Resolve the effective output format. If user set an
                //    explicit override, honour it; else sniff downstream.
                const override = (nodeData.formatOverride as string | undefined) ?? "auto";
                let format: string;
                if (override && override !== "auto") {
                  format = override;
                } else {
                  const oneHopTargets = edges
                    .filter((e) => e.source === nodeId)
                    .map((e) => nodeMap.get(e.target))
                    .filter((n): n is NonNullable<typeof n> => !!n);
                  const delivery = oneHopTargets.find((n) => n.type === "deliveryNode");
                  if (delivery) {
                    const ch = String((delivery.data as any)?.channel ?? "").toLowerCase();
                    format = ch === "slack" ? "slack_blocks"
                      : ch === "teams" ? "teams_cards"
                      : ch === "email" ? "html"
                      : "markdown";
                  } else {
                    const sysUpd = oneHopTargets.find((n) => n.type === "systemUpdateNode");
                    if (sysUpd) {
                      const ch = String((sysUpd.data as any)?.channel ?? "").toLowerCase();
                      format = (ch === "notion" || ch === "github") ? "mermaid" : "markdown";
                    } else {
                      format = "markdown";
                    }
                  }
                }

                // 3. Resolve {{tokens}} in the report objective.
                const objective = resolveVariables((nodeData.objective as string) ?? "", runtimeContext);

                // 4. Call the reporter-synthesise edge function.
                try {
                  const res = await fetch(`${supabaseUrl}/functions/v1/reporter-synthesise`, {
                    method: "POST",
                    headers: {
                      Authorization: `Bearer ${supabaseKey}`,
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      payload: upstreamPayload,
                      objective,
                      audience: nodeData.audience ?? "executive",
                      format,
                      visualsEnabled: nodeData.visualsEnabled !== false,
                      dataDensity: nodeData.dataDensity ?? "essential",
                      productId,
                      model: nodeData.model,
                    }),
                  });
                  const body = await res.json();
                  if (!res.ok || body.status === "error") {
                    const errMsg = body?.error ?? `reporter-synthesise returned ${res.status}`;
                    // Degrade to a markdown dump of the payload rather than failing the workflow.
                    const fallback = typeof upstreamPayload === "string"
                      ? upstreamPayload
                      : JSON.stringify(upstreamPayload, null, 2);
                    const out = {
                      status: "degraded",
                      format: "markdown",
                      payload: fallback,
                      warnings: [`Reporter degraded: ${errMsg}`],
                      content: fallback,
                    };
                    outputs[nodeId] = out;
                    runtimeContext[nodeId] = out;
                    lastAiOutput = fallback;
                    runtimeContext.upstream_output = fallback;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                    return;
                  }

                  // Surface the rendered payload as both the reporter output
                  // and lastAiOutput / upstream_output so a downstream
                  // deliveryNode can pick it up via its messageSegments
                  // fallback (nodeData.message || lastAiOutput).
                  const renderedText = typeof body.payload === "string"
                    ? body.payload
                    : JSON.stringify(body.payload);
                  const out = {
                    status: body.status ?? "completed",
                    format: body.format ?? format,
                    payload: body.payload,
                    chart_urls: body.chart_urls,
                    warnings: body.warnings,
                    model_used: body.model_used,
                    content: renderedText,
                  };
                  outputs[nodeId] = out;
                  runtimeContext[nodeId] = out;
                  lastAiOutput = renderedText;
                  runtimeContext.upstream_output = renderedText;
                  // Expose the rendered payload under a `report` namespace so
                  // downstream nodes can reference {{report.<nodeId>.payload}}
                  // if they need the structured version specifically.
                  const reportCtx = (runtimeContext["report"] as Record<string, unknown>) ?? {};
                  reportCtx[nodeId] = out;
                  runtimeContext["report"] = reportCtx;

                  // Subscription credit consumption (PRD §28). The Reporter
                  // makes its own AI call inside reporter-synthesise, which
                  // bypasses callAI() — so we debit here using the actual
                  // model the gateway ended up using (after failover). Best-
                  // effort: missing model_used (degraded path) or no org
                  // shouldn't block the workflow.
                  if (orgId && typeof body.model_used === "string" && body.model_used.length > 0) {
                    const modelUsed = body.model_used as string;
                    const tier = aiTierForModel(modelUsed);
                    const credits = creditsForTier(tier);
                    try {
                      await supabase.rpc("consume_credits", {
                        p_organization_id: orgId,
                        p_team_id: null,
                        p_user_id: user_id ?? null,
                        p_action_type: "reporter_node_ai_call",
                        p_credits_consumed: credits,
                        p_provider: providerForModel(modelUsed),
                        p_model: modelUsed,
                        p_agent_id: star.id ?? null,
                        p_workflow_id: null,
                        p_metadata: {
                          tier,
                          execution_id: executionId,
                          node_id: nodeId,
                          audience: nodeData.audience ?? "executive",
                          format,
                          report_status: body.status ?? "completed",
                        },
                      });
                      await supabase.rpc("increment_execution_credits", {
                        p_execution_id: executionId,
                        p_credits: credits,
                      });
                    } catch (err) {
                      console.warn("[reporterNode] consume_credits failed (non-fatal):", err);
                    }
                  }

                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                } catch (err) {
                  const errMsg = err instanceof Error ? err.message : String(err);
                  const fallback = typeof upstreamPayload === "string"
                    ? upstreamPayload
                    : JSON.stringify(upstreamPayload, null, 2);
                  const out = {
                    status: "degraded",
                    format: "markdown",
                    payload: fallback,
                    warnings: [`Reporter degraded: ${errMsg}`],
                    content: fallback,
                  };
                  outputs[nodeId] = out;
                  runtimeContext[nodeId] = out;
                  lastAiOutput = fallback;
                  runtimeContext.upstream_output = fallback;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);
                }
                return;
              }

              // ── endNode ───────────────────────────────────────────────
              if (nodeType === "endNode") {
                const endOut = { status: "completed", label: nodeData.label ?? "End" };
                outputs[nodeId] = endOut;
                runtimeContext[nodeId] = endOut;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", endOut, nodeData);
                return;
              }

              // ── loopNode ──────────────────────────────────────────────
              if (nodeType === "loopNode") {
                // Find upstream data array to iterate over
                const incomingEdges = edges.filter((e) => e.target === nodeId);
                let inputArray: unknown[] = [];
                for (const edge of incomingEdges) {
                  const upOut = outputs[edge.source] as Record<string, unknown> | undefined;
                  if (upOut?.records && Array.isArray(upOut.records)) {
                    inputArray = upOut.records as unknown[];
                    break;
                  }
                  if (upOut?.data && Array.isArray(upOut.data)) {
                    inputArray = upOut.data as unknown[];
                    break;
                  }
                }

                const maxIterations = Math.min((nodeData.maxIterations as number | undefined) ?? 25, 100);
                const errorTolerance = (nodeData.errorTolerance as string | undefined) ?? "skip";
                const itemsToProcess = inputArray.slice(0, maxIterations);

                if (itemsToProcess.length === 0) {
                  const loopOut = { status: "completed", label: nodeData.label, note: "empty_collection", totalItems: 0, iterations: [] };
                  outputs[nodeId] = loopOut;
                  runtimeContext[nodeId] = loopOut;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", loopOut, nodeData);
                  return;
                }

                // Find loop body nodes: immediate outgoing from this loop node
                const loopBodyNodeIds = edges.filter((e) => e.source === nodeId).map((e) => e.target);
                const iterations: unknown[] = [];
                let successCount = 0;
                let failCount = 0;

                for (let idx = 0; idx < itemsToProcess.length; idx++) {
                  const item = itemsToProcess[idx];
                  runtimeContext.currentItem = item;
                  runtimeContext.currentIndex = idx;
                  const iterOutputs: Record<string, unknown> = {};
                  let iterFailed = false;

                  for (const bodyNodeId of loopBodyNodeIds) {
                    const bodyNode = nodeMap.get(bodyNodeId);
                    if (!bodyNode) continue;
                    const iterNodeId = `${bodyNodeId}__iter_${idx}`;

                    try {
                      await persistNodeExecution(supabase, executionId, iterNodeId, bodyNode.type, "running", null, { ...bodyNode.data, _iterIndex: idx });

                      // Execute AI nodes within the loop body
                      if (bodyNode.type === "thinkNode" || bodyNode.type === "intelligenceNode") {
                        if (!lovableApiKey) throw new Error("LOVABLE_API_KEY not configured");

                        const bData = bodyNode.data ?? {};
                        type RawSeg = { type: string; value?: string; resolvedPath?: string };
                        const segs = bData.instructionSegments as RawSeg[] | undefined;
                        let instrTemplate = "";
                        if (segs?.length) {
                          instrTemplate = segs.map((s) => s.type === "text" ? (s.value ?? "") : (s.resolvedPath ?? "")).join("");
                        } else {
                          instrTemplate = (bData.userPrompt as string | undefined) ?? (bData.instruction as string | undefined) ?? (bData.promptTemplate as string | undefined) ?? "";
                        }

                        const resolvedInstr = resolveVariables(instrTemplate, runtimeContext);
                        let sysBrief = (bData.systemBrief as string | undefined)?.trim() || (bData.systemPrompt as string | undefined)?.trim() || "You are Vee, an expert AI assistant. Be concise and precise.";
                        if (brandVoice) sysBrief = `${UK_BRAND_VOICE_INSTRUCTION}\n\n${sysBrief}`;

                        const rawProv = (bData.provider as string | undefined) ?? TOOL_TO_PROVIDER_MAP[(bData.tool as string | undefined) ?? ""] ?? "anthropic";
                        const prov = TOOL_TO_PROVIDER_MAP[rawProv] ?? rawProv;
                        const modelId = (bData.model as string | undefined) ?? DEFAULT_MODEL_MAP[prov] ?? "claude-sonnet-4-6";
                        const gwModel = THINK_GATEWAY_MAP[`${prov}/${modelId}`] ?? MODEL_MAP[modelId] ?? `${prov}/${modelId}`;

                        const content = await callAI({
                          model: gwModel,
                          messages: [{ role: "system", content: sysBrief }, { role: "user", content: resolvedInstr || `Process item ${idx + 1}` }],
                          temperature: (bData.creativity as number | undefined) ?? 0.7,
                          nodeId: iterNodeId, executionId, supabase, lovableApiKey,
                          orgId, userId: user_id, starId: star.id,
                        });

                        const iterOut = { status: "completed", content, label: bData.label, model: gwModel, iterIndex: idx };
                        iterOutputs[bodyNodeId] = iterOut;
                        runtimeContext[bodyNodeId] = iterOut;
                        lastAiOutput = content;
                        runtimeContext.upstream_output = content;
                        await persistNodeExecution(supabase, executionId, iterNodeId, bodyNode.type, "completed", iterOut, bData);
                      } else {
                        // Non-AI loop body nodes: pass through
                        const passOut = { status: "completed", label: bodyNode.data?.label, iterIndex: idx };
                        iterOutputs[bodyNodeId] = passOut;
                        await persistNodeExecution(supabase, executionId, iterNodeId, bodyNode.type, "completed", passOut, bodyNode.data);
                      }
                    } catch (iterErr) {
                      const errMsg = iterErr instanceof Error ? iterErr.message : String(iterErr);
                      iterFailed = true;
                      iterOutputs[bodyNodeId] = { status: "error", error: errMsg, iterIndex: idx };
                      await persistNodeExecution(supabase, executionId, iterNodeId, bodyNode.type, "failed", null, bodyNode.data, errMsg);
                      if (errMsg.startsWith("BUDGET_EXCEEDED")) throw iterErr;
                      if (errorTolerance === "stop") break;
                    }
                  }

                  iterations.push({ index: idx, item, outputs: iterOutputs, failed: iterFailed });
                  if (iterFailed) { failCount++; if (errorTolerance === "stop") break; }
                  else successCount++;
                }

                // Clean up loop-scoped context
                delete runtimeContext.currentItem;
                delete runtimeContext.currentIndex;

                const loopOut = {
                  status: "completed",
                  label: nodeData.label,
                  totalItems: itemsToProcess.length,
                  successCount,
                  failCount,
                  iterations,
                };
                outputs[nodeId] = loopOut;
                runtimeContext[nodeId] = loopOut;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", loopOut, nodeData);
                return;
              }

              // ── systemUpdateNode ──────────────────────────────────────
              if (nodeType === "systemUpdateNode") {
                // ── Autonomy first-party typed case creation ──────────────
                // The node stores IDs and mappings, never domain case types.
                // At runtime we re-validate the exact published schema selected
                // in the service-scoped Canvas catalogue before creating a case.
                if ((nodeData.channel as string | undefined) === "autonomy_cases"
                    && (nodeData.logicalAction as string | undefined) === "CreateCase") {
                  const config = (nodeData.autonomyCaseConfig ?? {}) as {
                    serviceAreaId?: string;
                    caseTypeId?: string;
                    caseTypeVersionId?: string;
                    caseTypeName?: string;
                    caseTypeVersion?: number;
                    caseTypeSchemaHash?: string | null;
                    title?: RuntimeCaseMapping;
                    summary?: RuntimeCaseMapping;
                    priority?: RuntimeCaseMapping;
                    initialStatus?: string;
                    primaryPartyId?: RuntimeCaseMapping;
                    primaryLocationId?: RuntimeCaseMapping;
                    reference?: RuntimeCaseMapping;
                    sourceChannel?: string;
                    propertyMappings?: Record<string, RuntimeCaseMapping>;
                  };

                  if (!config.serviceAreaId || !config.caseTypeId || !config.caseTypeVersionId) {
                    throw new Error("Autonomy CreateCase is missing its service-scoped published case type. Reopen the node and select a case type.");
                  }

                  const { data: caseVersion, error: caseVersionError } = await supabase
                    .from("case_type_versions")
                    .select("id, case_type_id, version, status, schema, schema_hash, case_types!inner(id, organization_id, service_area_id, is_enabled)")
                    .eq("id", config.caseTypeVersionId)
                    .eq("case_type_id", config.caseTypeId)
                    .eq("status", "published")
                    .eq("case_types.organization_id", orgId)
                    .eq("case_types.service_area_id", config.serviceAreaId)
                    .eq("case_types.is_enabled", true)
                    .maybeSingle();

                  if (caseVersionError || !caseVersion) {
                    throw new Error(
                      `The selected Autonomy case type version is no longer published for this service. ` +
                      `Reopen the node and refresh its case type. ${caseVersionError?.message ?? ''}`.trim(),
                    );
                  }
                  if (config.caseTypeSchemaHash && caseVersion.schema_hash
                      && config.caseTypeSchemaHash !== caseVersion.schema_hash) {
                    throw new Error("The selected case type schema has changed. Review and save the field mappings before running this procedure.");
                  }

                  const schemaProperties = Array.isArray((caseVersion.schema as any)?.properties)
                    ? (caseVersion.schema as any).properties as Array<{
                      key: string; label?: string; dataType?: string; required?: boolean; allowedValues?: string[];
                    }>
                    : [];
                  const properties: Record<string, unknown> = {};
                  const mappings = config.propertyMappings ?? {};
                  const unresolvedRequired: string[] = [];

                  for (const property of schemaProperties) {
                    const resolved = resolveRuntimeCaseMapping(mappings[property.key], runtimeContext);
                    const missing = resolved === undefined || resolved === null || resolved === '';
                    if (missing) {
                      if (property.required) unresolvedRequired.push(property.label ?? property.key);
                      continue;
                    }
                    const coerced = coerceCasePropertyValue(resolved, property.dataType ?? 'short_text');
                    if (property.allowedValues?.length) {
                      const supplied = Array.isArray(coerced) ? coerced.map(String) : [String(coerced)];
                      const invalid = supplied.filter((value) => !property.allowedValues!.includes(value));
                      if (invalid.length) {
                        throw new Error(`Case property "${property.label ?? property.key}" contains values not allowed by the published case type: ${invalid.join(', ')}`);
                      }
                    }
                    properties[property.key] = coerced;
                  }
                  if (unresolvedRequired.length > 0) {
                    throw new Error(`Required Autonomy case properties did not resolve: ${unresolvedRequired.join(', ')}.`);
                  }

                  const titleValue = resolveRuntimeCaseMapping(config.title, runtimeContext);
                  if (titleValue === undefined || titleValue === null || String(titleValue).trim() === '') {
                    throw new Error("The Autonomy case title mapping did not resolve.");
                  }
                  const summaryValue = resolveRuntimeCaseMapping(config.summary, runtimeContext);
                  const priorityValue = resolveRuntimeCaseMapping(config.priority, runtimeContext) ?? 'normal';
                  const partyValue = resolveRuntimeCaseMapping(config.primaryPartyId, runtimeContext);
                  const locationValue = resolveRuntimeCaseMapping(config.primaryLocationId, runtimeContext);
                  const referenceValue = resolveRuntimeCaseMapping(config.reference, runtimeContext);

                  const requestBody = {
                    action: "CreateCase",
                    organization_id: orgId,
                    execution_id: executionId,
                    node_id: nodeId,
                    actor_type: "agent",
                    actor_id: user_id ?? "star-executor",
                    service_area_id: config.serviceAreaId,
                    case_type_id: config.caseTypeId,
                    title: String(titleValue),
                    summary: summaryValue === undefined || summaryValue === null ? '' : String(summaryValue),
                    properties,
                    source_channel: config.sourceChannel ?? 'procedure',
                    idempotency_key: `${executionId}:${nodeId}`,
                    initial_status: config.initialStatus ?? null,
                    priority: String(priorityValue),
                    primary_party_id: partyValue ? String(partyValue) : null,
                    primary_location_id: locationValue ? String(locationValue) : null,
                    reference: referenceValue ? String(referenceValue) : null,
                  };

                  if (nodeData.dryRun === true) {
                    const previewOut = {
                      status: "completed",
                      channel: "autonomy_cases",
                      action: "CreateCase",
                      dryRun: true,
                      caseType: {
                        id: config.caseTypeId,
                        name: config.caseTypeName ?? null,
                        versionId: config.caseTypeVersionId,
                        version: config.caseTypeVersion ?? caseVersion.version,
                        schemaHash: caseVersion.schema_hash ?? null,
                      },
                      payload: requestBody,
                    };
                    outputs[nodeId] = previewOut;
                    runtimeContext[nodeId] = previewOut;
                    const updateContext = (runtimeContext["systemUpdate"] as Record<string, unknown>) ?? {};
                    updateContext[nodeId] = previewOut;
                    runtimeContext["systemUpdate"] = updateContext;
                    await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", previewOut, {
                      nodeConfig: nodeData,
                      validatedCaseTypeVersion: caseVersion.id,
                    });
                    return;
                  }

                  const connectorResponse = await fetch(`${supabaseUrl}/functions/v1/autonomy-cases`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
                    body: JSON.stringify(requestBody),
                  });
                  const connectorBody = await connectorResponse.json().catch(() => ({}));
                  if (!connectorResponse.ok || connectorBody?.success !== true) {
                    throw new Error(connectorBody?.error ?? `Autonomy CreateCase returned HTTP ${connectorResponse.status}`);
                  }

                  const createdCase = connectorBody.case ?? null;
                  const createOut = {
                    status: "completed",
                    channel: "autonomy_cases",
                    action: "CreateCase",
                    case: createdCase,
                    case_id: createdCase?.id ?? createdCase?.case_id ?? null,
                    reference: createdCase?.reference ?? null,
                    caseType: {
                      id: config.caseTypeId,
                      name: config.caseTypeName ?? null,
                      versionId: config.caseTypeVersionId,
                      version: config.caseTypeVersion ?? caseVersion.version,
                      schemaHash: caseVersion.schema_hash ?? null,
                    },
                  };
                  outputs[nodeId] = createOut;
                  runtimeContext[nodeId] = createOut;
                  const updateContext = (runtimeContext["systemUpdate"] as Record<string, unknown>) ?? {};
                  updateContext[nodeId] = {
                    output: createdCase,
                    caseId: createOut.case_id,
                    reference: createOut.reference,
                  };
                  runtimeContext["systemUpdate"] = updateContext;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", createOut, {
                    nodeConfig: nodeData,
                    validatedCaseTypeVersion: caseVersion.id,
                    resolvedPayload: requestBody,
                  });
                  return;
                }
                const channel = (nodeData.channel as string ?? "").toLowerCase();
                const logicalAction = (nodeData.logicalAction as string | undefined) ?? "create_page";

                if (channel === "notion") {
                  // Resolve Notion API token from integration_secrets
                  let notionToken = "";
                  try {
                    const notionIntegrationId = await findIntegrationId(supabase, "notion", productId, orgId);
                    console.log("[notion-lookup] productId:", productId, "orgId:", orgId, "integrationId:", notionIntegrationId);
                    if (notionIntegrationId) {
                      const { data: secret } = await supabase
                        .from("integration_secrets")
                        .select("encrypted_access_token")
                        .eq("integration_id", notionIntegrationId)
                        .maybeSingle();
                      if (secret?.encrypted_access_token) {
                        notionToken = await decryptSecret(secret.encrypted_access_token);
                      }
                    }
                  } catch (tokenErr) {
                    throw new Error(
                      `Notion token decryption failed: ${tokenErr instanceof Error ? tokenErr.message : String(tokenErr)}. ` +
                      `If you recently changed ENCRYPTION_KEY, reconnect Notion in the Integrations page.`
                    );
                  }
                  if (!notionToken) {
                    notionToken = Deno.env.get("NOTION_API_KEY") ?? "";
                  }
                  if (!notionToken) throw new Error("Notion API token not configured");

                  // Build page content from actionBriefSegments via the
                  // segment helper, which handles both new pills (with
                  // resolvedPath) and legacy pills (variableId only).
                  const briefSegs = nodeData.actionBriefSegments as AnySegment[] | undefined;
                  let pageBody: string;
                  if (briefSegs?.length) {
                    pageBody = segmentsToTemplate(briefSegs);
                  } else {
                    pageBody = (nodeData.actionBrief as string | undefined) ?? lastAiOutput ?? "";
                  }
                  pageBody = resolveVariables(pageBody, runtimeContext);

                  // If body has unresolved tokens but lastAiOutput is
                  // available, fall back to that — better to deliver real
                  // upstream content than fail the whole flow with the
                  // body empty (Notion page would have nothing useful).
                  const unresolvedInBody = [...pageBody.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
                  if (unresolvedInBody.length > 0) {
                    if (lastAiOutput) {
                      console.warn(
                        `[notion] body had unresolved tokens: ${unresolvedInBody.join(", ")}. ` +
                        `Falling back to lastAiOutput (${lastAiOutput.length} chars).`,
                      );
                      pageBody = lastAiOutput;
                    } else {
                      throw new Error(
                        `Notion page contains unresolved tokens: ${unresolvedInBody.join(", ")}. ` +
                        `Ensure this node is connected downstream of all referenced nodes in the canvas.`,
                      );
                    }
                  }

                  // Title resolution mirrors the body: prefer titleSegments
                  // (via the same helper). If the resolved title still has
                  // unresolved {{tokens}}, fall back to the node label + ISO
                  // date rather than failing — the page still gets created
                  // with the real body content; the user can see the bad
                  // reference in logs to fix later.
                  const titleSegs = nodeData.titleSegments as AnySegment[] | undefined;
                  let titleTemplate: string;
                  if (titleSegs?.length) {
                    titleTemplate = segmentsToTemplate(titleSegs);
                  } else {
                    titleTemplate = (nodeData.title as string | undefined)
                      ?? (nodeData.label as string | undefined)
                      ?? star.name;
                  }
                  let pageTitle = resolveVariables(titleTemplate, runtimeContext);

                  const unresolvedInTitle = [...pageTitle.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
                  if (unresolvedInTitle.length > 0) {
                    const thinkKeys = Object.keys((runtimeContext["think"] as Record<string, unknown>) ?? {});
                    const aggKeys = Object.keys((runtimeContext["aggregator"] as Record<string, unknown>) ?? {});
                    console.warn(
                      `[notion] title had unresolved tokens: ${unresolvedInTitle.join(", ")}. ` +
                      `think nodes available: [${thinkKeys.join(", ")}]. ` +
                      `aggregator nodes available: [${aggKeys.join(", ")}]. ` +
                      `Falling back to label + date.`,
                    );
                    const fallbackLabel = (nodeData.label as string | undefined) ?? star.name ?? "Update";
                    pageTitle = `${fallbackLabel} — ${new Date().toISOString().slice(0, 10)}`;
                  }

                  // Notion page titles have a 2000-character limit
                  if (pageTitle.length > 2000) {
                    pageTitle = pageTitle.slice(0, 1997) + "...";
                  }

                  // Convert body text into Notion block objects.
                  // Handles: URLs (bookmark), # headings 1–3, - /* bullets, 1. numbered lists, paragraphs.
                  const children: unknown[] = [];
                  const lines = pageBody.split("\n");
                  for (const line of lines) {
                    const trimmed = line.trim();
                    if (!trimmed) continue;
                    const urlOnly = trimmed.match(/^(https?:\/\/\S+)$/);
                    if (urlOnly) {
                      children.push({ type: "bookmark", bookmark: { url: urlOnly[1] } });
                    } else if (trimmed.startsWith("### ")) {
                      children.push({ type: "heading_3", heading_3: { rich_text: [{ type: "text", text: { content: trimmed.slice(4) } }] } });
                    } else if (trimmed.startsWith("## ")) {
                      children.push({ type: "heading_2", heading_2: { rich_text: [{ type: "text", text: { content: trimmed.slice(3) } }] } });
                    } else if (trimmed.startsWith("# ")) {
                      children.push({ type: "heading_1", heading_1: { rich_text: [{ type: "text", text: { content: trimmed.slice(2) } }] } });
                    } else if (trimmed.match(/^[-*] /)) {
                      children.push({ type: "bulleted_list_item", bulleted_list_item: { rich_text: [{ type: "text", text: { content: trimmed.slice(2) } }] } });
                    } else if (trimmed.match(/^\d+\. /)) {
                      children.push({ type: "numbered_list_item", numbered_list_item: { rich_text: [{ type: "text", text: { content: trimmed.replace(/^\d+\. /, "") } }] } });
                    } else {
                      children.push({
                        type: "paragraph",
                        paragraph: { rich_text: [{ type: "text", text: { content: trimmed } }] },
                      });
                    }
                  }

                  const parentId = (nodeData.parentId as string | undefined) ?? (nodeData.parent_id as string | undefined) ?? "";
                  // Use the user's explicit primaryObject choice to determine Notion parent type
                  const primaryObj = (nodeData.primaryObject as string | undefined) ?? "page";
                  const parentKey = primaryObj === "database" ? "database_id" : "page_id";

                  const notionRes = await fetch("https://api.notion.com/v1/pages", {
                    method: "POST",
                    headers: {
                      Authorization: `Bearer ${notionToken}`,
                      "Notion-Version": "2022-06-28",
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      parent: parentId ? { [parentKey]: parentId } : undefined,
                      properties: {
                        title: { title: [{ text: { content: pageTitle } }] },
                      },
                      children: children.slice(0, 100), // Notion limit
                    }),
                  });

                  const notionData = await notionRes.json();
                  if (!notionRes.ok) {
                    const msg = notionData.message ?? JSON.stringify(notionData);
                    if (notionRes.status === 404 && parentId) {
                      throw new Error(
                        `Notion cannot access the parent page (${parentId}). ` +
                        `Open the page in Notion → ··· menu → Connections → Add your "Vee" integration, then re-run.`,
                      );
                    }
                    throw new Error(`Notion API ${notionRes.status}: ${msg}`);
                  }

                  const pageUrl = (notionData as Record<string, unknown>).url as string ?? "";
                  const pageId = (notionData as Record<string, unknown>).id as string ?? "";
                  const sysOut = {
                    status: "completed", channel: "notion", pageUrl, pageId, title: pageTitle,
                    notionRequest: { parentId, title: pageTitle, blocksWritten: children.slice(0, 100).length },
                  };
                  outputs[nodeId] = sysOut;
                  runtimeContext[nodeId] = sysOut;
                  // Populate {{systemUpdate.nodeId.pageUrl}} token path
                  const suCtx = (runtimeContext["systemUpdate"] as Record<string, unknown>) ?? {};
                  suCtx[nodeId] = { pageUrl, pageId, title: pageTitle };
                  runtimeContext["systemUpdate"] = suCtx;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", sysOut, nodeData);
                  return;
                }

                // ── Productboard system update ─────────────────────────
                if (channel === "productboard") {
                  const pbIntId = await findIntegrationId(supabase, "productboard", productId, orgId);
                  if (!pbIntId) throw new Error("Productboard integration not found. Connect Productboard at /integrations/productboard.");

                  // Resolve action brief
                  type BriefSegPb = { type: string; value?: string; resolvedPath?: string };
                  const pbBriefSegs = nodeData.actionBriefSegments as BriefSegPb[] | undefined;
                  let pbActionBody = "";
                  if (pbBriefSegs?.length) {
                    pbActionBody = pbBriefSegs.map(s => s.type === "text" ? (s.value ?? "") : (s.resolvedPath ?? "")).join("");
                  } else {
                    pbActionBody = (nodeData.actionBrief as string | undefined) ?? lastAiOutput ?? "";
                  }
                  pbActionBody = resolveVariables(pbActionBody, runtimeContext);

                  // Fail fast if unresolved tokens remain
                  const unresolvedPb = [...pbActionBody.matchAll(/\{\{[^}]+\}\}/g)].map(m => m[0]);
                  if (unresolvedPb.length > 0) {
                    throw new Error(
                      `Productboard action brief contains unresolved tokens: ${unresolvedPb.join(", ")}. ` +
                      `Ensure this node is connected downstream of all referenced nodes in the canvas.`
                    );
                  }

                  // Invoke productboard-write edge function
                  const pbWritePayload: Record<string, unknown> = {
                    integration_id: pbIntId,
                    operation: logicalAction,
                    payload: {
                      title: (nodeData.label as string | undefined) ?? "Vee Insight",
                      content: pbActionBody,
                    },
                  };

                  // For update operations, try to extract productboard_id from upstream context
                  if (logicalAction === "update_feature") {
                    // Check if upstream data has a productboard_id
                    const upstreamPbId = (runtimeContext as any)?.productboard_id
                      ?? (runtimeContext as any)?.feature_id;
                    if (upstreamPbId) pbWritePayload.productboard_id = upstreamPbId;
                  }

                  const { data: writeResult, error: writeErr } = await supabase.functions.invoke("productboard-write", {
                    body: pbWritePayload,
                  });

                  if (writeErr) {
                    throw new Error(`Productboard write failed: ${writeErr.message ?? JSON.stringify(writeErr)}`);
                  }

                  const pbSysOut = {
                    status: "completed",
                    channel: "productboard",
                    operation: logicalAction,
                    productboard_id: writeResult?.productboard_id ?? null,
                    productboard_response: writeResult,
                  };
                  outputs[nodeId] = pbSysOut;
                  runtimeContext[nodeId] = pbSysOut;
                  const pbSuCtx = (runtimeContext["systemUpdate"] as Record<string, unknown>) ?? {};
                  pbSuCtx[nodeId] = {
                    operation: logicalAction,
                    productboard_id: writeResult?.productboard_id ?? null,
                    url: writeResult?.url ?? null,
                  };
                  runtimeContext["systemUpdate"] = pbSuCtx;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", pbSysOut, nodeData);
                  return;
                }

                // ── Vee internal GTM HQ write ──────────────────────────
                if (channel === "vee") {
                  const rawObjectKey = nodeData.primaryObject as string | undefined;
                  const objectKey = rawObjectKey ? canonicalObjectKey(rawObjectKey) : null;
                  if (!objectKey) {
                    throw new Error(
                      `Vee Strategy Update: object '${rawObjectKey}' is not a valid VeeObjectKey.`,
                    );
                  }
                  const spec = VEE_OBJECTS[objectKey];
                  const veeWriteConfig = (nodeData.veeWriteConfig ?? {}) as {
                    recordSelector?: SelectorSpec;
                    writeMode?: string;
                    fieldPatches?: Record<string, unknown>;
                    validateBeforeCommit?: boolean;
                  };
                  const writeMode = (veeWriteConfig.writeMode as "suggest" | "draft_version" | "patch_active" | undefined)
                    ?? spec.write.defaultMode;
                  let selector: SelectorSpec = veeWriteConfig.recordSelector
                    ?? (spec.read.cardinality === "singleton" ? { kind: "singleton" } : { kind: "singleton" });

                  if (selector.kind === "token") {
                    const resolved = resolveVariables(selector.token, runtimeContext);
                    if (resolved && !resolved.includes("{{")) {
                      selector = /^[0-9a-f]{8}-[0-9a-f]{4}/i.test(resolved)
                        ? { kind: "by_id", id: resolved }
                        : { kind: "by_field", field: "name", value: resolved };
                    } else {
                      throw new Error(`Vee Strategy Update selector token '${selector.token}' could not be resolved`);
                    }
                  }

                  // Resolve action brief tokens
                  const veeBriefSegs = nodeData.actionBriefSegments as AnySegment[] | undefined;
                  let actionBrief = veeBriefSegs?.length
                    ? segmentsToTemplate(veeBriefSegs)
                    : ((nodeData.actionBrief as string | undefined) ?? "");
                  actionBrief = resolveVariables(actionBrief, runtimeContext);

                  const dryRun = Boolean(nodeData.dryRun);
                  const intentContract = (nodeData.intentContract as string | undefined) ?? "";

                  const { data: writerData, error: writerErr } = await supabase.functions.invoke("gtm-hq-writer", {
                    body: {
                      productId,
                      organizationId: orgId,
                      executionId,
                      nodeId,
                      starId: star.id,
                      objectKey,
                      recordSelector: selector,
                      writeMode,
                      payload: {
                        fieldPatches: veeWriteConfig.fieldPatches,
                        brief: actionBrief,
                      },
                      intentContract,
                      validateBeforeCommit: veeWriteConfig.validateBeforeCommit
                        ?? (writeMode === "patch_active"),
                      dryRun,
                    },
                  });

                  if (writerErr) {
                    throw new Error(`Vee write failed: ${writerErr.message ?? JSON.stringify(writerErr)}`);
                  }
                  if (writerData && writerData.ok === false) {
                    throw new Error(`Vee write rejected: ${writerData.error ?? "(no detail)"}`);
                  }

                  const veeSysOut = {
                    status: "completed",
                    channel: "vee",
                    object: objectKey,
                    writeMode,
                    dryRun,
                    suggestionIds: writerData?.suggestionIds ?? [],
                    recordIds: writerData?.recordIds ?? [],
                    updatedPaths: writerData?.updatedPaths ?? [],
                    writeLogId: writerData?.writeLogId,
                    validationReport: writerData?.validationReport,
                  };
                  outputs[nodeId] = veeSysOut;
                  runtimeContext[nodeId] = veeSysOut;
                  const veeSuCtx = (runtimeContext["systemUpdate"] as Record<string, unknown>) ?? {};
                  veeSuCtx[nodeId] = {
                    object: objectKey,
                    writeMode,
                    suggestionIds: writerData?.suggestionIds ?? [],
                    recordIds: writerData?.recordIds ?? [],
                    updatedPaths: writerData?.updatedPaths ?? [],
                  };
                  runtimeContext["systemUpdate"] = veeSuCtx;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", veeSysOut, nodeData);
                  return;
                }

                // ── MRI Housing / AccuServ real system update ───────────────
                if (channel === 'mri_housing') {
                  type ConnectorMapping = { mode?: 'variable' | 'literal'; value?: unknown };
                  type CapabilityConfig = { capabilityId?: string; operation?: string; inputMappings?: Record<string, ConnectorMapping>; requiredInputs?: string[]; outputFields?: Array<{ key?: string; label?: string; schemaType?: string }> };
                  const capabilityConfig = (nodeData.capabilityConfig ?? {}) as CapabilityConfig;
                  const connectorInputs: Record<string, unknown> = {};
                  for (const [semanticKey, mapping] of Object.entries(capabilityConfig.inputMappings ?? {})) {
                    const resolved = resolveRuntimeCaseMapping(mapping, runtimeContext);
                    if (resolved !== undefined) connectorInputs[semanticKey] = resolved;
                  }
                  const missingInputs = (capabilityConfig.requiredInputs ?? []).filter((semanticKey) => {
                    const value = connectorInputs[semanticKey];
                    return value === undefined || value === null || String(value).trim() === '';
                  });
                  if (missingInputs.length) throw new Error(`MISSING_CONNECTOR_INPUT: MRI Housing requires ${missingInputs.join(', ')}.`);
                  const { data: mriData, error: mriError } = await supabase.functions.invoke('mri-housing-execute', {
                    body: { organization_id: orgId, direction: 'write', operation: capabilityConfig.operation ?? logicalAction, inputs: connectorInputs, execution_id: executionId, node_id: nodeId },
                  });
                  if (mriError) throw new Error(`MRI Housing update failed: ${mriError.message ?? JSON.stringify(mriError)}`);
                  if (mriData?.error) throw new Error(`MRI Housing update failed: ${mriData.error}`);
                  const canonicalData = (mriData?.data ?? {}) as Record<string, unknown>;
                  const mriSysOut = { status: 'completed', channel: 'mri_housing', operation: capabilityConfig.operation ?? logicalAction, data: canonicalData, fixture: false };
                  outputs[nodeId] = mriSysOut;
                  runtimeContext[nodeId] = { ...mriSysOut, ...canonicalData };
                  const suCtxMri = (runtimeContext['systemUpdate'] as Record<string, unknown>) ?? {};
                  suCtxMri[nodeId] = { operation: capabilityConfig.operation ?? logicalAction, ...canonicalData };
                  runtimeContext['systemUpdate'] = suCtxMri;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, 'completed', mriSysOut, { ...nodeData, resolvedConnectorInputs: connectorInputs });
                  return;
                }

                // ── Public-sector system writes (fixture-backed) ────────
                // Autonomy platform Phase 4 — same rationale as the
                // dataSourceNode fixtures above. Accepts the write and
                // returns a structured, deterministic-shaped confirmation
                // (a generated recordId, not a real one) so downstream
                // handback/delivery nodes have something real to reference.
                if (PUBLIC_SECTOR_UPDATE_CHANNELS.has(channel)) {
                  const primaryObject = (nodeData.primaryObject as string | undefined) ?? "record";
                  const psAction = (nodeData.logicalAction as string | undefined) ?? "create";
                  const recordId = `${channel.toUpperCase().slice(0, 3)}-${Math.floor(100000 + Math.random() * 900000)}`;
                  const psSysOut = {
                    status: "completed",
                    channel,
                    object: primaryObject,
                    action: psAction,
                    recordId,
                    fixture: true,
                  };
                  outputs[nodeId] = psSysOut;
                  runtimeContext[nodeId] = psSysOut;
                  const suCtxPublicSector = (runtimeContext["systemUpdate"] as Record<string, unknown>) ?? {};
                  suCtxPublicSector[nodeId] = { object: primaryObject, action: psAction, recordId };
                  runtimeContext["systemUpdate"] = suCtxPublicSector;
                  await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", psSysOut, nodeData);
                  return;
                }

                // Non-implemented systemUpdateNode channels: passthrough
                const sysOut = { status: "completed", channel, dryRun: true, note: `Channel '${channel}' not yet implemented` };
                outputs[nodeId] = sysOut;
                runtimeContext[nodeId] = sysOut;
                await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", sysOut, nodeData);
                return;
              }

              // ── Unknown node type ─────────────────────────────────────
              const out = { status: "skipped", reason: `Unknown node type: ${nodeType}` };
              outputs[nodeId] = out;
              runtimeContext[nodeId] = out;
              await persistNodeExecution(supabase, executionId, nodeId, nodeType, "completed", out, nodeData);

            } catch (nodeErr) {
              const errMsg = nodeErr instanceof Error ? nodeErr.message : String(nodeErr);
              console.error(`Node ${nodeId} (${nodeType}) failed:`, errMsg);
              outputs[nodeId] = { status: "error", error: errMsg };
              await persistNodeExecution(supabase, executionId, nodeId, nodeType, "failed", null, nodeData, errMsg);
              // Budget exceeded — halt entire execution
              if (errMsg.startsWith("BUDGET_EXCEEDED")) throw nodeErr;
            }
          }),
        );

        // If any node suspended execution asynchronously, stop processing further levels
        if (suspendedForAsync) break;

        // Check if any level result threw a budget error
        const budgetError = levelResults.find(
          (r) => r.status === "rejected" && (r.reason as Error)?.message?.startsWith("BUDGET_EXCEEDED"),
        );
        if (budgetError) {
          await supabase.from("star_executions").update({ status: "failed", outputs }).eq("id", executionId);
          return new Response(JSON.stringify({ error: (budgetError as PromiseRejectedResult).reason.message }), {
            status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }

      // ── Routine wrappers + parent_node_id ─────────────────────────────────
      // Stamp parent_node_id on every internal node row so the timeline can
      // group them under their parent routine. Also persist a wrapper row for
      // each original routineNode summarising its inner execution.
      if (parentNodeMap.size > 0) {
        const updates = Array.from(parentNodeMap.entries()).map(([childId, parentId]) =>
          supabase.from("node_executions")
            .update({ parent_node_id: parentId })
            .eq("execution_id", executionId)
            .eq("node_id", childId),
        );
        await Promise.allSettled(updates);
      }
      for (const wrapper of routineWrappers) {
        // Determine wrapper status from its children
        const childStatuses = await supabase
          .from("node_executions")
          .select("status")
          .eq("execution_id", executionId)
          .in("node_id", wrapper.childIds);
        const rows = childStatuses.data ?? [];
        const anyFailed = rows.some(r => r.status === "failed" || r.status === "error");
        const allSkipped = rows.length > 0 && rows.every(r => r.status === "skipped");
        const wrapperStatus = anyFailed ? "failed" : allSkipped ? "skipped" : "completed";
        const wrapperOutput = {
          status: wrapperStatus,
          label: (wrapper.data as { label?: string })?.label ?? "Routine",
          childCount: wrapper.childIds.length,
        };
        await persistNodeExecution(
          supabase, executionId, wrapper.id, wrapper.type,
          wrapperStatus, wrapperOutput, wrapper.data, undefined,
          parentNodeMap.get(wrapper.id) ?? null,
        );
      }
    } else {
      // ════════════════════════════════════════════════════════════════════
      // LEGACY PATH — sequential action_chain walk (backward compat)
      // ════════════════════════════════════════════════════════════════════
      const actionChain: Array<{ type: string; label: string; config?: Record<string, unknown> }> =
        (star.action_chain as Array<{ type: string; label: string; config?: Record<string, unknown> }>) ?? [];
      let stepIndex = 0;

      for (const step of actionChain) {
        stepIndex++;
        const stepKey = `step_${stepIndex}_${step.type}`;
        const legacyNodeId = stepKey;

        // Idempotency check for legacy nodes
        const { data: cached } = await supabase
          .from("node_executions")
          .select("output_snapshot")
          .eq("execution_id", executionId)
          .eq("node_id", legacyNodeId)
          .eq("status", "completed")
          .maybeSingle();

        if (cached?.output_snapshot) {
          outputs[stepKey] = cached.output_snapshot;
          runtimeContext[stepKey] = cached.output_snapshot;
          if (typeof (cached.output_snapshot as Record<string, unknown>)?.content === "string") {
            lastAiOutput = (cached.output_snapshot as Record<string, unknown>).content as string;
            runtimeContext.upstream_output = lastAiOutput;
          }
          continue;
        }

        await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "running", null, step.config);

        if (step.type === "router") {
          const conditionTemplate = (step.config?.condition as string) ?? "true";
          const resolvedCondition = resolveVariables(conditionTemplate, runtimeContext);
          const result = evaluateCondition(resolvedCondition);
          const out = { status: "completed", label: step.label, condition: conditionTemplate, resolved: resolvedCondition, result, branch: result ? "true" : "false" };
          outputs[stepKey] = out;
          runtimeContext[`router_${stepIndex}`] = result ? "true" : "false";
          await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "completed", out, step.config);
          continue;
        }

        if (step.type === "aggregator") {
          const outputKey = (step.config?.outputKey as string) ?? "aggregated_context";
          const priorOutputs = Object.values(outputs)
            .filter((o): o is Record<string, unknown> => !!o && typeof o === "object" && "content" in o)
            .map((o) => o.content as string);
          const merged = priorOutputs.join("\n\n---\n\n");
          const out = { status: "completed", label: step.label, merged_count: priorOutputs.length, content: merged };
          outputs[stepKey] = out;
          runtimeContext[outputKey] = merged;
          runtimeContext.aggregated_context = merged;
          lastAiOutput = merged;
          runtimeContext.upstream_output = merged;
          await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "completed", out, step.config);
          continue;
        }

        if ((step.type === "ai_generate" || step.type === "summarize" || step.type === "update_battlecards") && lovableApiKey) {
          const configuredSystemPrompt = (step.config?.systemPrompt as string | undefined)?.trim();
          let baseSystemPrompt = configuredSystemPrompt
            ? configuredSystemPrompt
            : `You are Vee, an AI assistant for Go-to-Market alignment. You produce high-quality, actionable content for ${directionLabel[star.direction as string] ?? "cross-functional"} workflows. Be concise, structured, and action-oriented.`;

          if (rejection_reason) {
            baseSystemPrompt = `CORRECTION REQUIRED: "${rejection_reason}". Revise accordingly.\n\n${baseSystemPrompt}`;
          }
          if (brandVoice) {
            baseSystemPrompt = `${UK_BRAND_VOICE_INSTRUCTION}\n\n${baseSystemPrompt}`;
          }

          const promptTemplate = step.config?.promptTemplate as string | undefined;
          runtimeContext.upstream_output = lastAiOutput || "[No upstream output available]";
          let userPrompt = "";
          if (promptTemplate?.trim()) {
            userPrompt = resolveVariables(promptTemplate, runtimeContext);
          } else if (step.type === "ai_generate") {
            userPrompt = `Generate content for the STAR "${star.name}".\nStep: ${step.label}\nContext: ${JSON.stringify(context, null, 2)}\nProduce structured, actionable output in markdown format.`;
          } else if (step.type === "summarize") {
            userPrompt = `Summarize the following context for "${star.name}": ${JSON.stringify(context, null, 2)}\nProvide a concise executive summary.`;
          } else if (step.type === "update_battlecards") {
            userPrompt = `Based on the following competitive context, generate updated battlecard content for "${star.name}": ${JSON.stringify(context, null, 2)}\nInclude: key differentiators, competitive positioning, objection handling, win strategies.`;
          }

          const configuredModel = (step.config?.model as string | undefined) ?? "gpt-5-mini";
          const model = MODEL_MAP[configuredModel] ?? "google/gemini-3-flash-preview";

          try {
            const content = await callAI({
              model,
              messages: [
                { role: "system", content: baseSystemPrompt },
                { role: "user", content: userPrompt },
              ],
              temperature: (step.config?.temperature as number | undefined) ?? 0.7,
              nodeId: legacyNodeId,
              executionId,
              supabase,
              lovableApiKey,
              orgId,
              userId: user_id,
              starId: star.id,
            });
            const out = { status: "completed", content, label: step.label, model };
            outputs[stepKey] = out;
            lastAiOutput = content;
            runtimeContext.upstream_output = content;
            await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "completed", out, step.config);
          } catch (aiErr) {
            const errMsg = aiErr instanceof Error ? aiErr.message : String(aiErr);
            outputs[stepKey] = { status: "error", error: errMsg };
            await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "failed", null, step.config, errMsg);
            if (errMsg.startsWith("BUDGET_EXCEEDED")) break;
          }

        } else if (step.type === "deliver") {
          const channel = step.config?.channel as string | undefined;
          const isVee = channel === "vee";
          if (isVee && step.config?.registerToLibrary !== false) {
            const contentToDeliver = lastAiOutput || ((runtimeContext.aggregated_context as string) ?? "");
            const veeDestinations = (step.config?.veeDestinations as string[] | undefined) ?? [];
            try {
              await supabase.from("content_library").insert({
                organization_id: orgId,
                product_id: productId ?? null,
                title: `${star.name} — ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`,
                content: contentToDeliver,
                source: "star_workflow",
                star_id: star.id,
                execution_id: executionId,
                sections: veeDestinations,
                created_at: new Date().toISOString(),
              });
              const out = { status: "completed", label: step.label, channel: "vee", registered_to_library: true, sections: veeDestinations };
              outputs[stepKey] = out;
              await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "completed", out, step.config);
            } catch {
              const out = { status: "pending_delivery", label: step.label, channel: "vee" };
              outputs[stepKey] = out;
              await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "completed", out, step.config);
            }
          } else {
            const out = { status: "pending_delivery", label: step.label, channels: star.delivery_channels ?? [] };
            outputs[stepKey] = out;
            await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "completed", out, step.config);
          }

        } else if (step.type === "gamma_deliver") {
          const priorContent = Object.values(outputs)
            .filter((o): o is Record<string, unknown> => !!o && typeof o === "object" && "content" in o)
            .map((o) => o.content as string)
            .join("\n\n");

          const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
          const boardMarkdown = `# ${star.name}: Executive Alignment Summary\n\n## Strategic Context | ${today}\n${priorContent || "_No prior AI output_"}\n\n# Key Insights\n_Derived from analysis above._\n\n# Cross-Functional Impact\n\n# Recommended GTM Pivots\n\n## Executive Action Plan`;

          try {
            const gammaRes = await fetch(`${supabaseUrl}/functions/v1/gamma-service`, {
              method: "POST",
              headers: { Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" },
              body: JSON.stringify({
                product_id: productId,
                star_id: star.id,
                organization_id: orgId,
                title: `${star.name}: Executive Alignment Summary`,
                source_content: boardMarkdown,
                template_id: step.config?.template_id ?? null,
                notify_user_id: step.config?.notify_user_id ?? null,
              }),
            });
            const gammaData = await gammaRes.json();
            const out = {
              status: gammaRes.ok ? "completed" : "error",
              label: step.label,
              gamma_id: gammaData.gamma_id ?? null,
              gamma_url: gammaData.gamma_url ?? null,
              thumbnail_url: gammaData.thumbnail_url ?? null,
              asset_id: gammaData.asset_id ?? null,
              error: gammaRes.ok ? undefined : gammaData.error,
            };
            outputs[stepKey] = out;
            await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, gammaRes.ok ? "completed" : "failed", out, step.config);
          } catch (gammaErr) {
            const out = { status: "error", label: step.label, error: String(gammaErr) };
            outputs[stepKey] = out;
            await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "failed", null, step.config, String(gammaErr));
          }
        } else {
          const out = { status: "skipped", label: step.label, reason: "No handler or missing API key" };
          outputs[stepKey] = out;
          await persistNodeExecution(supabase, executionId, legacyNodeId, step.type, "completed", out, step.config);
        }
      }
    }

    // ── 5. Determine final status ──────────────────────────────────────────
    let finalStatus = "completed";
    if (suspendedForAsync) {
      // Already set above; don't overwrite
      return new Response(
        JSON.stringify({ execution_id: executionId, status: "awaiting_async", outputs }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if ((star.autonomy_level as string) === "approve" && !resume_from_node) {
      finalStatus = "awaiting_approval";
    }
    // If any node errored, the execution is failed — not completed.
    // Accept both "error" (generic catch block at nodeErr) and "failed"
    // (the explicit try/catch blocks inside Slack/Teams and Twilio delivery
    // paths which write { status: "failed", ... } into outputs). Without
    // the "failed" branch, a WhatsApp/SMS delivery failure at the final
    // step would leak through as a "completed" execution with a green dot
    // in the XFlow timeline even though the flow clearly failed.
    // Skip nodes the engine gated out (non-taken branches) — their
    // misconfiguration is irrelevant when they never ran.
    //
    // We read `node_executions.status` directly from the DB rather than
    // trusting the in-memory `outputs` map. After a step-level retry of a
    // previously-failed node — especially an async one (HeyGen, etc.) that
    // suspends and resumes — the in-memory map can still carry the run-1
    // "failed" entry even though the DB has been updated to "completed".
    // The DB column is the only source of truth; using it here is what
    // makes a successful retry reliably flip the flow back to completed.
    const { data: nodeStatusRows } = await supabase
      .from("node_executions")
      .select("node_id, status")
      .eq("execution_id", executionId);
    const anyNodeFailed = (nodeStatusRows ?? []).some((r) => {
      if (r.status === "skipped") return false;
      if (skippedNodes.has(r.node_id as string)) return false;
      return r.status === "failed" || r.status === "error";
    });
    if (anyNodeFailed) finalStatus = "failed";

    // ── 6. Update execution record ─────────────────────────────────────────
    await supabase
      .from("star_executions")
      .update({
        status: finalStatus,
        outputs,
        completed_at: new Date().toISOString(), // always set on terminal states
      })
      .eq("id", executionId);

    console.log(
      `[star-executor] invocation=${__invocationId} exec=${executionId} status=${finalStatus} ` +
      `node_executions_written=${__persistAttempts - __persistFailures}/${__persistAttempts}` +
      (__persistFailures > 0 ? ` ⚠ FAILURES=${__persistFailures}` : ''),
    );
    return new Response(
      JSON.stringify({ execution_id: executionId, status: finalStatus, outputs }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );

  } catch (err) {
    console.error(`[star-executor] invocation=${__invocationId} CRASH:`, err);
    console.error(
      `[star-executor] invocation=${__invocationId} crash counters: ` +
      `node_executions_written=${__persistAttempts - __persistFailures}/${__persistAttempts}`,
    );
    // Crash-proof: if we have an executionId, mark it failed in the DB so it
    // doesn't stay stuck on "running" forever and surfaces in the XFlow page.
    if (executionId) {
      const { error: crashUpdateErr } = await outerSupabase
        .from("star_executions")
        .update({ status: "failed", completed_at: new Date().toISOString() })
        .eq("id", executionId);
      if (crashUpdateErr) console.error("Failed to update execution status on crash:", crashUpdateErr);
    }
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
