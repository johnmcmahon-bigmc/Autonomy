import { useState, useEffect, useRef, useCallback, KeyboardEvent } from 'react';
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
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus, Trash2, ChevronDown, Eye, Database } from "@/components/icons/ds";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { AvailableDataPanel, AvailableAssetsHeaderIcon, SidebarTokenRow } from './SidebarDataTokens';
import { getUpstreamNodeIds } from './canvasUtils';
import { getAvailableVariables } from '@/lib/variableResolver';
import type { AssemblyRow, Segment, PillSegment, CanvasVariable, SeparatorType } from './aggregatorTypes';

// ─── Icons ────────────────────────────────────────────────────────────────────

const FourSquareIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="1" y="1" width="6" height="6" rx="1.5" stroke="#594CE8" strokeWidth="1.5" />
    <rect x="9" y="1" width="6" height="6" rx="1.5" stroke="#594CE8" strokeWidth="1.5" />
    <rect x="1" y="9" width="6" height="6" rx="1.5" stroke="#594CE8" strokeWidth="1.5" />
    <rect x="9" y="9" width="6" height="6" rx="1.5" stroke="#594CE8" strokeWidth="1.5" />
  </svg>
);

// ─── Source group dot colour map ──────────────────────────────────────────────

const sourceGroupColor: Record<string, string> = {
  HubSpot: '#594CE8',
  Linear: '#594CE8',
  Trigger: '#594CE8',
  Intelligence: '#594CE8',
  Productboard: '#52c49d',
  Stripe: '#594CE8',
  Assets: '#0D4BA8',
};

function groupDotColor(sourceGroup: string): string {
  return sourceGroupColor[sourceGroup] ?? '#594CE8';
}

// ─── PillChip ─────────────────────────────────────────────────────────────────

