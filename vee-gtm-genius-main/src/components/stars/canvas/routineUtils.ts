/**
 * Routine grouping utilities.
 *
 * Handles the algorithmic work of grouping selected nodes into a routine node:
 * - Identifying internal vs boundary edges
 * - Inferring input/output ports from boundary edges
 * - Computing the collapsed routine node position
 */

import type { Node, Edge } from '@xyflow/react';

// ── Types ───────────────────────────────────────────────────────────────────

export interface RoutinePort {
  id: string;
  /** Handle ID on the boundary node that this port replaces */
  originalHandleId: string | null;
  /** ID of the internal node this port connects to (for accurate ungroup) */
  originalNodeId?: string;
  /** The node type of the source/target for type compatibility */
  sourceNodeType: string;
  label: string;
}

export interface RoutineData {
  label: string;
  /** Internal nodes stored inside the routine */
  routineNodes: Node[];
  /** Internal edges stored inside the routine */
  routineEdges: Edge[];
  /** Inferred input ports (from incoming boundary edges) */
  inputPorts: RoutinePort[];
  /** Inferred output ports (from outgoing boundary edges) */
  outputPorts: RoutinePort[];
  /** Total count of internal nodes (for badge display) */
  nodeCount: number;
  /** Library metadata — set when published */
  routineLibraryId?: string;
  pinnedVersion?: number;
  /** Index signature to satisfy React Flow's Node data constraint */
  [key: string]: unknown;
}

export interface GroupResult {
  /** The new routine node to insert */
  routineNode: Node;
  /** Edges that connected into/out of the group, rewired to the routine node */
  rewiredEdges: Edge[];
  /** IDs of nodes to remove from the canvas */
  removedNodeIds: string[];
  /** IDs of edges to remove from the canvas (internal + old boundary) */
  removedEdgeIds: string[];
}

// ── Grouping algorithm ──────────────────────────────────────────────────────

export function groupIntoRoutine(
  selectedNodeIds: Set<string>,
  allNodes: Node[],
  allEdges: Edge[],
  routineName = 'Untitled Routine',
): GroupResult {
  const selectedNodes = allNodes.filter(n => selectedNodeIds.has(n.id));
  if (selectedNodes.length < 2) {
    throw new Error('At least 2 nodes are required to create a routine');
  }

  // Classify edges
  const internalEdges: Edge[] = [];
  const incomingBoundaryEdges: Edge[] = [];
  const outgoingBoundaryEdges: Edge[] = [];

  for (const edge of allEdges) {
    const sourceInside = selectedNodeIds.has(edge.source);
    const targetInside = selectedNodeIds.has(edge.target);

    if (sourceInside && targetInside) {
      internalEdges.push(edge);
    } else if (!sourceInside && targetInside) {
      incomingBoundaryEdges.push(edge);
    } else if (sourceInside && !targetInside) {
      outgoingBoundaryEdges.push(edge);
    }
    // Edges between external nodes are untouched
  }

  // Infer input ports from incoming boundary edges
  const inputPorts: RoutinePort[] = incomingBoundaryEdges.map((edge, i) => {
    const targetNode = allNodes.find(n => n.id === edge.target);
    return {
      id: `input-${i}`,
      originalHandleId: edge.targetHandle ?? null,
      originalNodeId: edge.target,
      sourceNodeType: targetNode?.type ?? 'unknown',
      label: `In ${i + 1}`,
    };
  });

  // Infer output ports from outgoing boundary edges
  const outputPorts: RoutinePort[] = outgoingBoundaryEdges.map((edge, i) => {
    const sourceNode = allNodes.find(n => n.id === edge.source);
    return {
      id: `output-${i}`,
      originalHandleId: edge.sourceHandle ?? null,
      originalNodeId: edge.source,
      sourceNodeType: sourceNode?.type ?? 'unknown',
      label: `Out ${i + 1}`,
    };
  });

  // Compute centroid position for the routine node
  const centroid = {
    x: selectedNodes.reduce((sum, n) => sum + n.position.x, 0) / selectedNodes.length,
    y: selectedNodes.reduce((sum, n) => sum + n.position.y, 0) / selectedNodes.length,
  };

  // Normalise internal node positions relative to centroid
  // (so when stepping into the routine, nodes are centered)
  const normalizedNodes: Node[] = selectedNodes.map(n => ({
    ...n,
    position: {
      x: n.position.x - centroid.x + 400,
      y: n.position.y - centroid.y + 300,
    },
    selected: false,
  }));

  const routineId = `routineNode-${Date.now()}`;

  const routineData: RoutineData = {
    label: routineName,
    routineNodes: normalizedNodes,
    routineEdges: internalEdges,
    inputPorts,
    outputPorts,
    nodeCount: selectedNodes.length,
  };

  const routineNode: Node = {
    id: routineId,
    type: 'routineNode',
    position: centroid,
    data: routineData,
  };

  // Rewire boundary edges to point to/from the routine node
  const rewiredEdges: Edge[] = [
    ...incomingBoundaryEdges.map((edge, i) => ({
      ...edge,
      id: `${edge.id}-rewired`,
      target: routineId,
      targetHandle: inputPorts[i].id,
    })),
    ...outgoingBoundaryEdges.map((edge, i) => ({
      ...edge,
      id: `${edge.id}-rewired`,
      source: routineId,
      sourceHandle: outputPorts[i].id,
    })),
  ];

  const removedNodeIds = Array.from(selectedNodeIds);
  const removedEdgeIds = [
    ...internalEdges.map(e => e.id),
    ...incomingBoundaryEdges.map(e => e.id),
    ...outgoingBoundaryEdges.map(e => e.id),
  ];

  return { routineNode, rewiredEdges, removedNodeIds, removedEdgeIds };
}

