/**
 * RouterBranchCard — one sortable branch card within the Router v2 modal.
 *
 * Renders:
 *  - Header: drag handle + colour dot + handle-label input + delete
 *  - AND / OR toggle (when ≥ 2 conditions)
 *  - Condition rows: [Variable pill] [Operator select] [Value input(s)] [× delete]
 *  - "+ Add condition" button
 */

import { useState, useRef, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2, AlertTriangle } from "@/components/icons/ds";
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { CanvasVariable } from '@/lib/variableResolver';
import {
  ROUTE_COLORS,
  OPERATOR_LABELS,
  OPERATORS_BY_TYPE,
  NEEDS_NO_VALUE,
  NEEDS_TWO_VALUES,
  groupColor,
  inferDataType,
  newId,
  type RouterBranch,
  type RouterConditionRow,
  type RouterDataType,
  type RouterOperator,
} from '@/types/routerNode';

// ── Variable picker (Radix Popover) ────────────────────────────────────────────
//
// Previously this used a hand-rolled React portal + backdrop, which did not
// work reliably inside a Radix Dialog: clicks on portaled content outside the
// DialogContent are treated as "outside" by Radix's `onPointerDownOutside`
// handler, so the first click either closed the dialog or was swallowed before
// the item's onSelect could fire. Radix Popover is purpose-built for this
// nested case — it coordinates with the parent Dialog so selections stick and
// outside-clicks close the popover without unmounting the modal.

interface VarPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variables: CanvasVariable[];
  onSelect: (v: CanvasVariable) => void;
  trigger: React.ReactNode;
}