function PillChip({
  pill,
  onRemove,
}: {
  pill: PillSegment;
  onRemove: () => void;
}) {
  const isAsset = pill.sourceGroup === 'Assets';
  const chip = (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium cursor-default group transition-all",
        isAsset
          ? "bg-[#0D4BA8]/10 text-[#0D4BA8] border border-[#0D4BA8]/30"
          : "bg-[#594CE8]/10 text-[#594CE8] border border-[#594CE8]/30"
      )}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: groupDotColor(pill.sourceGroup) }}
      />
      {pill.label}
      {isAsset && (
        <span className="text-[9px] font-semibold text-[#0D4BA8] ml-0.5">[URL]</span>
      )}
      <button
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
        className="ml-0.5 opacity-50 hover:opacity-100 transition-opacity leading-none"
        aria-label="Remove pill"
      >
        ×
      </button>
    </span>
  );

  if (!pill.sampleValue) return chip;

  return (
    <TooltipProvider delayDuration={400}>
      <Tooltip>
        <TooltipTrigger asChild>{chip}</TooltipTrigger>
        <TooltipContent
          side="top"
          className="max-w-[200px] text-xs bg-white border border-white/80 shadow-card
            backdrop-blur-[20px] text-[#46446C]"
        >
          <p className="text-[10px] text-[#918EB1] mb-0.5">{pill.sourceGroup}</p>
          <p className="font-medium">{pill.sampleValue}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ─── Variable Picker Dropdown ─────────────────────────────────────────────────

function VariablePicker({
  variables,
  search,
  onSearchChange,
  onSelect,
  onClose,
}: {
  variables: CanvasVariable[];
  search: string;
  onSearchChange: (s: string) => void;
  onSelect: (v: CanvasVariable) => void;
  onClose: () => void;
}) {
  const filtered = variables.filter(
    (v) =>
      v.label.toLowerCase().includes(search.toLowerCase()) ||
      v.sourceGroup.toLowerCase().includes(search.toLowerCase())
  );

  // Group by sourceGroup
  const groups: Record<string, CanvasVariable[]> = {};
  for (const v of filtered) {
    if (!groups[v.sourceGroup]) groups[v.sourceGroup] = [];
    groups[v.sourceGroup].push(v);
  }

  const flatList = filtered;
  const [highlightIdx, setHighlightIdx] = useState(0);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlightIdx(i => Math.min(i + 1, flatList.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setHighlightIdx(i => Math.max(i - 1, 0)); }
    if (e.key === 'Enter' && flatList[highlightIdx]) { onSelect(flatList[highlightIdx]); }
    if (e.key === 'Escape') { onClose(); }
  };

  return (
    <div
      className="absolute z-50 left-0 top-full mt-1 w-64 rounded-ds-12 border border-white/80
        bg-white/90 backdrop-blur-[20px] shadow-[0_8px_30px_rgba(0,0,0,0.12)]
        overflow-hidden"
    >
      <div className="px-3 py-2 border-b border-border/40">
        <input
          autoFocus
          value={search}
          onChange={(e) => { onSearchChange(e.target.value); setHighlightIdx(0); }}
          onKeyDown={handleKeyDown}
          placeholder="Search variables…"
          className="w-full text-xs outline-none bg-transparent text-foreground placeholder:text-muted-foreground/60"
        />
      </div>
      <div className="max-h-48 overflow-y-auto py-1">
        {Object.keys(groups).length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">No upstream variables found</p>
        ) : (
          Object.entries(groups).map(([group, vars]) => (
            <div key={group}>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide px-3 pt-2 pb-1">
                {group}
              </p>
              {vars.map((v, idx) => {
                const flatIdx = flatList.indexOf(v);
                return (
                  <button
                    key={v.id}
                    onClick={() => onSelect(v)}
                    className={cn(
                      'w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left transition-colors',
                      flatIdx === highlightIdx
                        ? 'bg-[#594CE8]/10 text-[#594CE8]'
                        : 'text-foreground hover:bg-muted/50'
                    )}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: groupDotColor(group) }}
                    />
                    <span className="flex-1">{v.label}</span>
                    {v.sourceGroup === 'Assets' && (
                      <span className="text-[9px] font-semibold text-[#0D4BA8]">[URL]</span>
                    )}
                    {v.sampleValue && (
                      <span className="text-[10px] text-muted-foreground truncate max-w-[60px]">
                        {v.sampleValue}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
      <div className="px-3 py-1.5 border-t border-border/40 bg-muted/20">
        <p className="text-[10px] text-muted-foreground">
          Type to filter · ↑↓ navigate · Enter to insert · Esc to close
        </p>
      </div>
    </div>
  );
}

// ─── SortableRowEditor ────────────────────────────────────────────────────────

function SortableRowEditor({
  row,
  upstreamVariables,
  onChange,
  onDelete,
  variablePickerOpenRowId,
  onVariablePickerOpen,
  onInsertVariable,
  variableSearch,
  onVariableSearchChange,
  onFocusRow,
}: {
  row: AssemblyRow;
  upstreamVariables: CanvasVariable[];
  onChange: (updated: AssemblyRow) => void;
  onDelete: () => void;
  variablePickerOpenRowId: string | null;
  onVariablePickerOpen: (id: string | null) => void;
  onInsertVariable: (rowId: string, variable: CanvasVariable) => void;
  variableSearch: string;
  onVariableSearchChange: (s: string) => void;
  onFocusRow?: (rowId: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isPickerOpen = variablePickerOpenRowId === row.id;

  // Last text segment value (what's in the textarea)
  const lastTextSegment = (() => {
    const last = row.segments[row.segments.length - 1];
    return last?.type === 'text' ? last.value : '';
  })();

  // Pill segments (all except trailing text)
  const pillSegments = row.segments.filter((s): s is PillSegment => s.type === 'pill');

  const updateLastText = (value: string) => {
    const segs = [...row.segments];
    const last = segs[segs.length - 1];
    if (last?.type === 'text') {
      segs[segs.length - 1] = { type: 'text', value };
    } else {
      segs.push({ type: 'text', value });
    }
    onChange({ ...row, segments: segs });
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    updateLastText(val);
    if (val.endsWith('@') || val.endsWith('#')) {
      onVariablePickerOpen(row.id);
      onVariableSearchChange('');
    } else {
      if (isPickerOpen) onVariablePickerOpen(null);
    }
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' && isPickerOpen) {
      e.preventDefault();
      onVariablePickerOpen(null);
    }
  };

  const removePill = (variableId: string) => {
    const segs = row.segments.filter(
      (s) => !(s.type === 'pill' && s.variableId === variableId)
    );
    onChange({ ...row, segments: segs });
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-start gap-2 group"
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="mt-2.5 text-[#C7C7DF] hover:text-[#918EB1] cursor-grab active:cursor-grabbing transition-colors shrink-0"
        aria-label="Drag to reorder"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      {/* Content area */}
      <div className="flex-1 min-w-0 space-y-1.5">
        {/* Pill chips strip */}
        {pillSegments.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {pillSegments.map((p) => (
              <PillChip
                key={p.variableId}
                pill={p}
                onRemove={() => removePill(p.variableId)}
              />
            ))}
          </div>
        )}

        {/* Textarea + variable picker */}
        <div className="relative">
          <textarea
            ref={textareaRef}
            value={lastTextSegment}
            onChange={handleTextareaChange}
            onKeyDown={handleTextareaKeyDown}
            onFocus={() => onFocusRow?.(row.id)}
            rows={2}
            placeholder="Type text here… or type @ to insert a variable"
            className="w-full resize-none rounded-ds-8 border border-border bg-white/60 px-3 py-2
              text-xs text-foreground placeholder:text-[#918EB1]/70
              focus:outline-none focus:ring-1 focus:ring-[#594CE8]/40 focus:border-[#594CE8]/60
              transition-colors"
          />
          {isPickerOpen && (
            <VariablePicker
              variables={upstreamVariables}
              search={variableSearch}
              onSearchChange={onVariableSearchChange}
              onSelect={(v) => { onInsertVariable(row.id, v); textareaRef.current?.focus(); }}
              onClose={() => onVariablePickerOpen(null)}
            />
          )}
        </div>
      </div>

      {/* Separator select */}
      <Select
        value={row.separator}
        onValueChange={(v) => onChange({ ...row, separator: v as SeparatorType })}
      >
        <SelectTrigger className="w-32 h-8 text-[11px] shrink-0 mt-1.5 border-border/60 bg-white/60">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none" className="text-xs">No Separator</SelectItem>
          <SelectItem value="newline" className="text-xs">New Line ↵</SelectItem>
          <SelectItem value="hr" className="text-xs">Divider (---)</SelectItem>
          <SelectItem value="bullet" className="text-xs">Bullet (•)</SelectItem>
        </SelectContent>
      </Select>

      {/* Delete button */}
      <button
        onClick={onDelete}
        className="mt-2.5 text-[#C7C7DF] hover:text-[#c9201d] transition-colors shrink-0 opacity-0 group-hover:opacity-100"
        aria-label="Delete row"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// ─── Live Preview ─────────────────────────────────────────────────────────────

function LivePreview({ rows }: { rows: AssemblyRow[] }) {
  const nodes: React.ReactNode[] = [];

  rows.forEach((row, rowIdx) => {
    // Render segments
    row.segments.forEach((seg, segIdx) => {
      if (seg.type === 'text') {
        if (seg.value) nodes.push(<span key={`${rowIdx}-t${segIdx}`}>{seg.value}</span>);
      } else {
        nodes.push(
          <span
            key={`${rowIdx}-p${segIdx}`}
            className="text-[#594CE8] font-medium"
          >
            [{seg.label}]
          </span>
        );
      }
    });

    // Render separator after row (except last)
    if (rowIdx < rows.length - 1) {
      switch (row.separator) {
        case 'newline':
          nodes.push(<br key={`sep-${rowIdx}`} />);
          break;
        case 'hr':
          nodes.push(<hr key={`sep-${rowIdx}`} className="border-border my-2" />);
          break;
        case 'bullet':
          nodes.push(<span key={`sep-${rowIdx}`} className="text-[#918EB1]"> • </span>);
          break;
        default:
          // none — continuous flow
          break;
      }
    }
  });

  const isEmpty = rows.every(
    (r) => r.segments.every((s) => s.type === 'text' && !s.value) && !r.segments.some((s) => s.type === 'pill')
  );

  return (
    <div
      className="p-4 rounded-ds-12 bg-white/60 border border-border/60 text-sm text-foreground
        leading-relaxed min-h-[60px] whitespace-pre-wrap break-words"
    >
      {isEmpty ? (
        <span className="text-[#918EB1] italic text-xs">Add rows above to see a preview…</span>
      ) : (
        nodes
      )}
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function defaultRow(): AssemblyRow {
  return {
    id: crypto.randomUUID(),
    segments: [{ type: 'text', value: '' }],
    separator: 'none',
  };
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export interface AggregatorModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (rows: AssemblyRow[]) => void;
  initialRows?: AssemblyRow[];
  upstreamVariables: CanvasVariable[];
  /** Graph context for sidebar panel */
  nodeId?: string;
  nodes?: Node[];
  edges?: Edge[];
}

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

export function AggregatorModal({
  open,
  onClose,
  onSave,
  initialRows,
  upstreamVariables,
  nodeId,
  nodes = [],
  edges = [],
}: AggregatorModalProps) {
  const [rows, setRows] = useState<AssemblyRow[]>(() => initialRows?.length ? initialRows : [defaultRow()]);
  const [variablePickerOpenRowId, setVariablePickerOpenRowId] = useState<string | null>(null);
  const [variableSearch, setVariableSearch] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [activeRowId, setActiveRowId] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // Reset state when modal opens
  useEffect(() => {
    if (open) {
      setRows(initialRows?.length ? initialRows : [defaultRow()]);
      setVariablePickerOpenRowId(null);
      setVariableSearch('');
      setPreviewOpen(false);
      setActiveRowId(null);
      setOpenGroups({});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // ── Sidebar variable computation ──────────────────────────────────────────
  const upstreamIds = nodeId ? getUpstreamNodeIds(nodeId, edges) : new Set<string>();
  const upstreamNodes = nodes.filter(n => upstreamIds.has(n.id));

  const dataSources = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => (n.data as any).source as string)
    .filter(Boolean);
  const baseVars = getAvailableVariables(dataSources, upstreamNodes);

  const upstreamDataSourceVars = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => ({
      group: ((n.data as any).source as string) || ((n.data as any).label as string) || 'Data',
      label: ((n.data as any).taskLabel as string) || ((n.data as any).label as string) || 'Data Source',
      token: `{{datasource.${n.id}.output}}`,
    }));

  const upstreamThinkVars = upstreamNodes
    .filter(n => n.type === 'thinkNode' || n.type === 'intelligenceNode')
    .map(n => ({
      group: 'Think Outputs',
      label: ((n.data as any).label as string) || 'Think Node',
      token: `{{think.${n.id}.output}}`,
    }));

  const upstreamAssetVars = upstreamNodes
    .filter(n => n.type === 'assetNode')
    .map(n => ({
      group: 'Assets',
      label: ((n.data as any).label as string) || 'Asset Output',
      token: `{{asset.${n.id}.url}}`,
    }));

  const dataVars = [...baseVars, ...upstreamDataSourceVars, ...upstreamThinkVars];
  const dataGrouped = dataVars.reduce<Record<string, typeof dataVars>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  const hasSidebar = nodeId && nodes.length > 0;

  /** Insert a sidebar variable into the active row (or last row) */
  const insertFromSidebar = useCallback((v: { token: string; label: string; group: string }) => {
    const targetRowId = activeRowId ?? rows[rows.length - 1]?.id;
    if (!targetRowId) return;
    const pill: PillSegment = {
      type: 'pill',
      variableId: v.token.replace(/^\{\{/, '').replace(/\}\}$/, ''),
      label: v.label,
      sourceGroup: v.group,
    };
    setRows(prev => prev.map(row => {
      if (row.id !== targetRowId) return row;
      return {
        ...row,
        segments: [
          ...row.segments,
          pill,
          { type: 'text', value: '' } as import('./aggregatorTypes').TextSegment,
        ],
      };
    }));
  }, [activeRowId, rows]);

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setRows((rows) => {
        const oldIndex = rows.findIndex((r) => r.id === active.id);
        const newIndex = rows.findIndex((r) => r.id === over.id);
        return arrayMove(rows, oldIndex, newIndex);
      });
    }
  };

  const updateRow = useCallback((updated: AssemblyRow) => {
    setRows((rows) => rows.map((r) => (r.id === updated.id ? updated : r)));
  }, []);

  const deleteRow = useCallback((id: string) => {
    setRows((rows) => {
      const next = rows.filter((r) => r.id !== id);
      return next.length > 0 ? next : [defaultRow()];
    });
  }, []);

  const addRow = () => setRows((rows) => [...rows, defaultRow()]);

  const insertVariable = useCallback((rowId: string, variable: CanvasVariable) => {
    setRows((rows) =>
      rows.map((row) => {
        if (row.id !== rowId) return row;
        const segs = [...row.segments];
        // Strip trailing @ or # from last text segment
        const last = segs[segs.length - 1];
        if (last?.type === 'text' && (last.value.endsWith('@') || last.value.endsWith('#'))) {
          segs[segs.length - 1] = { type: 'text', value: last.value.slice(0, -1) };
        }
        return {
          ...row,
          segments: [
            ...segs,
            {
              type: 'pill',
              variableId: variable.id,
              label: variable.label,
              sourceGroup: variable.sourceGroup,
              sampleValue: variable.sampleValue,
            } as import('./aggregatorTypes').PillSegment,
            { type: 'text', value: '' } as import('./aggregatorTypes').TextSegment,
          ],
        };
      })
    );
    setVariablePickerOpenRowId(null);
  }, []);

  const handleSave = () => {
    onSave(rows);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className={cn("p-0 gap-0 overflow-hidden rounded-ds-16", hasSidebar ? "max-w-4xl" : "max-w-2xl")}>
        <div className="flex h-full max-h-[85vh]">

        {/* ── Left column: main content ────────────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0">

        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-ds-12 border border-border bg-white flex items-center justify-center shrink-0 shadow-sm">
              <FourSquareIcon size={20} />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold text-foreground leading-tight">
                Content Assembler
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Stack, wrap, and format upstream data into a single output.
              </p>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1">
          <div className="px-6 py-5 space-y-5">

            {/* No upstream variables hint */}
            {upstreamVariables.length === 0 && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-ds-12 bg-[#F5F3FF] border border-[#E1DBFF] text-xs text-[#594CE8]">
                <span className="shrink-0 text-[#594CE8]">⚠</span>
                <span>
                  No upstream nodes detected. Connect data source or intelligence nodes to this
                  Aggregator to make their variables available.
                </span>
              </div>
            )}

            {/* Section label */}
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Assembly Rows
            </p>

            {/* Separator legend */}
            <div className="flex items-center gap-4 text-[10px] text-muted-foreground flex-wrap">
              <span className="font-medium">Separator after row:</span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-ds-4 bg-[#E1DBFF]" /> None — flow together
              </span>
              <span className="flex items-center gap-1">
                <span className="font-mono">↵</span> New line
              </span>
              <span className="flex items-center gap-1">
                <span className="font-mono">---</span> Horizontal rule
              </span>
              <span className="flex items-center gap-1">
                <span>•</span> Bullet
              </span>
            </div>

            {/* DnD sortable list */}
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={rows.map((r) => r.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-3">
                  {rows.map((row) => (
                    <SortableRowEditor
                      key={row.id}
                      row={row}
                      upstreamVariables={upstreamVariables}
                      onChange={updateRow}
                      onDelete={() => deleteRow(row.id)}
                      variablePickerOpenRowId={variablePickerOpenRowId}
                      onVariablePickerOpen={setVariablePickerOpenRowId}
                      onInsertVariable={insertVariable}
                      variableSearch={variableSearch}
                      onVariableSearchChange={setVariableSearch}
                      onFocusRow={setActiveRowId}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>

            {/* Add row */}
            <button
              onClick={addRow}
              className="flex items-center gap-2 text-xs text-[#594CE8] hover:text-[#594CE8]
                transition-colors py-1 font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              Add row
            </button>

            {/* Live Preview accordion */}
            <div className="border border-border/60 rounded-ds-12 overflow-hidden">
              <button
                onClick={() => setPreviewOpen((o) => !o)}
                className="w-full flex items-center justify-between px-4 py-3 bg-white/40
                  hover:bg-white/60 transition-colors text-left"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <Eye className="h-3.5 w-3.5 text-[#594CE8]" />
                  Live Preview
                </div>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 text-muted-foreground transition-transform',
                    previewOpen && 'rotate-180'
                  )}
                />
              </button>
              {previewOpen && (
                <div className="px-4 pb-4 pt-1 bg-white/20 border-t border-border/40">
                  <LivePreview rows={rows} />
                </div>
              )}
            </div>

            {/* Output key indicator */}
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-ds-8 bg-[#594CE8]/5 border border-[#594CE8]/20 text-xs text-[#594CE8]">
              <span className="font-semibold shrink-0">Output key:</span>
              <code className="font-mono">aggregated_content</code>
              <span className="text-[#594CE8]/60 ml-auto">String · consumed by downstream nodes</span>
            </div>

          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-border bg-muted/30 shrink-0">
          <Button variant="outline" size="sm" onClick={onClose} className="h-9 px-4">
            Cancel
          </Button>
          <Button
            size="sm"
            className="h-9 px-5 bg-primary hover:bg-primary/90 text-primary-foreground font-medium rounded-[999px]"
            onClick={handleSave}
          >
            Save Assembly
          </Button>
        </div>

        </div>{/* end left column */}

        {/* ── Right: Available Data + Available Assets sidebar ─────────── */}
        {hasSidebar && (
          <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] overflow-y-auto px-5 py-5 flex flex-col gap-4">

            {/* AVAILABLE DATA */}
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <Database className="w-3.5 h-3.5 text-[#594CE8]" />
                <MetaLabel>Available Data</MetaLabel>
              </div>
              <AvailableDataPanel
                groupedVars={dataGrouped}
                openGroups={openGroups}
                onToggleGroup={(group) => setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }))}
                onInsertVariable={insertFromSidebar}
              />
            </div>

            {/* AVAILABLE ASSETS */}
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <AvailableAssetsHeaderIcon />
                <MetaLabel>Available Assets</MetaLabel>
              </div>
              {upstreamAssetVars.length === 0 ? (
                <p className="text-[11px] text-muted-foreground italic leading-snug">
                  No upstream assets. Connect an Asset node to inject video, slide deck, or document URLs.
                </p>
              ) : (
                <div>
                  {upstreamAssetVars.map(v => (
                    <SidebarTokenRow
                      key={v.token}
                      group="Assets"
                      label={v.label}
                      token={v.token}
                      onInsert={insertFromSidebar}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Footer hint */}
            <p className="text-[10px] text-muted-foreground mt-auto pt-3 border-t border-border/30">
              Type <code className="bg-muted px-0.5 rounded text-[9px]">@</code> in a row to insert, or click <strong>+</strong> to add to the active row.
            </p>
          </div>
        )}

        </div>{/* end outer flex */}
      </DialogContent>
    </Dialog>
  );
}
