/**
 * Semantic Auto-Wiring utilities.
 *
 * When a node is dropped onto the canvas, this module suggests edge connections
 * based on proximity and port-type compatibility. Unambiguous matches are
 * auto-connected; ambiguous ones can be surfaced to the user for selection.
 */

import type { Node, Edge } from '@xyflow/react';
import { MarkerType } from '@xyflow/react';

// ── Port compatibility ─────────────────────────────────────────────────────

/**
 * Node types grouped by their primary output port "flavour".
 *
 * Each flavour can feed into the flavours listed in `compatibleInputs`.
 * This drives the compatibility matrix: a source node's output flavour
 * must be listed in the target node's accepted input flavours.
 */
const OUTPUT_FLAVOUR: Record<string, string> = {
  triggerNode:        'trigger',
  dataSourceNode:     'data',
  intelligenceNode:   'ai',
  thinkNode:          'ai',
  assetNode:          'asset',
  routerNode:         'logic',
  conditionsNode:     'logic',
  loopNode:           'logic',
  aggregatorNode:     'data',
  dataFormatterNode:  'data',
  gatekeeperNode:     'control',
  delayNode:          'control',
  systemUpdateNode:   'side_effect',
  deliveryNode:       'side_effect',
  endNode:            'terminal',
  routineNode:        'data', // routines are polymorphic, default to data
};

/**
 * What input flavours each node type can accept.
 */
const ACCEPTED_INPUTS: Record<string, string[]> = {
  triggerNode:        [],                                          // triggers don't accept inputs
  dataSourceNode:     ['trigger'],                                 // data sources receive trigger signals
  intelligenceNode:   ['data', 'trigger', 'ai', 'control'],
  thinkNode:          ['data', 'trigger', 'ai', 'control'],
  assetNode:          ['ai', 'data'],
  routerNode:         ['data', 'ai', 'trigger', 'control'],
  conditionsNode:     ['data', 'ai', 'trigger', 'control'],
  loopNode:           ['data', 'ai', 'trigger', 'control'],
  aggregatorNode:     ['data', 'ai', 'asset'],
  dataFormatterNode:  ['data', 'ai'],
  gatekeeperNode:     ['data', 'ai', 'asset', 'logic'],
  delayNode:          ['data', 'ai', 'trigger', 'control', 'logic'],
  systemUpdateNode:   ['data', 'ai', 'control', 'logic'],
  deliveryNode:       ['data', 'ai', 'asset', 'control', 'logic'],
  endNode:            ['data', 'ai', 'side_effect', 'control', 'logic', 'asset'],
  routineNode:        ['data', 'ai', 'trigger', 'control', 'logic', 'asset'],
};

function areTypesCompatible(sourceType: string, targetType: string): boolean {
  const flavour = OUTPUT_FLAVOUR[sourceType];
  if (!flavour) return false;
  const accepted = ACCEPTED_INPUTS[targetType];
  if (!accepted) return false;
  return accepted.includes(flavour);
}

// ── Proximity detection ────────────────────────────────────────────────────

const PROXIMITY_RADIUS = 300; // px in flow coordinates

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

// ── Suggested connection ───────────────────────────────────────────────────

export interface SuggestedConnection {
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

/**
 * Given a newly dropped node, find nearby nodes that can connect to it,
 * and return suggested edges (both as sources and targets).
 *
 * @param droppedNode   The node that was just added
 * @param existingNodes All existing canvas nodes (excluding the dropped one)
 * @param existingEdges All existing canvas edges
 * @returns Array of suggested connections
 */
export function suggestConnections(
  droppedNode: Node,
  existingNodes: Node[],
  existingEdges: Edge[],
): SuggestedConnection[] {
  const suggestions: SuggestedConnection[] = [];

  // Build a set of existing connections for deduplication
  const existingSet = new Set(
    existingEdges.map(e => `${e.source}→${e.target}`)
  );

  // Find nodes within proximity radius
  const nearbyNodes = existingNodes
    .filter(n => n.id !== droppedNode.id)
    .map(n => ({ node: n, dist: distance(n.position, droppedNode.position) }))
    .filter(({ dist }) => dist <= PROXIMITY_RADIUS)
    .sort((a, b) => a.dist - b.dist);

  for (const { node: nearby } of nearbyNodes) {
    const nearbyType = nearby.type ?? '';
    const droppedType = droppedNode.type ?? '';

    // Check if nearby can be a source → dropped is target
    if (
      areTypesCompatible(nearbyType, droppedType) &&
      !existingSet.has(`${nearby.id}→${droppedNode.id}`)
    ) {
      suggestions.push({
        source: nearby.id,
        target: droppedNode.id,
      });
    }

    // Check if dropped can be a source → nearby is target
    if (
      areTypesCompatible(droppedType, nearbyType) &&
      !existingSet.has(`${droppedNode.id}→${nearby.id}`)
    ) {
      suggestions.push({
        source: droppedNode.id,
        target: nearby.id,
      });
    }
  }

  return suggestions;
}

/**
 * Convert a SuggestedConnection into a React Flow Edge.
 */
export function connectionToEdge(conn: SuggestedConnection): Edge {
  return {
    id: `auto-${conn.source}-${conn.target}-${Date.now()}`,
    source: conn.source,
    target: conn.target,
    sourceHandle: conn.sourceHandle,
    targetHandle: conn.targetHandle,
    animated: true,
    style: { strokeWidth: 2, stroke: 'hsl(var(--primary))' },
    markerEnd: { type: MarkerType.ArrowClosed, color: 'hsl(var(--primary))' },
  };
}

/**
 * Convenience function: suggest connections and auto-create edges for
 * unambiguous matches (exactly one source OR one target suggestion).
 *
 * Returns the edges that should be added to the canvas.
 */
export function autoWire(
  droppedNode: Node,
  existingNodes: Node[],
  existingEdges: Edge[],
): Edge[] {
  const suggestions = suggestConnections(droppedNode, existingNodes, existingEdges);

  if (suggestions.length === 0) return [];

  // Separate into "dropped is target" and "dropped is source" groups
  const asTarget = suggestions.filter(s => s.target === droppedNode.id);
  const asSource = suggestions.filter(s => s.source === droppedNode.id);

  const autoEdges: Edge[] = [];

  // If exactly one source candidate, auto-wire it
  if (asTarget.length === 1) {
    autoEdges.push(connectionToEdge(asTarget[0]));
  }

  // If exactly one target candidate, auto-wire it
  if (asSource.length === 1) {
    autoEdges.push(connectionToEdge(asSource[0]));
  }

  return autoEdges;
}
