// ── Cinematic timeline script ──────────────────────────────────────────────────
// Maps node types to short "thought captions" rendered beside each node when a
// run is being replayed. Used by XFlowTimeline's cinematic mode so the demo
// audience reads the agent's intent at every step rather than parsing raw
// labels. Keep captions to 5–6 words — they sit on the right gutter.

export const NODE_THOUGHT_CAPTIONS: Record<string, string> = {
  triggerNode: 'Workflow triggered',
  dataSourceNode: 'Pulling source data…',
  intelligenceNode: 'Reasoning over context…',
  thinkNode: 'Determining next steps…',
  assetNode: 'Compiling asset…',
  gatekeeperNode: 'Awaiting human review',
  deliveryNode: 'Routing to channel…',
  conditionsNode: 'Evaluating condition…',
  routerNode: 'Routing branches…',
  aggregatorNode: 'Combining streams…',
  loopNode: 'Iterating sequence…',
  delayNode: 'Pausing briefly…',
  dataFormatterNode: 'Formatting payload…',
  systemUpdateNode: 'Updating system…',
  endNode: 'Run complete',
};

/** Stagger between nodes during cinematic replay (seconds). */
export const TIMELINE_STAGGER = 0.4;

/** Total cinematic duration estimate for a typical 5–7 node run.
 *  Used to compute "completion sweep" delay. */
export function estimateCinematicDuration(nodeCount: number): number {
  return Math.max(1.2, nodeCount * TIMELINE_STAGGER + 0.6);
}
