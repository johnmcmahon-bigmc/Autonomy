import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface XFlowNode {
  nodeId: string;
  nodeType: string;
  label: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cached' | 'awaiting_async' | 'skipped';
  inputSnapshot: Record<string, unknown> | null;
  outputSnapshot: Record<string, unknown> | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  branch: string | null;
  branchLabel: string | null;
  conditionSource: string | null;
  parentNodeId: string | null;
}

interface RawNodeExecution {
  node_id: string;
  node_type: string;
  status: XFlowNode['status'];
  input_snapshot: Record<string, unknown> | null;
  output_snapshot: Record<string, unknown> | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  parent_node_id: string | null;
}

interface CanvasNode {
  id: string;
  type: string;
  data?: {
    label?: string;
    branches?: Array<{ handleLabel: string }>;
    routineNodes?: CanvasNode[];
    routineEdges?: CanvasEdge[];
  };
}

interface CanvasEdge {
  source: string;
  target: string;
  sourceHandle?: string;
}

interface XFlowPayload {
  executionId: string;
  executionStatus: string;
  canvasData: { nodes: CanvasNode[]; edges: CanvasEdge[] } | null;
  nodeExecutions: RawNodeExecution[];
}

export function useXFlow(executionId: string | null) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['flow-xflow', executionId],
    enabled: Boolean(executionId && user?.id),
    refetchInterval: 5_000,
    queryFn: async (): Promise<XFlowNode[]> => {
      if (!executionId || !user?.id) return [];

      const { data, error } = await supabase.rpc('get_xflow_execution_for_user' as any, {
        p_user_id: user.id,
        p_execution_id: executionId,
      });

      if (error) {
        throw new Error(`XFlow node progression could not be loaded: ${error.message}`);
      }
      if (!data || typeof data !== 'object') {
        throw new Error('XFlow node progression could not be loaded for this execution.');
      }

      const payload = data as unknown as XFlowPayload;
      const canvasData = payload.canvasData;
      const nodeExecs = Array.isArray(payload.nodeExecutions) ? payload.nodeExecutions : [];
      const execMap = new Map(nodeExecs.map((execution) => [execution.node_id, execution]));

      if (!canvasData?.nodes?.length) {
        return nodeExecs.map((execution): XFlowNode => ({
          nodeId: execution.node_id,
          nodeType: execution.node_type,
          label: execution.node_type,
          status: execution.status,
          inputSnapshot: execution.input_snapshot,
          outputSnapshot: execution.output_snapshot,
          errorMessage: execution.error_message,
          startedAt: execution.started_at,
          completedAt: execution.completed_at,
          branch: null,
          branchLabel: null,
          conditionSource: null,
          parentNodeId: execution.parent_node_id,
        }));
      }

      const expandedNodes: CanvasNode[] = [];
      const expandedEdges: CanvasEdge[] = [...canvasData.edges];
      const walk = (nodes: CanvasNode[]): void => {
        for (const node of nodes) {
          expandedNodes.push(node);
          if (node.type === 'routineNode') {
            if (node.data?.routineNodes?.length) walk(node.data.routineNodes);
            if (node.data?.routineEdges?.length) expandedEdges.push(...node.data.routineEdges);
          }
        }
      };
      walk(canvasData.nodes);

      const inDegree = new Map<string, number>();
      const dependants = new Map<string, string[]>();
      for (const node of expandedNodes) {
        inDegree.set(node.id, 0);
        dependants.set(node.id, []);
      }
      for (const edge of expandedEdges) {
        inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
        dependants.get(edge.source)?.push(edge.target);
      }

      const sorted: string[] = [];
      let ready = expandedNodes.map((node) => node.id).filter((id) => (inDegree.get(id) ?? 0) === 0);
      while (ready.length > 0) {
        sorted.push(...ready);
        const next: string[] = [];
        for (const id of ready) {
          for (const dependant of dependants.get(id) ?? []) {
            const remaining = (inDegree.get(dependant) ?? 1) - 1;
            inDegree.set(dependant, remaining);
            if (remaining === 0) next.push(dependant);
          }
        }
        ready = next;
      }

      // A malformed or cyclic Canvas should not hide nodes from observability.
      for (const node of expandedNodes) {
        if (!sorted.includes(node.id)) sorted.push(node.id);
      }

      const conditionTypes = new Set(['conditionsNode', 'routerNode']);
      const nodeTypeMap = new Map(expandedNodes.map((node) => [node.id, node.type]));
      const nodeDataMap = new Map(expandedNodes.map((node) => [node.id, node.data]));
      const nodeBranchMap = new Map<string, { branch: string; label: string; conditionSource: string }>();
      const forward = new Map<string, string[]>();
      for (const node of expandedNodes) forward.set(node.id, []);
      for (const edge of expandedEdges) forward.get(edge.source)?.push(edge.target);

      for (const conditionNode of expandedNodes) {
        if (!conditionTypes.has(conditionNode.type)) continue;
        const branchSeeds = new Map<string, { label: string; seeds: string[] }>();
        for (const edge of expandedEdges) {
          if (edge.source !== conditionNode.id || !edge.sourceHandle) continue;
          let branchLabel = edge.sourceHandle.toUpperCase();
          if (edge.sourceHandle.startsWith('route-')) {
            const index = Number.parseInt(edge.sourceHandle.replace('route-', ''), 10);
            branchLabel = nodeDataMap.get(conditionNode.id)?.branches?.[index]?.handleLabel ?? `Route ${index + 1}`;
          }
          if (!branchSeeds.has(edge.sourceHandle)) branchSeeds.set(edge.sourceHandle, { label: branchLabel, seeds: [] });
          branchSeeds.get(edge.sourceHandle)!.seeds.push(edge.target);
        }

        const reachableBy = new Map<string, Set<string>>();
        for (const [branchHandle, { seeds }] of branchSeeds) {
          const visited = new Set(seeds);
          const queue = [...seeds];
          while (queue.length > 0) {
            const current = queue.shift()!;
            if (!reachableBy.has(current)) reachableBy.set(current, new Set());
            reachableBy.get(current)!.add(branchHandle);
            for (const child of forward.get(current) ?? []) {
              if (!visited.has(child) && !conditionTypes.has(nodeTypeMap.get(child) ?? '')) {
                visited.add(child);
                queue.push(child);
              }
            }
          }
        }

        for (const [nodeId, branches] of reachableBy) {
          if (branches.size !== 1 || nodeBranchMap.has(nodeId)) continue;
          const branchHandle = [...branches][0];
          const info = branchSeeds.get(branchHandle)!;
          nodeBranchMap.set(nodeId, { branch: branchHandle, label: info.label, conditionSource: conditionNode.id });
        }
      }

      const labels = new Map(expandedNodes.map((node) => [node.id, node.data?.label ?? node.type]));
      return sorted.map((id): XFlowNode => {
        const execution = execMap.get(id);
        const branchInfo = nodeBranchMap.get(id);
        return {
          nodeId: id,
          nodeType: nodeTypeMap.get(id) ?? execution?.node_type ?? 'unknown',
          label: labels.get(id) ?? execution?.node_type ?? id,
          status: execution?.status ?? 'pending',
          inputSnapshot: execution?.input_snapshot ?? null,
          outputSnapshot: execution?.output_snapshot ?? null,
          errorMessage: execution?.error_message ?? null,
          startedAt: execution?.started_at ?? null,
          completedAt: execution?.completed_at ?? null,
          branch: branchInfo?.branch ?? null,
          branchLabel: branchInfo?.label ?? null,
          conditionSource: branchInfo?.conditionSource ?? null,
          parentNodeId: execution?.parent_node_id ?? null,
        };
      });
    },
  });
}