function VarPicker({ open, onOpenChange, variables, onSelect, trigger }: VarPickerProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const filtered = query.trim()
    ? variables.filter(v =>
        v.label.toLowerCase().includes(query.toLowerCase()) ||
        v.group.toLowerCase().includes(query.toLowerCase()),
      )
    : variables;

  // Group by source
  const grouped: Record<string, CanvasVariable[]> = {};
  for (const v of filtered) {
    if (!grouped[v.group]) grouped[v.group] = [];
    grouped[v.group].push(v);
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        className="p-0 w-[260px] max-h-[280px] overflow-hidden bg-popover border border-border rounded-ds-12 shadow-card-lg"
        onOpenAutoFocus={e => e.preventDefault()}
      >
        <div className="max-h-[280px] overflow-y-auto">
          {/* Search */}
          <div className="p-2 border-b border-border/50 bg-muted/20 sticky top-0 z-10">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search variables…"
              className="w-full text-xs bg-background border border-border/50 rounded-ds-8 px-2 py-1 outline-none focus:border-primary/50"
            />
          </div>
          {variables.length === 0 ? (
            <p className="text-xs text-muted-foreground p-3 text-center">
              No upstream data connected
            </p>
          ) : Object.keys(grouped).length === 0 ? (
            <p className="text-xs text-muted-foreground p-3 text-center">No variables match</p>
          ) : (
            Object.entries(grouped).map(([group, vars]) => (
              <div key={group}>
                <p
                  className="text-[9px] font-semibold uppercase tracking-wider px-2.5 pt-1.5 pb-0.5"
                  style={{ color: groupColor(group) }}
                >
                  {group}
                </p>
                {vars.map(v => (
                  <button
                    key={v.token}
                    type="button"
                    className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-accent/50 transition-colors flex items-center justify-between gap-2"
                    onClick={() => {
                      onSelect(v);
                      onOpenChange(false);
                    }}
                  >
                    <span className="font-medium text-foreground truncate">{v.label}</span>
                    <code className="text-[10px] text-muted-foreground bg-muted rounded px-1 shrink-0 max-w-[130px] truncate">
                      {v.token}
                    </code>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ── Condition row ──────────────────────────────────────────────────────────────

interface ConditionRowProps {
  row: RouterConditionRow;
  logicConnector: 'AND' | 'OR' | null;  // null = last/only row
  variables: CanvasVariable[];
  onChange: (row: RouterConditionRow) => void;
  onDelete: () => void;
  showValidation: boolean;
}

function ConditionRow({ row, logicConnector, variables, onChange, onDelete, showValidation }: ConditionRowProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const availableOps: RouterOperator[] = OPERATORS_BY_TYPE[row.dataType] ?? OPERATORS_BY_TYPE.text;

  function handleVariableSelect(v: CanvasVariable) {
    const newDataType = inferDataType(v.token.replace(/\{\{|\}\}/g, ''));
    // Reset operator when variable changes if it's no longer applicable
    const ops = OPERATORS_BY_TYPE[newDataType];
    const currentOp = row.operator as RouterOperator;
    const validOp = ops.includes(currentOp) ? currentOp : '' as const;
    onChange({
      ...row,
      variableId: v.token.replace(/\{\{|\}\}/g, ''),
      variableLabel: v.label,
      variableToken: v.token,
      variableGroup: v.group,
      dataType: newDataType,
      operator: validOp,
      value: '',
      valueTo: '',
    });
  }

  const hasVariable = Boolean(row.variableId);
  const needsNoValue = row.operator && NEEDS_NO_VALUE.includes(row.operator as RouterOperator);
  const needsTwoValues = row.operator && NEEDS_TWO_VALUES.includes(row.operator as RouterOperator);
  const isBetween = row.operator === 'is_between';

  const missingVariable = showValidation && !hasVariable;
  const missingOp = showValidation && hasVariable && !row.operator;
  const missingValue = showValidation && hasVariable && row.operator && !needsNoValue && !row.value.trim();
  const missingValueTo = showValidation && needsTwoValues && !isBetween && !row.valueTo?.trim();

  return (
    <div className="space-y-1.5">
      <div className="flex items-start gap-1.5">
        {/* Variable slot */}
        <div className="flex-shrink-0">
          <VarPicker
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            variables={variables}
            onSelect={handleVariableSelect}
            trigger={
              <button
                type="button"
                className={cn(
                  'h-8 px-2.5 rounded-ds-8 border text-xs font-medium transition-all whitespace-nowrap',
                  hasVariable
                    ? 'border-transparent text-corp-violet-white shadow-sm'
                    : 'border-dashed border-border/70 text-muted-foreground bg-muted/20 hover:border-primary/40 hover:text-primary',
                  missingVariable && 'ring-2 ring-[#c9201d] border-[#c9201d]',
                )}
                style={hasVariable ? { backgroundColor: groupColor(row.variableGroup) } : {}}
              >
                {hasVariable ? row.variableLabel : '+ variable'}
              </button>
            }
          />
        </div>

        {/* Operator select */}
        <Select
          value={row.operator}
          onValueChange={op => onChange({ ...row, operator: op as RouterOperator, value: '', valueTo: '' })}
          disabled={!hasVariable}
        >
          <SelectTrigger
            className={cn(
              'h-8 text-xs w-[140px] flex-shrink-0',
              missingOp && 'ring-2 ring-[#c9201d]',
            )}
          >
            <SelectValue placeholder="operator…" />
          </SelectTrigger>
          <SelectContent>
            {availableOps.map(op => (
              <SelectItem key={op} value={op} className="text-xs">
                {OPERATOR_LABELS[op]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Value input(s) */}
        {!needsNoValue && (
          <div className="flex items-center gap-1 flex-1 min-w-0">
            <Input
              className={cn('h-8 text-xs flex-1 min-w-0', missingValue && 'ring-2 ring-[#c9201d]')}
              placeholder={isBetween ? 'from…' : needsTwoValues ? 'values (comma-sep)…' : 'value…'}
              value={row.value}
              onChange={e => onChange({ ...row, value: e.target.value })}
              disabled={!hasVariable || !row.operator}
            />
            {isBetween && (
              <>
                <span className="text-[10px] text-muted-foreground shrink-0">–</span>
                <Input
                  className={cn('h-8 text-xs w-20 shrink-0', missingValueTo && 'ring-2 ring-[#c9201d]')}
                  placeholder="to…"
                  value={row.valueTo ?? ''}
                  onChange={e => onChange({ ...row, valueTo: e.target.value })}
                />
              </>
            )}
            {needsTwoValues && !isBetween && row.operator && (
              <p className="text-[10px] text-muted-foreground shrink-0 whitespace-nowrap">comma-sep</p>
            )}
          </div>
        )}
        {needsNoValue && <div className="flex-1" />}

        {/* Delete row */}
        <button
          type="button"
          onClick={onDelete}
          className="h-8 w-8 flex-shrink-0 flex items-center justify-center rounded-ds-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          aria-label="Remove condition"
        >
          <span className="text-sm leading-none">×</span>
        </button>
      </div>

      {/* Logic connector badge */}
      {logicConnector && (
        <div className="flex items-center gap-1.5 pl-1">
          <div className="w-px h-3 bg-border/50 ml-2" />
          <span className="text-[9px] font-black uppercase tracking-[0.15em] text-muted-foreground/60 bg-muted/40 rounded px-1.5 py-0.5">
            {logicConnector}
          </span>
        </div>
      )}
    </div>
  );
}

// ── Branch card ────────────────────────────────────────────────────────────────

export interface RouterBranchCardProps {
  branch: RouterBranch;
  index: number;
  variables: CanvasVariable[];
  onChange: (branch: RouterBranch) => void;
  onDelete: () => void;
  hasConflict: boolean;
  showValidation: boolean;
}

export function RouterBranchCard({
  branch,
  index,
  variables,
  onChange,
  onDelete,
  hasConflict,
  showValidation,
}: RouterBranchCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: branch.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const dotColor = ROUTE_COLORS[index % ROUTE_COLORS.length];

  function updateCondition(rowIdx: number, updated: RouterConditionRow) {
    const conditions = [...branch.conditions];
    conditions[rowIdx] = updated;
    onChange({ ...branch, conditions });
  }

  function deleteCondition(rowIdx: number) {
    const conditions = branch.conditions.filter((_, i) => i !== rowIdx);
    onChange({ ...branch, conditions });
  }

  function addCondition() {
    onChange({
      ...branch,
      conditions: [
        ...branch.conditions,
        {
          id: newId(),
          variableId: '',
          variableLabel: '',
          variableToken: '',
          variableGroup: '',
          operator: '',
          value: '',
          dataType: 'text' as RouterDataType,
        },
      ],
    });
  }

  const missingHandleLabel = showValidation && !branch.handleLabel.trim();
  const missingConditions = showValidation && branch.conditions.length === 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'rounded-ds-12 border bg-white overflow-hidden mb-3',
        hasConflict
          ? 'border-[#594CE8]/60 ring-2 ring-[#594CE8]/40'
          : missingConditions
            ? 'border-[#c9201d]/70 ring-2 ring-[#E1DBFF]/50'
            : 'border-border/60',
      )}
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-border/40 bg-muted/10">
        {/* Drag handle */}
        <button
          type="button"
          className="text-muted-foreground/50 hover:text-muted-foreground cursor-grab active:cursor-grabbing touch-none"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>

        {/* Colour dot + branch number */}
        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: dotColor }} />
        <span className="text-[10px] font-bold text-muted-foreground shrink-0">
          {index + 1}
        </span>

        {/* Handle label */}
        <Input
          className={cn(
            'h-7 text-xs flex-1 min-w-0 font-semibold border-transparent bg-transparent focus:bg-white focus:border-border/60',
            missingHandleLabel && 'border-[#c9201d] ring-1 ring-[#c9201d]',
          )}
          value={branch.handleLabel}
          onChange={e => onChange({ ...branch, handleLabel: e.target.value })}
          placeholder="Branch name…"
        />

        {/* Conflict badge */}
        {hasConflict && (
          <div title="This branch has identical conditions to another branch — only the first matching one will fire.">
            <AlertTriangle className="h-3.5 w-3.5 text-[#594CE8] shrink-0" />
          </div>
        )}

        {/* Delete branch */}
        <button
          type="button"
          onClick={onDelete}
          className="h-7 w-7 flex items-center justify-center rounded-ds-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
          aria-label="Delete branch"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Body — conditions */}
      <div className="px-3 py-3 space-y-1">
        {/* AND/OR toggle — only shown when ≥ 2 conditions */}
        {branch.conditions.length >= 2 && (
          <div className="flex items-center gap-1.5 mb-2">
            <span className="text-[10px] text-muted-foreground">Match</span>
            {(['AND', 'OR'] as const).map(logic => (
              <button
                key={logic}
                type="button"
                onClick={() => onChange({ ...branch, conditionLogic: logic })}
                className={cn(
                  'text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors',
                  branch.conditionLogic === logic
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted/50 text-muted-foreground hover:bg-muted',
                )}
              >
                {logic}
              </button>
            ))}
            <span className="text-[10px] text-muted-foreground">conditions</span>
          </div>
        )}

        {/* Condition rows */}
        {branch.conditions.map((row, rowIdx) => (
          <ConditionRow
            key={row.id}
            row={row}
            logicConnector={rowIdx < branch.conditions.length - 1 ? branch.conditionLogic : null}
            variables={variables}
            onChange={updated => updateCondition(rowIdx, updated)}
            onDelete={() => deleteCondition(rowIdx)}
            showValidation={showValidation}
          />
        ))}

        {/* Empty conditions warning */}
        {missingConditions && (
          <p className="text-[10px] text-[#c9201d] font-medium">Add at least one condition</p>
        )}

        {/* Add condition button */}
        <button
          type="button"
          onClick={addCondition}
          className="mt-1 text-[11px] text-primary/70 hover:text-primary font-medium flex items-center gap-1 transition-colors"
        >
          <span className="text-base leading-none">+</span> Add condition
        </button>
      </div>
    </div>
  );
}
