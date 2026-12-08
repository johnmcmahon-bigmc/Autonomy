import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Node, Edge } from '@xyflow/react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Database, XCircle, Info } from "@/components/icons/ds";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { ConditionsIcon, CustomSparklesIcon } from './icons/FlowIcons';
import { AvailableDataPanel, appendPillToSegments } from './SidebarDataTokens';
import { getAvailableVariables, getSchemaType } from '@/lib/variableResolver';
import type { CanvasVariable } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import { ThinkPillEditor } from './ThinkPillEditor';
import type { Segment } from '@/types/thinkNode';
import {
  RouterOperator,
  RouterDataType,
  OPERATORS_BY_TYPE,
  OPERATOR_LABELS,
  NEEDS_NO_VALUE,
  NEEDS_TWO_VALUES,
  groupColor,
} from '@/types/routerNode';
import { cn } from '@/lib/utils';

// ── MetaLabel ──────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Types ──────────────────────────────────────────────────────────────────────

export interface ConditionRule {
  variableId: string;
  variableLabel: string;
  variableToken: string;
  variableGroup: string;
  operator: RouterOperator | '';
  value: string;
  valueTo: string;
  dataType: RouterDataType;
}

interface ConditionsNodeModalProps {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

function defaultRule(): ConditionRule {
  return {
    variableId: '',
    variableLabel: '',
    variableToken: '',
    variableGroup: '',
    operator: '',
    value: '',
    valueTo: '',
    dataType: 'text',
  };
}

function serializeCondition(rule: ConditionRule): string {
  if (!rule.variableId || !rule.operator) return '';
  const opLabel = OPERATOR_LABELS[rule.operator as RouterOperator] ?? rule.operator;
  const valuePart = rule.operator !== 'has_any_value' ? rule.value : '';
  const valueToPart = rule.valueTo ? ` to ${rule.valueTo}` : '';
  return `${rule.variableLabel} ${opLabel} ${valuePart}${valueToPart}`.trim();
}

// ── Component ──────────────────────────────────────────────────────────────────

export function ConditionsNodeModal({
  node,
  nodes,
  edges,
  open,
  onClose,
  onSave,
}: ConditionsNodeModalProps) {
  const [label, setLabel] = useState('Condition');
  const [conditionRule, setConditionRule] = useState<ConditionRule>(defaultRule);
  const [ifLabel, setIfLabel] = useState('TRUE');
  const [elseLabel, setElseLabel] = useState('FALSE');
  const [showValidation, setShowValidation] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // Agentic Logic state
  const [agenticMode, setAgenticMode] = useState(false);
  const [agenticSegments, setAgenticSegments] = useState<Segment[]>([]);

  // Variable picker portal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerAnchorRect, setPickerAnchorRect] = useState<DOMRect | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const pickerRef = useRef<HTMLDivElement>(null);
  const variableButtonRef = useRef<HTMLButtonElement>(null);

  // ── Hydrate from node data ─────────────────────────────────────────────────
  useEffect(() => {
    if (node) {
      const d = node.data as Record<string, unknown>;
      setLabel((d.label as string) ?? 'Condition');
      setConditionRule((d.conditionRule as ConditionRule) ?? defaultRule());
      setIfLabel((d.ifLabel as string) ?? 'TRUE');
      setElseLabel((d.elseLabel as string) ?? 'FALSE');
      setShowValidation(false);
      setOpenGroups({});
      setPickerOpen(false);
      setPickerSearch('');
      setAgenticMode((d.agenticMode as boolean) ?? false);
      const savedSegs = d.agenticSegments as Segment[] | undefined;
      const savedPromptStr = d.agenticPrompt as string | undefined;
      setAgenticSegments(savedSegs?.length ? savedSegs : savedPromptStr ? [{ type: 'text' as const, value: savedPromptStr }] : []);
    }
  }, [node?.id]);

  // ── Upstream variable discovery ────────────────────────────────────────────
  const upstreamIds = node ? getUpstreamNodeIds(node.id, edges) : new Set<string>();
  const upstreamNodes = nodes.filter(n => upstreamIds.has(n.id));

  const dataSources = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => (n.data as Record<string, unknown>).source as string)
    .filter(Boolean);

