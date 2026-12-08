/**
 * RoutineSubCanvas — a nested ReactFlow canvas for editing routine internals.
 *
 * Displays the internal nodes/edges of a routine node. Supports navigation
 * via breadcrumb trail ("Root > Routine A > ...") and a "Step Out" button.
 */

import { useCallback, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  type Connection,
  type Node,
  type NodeChange,
  type EdgeChange,
  BackgroundVariant,
} from '@xyflow/react';
import { ArrowLeft, ChevronRight, Upload } from "@/components/icons/ds";
import { Ungroup, History } from 'lucide-react';
import { VeeLayers } from '@/components/icons/VeeIcons';
import { Button } from '@/components/ui/button';
import type { RoutineData } from './routineUtils';

export interface BreadcrumbItem {
  id: string;
  label: string;
}

interface RoutineSubCanvasProps {
  /** The routine node's data */
  routineData: RoutineData;
  /** Breadcrumb trail (root → ... → current) */
  breadcrumbs: BreadcrumbItem[];
  /** Node type registry (same as parent canvas) */
  nodeTypes: Record<string, any>;
  /** Called when user steps out to the parent level */
  onStepOut: () => void;
  /** Called when user clicks a breadcrumb (navigates to that level) */
  onNavigateTo: (index: number) => void;
  /** Called when the internal nodes/edges change (to persist back to parent) */
  onChange: (nodes: Node[], edges: any[]) => void;
  /** Inline rename of the routine label (mutates the parent node's data.label) */
  onRename?: (label: string) => void;
  /** Open the "Publish to Library" dialog for this routine */
  onPublish?: () => void;
  /** Ungroup the routine — restore its internal nodes to the parent canvas */
  onUngroup?: () => void;
  /** Open the version history dialog */
  onOpenVersions?: () => void;
}

export function RoutineSubCanvas({
  routineData,
  breadcrumbs,
  nodeTypes,
  onStepOut,
  onNavigateTo,
  onChange,
  onRename,
  onPublish,
  onUngroup,
  onOpenVersions,
}: RoutineSubCanvasProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState(routineData.routineNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(routineData.routineEdges);
  const [editingName, setEditingName] = useState(false);
  const [localName, setLocalName] = useState(routineData.label || 'Routine');

  const isPublished = !!routineData.routineLibraryId;
  const versionLabel = isPublished
    ? `Published v${routineData.pinnedVersion ?? 1}`
    : 'Local';

  const commitRename = () => {
    setEditingName(false);
    const trimmed = localName.trim();
    if (!trimmed || trimmed === (routineData.label ?? '')) return;
    onRename?.(trimmed);
  };

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => addEdge({ ...connection, type: 'smoothstep' }, eds));
    },
    [setEdges]
  );

  // Propagate changes to parent
  const wrappedOnNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChange(changes);
      // Defer to let React state update
      setTimeout(() => {
        onChange(nodes, edges);
      }, 0);
    },
    [onNodesChange, onChange, nodes, edges]
  );

  const wrappedOnEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      onEdgesChange(changes);
      setTimeout(() => {
        onChange(nodes, edges);
      }, 0);
    },
    [onEdgesChange, onChange, nodes, edges]
  );

  return (
    <div className="flex flex-col h-full">
      {/* Breadcrumb + routine toolbar */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border/40 bg-card/30 shrink-0">
        <button
          onClick={onStepOut}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Step Out
        </button>
        <div className="h-4 w-px bg-border mx-1 shrink-0" />
        <div className="flex items-center gap-1 shrink-0">
          {breadcrumbs.map((crumb, i) => (
            <div key={crumb.id} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground/40" />}
              <button
                onClick={() => onNavigateTo(i)}
                className={`text-xs font-medium transition-colors ${
                  i === breadcrumbs.length - 1
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {i === 0 ? (
                  'Root'
                ) : (
                  <span className="flex items-center gap-1">
                    <VeeLayers className="h-3 w-3 text-[#594CE8]" />
                    {crumb.label}
                  </span>
                )}
              </button>
            </div>
          ))}
        </div>

        {/* Routine name (inline editable) + status pill */}
        <div className="flex items-center gap-2 ml-2 min-w-0 flex-1">
          {editingName ? (
            <input
              value={localName}
              onChange={(e) => setLocalName(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename();
                if (e.key === 'Escape') { setLocalName(routineData.label || 'Routine'); setEditingName(false); }
              }}
              className="text-sm font-semibold text-foreground bg-transparent border-b border-primary outline-none w-60"
              autoFocus
            />
          ) : (
            <button
              onClick={() => onRename && setEditingName(true)}
              className="text-sm font-semibold text-foreground hover:text-primary transition-colors truncate max-w-[16rem] text-left"
              title={onRename ? 'Click to rename' : undefined}
            >
              {routineData.label || 'Routine'}
            </button>
          )}
          <span
            className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
              isPublished
                ? 'bg-[#E1DBFF] text-[#594CE8]'
                : 'bg-muted text-muted-foreground'
            }`}
          >
            {versionLabel}
          </span>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {onOpenVersions && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={onOpenVersions}
              disabled={!isPublished}
              title={isPublished ? 'View version history' : 'Publish first to enable versioning'}
            >
              <History className="h-3.5 w-3.5" />
              Versions
            </Button>
          )}
          {onPublish && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={onPublish}
            >
              <Upload className="h-3.5 w-3.5" />
              {isPublished ? 'Update Library' : 'Publish to Library'}
            </Button>
          )}
          {onUngroup && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={onUngroup}
              title="Restore internal nodes to the parent canvas"
            >
              <Ungroup className="h-3.5 w-3.5" />
              Ungroup
            </Button>
          )}
        </div>
      </div>

      {/* Sub-canvas */}
      <div className="flex-1 overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={wrappedOnNodesChange}
          onEdgesChange={wrappedOnEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.4 }}
          className="bg-background"
          proOptions={{ hideAttribution: true }}
          multiSelectionKeyCode="Shift"
          selectionOnDrag
          panOnDrag={[1, 2]}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
          <Controls />
          <MiniMap
            className=""
            nodeColor={() => '#594CE8'}
          />
        </ReactFlow>
      </div>
    </div>
  );
}
