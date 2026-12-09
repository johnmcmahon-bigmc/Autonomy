// Credit estimator — pure helpers for showing per-node and per-agent
// credit costs in the UI. Driven by the credit_rules table (PRD §28),
// loaded once via React Query in useCreditRules and passed to these
// pure functions for memoisable estimates.
//
// The numbers here MUST stay in sync with both the credit_rules seed
// (supabase/migrations/20260515000007_credit_rules_and_consume.sql, plus the
// 20260517000002 pricing-v2 update) and the runtime aiTierForModel /
// creditsForTier helpers in star-executor.

import type { ActionChainStep, StarDefinition } from '@/types/stars';

export type EstimateMode = 'fixed' | 'estimate' | 'range' | 'free';

export interface CreditBreakdown {
  connective: number;
  reasoning: number;
  premium_data: number;
  premium_delivery: number;
  generative_assets: number;
}

export interface NodeCostEstimate {
  credits: number;
  mode: EstimateMode;
  /** When mode is 'range', [min, max] credits (e.g. variable batch size). */
  range?: [number, number];
  /** Display unit, e.g. "per record", "per minute". Surfaced after the number. */
  per?: 'record' | 'message' | '30s' | 'minute' | 'deck';
  /** Bucket for breakdown rollup. */
  category: keyof CreditBreakdown;
  /** Provider tag for display. */
  provider?: string;
}

export interface AgentRunEstimate {
  credits: number;
  mode: EstimateMode;
  range?: [number, number];
  breakdown: CreditBreakdown;
  /** Per-node estimates, in execution order. */
  nodes: Array<{ nodeId: string; nodeType: string; label?: string; estimate: NodeCostEstimate }>;
  /** Free node count (PRD §25 free-value visibility). */
  freeNodeCount: number;
  /** Paid node count (anything > 0 credits or non-free mode). */
  paidNodeCount: number;
}

// ── Tier mapping (mirrored from star-executor) ──────────────────────────────
const AI_TIER_FAST_PATTERN = /(gpt-5-nano|haiku|flash|nano|2-0-flash|gemini-3-flash)/i;
const AI_TIER_BALANCED_PATTERN = /(gpt-5-mini|sonnet|gemini-2\.5-pro|gpt-4\.1$|gpt-4o-mini|2-0-pro|2-0$|mini)/i;

export function aiTierFromModel(model?: string | null): 'fast' | 'balanced' | 'smart' {
  if (!model) return 'balanced';
  const m = model.toLowerCase();
  if (AI_TIER_FAST_PATTERN.test(m)) return 'fast';
  if (AI_TIER_BALANCED_PATTERN.test(m)) return 'balanced';
  return 'smart';
}

export function creditsForAiTier(tier: 'fast' | 'balanced' | 'smart'): number {
  return tier === 'fast' ? 2 : tier === 'balanced' ? 10 : 40;
}

// ── Per-node cost ───────────────────────────────────────────────────────────
type NodeLike =
  | { id?: string; type?: string; data?: Record<string, unknown> }
  | Record<string, unknown>;

function readNodeType(node: NodeLike): string {
  return (node as { type?: string }).type
    ?? (node as { node_type?: string }).node_type
    ?? '';
}

function readNodeData(node: NodeLike): Record<string, unknown> {
  const d = (node as { data?: unknown }).data;
  return (d && typeof d === 'object') ? (d as Record<string, unknown>) : {};
}

// Premium data providers — billed per record whether they're the read
// (dataSourceNode.source) or the write (systemUpdateNode.channel). Lowercase
// keys, matched against the normalised source/channel string.
const PREMIUM_DATA_PROVIDERS = new Set(['apollo', 'clay', 'zoominfo']);

