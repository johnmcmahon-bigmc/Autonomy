import { useState, useEffect, useCallback, useMemo } from 'react';
import type { Node, Edge } from '@xyflow/react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Database, MessageSquare, List, DollarSign, Eye, Filter, Plus, Trash2, Search, Hash, Calendar, ChevronRight, CheckSquare } from "@/components/icons/ds";
import { ListChecks, Type, ToggleLeft, Braces, Square } from "lucide-react";
import { DataFormatterIcon } from './icons/FlowIcons';
import { ThinkPillEditor } from './ThinkPillEditor';
import { AvailableDataPanel, buildPillFromInsert, appendPillToSegments } from './SidebarDataTokens';
import { getAvailableVariables } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import type { Segment } from '@/types/thinkNode';
import { serializeSegments } from '@/types/thinkNode';
import { getUserFields, getSchemaFields, type SchemaField, type SchemaFieldType } from '@/lib/integrationSchemaRegistry';
import {
  RouterOperator,
  RouterDataType,
  OPERATORS_BY_TYPE,
  OPERATOR_LABELS,
  NEEDS_NO_VALUE,
  NEEDS_TWO_VALUES,
  newId,
} from '@/types/routerNode';
import { cn } from '@/lib/utils';

// ── MetaLabel ─────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Types ─────────────────────────────────────────────────────────────────────

type FormatMode = 'message' | 'list' | 'value_cleaner' | 'schema_mapper' | 'array_filter';

/** A single filter criterion for array_filter mode */
export interface FilterCriterion {
  id: string;
  field: string;
  operator: RouterOperator | '';
  value: string;
  valueTo: string;
  dataType: RouterDataType;
}

function defaultCriterion(): FilterCriterion {
  return { id: newId(), field: '', operator: '', value: '', valueTo: '', dataType: 'text' };
}

interface DataFormatterNodeModalProps {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

const MODE_CARDS: {
  mode: FormatMode;
  icon: React.ReactNode;
  title: string;
  description: string;
}[] = [
  {
    mode: 'message',
    icon: <MessageSquare className="w-4 h-4" />,
    title: 'Message Builder',
    description: 'Write a message using data pills — for Slack, email, or handoffs.',
  },
  {
    mode: 'list',
    icon: <List className="w-4 h-4" />,
    title: 'List Maker',
    description: 'Turn an array into a bulleted or numbered list.',
  },
  {
    mode: 'value_cleaner',
    icon: <DollarSign className="w-4 h-4" />,
    title: 'Value Cleaner',
    description: 'Format dates, currencies, and percentages.',
  },
  {
    mode: 'schema_mapper',
    icon: <ListChecks className="w-4 h-4" />,
    title: 'Extract Specific Data',
    description: 'Strip away unnecessary data. Pick exactly which details you want to keep and pass forward.',
  },
  {
    mode: 'array_filter',
    icon: <Filter className="w-4 h-4" />,
    title: 'Filter Data',
    description: 'Drop irrelevant records from a list based on specific rules.',
  },
];

// ── Component ─────────────────────────────────────────────────────────────────

export function DataFormatterNodeModal({
  node,
  nodes,
  edges,
  open,
  onClose,
  onSave,
}: DataFormatterNodeModalProps) {
  const [label, setLabel] = useState('Data Formatter');
  const [formatMode, setFormatMode] = useState<FormatMode>('message');
  const [templateSegments, setTemplateSegments] = useState<Segment[]>([{ type: 'text', value: '' }]);
  const [listType, setListType] = useState<'bulleted' | 'numbered'>('bulleted');
  const [listSourceToken, setListSourceToken] = useState('');
  const [valueType, setValueType] = useState<'currency' | 'date' | 'percentage'>('currency');
  const [currencySymbol, setCurrencySymbol] = useState('£');
  const [valueToken, setValueToken] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // Array filter state
  const [filterSourceToken, setFilterSourceToken] = useState('');
  const [filterCriteria, setFilterCriteria] = useState<FilterCriterion[]>([defaultCriterion()]);
  const [filterLogic, setFilterLogic] = useState<'AND' | 'OR'>('AND');

  // Extract Specific Data state
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [schemaSearch, setSchemaSearch] = useState('');
  const [expandedJsonb, setExpandedJsonb] = useState<Record<string, boolean>>({});

  // ── Hydrate from node data ────────────────────────────────────────────────
  useEffect(() => {
    if (node) {
      const d = node.data as Record<string, unknown>;
      setLabel((d.label as string) ?? 'Data Formatter');
      setFormatMode((d.formatMode as FormatMode) ?? 'message');
      setTemplateSegments(
        (d.templateSegments as Segment[]) ?? [{ type: 'text', value: (d.template as string) ?? '' }],
      );
      setListType((d.listType as 'bulleted' | 'numbered') ?? 'bulleted');
      setListSourceToken((d.listSourceToken as string) ?? '');
      setValueType((d.valueType as 'currency' | 'date' | 'percentage') ?? 'currency');
      setCurrencySymbol((d.currencySymbol as string) ?? '£');
      setValueToken((d.valueToken as string) ?? '');
      setOpenGroups({});
      setFilterSourceToken((d.filterSourceToken as string) ?? '');
      setFilterCriteria((d.filterCriteria as FilterCriterion[]) ?? [defaultCriterion()]);
      setFilterLogic((d.filterLogic as 'AND' | 'OR') ?? 'AND');
      setSelectedFields((d.selectedFields as string[]) ?? []);
      setSchemaSearch('');
      setExpandedJsonb({});
    }
  }, [node?.id]);

  // ── Upstream discovery ────────────────────────────────────────────────────
  const upstreamIds = node ? getUpstreamNodeIds(node.id, edges) : new Set<string>();
  const upstreamNodes = nodes.filter(n => upstreamIds.has(n.id));

  const dataSources = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => (n.data as Record<string, unknown>).source as string)
    .filter(Boolean);