/**
 * Ungroup a routine node — restore its internal nodes/edges to the canvas.
 */
export function ungroupRoutine(
  routineNode: Node,
  allEdges: Edge[],
): { restoredNodes: Node[]; restoredEdges: Edge[]; removedEdgeIds: string[] } {
  const data = routineNode.data as RoutineData;
  const routinePos = routineNode.position;

  // Restore internal nodes at their absolute positions
  const restoredNodes: Node[] = data.routineNodes.map(n => ({
    ...n,
    position: {
      x: n.position.x + routinePos.x - 400,
      y: n.position.y + routinePos.y - 300,
    },
  }));

  // Restore internal edges
  const restoredEdges: Edge[] = [...data.routineEdges];

  // Find edges connected to the routine node and try to rewire them back
  const edgesConnectedToRoutine = allEdges.filter(
    e => e.source === routineNode.id || e.target === routineNode.id
  );

  // Rewire incoming edges back to original internal targets.
  // Prefer port.originalNodeId (recorded at group time); fall back to first/last
  // for legacy routines grouped before originalNodeId was added.
  for (const edge of edgesConnectedToRoutine) {
    if (edge.target === routineNode.id) {
      const port = data.inputPorts.find(p => p.id === edge.targetHandle);
      const fallbackId = data.routineNodes[0]?.id;
      const targetId = port?.originalNodeId ?? fallbackId;
      if (!port?.originalNodeId && fallbackId) {
        console.warn('[ungroupRoutine] legacy routine missing originalNodeId on input port; falling back to first internal node');
      }
      if (targetId) {
        restoredEdges.push({
          ...edge,
          id: `${edge.id}-ungrouped`,
          target: targetId,
          targetHandle: port?.originalHandleId ?? null,
        });
      }
    } else if (edge.source === routineNode.id) {
      const port = data.outputPorts.find(p => p.id === edge.sourceHandle);
      const fallbackId = data.routineNodes[data.routineNodes.length - 1]?.id;
      const sourceId = port?.originalNodeId ?? fallbackId;
      if (!port?.originalNodeId && fallbackId) {
        console.warn('[ungroupRoutine] legacy routine missing originalNodeId on output port; falling back to last internal node');
      }
      if (sourceId) {
        restoredEdges.push({
          ...edge,
          id: `${edge.id}-ungrouped`,
          source: sourceId,
          sourceHandle: port?.originalHandleId ?? null,
        });
      }
    }
  }

  return {
    restoredNodes,
    restoredEdges,
    removedEdgeIds: edgesConnectedToRoutine.map(e => e.id),
  };
}
