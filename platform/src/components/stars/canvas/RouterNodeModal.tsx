import { useState, useEffect } from 'react';
import type { Node, Edge } from '@xyflow/react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, Plus, AlertTriangle, Database } from "@/components/icons/ds";
import { MinusCircle } from "lucide-react";
import { RouterIcon } from './icons/FlowIcons';
import { getAvailableVariables } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import { AvailableDataPanel } from './SidebarDataTokens';
import { cn } from '@/lib/utils';
import {
  type AnyRouterBranch,
  type RouterBranch,
  ROUTE_COLORS,
  newId,
} from '@/types/routerNode';
import { RouterBranchCard } from './RouterBranchCard';

// ── Props ──────────────────────────────────────────────────────────────────────

interface RouterNodeModalProps {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

// ── MetaLabel ──────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeBranch(handleLabel = 'Branch 1'): RouterBranch {
  return {
    id: newId(),
    handleLabel,
    conditionLogic: 'AND',
    conditions: [],
    isOtherwise: false,
  };
}

function makeOtherwise(handleLabel = 'Otherwise'): AnyRouterBranch {
  return { id: 'otherwise', handleLabel, isOtherwise: true };
}

/** Serialize a branch's conditions to a stable key for conflict detection */
function branchKey(branch: RouterBranch): string {
  const sorted = [...branch.conditions]
    .map(c => `${c.variableId}|${c.operator}|${c.value}|${c.valueTo ?? ''}`)
    .sort();
  return sorted.join(';;');
}

/** Returns a set of branch IDs that share identical condition sets */
function findConflicts(branches: AnyRouterBranch[]): Set<string> {
  const nonOther = branches.filter(b => !b.isOtherwise) as RouterBranch[];
  const keyCount: Record<string, string[]> = {};
  for (const b of nonOther) {
    if (b.conditions.length === 0) continue;
    const k = branchKey(b);
    if (!keyCount[k]) keyCount[k] = [];
    keyCount[k].push(b.id);
  }
  const conflicted = new Set<string>();
  for (const ids of Object.values(keyCount)) {
    if (ids.length > 1) ids.forEach(id => conflicted.add(id));
  }
  return conflicted;
}

function isValidBranch(branch: RouterBranch): boolean {
  if (!branch.handleLabel.trim()) return false;
  if (branch.conditions.length === 0) return false;
  return branch.conditions.every(c => {
    if (!c.variableId || !c.operator) return false;
    if (c.operator === 'has_any_value') return true;
    if (!c.value.trim()) return false;
    if (['is_between', 'is_any_of', 'is_none_of'].includes(c.operator)) {
      return Boolean(c.valueTo?.trim());
    }
    return true;
  });
}

// ── Component ──────────────────────────────────────────────────────────────────