  const baseVars = getAvailableVariables(dataSources, upstreamNodes);

  const upstreamThinkVars: CanvasVariable[] = upstreamNodes
    .filter(n => n.type === 'thinkNode' || n.type === 'intelligenceNode')
    .map(n => ({
      group: 'Think Outputs',
      label: ((n.data as Record<string, unknown>).label as string) || 'Think Node',
      token: `{{think.${n.id}.output}}`,
    }));

  const upstreamDataSourceVars: CanvasVariable[] = upstreamNodes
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

  const allPanelVars: CanvasVariable[] = [...baseVars, ...upstreamThinkVars, ...upstreamDataSourceVars];

  const panelGrouped = allPanelVars.reduce<Record<string, CanvasVariable[]>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  // Filtered picker list
  const filteredVars = pickerSearch.trim()
    ? allPanelVars.filter(v =>
        v.label.toLowerCase().includes(pickerSearch.toLowerCase()) ||
        v.group.toLowerCase().includes(pickerSearch.toLowerCase()),
      )
    : allPanelVars;

  const pickerGrouped = filteredVars.reduce<Record<string, CanvasVariable[]>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  // ── Picker portal outside-click close ─────────────────────────────────────
  useEffect(() => {
    if (!pickerOpen) return;
    function handleClick(e: MouseEvent) {
      const target = e.target as globalThis.Node;
      if (
        pickerRef.current && !pickerRef.current.contains(target as unknown as globalThis.Node) &&
        variableButtonRef.current && !variableButtonRef.current.contains(target as unknown as globalThis.Node)
      ) {
        setPickerOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [pickerOpen]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleVariableSelect = useCallback((v: CanvasVariable) => {
    const variableId = v.token.replace(/^\{\{/, '').replace(/\}\}$/, '');
    // Prefer explicit schemaType from variable definition, fall back to regex inference
    const dataType = v.schemaType ?? getSchemaType(v.token, allPanelVars);
    setConditionRule(prev => ({
      ...prev,
      variableId,
      variableLabel: v.label,
      variableToken: v.token,
      variableGroup: v.group,
      dataType,
      operator: '',
      value: '',
      valueTo: '',
    }));
    setPickerOpen(false);
    setPickerSearch('');
  }, [allPanelVars]);

  const handleVariableSlotClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    if (conditionRule.variableId) {
      // Reset the variable
      setConditionRule(defaultRule());
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setPickerAnchorRect(rect);
    setPickerOpen(o => !o);
  }, [conditionRule.variableId]);

  const patchRule = useCallback(<K extends keyof ConditionRule>(key: K, value: ConditionRule[K]) => {
    setConditionRule(prev => ({ ...prev, [key]: value }));
  }, []);

  // ── Validation ─────────────────────────────────────────────────────────────
  function isValid(): boolean {
    if (agenticMode) {
      // Agentic mode only needs a prompt
      return agenticSegments.some(s => s.type === 'pill' || (s.type === 'text' && s.value?.trim()));
    }
    if (!conditionRule.variableId || !conditionRule.operator) return false;
    if (NEEDS_NO_VALUE.includes(conditionRule.operator as RouterOperator)) return true;
    return conditionRule.value.trim() !== '';
  }

  // ── Save ───────────────────────────────────────────────────────────────────
  function handleSave() {
    if (!node) return;
    if (!isValid()) {
      setShowValidation(true);
      return;
    }
    const agenticPromptStr = agenticSegments.map(s => s.type === 'text' ? (s.value ?? '') : (s.resolvedPath ?? '')).join('');
    onSave(node.id, {
      label,
      conditionRule,
      ifLabel,
      elseLabel,
      condition: agenticMode ? '[Agentic] ' + agenticPromptStr.slice(0, 60) : serializeCondition(conditionRule),
      agenticMode,
      agenticPrompt: agenticPromptStr,
      agenticSegments,
    });
  }

  // ── Derived ────────────────────────────────────────────────────────────────
  const operatorOptions = OPERATORS_BY_TYPE[conditionRule.dataType || 'text'];
  const needsNoValue = conditionRule.operator
    ? NEEDS_NO_VALUE.includes(conditionRule.operator as RouterOperator)
    : false;
  const needsTwoValues = conditionRule.operator
    ? NEEDS_TWO_VALUES.includes(conditionRule.operator as RouterOperator)
    : false;
  const isCommaList =
    conditionRule.operator === 'is_any_of' || conditionRule.operator === 'is_none_of';
  const isBetween = conditionRule.operator === 'is_between';

  const varColor = conditionRule.variableGroup
    ? groupColor(conditionRule.variableGroup)
    : '#918EB1';

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent
        hideCloseButton
        className={cn(
          'sm:max-w-[760px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]',
        )}
      >
        <DialogTitle className="sr-only">Conditions Node Configuration</DialogTitle>
        <DialogDescription className="sr-only">
          Configure the If / Else node — define a single condition rule. The flow splits TRUE or FALSE.
        </DialogDescription>

        <div className="flex" style={{ height: '82vh', maxHeight: '82vh' }}>
          {/* ── Left column ───────────────────────────────────────────────── */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-ds-12 bg-white border border-black/8 shadow-[0_2px_8px_rgba(0,0,0,0.08)] flex items-center justify-center p-1.5 shrink-0">
                  <span className="text-[#c9201d]">
                    <ConditionsIcon className="w-5 h-5" />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[15px] font-black text-foreground tracking-tight">If / Else</p>
                    <span className={cn(
                      'text-[10px] font-bold tracking-[0.12em] rounded-full px-2 py-0.5 uppercase border',
                      agenticMode
                        ? 'text-[#594CE8] bg-[#594CE8]/10 border-[#594CE8]/25'
                        : 'text-[#c9201d] bg-[#c9201d]/10 border-[#c9201d]/25',
                    )}>
                      {agenticMode ? 'AI Gate' : 'Binary Gate'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Define a single rule — the flow splits TRUE or FALSE.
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

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto">
              <div className="px-6 py-5 flex flex-col gap-5">

                {/* Label */}
                <div>
                  <MetaLabel>Label</MetaLabel>
                  <Input
                    value={label}
                    onChange={e => setLabel(e.target.value)}
                    onKeyDown={e => e.stopPropagation()}
                    placeholder="e.g. High-Value Deal?"
                    className="mt-1.5 h-9 text-sm"
                  />
                </div>

                {/* Evaluation Mode Toggle */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAgenticMode(false)}
                    className={cn(
                      'flex-1 rounded-ds-12 border px-3 py-2.5 text-left transition-all flex items-start gap-2.5',
                      !agenticMode
                        ? 'border-[#c9201d] bg-[#c9201d]/5 shadow-[0_0_0_1px_rgba(239,68,68,0.15)]'
                        : 'border-border bg-white hover:border-[#c9201d]/40',
                    )}
                  >
                    <VeeCircleCheck
                      className={cn(
                        'w-4 h-4 mt-0.5 shrink-0',
                        !agenticMode ? 'text-[#c9201d]' : 'text-muted-foreground',
                      )}
                    />
                    <div className="min-w-0">
                      <p className={cn('text-xs font-bold', !agenticMode ? 'text-[#c9201d]' : 'text-foreground')}>
                        Rule-Based
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">
                        Deterministic — exact variable checks
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgenticMode(true)}
                    className={cn(
                      'flex-1 rounded-ds-12 border px-3 py-2.5 text-left transition-all flex items-start gap-2.5',
                      agenticMode
                        ? 'border-[#594CE8] bg-[#594CE8]/5 shadow-[0_0_0_1px_rgba(245,158,11,0.15)]'
                        : 'border-border bg-white hover:border-[#594CE8]/40',
                    )}
                  >
                    <CustomSparklesIcon
                      className={cn(
                        'w-4 h-4 mt-0.5 shrink-0',
                        agenticMode ? 'text-[#594CE8]' : 'text-muted-foreground',
                      )}
                      color="currentColor"
                    />
                    <div className="min-w-0">
                      <p className={cn('text-xs font-bold', agenticMode ? 'text-[#594CE8]' : 'text-foreground')}>
                        Agentic Logic
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">
                        AI-evaluated — natural language reasoning
                      </p>
                    </div>
                  </button>
                </div>

                {/* ── Agentic Mode Panel ─────────────────────────────────── */}
                {agenticMode && (
                  <div className="rounded-ds-12 border border-[#594CE8]/30 bg-[#594CE8]/[0.02]">
                    <div className="px-4 py-3 border-b border-[#594CE8]/20 bg-[#594CE8]/5 rounded-t-xl flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 bg-[#594CE8] text-corp-violet-white text-[10px] font-bold tracking-[0.12em] uppercase rounded-full px-2.5 py-1">
                        <CustomSparklesIcon className="w-3 h-3" color="currentColor" />
                        AI Evaluation
                      </span>
                      <span className="text-xs text-muted-foreground">Describe what makes this TRUE</span>
                    </div>

                    <div className="p-4 flex flex-col gap-3">
                      <MetaLabel>Evaluation Prompt</MetaLabel>
                      <ThinkPillEditor
                        segments={agenticSegments}
                        onChange={setAgenticSegments}
                        variables={allPanelVars}
                        placeholder={"e.g. Evaluate whether this deal shows signs of competitive displacement.\n\nConsider: deal stage, recent activity, mentions of competitor products..."}
                        rows={4}
                        className="rounded-ds-8 border border-[#594CE8]/40 focus-within:border-[#594CE8] focus-within:ring-2 focus-within:ring-[#594CE8]/30"
                      />
                      <p className="text-[10px] text-muted-foreground leading-snug">
                        Type <code className="bg-muted px-0.5 rounded text-[9px]">@</code> to insert a variable, or click <strong>+</strong> in the sidebar.
                      </p>

                      {/* Agentic validation warning */}
                      {showValidation && !isValid() && agenticMode && (
                        <p className="text-[11px] text-[#594CE8] flex items-center gap-1 mt-1">
                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                          Please provide an evaluation prompt for the AI to assess.
                        </p>
                      )}

                      {/* Info banner */}
                      <div className="flex items-start gap-2 rounded-ds-8 bg-[#F5F3FF] border border-[#E1DBFF]/50 px-3 py-2.5 mt-1">
                        <Info className="w-3.5 h-3.5 text-[#594CE8] shrink-0 mt-0.5" />
                        <p className="text-[10px] text-[#594CE8] leading-snug">
                          Agentic evaluation uses an LLM to assess the condition. Results include
                          a <strong>reasoning trace</strong> stored in the execution log for auditability.
                          This may add 2–5 s latency per evaluation.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Rule-Based Panel ───────────────────────────────────── */}
                {!agenticMode && (
                <>
                <div className="rounded-ds-12 border border-[#c9201d]/30 bg-[#c9201d]/[0.02]">
                  {/* Card header strip */}
                  <div className="px-4 py-3 border-b border-[#c9201d]/20 bg-[#c9201d]/5 rounded-t-xl flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 bg-[#c9201d] text-corp-violet-white text-[10px] font-bold tracking-[0.12em] uppercase rounded-full px-2.5 py-1">
                      <VeeCircleCheck className="w-3 h-3" />
                      IF
                    </span>
                    <span className="text-xs text-muted-foreground">the following is true…</span>
                  </div>

                  {/* Card body */}
                  <div className="p-4 flex flex-col gap-3">
                    <MetaLabel>Condition</MetaLabel>

                    {/* Sentence builder row */}
                    <div className="flex items-center gap-2 flex-wrap">

                      {/* Variable slot */}
                      <button
                        ref={variableButtonRef}
                        type="button"
                        onClick={handleVariableSlotClick}
                        className={cn(
                          'h-8 rounded-ds-8 px-3 text-xs font-semibold transition-all min-w-[120px] flex items-center gap-1.5',
                          conditionRule.variableId
                            ? 'border'
                            : 'border border-dashed border-border/60 text-muted-foreground hover:border-[#c9201d]/50 hover:text-[#c9201d]',
                        )}
                        style={
                          conditionRule.variableId
                            ? {
                                backgroundColor: `${varColor}1A`,
                                color: varColor,
                                borderColor: `${varColor}4D`,
                              }
                            : {}
                        }
                      >
                        {conditionRule.variableId ? (
                          <>
                            <span className="truncate max-w-[140px]">{conditionRule.variableLabel}</span>
                            <X className="w-3 h-3 shrink-0 opacity-60" />
                          </>
                        ) : (
                          <>
                            <span className="text-[11px] font-bold">+</span>
                            <span>Variable</span>
                          </>
                        )}
                      </button>

                      {/* Data type chip */}
                      {conditionRule.variableId && (
                        <span className="text-[9px] font-bold tracking-wider uppercase text-muted-foreground bg-muted/60 border border-border/40 rounded-md px-1.5 py-0.5 select-none">
                          {conditionRule.dataType}
                        </span>
                      )}

                      {/* Operator dropdown */}
                      <Select
                        value={conditionRule.operator}
                        onValueChange={val => {
                          patchRule('operator', val as RouterOperator);
                          patchRule('value', '');
                          patchRule('valueTo', '');
                        }}
                        disabled={!conditionRule.variableId}
                      >
                        <SelectTrigger className="h-8 text-xs w-auto min-w-[130px] gap-1">
                          <SelectValue placeholder="Select operator…" />
                        </SelectTrigger>
                        <SelectContent>
                          {operatorOptions.map(op => (
                            <SelectItem key={op} value={op} className="text-xs">
                              {OPERATOR_LABELS[op]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      {/* Value inputs */}
                      {conditionRule.operator && !needsNoValue && (
                        <>
                          <Input
                            className="h-8 text-xs w-32"
                            placeholder={isCommaList ? 'val1, val2…' : isBetween ? 'From…' : 'Value…'}
                            value={conditionRule.value}
                            onChange={e => patchRule('value', e.target.value)}
                            onKeyDown={e => e.stopPropagation()}
                          />
                          {isBetween && (
                            <>
                              <span className="text-xs text-muted-foreground">to</span>
                              <Input
                                className="h-8 text-xs w-32"
                                placeholder="To…"
                                value={conditionRule.valueTo}
                                onChange={e => patchRule('valueTo', e.target.value)}
                                onKeyDown={e => e.stopPropagation()}
                              />
                            </>
                          )}
                          {isCommaList && (
                            <span className="text-[10px] text-muted-foreground">comma-separated</span>
                          )}
                        </>
                      )}
                    </div>

                    {/* Validation warning */}
                    {showValidation && !isValid() && !agenticMode && (
                      <p className="text-[11px] text-[#c9201d] flex items-center gap-1 mt-1">
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        Please select a variable, operator{!needsNoValue ? ', and value' : ''} to continue.
                      </p>
                    )}
                  </div>
                </div>

                {/* Visual OTHERWISE block */}
                <div className="flex flex-col items-center gap-0 -mt-1">
                  <div className="w-px h-4 bg-border/40" />
                  <div className="rounded-ds-12 border border-border/40 bg-muted/20 px-4 py-3 w-full flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 bg-[#918EB1] text-corp-violet-white text-[10px] font-bold tracking-[0.12em] uppercase rounded-full px-2.5 py-1">
                      <XCircle className="w-3 h-3" />
                      OTHERWISE
                    </span>
                    <span className="text-xs text-muted-foreground">the FALSE path continues…</span>
                  </div>
                </div>
                </>
                )}
                {/* Branch output labels */}
                <div>
                  <MetaLabel>Branch Output Labels</MetaLabel>
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <VeeCircleCheck className="w-3 h-3 text-[#52c49d]" />
                        <span className="text-[11px] font-semibold text-[#52c49d]">TRUE Branch</span>
                      </div>
                      <Input
                        value={ifLabel}
                        onChange={e => setIfLabel(e.target.value)}
                        onKeyDown={e => e.stopPropagation()}
                        placeholder="e.g. TRUE"
                        className="h-8 text-xs border-[#E1DBFF] focus-visible:ring-[#52c49d]/30"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <XCircle className="w-3 h-3 text-[#c9201d]" />
                        <span className="text-[11px] font-semibold text-[#c9201d]">FALSE Branch</span>
                      </div>
                      <Input
                        value={elseLabel}
                        onChange={e => setElseLabel(e.target.value)}
                        onKeyDown={e => e.stopPropagation()}
                        placeholder="e.g. FALSE"
                        className="h-8 text-xs border-[#E1DBFF] focus-visible:ring-[#c9201d]/30"
                      />
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-end gap-3 shrink-0">
              <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={showValidation && !isValid()}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold min-w-[110px] h-9 rounded-[999px] text-xs shadow-[0_2px_8px_rgba(89,76,232,0.3)]"
              >
                Save Rule
              </Button>
            </div>
          </div>

          {/* ── Right: Available Data sidebar ─────────────────────────────── */}
          <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] overflow-y-auto px-5 py-5 flex flex-col gap-4">
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <Database className="w-3.5 h-3.5 text-[#594CE8]" />
                <MetaLabel>Available Data</MetaLabel>
              </div>

              {allPanelVars.length === 0 ? (
                <p className="text-[11px] text-muted-foreground italic leading-snug">
                  No upstream data connected. Add a Data Source node upstream to see variables.
                </p>
              ) : (
                <AvailableDataPanel
                  groupedVars={panelGrouped}
                  openGroups={openGroups}
                  onToggleGroup={group => setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }))}
                  onInsertVariable={v => {
                    if (agenticMode) {
                      setAgenticSegments(prev => appendPillToSegments(prev, v));
                    } else {
                      const variable = allPanelVars.find(p => p.token === v.token);
                      if (variable) handleVariableSelect(variable);
                    }
                  }}
                />
              )}
            </div>

            <p className="text-[10px] text-muted-foreground mt-auto pt-3 border-t border-border/30">
              {agenticMode
                ? <>Click <strong>+</strong> to insert a variable token into your prompt.</>
                : <>Click <strong>+</strong> or the variable slot button to pick a field for the condition.</>
              }
            </p>
          </div>
        </div>
      </DialogContent>

      {/* ── Variable picker portal ─────────────────────────────────────────── */}
      {pickerOpen && pickerAnchorRect &&
        createPortal(
          <div
            ref={pickerRef}
            className="fixed z-[9999] bg-white rounded-ds-12 border border-border shadow-[0_4px_24px_rgba(0,0,0,0.12)] w-64 flex flex-col overflow-hidden"
            style={{
              top: pickerAnchorRect.bottom + 6,
              left: pickerAnchorRect.left,
            }}
          >
            {/* Search */}
            <div className="px-3 py-2 border-b border-border/40">
              <Input
                autoFocus
                className="h-7 text-xs"
                placeholder="Search variables…"
                value={pickerSearch}
                onChange={e => setPickerSearch(e.target.value)}
                onKeyDown={e => e.stopPropagation()}
              />
            </div>

            {/* Grouped variable list */}
            <div className="overflow-y-auto max-h-64 py-1">
              {Object.keys(pickerGrouped).length === 0 ? (
                <p className="text-[11px] text-muted-foreground italic px-3 py-3">No variables found.</p>
              ) : (
                Object.entries(pickerGrouped).map(([group, vars]) => (
                  <div key={group}>
                    <div className="px-3 py-1.5 flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0 inline-block"
                        style={{ backgroundColor: groupColor(group) }}
                      />
                      <span className="text-[9px] font-black uppercase tracking-[0.15em] text-muted-foreground">
                        {group}
                      </span>
                    </div>
                    {vars.map(v => {
                      const vType = v.schemaType ?? getSchemaType(v.token, allPanelVars);
                      const typeLabel = vType === 'number' ? '#' : vType === 'date' ? '📅' : vType === 'list' ? '[ ]' : 'Aa';
                      return (
                        <button
                          key={v.token}
                          type="button"
                          onClick={() => handleVariableSelect(v)}
                          className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-muted/50 transition-colors flex items-center gap-2 pl-6"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: groupColor(group) }}
                          />
                          <span className="flex-1 truncate">{v.label}</span>
                          <span className="text-[9px] font-mono text-muted-foreground/60 shrink-0">
                            {typeLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body,
        )
      }
    </Dialog>
  );
}