  const baseVars = getAvailableVariables(dataSources, upstreamNodes);

  const upstreamThinkVars = upstreamNodes
    .filter(n => n.type === 'thinkNode' || n.type === 'intelligenceNode')
    .map(n => ({
      group: 'Think Outputs',
      label: ((n.data as Record<string, unknown>).label as string) || 'Think Node',
      token: `{{think.${n.id}.output}}`,
    }));

  const upstreamDataSourceVars = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => {
      const d = n.data as Record<string, unknown>;
      return {
        group: (d.source as string) || (d.label as string) || 'Data',
        label: (d.taskLabel as string) || (d.label as string) || 'Data Source',
        token: `{{datasource.${n.id}.output}}`,
      };
    });

  // ── Upstream auto-detection for Extract Specific Data ─────────────────────
  const detectedUpstream = useMemo(() => {
    const dsNodes = upstreamNodes.filter(n => n.type === 'dataSourceNode');
    if (dsNodes.length === 0) return null;
    const d = dsNodes[0].data as Record<string, unknown>;
    const source = (d.source as string) || '';
    const object = (d.queryConfig as any)?.object
      ?? (d.parsedQuery as any)?.object
      ?? '';
    return {
      source,
      object,
      nodeLabel: (d.taskLabel as string) || (d.label as string) || source,
    };
  }, [upstreamNodes]);

  // Schema fields for the Visual Checklist
  const schemaFields = useMemo(() => {
    if (!detectedUpstream?.source || !detectedUpstream?.object) return [];
    return getUserFields(detectedUpstream.source, detectedUpstream.object);
  }, [detectedUpstream?.source, detectedUpstream?.object]);

  const filteredSchemaFields = useMemo(() => {
    if (!schemaSearch.trim()) return schemaFields;
    const q = schemaSearch.toLowerCase();
    return schemaFields.filter(
      f => f.label.toLowerCase().includes(q) || f.key.toLowerCase().includes(q),
    );
  }, [schemaFields, schemaSearch]);

  const allPanelVars = [...baseVars, ...upstreamThinkVars, ...upstreamDataSourceVars];
  const panelGrouped = allPanelVars.reduce<Record<string, typeof allPanelVars>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  // ── Insert variable into template ─────────────────────────────────────────
  const handleInsertVariable = useCallback(
    (v: { token: string; label: string; group: string }) => {
      setTemplateSegments(prev => appendPillToSegments(prev, v));
    },
    [],
  );

  // ── Save ──────────────────────────────────────────────────────────────────
  function handleSave() {
    if (!node) return;
    onSave(node.id, {
      label,
      formatMode,
      templateSegments,
      template: serializeSegments(templateSegments),
      listType,
      listSourceToken,
      valueType,
      currencySymbol,
      valueToken,
      filterSourceToken,
      filterCriteria,
      filterLogic,
      selectedFields,
      sourceIntegration: detectedUpstream?.source ?? '',
      sourceObject: detectedUpstream?.object ?? '',
    });
  }

  // ── Preview helper ────────────────────────────────────────────────────────
  function renderPreview() {
    switch (formatMode) {
      case 'message': {
        const text = serializeSegments(templateSegments);
        return text.trim() ? (
          <p className="text-[11px] text-foreground leading-relaxed break-words whitespace-pre-wrap">
            {text}
          </p>
        ) : (
          <p className="text-[11px] text-muted-foreground italic">
            Your message will appear here.
          </p>
        );
      }
      case 'list':
        return listType === 'bulleted' ? (
          <p className="text-[11px] text-foreground leading-relaxed whitespace-pre-wrap font-mono">
            {'• Item 1\n• Item 2\n• Item 3'}
          </p>
        ) : (
          <p className="text-[11px] text-foreground leading-relaxed whitespace-pre-wrap font-mono">
            {'1. Item 1\n2. Item 2\n3. Item 3'}
          </p>
        );
      case 'value_cleaner':
        if (valueType === 'currency')
          return (
            <p className="text-[11px] text-foreground font-mono">
              50000 → {currencySymbol || '£'}50,000.00
            </p>
          );
        if (valueType === 'date')
          return <p className="text-[11px] text-foreground font-mono">2024-01-15 → 15 Jan 2024</p>;
        return <p className="text-[11px] text-foreground font-mono">0.75 → 75%</p>;
      case 'schema_mapper': {
        if (selectedFields.length === 0) {
          return (
            <p className="text-[11px] text-muted-foreground italic">
              Select fields to see a preview.
            </p>
          );
        }
        // Build a sample object with only selected keys
        const sample: Record<string, string> = {};
        for (const key of selectedFields.slice(0, 6)) {
          const field = schemaFields.find(f => f.key === key);
          if (field) {
            if (field.type === 'numeric' || field.type === 'int') sample[key] = '…';
            else if (field.type === 'date') sample[key] = '2026-04-12';
            else if (field.type === 'bool') sample[key] = 'true';
            else if (field.type === 'jsonb') sample[key] = '{…}';
            else sample[key] = '…';
          } else {
            sample[key] = '…';
          }
        }
        const preview = JSON.stringify(sample, null, 2);
        const suffix = selectedFields.length > 6 ? `\n  // +${selectedFields.length - 6} more fields` : '';
        return (
          <pre className="text-[10px] text-foreground font-mono leading-relaxed whitespace-pre-wrap">
            {preview}{suffix}
          </pre>
        );
      }
      case 'array_filter': {
        const configured = filterCriteria.filter(c => c.field && c.operator);
        if (configured.length === 0) {
          return (
            <p className="text-[11px] text-muted-foreground italic">
              Filtered array will appear here.
            </p>
          );
        }
        const desc = configured
          .map(c => `${c.field} ${OPERATOR_LABELS[c.operator as RouterOperator] ?? c.operator} ${c.value}`)
          .join(` ${filterLogic} `);
        return (
          <p className="text-[11px] text-foreground font-mono leading-relaxed whitespace-pre-wrap break-all">
            .filter(item =&gt; {desc})
          </p>
        );
      }
    }
  }

  // ── Mode display name ──────────────────────────────────────────────────────
  const modeLabel = MODE_CARDS.find(c => c.mode === formatMode)?.title ?? 'Message Builder';

  // ── Sidebar insert hint ───────────────────────────────────────────────────
  const insertHint =
    formatMode === 'message'
      ? 'Click + to insert into template'
      : formatMode === 'schema_mapper'
      ? 'Fields auto-detected from upstream data source'
      : 'Click + to select';

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent
        hideCloseButton
        className={cn(
          'sm:max-w-[820px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]',
        )}
      >
        <DialogTitle className="sr-only">Data Formatter Node Configuration</DialogTitle>
        <DialogDescription className="sr-only">
          Configure the Data Formatter node — choose a transformation mode, extract specific data, or filter records.
        </DialogDescription>

        <div className="flex" style={{ height: '82vh', maxHeight: '82vh' }}>
          {/* ── Left column ─────────────────────────────────────────────── */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-ds-12 bg-white border border-black/8 shadow-[0_2px_8px_rgba(0,0,0,0.08)] flex items-center justify-center p-1.5 shrink-0">
                  <span className="text-[#52c49d]">
                    <DataFormatterIcon className="w-5 h-5" />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[15px] font-black text-foreground tracking-tight">
                      Data Formatter
                    </p>
                    <span className="text-[10px] font-bold tracking-[0.12em] text-[#52c49d] bg-[#52c49d]/10 border border-[#52c49d]/25 rounded-full px-2 py-0.5 uppercase">
                      Transform
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Shape your data into clean formats for Slack, Notion, or agents.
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
              <div className="px-6 py-5 flex flex-col gap-5">

                {/* Label */}
                <div>
                  <MetaLabel>Task Label</MetaLabel>
                  <Input
                    value={label}
                    onChange={e => setLabel(e.target.value)}
                    onKeyDown={e => e.stopPropagation()}
                    placeholder="e.g. Format Deal Summary"
                    className="mt-1.5 h-9 text-sm"
                  />
                </div>

                {/* Transformation Mode */}
                <div>
                  <MetaLabel>Transformation Mode</MetaLabel>
                  <p className="text-[11px] text-muted-foreground mt-0.5 mb-2.5">
                    Choose how this node should process its data.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {MODE_CARDS.map(card => {
                      const isActive = formatMode === card.mode;
                      return (
                        <button
                          key={card.mode}
                          type="button"
                          onClick={() => setFormatMode(card.mode)}
                          className={cn(
                            'relative rounded-ds-12 border p-3 text-left transition-all flex items-start gap-2.5',
                            isActive
                              ? 'border-[#52c49d] bg-[#52c49d]/5 shadow-[0_0_0_1px_rgba(6,182,212,0.15)]'
                              : 'border-border bg-white hover:border-[#52c49d]/40',
                          )}
                        >
                          <span
                            className={cn(
                              'mt-0.5 shrink-0',
                              isActive ? 'text-[#52c49d]' : 'text-muted-foreground',
                            )}
                          >
                            {card.icon}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={cn(
                                'text-xs font-bold leading-tight',
                                isActive ? 'text-[#52c49d]' : 'text-foreground',
                              )}
                            >
                              {card.title}
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">
                              {card.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* ── Mode-specific config ───────────────────────────────── */}

                {/* Message Builder */}
                {formatMode === 'message' && (
                  <div>
                    <MetaLabel>Your Template</MetaLabel>
                    <div className="mt-1.5">
                      <ThinkPillEditor
                        resetKey={node?.id ? `formatter-message-${node.id}` : undefined}
                        segments={templateSegments}
                        onChange={setTemplateSegments}
                        variables={allPanelVars}
                        placeholder="e.g. Hi [Deal Owner], the deal for [Company] is now [Stage]. Type @ to insert data."
                        rows={4}
                      />
                    </div>
                  </div>
                )}

                {/* List Maker */}
                {formatMode === 'list' && (
                  <div className="flex flex-col gap-4">
                    {/* List type toggle */}
                    <div>
                      <MetaLabel>List Format</MetaLabel>
                      <div className="flex items-center gap-2 mt-1.5">
                        <button
                          type="button"
                          onClick={() => setListType('bulleted')}
                          className={cn(
                            'rounded-ds-8 border px-3 py-1.5 text-xs font-semibold transition-all',
                            listType === 'bulleted'
                              ? 'border-[#52c49d] bg-[#52c49d]/10 text-[#52c49d]'
                              : 'border-border bg-white text-muted-foreground hover:border-[#52c49d]/40',
                          )}
                        >
                          • Bulleted
                        </button>
                        <button
                          type="button"
                          onClick={() => setListType('numbered')}
                          className={cn(
                            'rounded-ds-8 border px-3 py-1.5 text-xs font-semibold transition-all',
                            listType === 'numbered'
                              ? 'border-[#52c49d] bg-[#52c49d]/10 text-[#52c49d]'
                              : 'border-border bg-white text-muted-foreground hover:border-[#52c49d]/40',
                          )}
                        >
                          1. Numbered
                        </button>
                      </div>
                    </div>

                    {/* Source variable */}
                    <div>
                      <MetaLabel>Source Data</MetaLabel>
                      <div className="mt-1.5">
                        <Select value={listSourceToken} onValueChange={setListSourceToken}>
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select source array variable…" />
                          </SelectTrigger>
                          <SelectContent>
                            {allPanelVars.length === 0 ? (
                              <SelectItem value="__none__" disabled>
                                No variables available
                              </SelectItem>
                            ) : (
                              allPanelVars.map(v => (
                                <SelectItem key={v.token} value={v.token}>
                                  {v.label}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-1.5 leading-snug">
                        Vee will automatically iterate the selected array and format each item.
                      </p>
                    </div>
                  </div>
                )}

                {/* Value Cleaner */}
                {formatMode === 'value_cleaner' && (
                  <div className="flex flex-col gap-4">
                    {/* Value type */}
                    <div>
                      <MetaLabel>Value Type</MetaLabel>
                      <div className="flex items-center gap-2 mt-1.5">
                        {(['currency', 'date', 'percentage'] as const).map(vt => (
                          <button
                            key={vt}
                            type="button"
                            onClick={() => setValueType(vt)}
                            className={cn(
                              'rounded-ds-8 border px-3 py-1.5 text-xs font-semibold capitalize transition-all',
                              valueType === vt
                                ? 'border-[#52c49d] bg-[#52c49d]/10 text-[#52c49d]'
                                : 'border-border bg-white text-muted-foreground hover:border-[#52c49d]/40',
                            )}
                          >
                            {vt === 'currency' ? 'Currency' : vt === 'date' ? 'Date' : 'Percentage'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Source variable */}
                    <div>
                      <MetaLabel>Source Variable</MetaLabel>
                      <div className="mt-1.5">
                        <Select value={valueToken} onValueChange={setValueToken}>
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select variable to format…" />
                          </SelectTrigger>
                          <SelectContent>
                            {allPanelVars.length === 0 ? (
                              <SelectItem value="__none__" disabled>
                                No variables available
                              </SelectItem>
                            ) : (
                              allPanelVars.map(v => (
                                <SelectItem key={v.token} value={v.token}>
                                  {v.label}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Currency symbol input */}
                    {valueType === 'currency' && (
                      <div>
                        <MetaLabel>Currency Symbol</MetaLabel>
                        <Input
                          value={currencySymbol}
                          onChange={e => setCurrencySymbol(e.target.value)}
                          onKeyDown={e => e.stopPropagation()}
                          placeholder="£"
                          className="mt-1.5 h-9 text-sm w-24"
                          maxLength={4}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Extract Specific Data — Visual Checklist */}
                {formatMode === 'schema_mapper' && (
                  <div className="flex flex-col gap-3">

                    {/* Source indicator */}
                    {detectedUpstream?.source && detectedUpstream?.object ? (
                      <div className="flex items-center gap-2">
                        <MetaLabel>Source</MetaLabel>
                        <span className="text-[10px] font-semibold text-[#52c49d] bg-[#52c49d]/10 border border-[#52c49d]/25 rounded-full px-2.5 py-0.5">
                          {detectedUpstream.source} &middot; {detectedUpstream.object}
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-ds-8 border border-[#E1DBFF] bg-[#F5F3FF] p-3">
                        <p className="text-[11px] text-[#594CE8] leading-snug">
                          No upstream Data Source detected. Connect a Data Source node to this formatter to see the available fields.
                        </p>
                      </div>
                    )}

                    {/* Search bar */}
                    {schemaFields.length > 0 && (
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground/50" />
                        <Input
                          value={schemaSearch}
                          onChange={e => setSchemaSearch(e.target.value)}
                          onKeyDown={e => e.stopPropagation()}
                          placeholder="Search fields..."
                          className="h-8 text-xs pl-8"
                        />
                      </div>
                    )}

                    {/* Select All / Deselect All + count */}
                    {schemaFields.length > 0 && (
                      <div className="flex items-center justify-between">
                        <MetaLabel>
                          Fields ({selectedFields.length}/{schemaFields.length})
                        </MetaLabel>
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedFields.length === schemaFields.length) {
                              setSelectedFields([]);
                            } else {
                              setSelectedFields(schemaFields.map(f => f.key));
                            }
                          }}
                          className="text-[10px] font-semibold text-[#52c49d] hover:text-[#52c49d] transition-colors"
                        >
                          {selectedFields.length === schemaFields.length ? 'Deselect All' : 'Select All'}
                        </button>
                      </div>
                    )}

                    {/* Field checklist */}
                    {schemaFields.length > 0 ? (
                      <div className="max-h-[320px] overflow-y-auto rounded-ds-8 border border-border/60 divide-y divide-border/30">
                        {filteredSchemaFields.map(field => {
                          const isChecked = selectedFields.includes(field.key);
                          const isJsonb = field.type === 'jsonb';
                          const isExpanded = expandedJsonb[field.key] ?? false;

                          return (
                            <div key={field.key}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedFields(prev =>
                                    prev.includes(field.key)
                                      ? prev.filter(k => k !== field.key)
                                      : [...prev, field.key],
                                  );
                                }}
                                className={cn(
                                  'w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[#F8F8FF]',
                                  isChecked && 'bg-[#52c49d]/5',
                                )}
                              >
                                {/* Checkbox */}
                                {isChecked ? (
                                  <CheckSquare className="w-3.5 h-3.5 text-[#52c49d] shrink-0" />
                                ) : (
                                  <Square className="w-3.5 h-3.5 text-[#C7C7DF] shrink-0" />
                                )}

                                {/* Field label + key */}
                                <div className="flex-1 min-w-0">
                                  <span className="text-xs font-medium text-foreground">{field.label}</span>
                                  <span className="text-[10px] text-muted-foreground/60 ml-1.5 font-mono">{field.key}</span>
                                </div>

                                {/* Type icon */}
                                <span className="shrink-0 text-muted-foreground/40">
                                  {field.type === 'numeric' || field.type === 'int' ? (
                                    <Hash className="w-3 h-3" />
                                  ) : field.type === 'date' ? (
                                    <Calendar className="w-3 h-3" />
                                  ) : field.type === 'timestamptz' ? (
                                    <Calendar className="w-3 h-3" />
                                  ) : field.type === 'bool' ? (
                                    <ToggleLeft className="w-3 h-3" />
                                  ) : field.type === 'jsonb' ? (
                                    <Braces className="w-3 h-3" />
                                  ) : field.type === 'text[]' ? (
                                    <List className="w-3 h-3" />
                                  ) : (
                                    <Type className="w-3 h-3" />
                                  )}
                                </span>

                                {/* Expand arrow for JSONB */}
                                {isJsonb && (
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      setExpandedJsonb(prev => ({ ...prev, [field.key]: !isExpanded }));
                                    }}
                                    className="shrink-0 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
                                  >
                                    <ChevronRight className={cn('w-3 h-3 transition-transform', isExpanded && 'rotate-90')} />
                                  </button>
                                )}
                              </button>

                              {/* JSONB expanded hint */}
                              {isJsonb && isExpanded && (
                                <div className="px-3 py-2 bg-[#F8F8FF]/80 border-t border-border/20">
                                  <p className="text-[10px] text-muted-foreground leading-snug pl-6">
                                    This is a dynamic field whose contents vary per record. Selecting it includes the full nested object in your output.
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {filteredSchemaFields.length === 0 && schemaSearch && (
                          <div className="px-3 py-4 text-center">
                            <p className="text-[11px] text-muted-foreground italic">
                              No fields match &ldquo;{schemaSearch}&rdquo;
                            </p>
                          </div>
                        )}
                      </div>
                    ) : detectedUpstream?.source ? (
                      <div className="rounded-ds-8 border border-border/60 p-4 text-center">
                        <p className="text-[11px] text-muted-foreground italic">
                          No schema available for {detectedUpstream.source} &middot; {detectedUpstream.object}
                        </p>
                      </div>
                    ) : null}

                  </div>
                )}

                {/* Array Filter */}
                {formatMode === 'array_filter' && (
                  <div className="flex flex-col gap-4">
                    {/* Source array variable */}
                    <div>
                      <MetaLabel>Source Array</MetaLabel>
                      <div className="mt-1.5">
                        <Select value={filterSourceToken} onValueChange={setFilterSourceToken}>
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select array to filter…" />
                          </SelectTrigger>
                          <SelectContent>
                            {allPanelVars.length === 0 ? (
                              <SelectItem value="__none__" disabled>
                                No variables available
                              </SelectItem>
                            ) : (
                              allPanelVars
                                .filter(v => (v as any).schemaType === 'list' || /deals|releases|features|notes|objections|objectives|initiatives|personas|battlecards|content_performance|closed_lost/i.test(v.token))
                                .map(v => (
                                  <SelectItem key={v.token} value={v.token}>
                                    {v.label}
                                  </SelectItem>
                                ))
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-1.5 leading-snug">
                        Select the array-type variable to filter. Only list/array fields are shown.
                      </p>
                    </div>

                    {/* Filter logic toggle */}
                    <div className="flex items-center gap-2">
                      <MetaLabel>Match</MetaLabel>
                      <button
                        type="button"
                        onClick={() => setFilterLogic('AND')}
                        className={cn(
                          'rounded-ds-8 border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase transition-all',
                          filterLogic === 'AND'
                            ? 'border-[#52c49d] bg-[#52c49d]/10 text-[#52c49d]'
                            : 'border-border bg-white text-muted-foreground hover:border-[#52c49d]/40',
                        )}
                      >
                        ALL
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterLogic('OR')}
                        className={cn(
                          'rounded-ds-8 border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase transition-all',
                          filterLogic === 'OR'
                            ? 'border-[#52c49d] bg-[#52c49d]/10 text-[#52c49d]'
                            : 'border-border bg-white text-muted-foreground hover:border-[#52c49d]/40',
                        )}
                      >
                        ANY
                      </button>
                      <span className="text-[10px] text-muted-foreground">of these criteria</span>
                    </div>

                    {/* Filter criteria rows */}
                    <div className="flex flex-col gap-2">
                      <MetaLabel>Filter Criteria</MetaLabel>
                      {filterCriteria.map((criterion, idx) => {
                        const ops = OPERATORS_BY_TYPE[criterion.dataType || 'text'];
                        const needsNoVal = criterion.operator ? NEEDS_NO_VALUE.includes(criterion.operator as RouterOperator) : false;
                        const isBetween = criterion.operator === 'is_between';
                        const isComma = criterion.operator === 'is_any_of' || criterion.operator === 'is_none_of';

                        return (
                          <div
                            key={criterion.id}
                            className="rounded-ds-8 border border-border/60 bg-white p-3 flex flex-col gap-2"
                          >
                            {/* Row header */}
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                                Criterion {idx + 1}
                              </span>
                              {filterCriteria.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setFilterCriteria(prev => prev.filter(c => c.id !== criterion.id))}
                                  className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground hover:text-[#c9201d] hover:bg-[#F5F3FF] transition-colors"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            {/* Field + data type */}
                            <div className="flex items-center gap-2">
                              <Input
                                className="h-7 text-xs flex-1"
                                placeholder="Field name (e.g. stage, value)"
                                value={criterion.field}
                                onChange={e => {
                                  const field = e.target.value;
                                  setFilterCriteria(prev =>
                                    prev.map(c =>
                                      c.id === criterion.id ? { ...c, field } : c,
                                    ),
                                  );
                                }}
                                onKeyDown={e => e.stopPropagation()}
                              />
                              <Select
                                value={criterion.dataType}
                                onValueChange={val => {
                                  setFilterCriteria(prev =>
                                    prev.map(c =>
                                      c.id === criterion.id
                                        ? { ...c, dataType: val as RouterDataType, operator: '', value: '', valueTo: '' }
                                        : c,
                                    ),
                                  );
                                }}
                              >
                                <SelectTrigger className="h-7 text-[10px] w-[80px] gap-0.5">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="text" className="text-xs">Text</SelectItem>
                                  <SelectItem value="number" className="text-xs">Number</SelectItem>
                                  <SelectItem value="date" className="text-xs">Date</SelectItem>
                                  <SelectItem value="list" className="text-xs">List</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Operator + value */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <Select
                                value={criterion.operator}
                                onValueChange={val => {
                                  setFilterCriteria(prev =>
                                    prev.map(c =>
                                      c.id === criterion.id
                                        ? { ...c, operator: val as RouterOperator, value: '', valueTo: '' }
                                        : c,
                                    ),
                                  );
                                }}
                              >
                                <SelectTrigger className="h-7 text-xs w-auto min-w-[120px] gap-0.5">
                                  <SelectValue placeholder="Operator…" />
                                </SelectTrigger>
                                <SelectContent>
                                  {ops.map(op => (
                                    <SelectItem key={op} value={op} className="text-xs">
                                      {OPERATOR_LABELS[op]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>

                              {criterion.operator && !needsNoVal && (
                                <>
                                  <Input
                                    className="h-7 text-xs w-28"
                                    placeholder={isComma ? 'val1, val2…' : isBetween ? 'From…' : 'Value…'}
                                    value={criterion.value}
                                    onChange={e =>
                                      setFilterCriteria(prev =>
                                        prev.map(c =>
                                          c.id === criterion.id ? { ...c, value: e.target.value } : c,
                                        ),
                                      )
                                    }
                                    onKeyDown={e => e.stopPropagation()}
                                  />
                                  {isBetween && (
                                    <>
                                      <span className="text-[10px] text-muted-foreground">to</span>
                                      <Input
                                        className="h-7 text-xs w-28"
                                        placeholder="To…"
                                        value={criterion.valueTo}
                                        onKeyDown={e => e.stopPropagation()}
                                        onChange={e =>
                                          setFilterCriteria(prev =>
                                            prev.map(c =>
                                              c.id === criterion.id ? { ...c, valueTo: e.target.value } : c,
                                            ),
                                          )
                                        }
                                      />
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Add criterion button */}
                      <button
                        type="button"
                        onClick={() => setFilterCriteria(prev => [...prev, defaultCriterion()])}
                        className="flex items-center gap-1.5 text-[11px] font-semibold text-[#52c49d] hover:text-[#52c49d] transition-colors mt-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Criterion
                      </button>
                    </div>
                  </div>
                )}

              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-between shrink-0">
              <p className="text-[11px] text-muted-foreground">
                Mode: <span className="font-semibold text-foreground">{modeLabel}</span>
              </p>
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold min-w-[140px] h-9 rounded-[999px] text-xs shadow-[0_2px_8px_rgba(89,76,232,0.3)]"
                >
                  Save Formatter
                </Button>
              </div>
            </div>
          </div>

          {/* ── Right: Available Data sidebar ──────────────────────────── */}
          <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] overflow-y-auto px-5 py-5 flex flex-col gap-4">

            {/* Available Data */}
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <Database className="w-3.5 h-3.5 text-[#594CE8]" />
                <MetaLabel>Available Data</MetaLabel>
              </div>

              {allPanelVars.length === 0 ? (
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
                  onInsertVariable={handleInsertVariable}
                />
              )}

              <p className="text-[10px] text-muted-foreground mt-2 leading-snug">
                {insertHint}
              </p>
            </div>

            {/* Live Preview */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <Eye className="w-3.5 h-3.5 text-[#918EB1]" />
                <MetaLabel>Result Preview</MetaLabel>
              </div>
              <div className="rounded-ds-8 bg-white border border-border/50 p-3 min-h-[64px]">
                {renderPreview()}
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground mt-auto pt-3 border-t border-border/30">
              Type <code className="bg-muted px-0.5 rounded text-[9px]">@</code> in the template to insert data, or click <strong>+</strong>.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