export function RouterNodeModal({
  node,
  nodes,
  edges,
  open,
  onClose,
  onSave,
}: RouterNodeModalProps) {

  const [label, setLabel] = useState('Router Logic');
  const [branches, setBranches] = useState<AnyRouterBranch[]>([
    makeBranch('Condition met'),
    makeOtherwise(),
  ]);
  const [showValidation, setShowValidation] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // ── Init / legacy migration ────────────────────────────────────────────────
  useEffect(() => {
    if (!node) return;
    const d = node.data as Record<string, unknown>;
    setLabel((d.label as string) ?? 'Router Logic');
    setShowValidation(false);

    const existingBranches = d.branches as AnyRouterBranch[] | undefined;
    if (existingBranches && existingBranches.length > 0) {
      // v2 node — use as-is; ensure otherwise is last
      const ordered = [
        ...existingBranches.filter(b => !b.isOtherwise),
        ...existingBranches.filter(b => b.isOtherwise),
      ];
      setBranches(ordered);
    } else {
      // Migrate legacy v1 node
      const ifLabel = (d.ifLabel as string) ?? 'Condition met';
      const elseLabel = (d.elseLabel as string) ?? 'Otherwise';
      setBranches([
        makeBranch(ifLabel),
        makeOtherwise(elseLabel),
      ]);
    }
  }, [node?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Variables ──────────────────────────────────────────────────────────────
  const upstreamIds = node ? getUpstreamNodeIds(node.id, edges) : new Set<string>();
  const upstreamNodes = nodes.filter(n => upstreamIds.has(n.id));
  const dataSources = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => (n.data as Record<string, unknown>).source as string)
    .filter(Boolean);
  const baseVars = getAvailableVariables(dataSources);

  const upstreamThinkVars = upstreamNodes
    .filter(n => n.type === 'thinkNode' || n.type === 'intelligenceNode')
    .map(n => ({
      group: 'Think Outputs',
      label: ((n.data as Record<string, unknown>).label as string) || 'Think Node',
      token: `{{think.${n.id}.output}}`,
    }));

  const upstreamDataSourceVars = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .flatMap(n => {
      const d = n.data as Record<string, unknown>;
      const group = (d.source as string) || (d.label as string) || 'Data';
      const nodeLabel = (d.taskLabel as string) || (d.label as string) || 'Data Source';
      return [
        {
          group,
          label: nodeLabel,
          token: `{{datasource.${n.id}.output}}`,
        },
        {
          group,
          label: `${nodeLabel} — Record Count`,
          token: `{{datasource.${n.id}.count}}`,
          schemaType: 'number' as const,
        },
      ];
    });

  const variables = [...baseVars, ...upstreamThinkVars, ...upstreamDataSourceVars];

  // Group variables by source for the sidebar panel
  const panelGrouped = variables.reduce<Record<string, typeof variables>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  // ── DnD ────────────────────────────────────────────────────────────────────
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setBranches(prev => {
      const nonOther = prev.filter(b => !b.isOtherwise);
      const otherwise = prev.filter(b => b.isOtherwise);
      const oldIdx = nonOther.findIndex(b => b.id === active.id);
      const newIdx = nonOther.findIndex(b => b.id === over.id);
      if (oldIdx === -1 || newIdx === -1) return prev;
      return [...arrayMove(nonOther, oldIdx, newIdx), ...otherwise];
    });
  }

  // ── Branch mutations ───────────────────────────────────────────────────────
  const nonOtherBranches = branches.filter(b => !b.isOtherwise) as RouterBranch[];
  const otherwiseBranch = branches.find(b => b.isOtherwise);

  function addBranch() {
    if (nonOtherBranches.length >= 20) return;
    const n = nonOtherBranches.length + 1;
    setBranches(prev => {
      const other = prev.filter(b => b.isOtherwise);
      const rest = prev.filter(b => !b.isOtherwise);
      return [...rest, makeBranch(`Branch ${n}`), ...other];
    });
  }

  function updateBranch(updated: RouterBranch) {
    setBranches(prev => prev.map(b => b.id === updated.id ? updated : b));
  }

  function deleteBranch(id: string) {
    setBranches(prev => prev.filter(b => b.id !== id));
  }

  function updateOtherwiseLabel(label: string) {
    setBranches(prev => prev.map(b => b.isOtherwise ? { ...b, handleLabel: label } : b));
  }

  // ── Validation ─────────────────────────────────────────────────────────────
  function isValid(): boolean {
    return nonOtherBranches.every(isValidBranch);
  }

  const conflicts = findConflicts(branches);
  const hasConflicts = conflicts.size > 0;

  // ── Save ───────────────────────────────────────────────────────────────────
  function handleSave() {
    if (!node) return;
    if (!isValid()) {
      setShowValidation(true);
      return;
    }
    onSave(node.id, {
      label,
      branches,
      routes: branches.map(b => b.handleLabel),
    });
  }

  // ── Sort IDs (only non-otherwise branches are sortable) ────────────────────
  const sortableIds = nonOtherBranches.map(b => b.id);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent
        hideCloseButton
        className={cn(
          'sm:max-w-[880px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]',
        )}
      >
        <DialogTitle className="sr-only">Router Logic Configuration</DialogTitle>
        <DialogDescription className="sr-only">
          Configure multi-branch routing logic to direct the flow based on data conditions.
        </DialogDescription>

        <div className="flex" style={{ height: '82vh', maxHeight: '82vh' }}>
          {/* ── Left column ─────────────────────────────────────────────── */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-ds-12 bg-white border border-black/8 shadow-[0_2px_8px_rgba(0,0,0,0.08)] flex items-center justify-center p-1.5 shrink-0">
                  <RouterIcon className="w-5 h-5 text-[#52c49d]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-[15px] font-black text-foreground tracking-tight">Router Logic</p>
                    <span className="text-[10px] font-bold tracking-[0.12em] text-[#52c49d] bg-[#52c49d]/10 border border-[#52c49d]/25 rounded-full px-2 py-0.5 uppercase">
                      Branching
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Route the flow across up to 20 named branches based on data conditions.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="absolute right-4 top-4 w-7 h-7 rounded-ds-8 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto">
              <div className="px-6 py-5 flex flex-col gap-4">

            {/* Label */}
            <div>
              <MetaLabel>Label</MetaLabel>
              <Input
                value={label}
                onChange={e => setLabel(e.target.value)}
                placeholder="e.g. Deal tier router"
                className="mt-1.5 h-9 text-sm"
              />
            </div>

            {/* Branch list */}
            <div>
              <MetaLabel>Branches</MetaLabel>
              <p className="text-[10px] text-muted-foreground mt-0.5 mb-3">
                Each branch fires when its conditions are met. The first matching branch wins.
              </p>

              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
                  <div className="flex flex-col gap-3">
                    {nonOtherBranches.map((branch, i) => (
                      <RouterBranchCard
                        key={branch.id}
                        branch={branch}
                        index={i}
                        variables={variables}
                        onChange={updateBranch}
                        onDelete={() => deleteBranch(branch.id)}
                        hasConflict={conflicts.has(branch.id)}
                        showValidation={showValidation}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>

              {/* Otherwise card — non-sortable, always last */}
              {otherwiseBranch && (
                <div className="mt-3 rounded-ds-12 border border-border/50 bg-[#F8F8FF]/60 overflow-hidden">
                  <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border/40 bg-muted/20">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: ROUTE_COLORS[19] }}
                    />
                    <span className="inline-flex items-center gap-1.5 bg-[#676597] text-corp-violet-white text-[10px] font-black uppercase tracking-[0.15em] rounded-full px-2.5 py-1">
                      <MinusCircle className="w-3 h-3" />
                      OTHERWISE
                    </span>
                    <p className="text-[10px] text-muted-foreground">Catch-all — runs when no branch above matches.</p>
                  </div>
                  <div className="px-4 py-3">
                    <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                      Branch label
                    </label>
                    <Input
                      value={otherwiseBranch.handleLabel}
                      onChange={e => updateOtherwiseLabel(e.target.value)}
                      placeholder="Otherwise"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Add branch */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addBranch}
              disabled={nonOtherBranches.length >= 20}
              className="w-full h-9 border-dashed text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-[#52c49d]/50 hover:bg-[#52c49d]/5 hover:text-[#52c49d] transition-colors"
            >
              <Plus className="w-3.5 h-3.5 mr-1.5" />
              Add Branch
              {nonOtherBranches.length >= 20 && (
                <span className="ml-1 text-[10px] text-muted-foreground/60">(max 20)</span>
              )}
            </Button>

                {/* Conflict warning */}
                {hasConflicts && (
                  <div className="flex items-start gap-2.5 rounded-ds-12 border border-[#E1DBFF] bg-[#F5F3FF] px-4 py-3">
                    <AlertTriangle className="w-4 h-4 text-[#594CE8] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-[#594CE8]">Duplicate conditions detected</p>
                      <p className="text-[10px] text-[#594CE8] mt-0.5">
                        Two or more branches have identical conditions. Only the first matching branch will fire.
                      </p>
                    </div>
                  </div>
                )}

              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
              <p className="text-[10px] text-muted-foreground">
                {nonOtherBranches.length} branch{nonOtherBranches.length !== 1 ? 'es' : ''} + catch-all
              </p>
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={showValidation && !isValid()}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold min-w-[130px] h-9 rounded-[999px] text-xs shadow-[0_2px_8px_rgba(89,76,232,0.3)] disabled:opacity-50"
                >
                  Save Router
                </Button>
              </div>
            </div>
          </div>

          {/* ── Right: Available Data sidebar ──────────────────────────── */}
          <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] overflow-y-auto px-5 py-5 flex flex-col gap-4">
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <Database className="w-3.5 h-3.5 text-[#594CE8]" />
                <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
                  Available Data
                </span>
              </div>

              {variables.length === 0 ? (
                <p className="text-[11px] text-muted-foreground italic leading-snug">
                  No upstream data connected. Add a Data Source or Think node upstream to see variables.
                </p>
              ) : (
                <AvailableDataPanel
                  groupedVars={panelGrouped}
                  openGroups={openGroups}
                  onToggleGroup={group =>
                    setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }))
                  }
                />
              )}

              <p className="text-[10px] text-muted-foreground mt-3 leading-snug">
                Reference panel — click the variable slot inside a branch condition to pick which variable to route on.
              </p>
            </div>
          </div>
        </div>

      </DialogContent>
    </Dialog>
  );
}