export function estimateNodeCost(node: NodeLike): NodeCostEstimate {
  const type = readNodeType(node);
  const data = readNodeData(node);

  switch (type) {
    case 'thinkNode':
    case 'intelligenceNode': {
      const tier = (data.tier as 'fast' | 'balanced' | 'smart' | undefined)
        ?? aiTierFromModel(data.model as string | undefined);
      return {
        credits: creditsForAiTier(tier),
        mode: 'fixed',
        category: 'reasoning',
        provider: data.provider as string | undefined,
      };
    }

    // Reporter — makes its own AI call inside the reporter-synthesise edge
    // function (defaults to Sonnet/Balanced). The user can override the model
    // via data.model; tier resolves the same way as thinkNode.
    case 'reporter':
    case 'reporterNode': {
      const tier = (data.tier as 'fast' | 'balanced' | 'smart' | undefined)
        ?? aiTierFromModel(data.model as string | undefined);
      return {
        credits: creditsForAiTier(tier),
        mode: 'fixed',
        category: 'reasoning',
        provider: 'reporter',
      };
    }

    case 'assetNode': {
      const provider = ((data.provider as string | undefined) ?? (data.tool as string | undefined))?.toLowerCase();
      if (provider === 'elevenlabs') {
        const seconds = (data.duration_seconds as number | undefined) ?? 30;
        const units = Math.max(1, Math.ceil(seconds / 30));
        return {
          credits: 75 * units,
          mode: units > 1 ? 'estimate' : 'fixed',
          per: '30s',
          category: 'generative_assets',
          provider: 'elevenlabs',
        };
      }
      if (provider === 'gamma') {
        return { credits: 150, mode: 'fixed', per: 'deck', category: 'generative_assets', provider: 'gamma' };
      }
      if (provider === 'powerpoint' || provider === 'pptx') {
        return { credits: 100, mode: 'fixed', per: 'deck', category: 'generative_assets', provider: 'powerpoint' };
      }
      // heygen / synthesia / default video
      const seconds = (data.duration_seconds as number | undefined) ?? 60;
      const minutes = Math.max(1, Math.ceil(seconds / 60));
      return {
        credits: 200 * minutes,
        mode: minutes > 1 ? 'estimate' : 'fixed',
        per: 'minute',
        category: 'generative_assets',
        provider: provider ?? 'heygen',
      };
    }

    // Data read — billed only when the source is a premium provider.
    case 'dataSourceNode': {
      const source = ((data.source as string | undefined) ?? '').toLowerCase();
      if (PREMIUM_DATA_PROVIDERS.has(source)) {
        const records = (data.expected_records as number | undefined) ?? 1;
        return {
          credits: 50 * records,
          mode: records > 1 ? 'estimate' : 'fixed',
          per: 'record',
          category: 'premium_data',
          provider: source,
        };
      }
      return { credits: 0, mode: 'free', category: 'connective', provider: source || undefined };
    }

    // Data write — billed only when the target is a premium provider.
    case 'systemUpdateNode': {
      const channel = ((data.channel as string | undefined) ?? '').toLowerCase();
      if (PREMIUM_DATA_PROVIDERS.has(channel)) {
        const records = (data.expected_records as number | undefined) ?? 1;
        return {
          credits: 50 * records,
          mode: records > 1 ? 'estimate' : 'fixed',
          per: 'record',
          category: 'premium_data',
          provider: channel,
        };
      }
      return { credits: 0, mode: 'free', category: 'connective', provider: channel || undefined };
    }

    // Legacy explicit provider nodes (kept for backwards compatibility — the
    // current canvas builds dataSourceNode/systemUpdateNode instead).
    case 'apolloNode':
    case 'clayNode':
    case 'zoomInfoNode': {
      const provider = type.replace('Node', '').toLowerCase();
      const records = (data.expected_records as number | undefined) ?? 1;
      return {
        credits: 50 * records,
        mode: records > 1 ? 'estimate' : 'fixed',
        per: 'record',
        category: 'premium_data',
        provider,
      };
    }

    case 'twilioNode':
    case 'deliveryNode': {
      const channel = ((data.channel as string | undefined) ?? '').toLowerCase();
      const messages = (data.expected_messages as number | undefined) ?? 1;
      if (channel === 'whatsapp') {
        return { credits: 25 * messages, mode: messages > 1 ? 'estimate' : 'fixed', per: 'message', category: 'premium_delivery', provider: 'twilio' };
      }
      if (channel === 'sms') {
        return { credits: 30 * messages, mode: messages > 1 ? 'estimate' : 'fixed', per: 'message', category: 'premium_delivery', provider: 'twilio' };
      }
      if (channel === 'email') {
        return { credits: 5 * messages, mode: messages > 1 ? 'estimate' : 'fixed', per: 'message', category: 'premium_delivery', provider: 'email' };
      }
      // slack, teams, linkedin, etc. — free
      return { credits: 0, mode: 'free', category: 'connective', provider: channel || undefined };
    }

    // Free connective tissue — explicit allowlist for clarity.
    case 'triggerNode':
    case 'aggregatorNode':
    case 'formatter':
    case 'formatterNode':
    case 'dataFormatterNode':
    case 'router':
    case 'routerNode':
    case 'conditionsNode':
    case 'gatekeeperNode':
    case 'loopNode':
    case 'delayNode':
    case 'endNode':
    case 'hubspot':
    case 'hubspotNode':
    case 'salesforce':
    case 'salesforceNode':
    case 'jira':
    case 'jiraNode':
    case 'linear':
    case 'linearNode':
    case 'notion':
    case 'notionNode':
    case 'productboard':
    case 'productboardNode':
    case 'pipedrive':
    case 'pipedriveNode':
    case 'slack':
    case 'slackNode':
    case 'teams':
    case 'teamsNode':
    case 'gitHub':
    case 'githubNode':
      return { credits: 0, mode: 'free', category: 'connective' };

    default:
      // Unknown node types default to free with 'estimate' mode so the UI can
      // hint that the figure is approximate.
      return { credits: 0, mode: 'free', category: 'connective' };
  }
}

