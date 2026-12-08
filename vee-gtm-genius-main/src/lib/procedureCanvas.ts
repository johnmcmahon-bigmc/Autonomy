/**
 * Pure helpers for deriving a display-friendly step list from a real
 * Procedure's canvas_data (the exact shape `makeConversationCanvas()`
 * produces and `star-executor` reads — see
 * src/data/publicSectorTemplates.ts and supabase/functions/star-executor).
 *
 * Procedure Studio's business view previously rendered a simplified,
 * hand-written node-kind vocabulary (trigger/capture/policy/decision/
 * connector/notify/outcome) that doesn't exist in the real canvas. Rather
 * than force a lossy mapping onto that old vocabulary, this renders the
 * real conversation-lane node types directly, with a short human label per
 * type — which is more accurate, not less, than the mock ever was.
 */

export interface CanvasNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: Record<string, unknown>;
}

export interface CanvasEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  label?: string;
}

export interface CanvasData {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export const NODE_TYPE_LABEL: Record<string, string> = {
  triggerNode: 'Procedure entry',
  conversationTriggerNode: 'Conversation trigger',
  intentRouterNode: 'Intent routing',
  captureClarifyNode: 'Capture & clarify',
  procedureInvocationNode: 'Start another procedure',
  conversationEscalationNode: 'Escalation to a human',
  gatekeeperNode: 'Human review',
  dataSourceNode: 'Data source read',
  thinkNode: 'Structured reasoning',
  policyGateNode: 'Policy check',
  systemUpdateNode: 'System update',
  conversationHandbackNode: 'Handback to the resident',
  deliveryNode: 'Delivery',
  endNode: 'End of procedure',
};

export interface ProcedureStep {
  id: string;
  type: string;
  label: string;
  detail: string;
}

/** Left-to-right, top-to-bottom reading order — a display convenience, not a graph traversal. */
export function procedureSteps(canvasData: CanvasData | null | undefined): ProcedureStep[] {
  if (!canvasData?.nodes?.length) return [];
  return [...canvasData.nodes]
    .sort((a, b) => (a.position?.x ?? 0) - (b.position?.x ?? 0) || (a.position?.y ?? 0) - (b.position?.y ?? 0))
    .map((n) => ({
      id: n.id,
      type: n.type,
      label: typeof n.data?.label === 'string' ? (n.data.label as string) : n.id,
      detail: NODE_TYPE_LABEL[n.type] ?? n.type,
    }));
}