// ── ActionChainStep cost (legacy step-based agents) ────────────────────────
function estimateActionChainStep(step: ActionChainStep): NodeCostEstimate {
  switch (step.type) {
    case 'ai_generate':
    case 'summarize': {
      const model = (step.config?.model as string | undefined);
      const tier = aiTierFromModel(model);
      return { credits: creditsForAiTier(tier), mode: 'fixed', category: 'reasoning' };
    }
    case 'gamma_deliver':
      return { credits: 150, mode: 'fixed', per: 'deck', category: 'generative_assets', provider: 'gamma' };
    case 'update_battlecards': {
      // Implicit AI call inside, default balanced.
      return { credits: 10, mode: 'estimate', category: 'reasoning' };
    }
    case 'deliver':
    case 'router':
    case 'aggregator':
    case 'routine':
    default:
      return { credits: 0, mode: 'free', category: 'connective' };
  }
}

// ── Agent-level rollup ─────────────────────────────────────────────────────
export function estimateAgentRunCredits(star: StarDefinition): AgentRunEstimate {
  const nodes: AgentRunEstimate['nodes'] = [];
  const breakdown: CreditBreakdown = {
    connective: 0,
    reasoning: 0,
    premium_data: 0,
    premium_delivery: 0,
    generative_assets: 0,
  };

  // Prefer canvas_data when present — it's the authoritative graph for new agents.
  const canvasNodes = (star.canvas_data?.nodes as NodeLike[] | undefined) ?? null;
  if (canvasNodes && canvasNodes.length > 0) {
    for (const n of canvasNodes) {
      const nodeId = ((n as { id?: string }).id) ?? '';
      const nodeType = readNodeType(n);
      const data = readNodeData(n);
      const label = (data.label as string | undefined) ?? undefined;
      const estimate = estimateNodeCost(n);
      breakdown[estimate.category] += estimate.credits;
      nodes.push({ nodeId, nodeType, label, estimate });
    }
  } else {
    // Fallback to action_chain for agents without a canvas graph.
    for (let i = 0; i < star.action_chain.length; i++) {
      const step = star.action_chain[i];
      const estimate = estimateActionChainStep(step);
      breakdown[estimate.category] += estimate.credits;
      nodes.push({ nodeId: `step-${i}`, nodeType: step.type, label: step.label, estimate });
    }
  }

  const total = breakdown.connective + breakdown.reasoning + breakdown.premium_data + breakdown.premium_delivery + breakdown.generative_assets;
  const hasEstimate = nodes.some((n) => n.estimate.mode === 'estimate');
  const freeNodeCount = nodes.filter((n) => n.estimate.mode === 'free' || n.estimate.credits === 0).length;
  const paidNodeCount = nodes.length - freeNodeCount;

  return {
    credits: total,
    mode: total === 0 ? 'free' : hasEstimate ? 'estimate' : 'fixed',
    breakdown,
    nodes,
    freeNodeCount,
    paidNodeCount,
  };
}

// ── Display helpers ────────────────────────────────────────────────────────
export function formatNodeCostLabel(estimate: NodeCostEstimate): string {
  if (estimate.mode === 'free' || estimate.credits === 0) return '0 credits';
  const base = `${estimate.credits} credits`;
  if (estimate.per) return `${base} / ${estimate.per}`;
  if (estimate.mode === 'estimate') return `~${base}`;
  if (estimate.mode === 'range' && estimate.range) return `Estimated ${estimate.range[0]}–${estimate.range[1]} credits`;
  return base;
}

export function formatAgentEstimateLabel(estimate: AgentRunEstimate): string {
  if (estimate.mode === 'free' || estimate.credits === 0) return '0 credits';
  if (estimate.mode === 'fixed') return `${estimate.credits} credits`;
  if (estimate.mode === 'range' && estimate.range) return `Estimated ${estimate.range[0]}–${estimate.range[1]} credits`;
  return `~${estimate.credits} credits`;
}
