import { useState, useEffect, useCallback } from 'react';
import type { Node, Edge } from '@xyflow/react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { X, Database, RefreshCw, ChevronDown, ChevronUp, Eye } from "@/components/icons/ds";
import { VeeShield } from '@/components/icons/VeeIcons';
import { LoopIcon, CustomBoltIcon } from './icons/FlowIcons';
import { ThinkPillEditor } from './ThinkPillEditor';
import { AvailableDataPanel, buildPillFromInsert } from './SidebarDataTokens';
import { getAvailableVariables } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import { SamplePreviewPopover } from './SamplePreviewPopover';
import type { Segment } from '@/types/thinkNode';
import { serializeSegments } from '@/types/thinkNode';
import { cn } from '@/lib/utils';

// ── MetaLabel ─────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Types ─────────────────────────────────────────────────────────────────────

interface LoopNodeModalProps {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

interface LoopConfig {
  label: string;
  sourceNodeId: string;
  sourceName: string;
  filterSegments: Segment[];
  itemLabel: string;
  maxIterations: number;
  sequence: 'parallel' | 'sequential';
  errorTolerance: 'stop' | 'continue';
}

function defaultConfig(): LoopConfig {
  return {
    label: 'Loop',
    sourceNodeId: '',
    sourceName: '',
    filterSegments: [{ type: 'text', value: '' }],
    itemLabel: '',
    maxIterations: 10,
    sequence: 'sequential',
    errorTolerance: 'continue',
  };
}

function hydrateConfig(raw: Record<string, unknown>): LoopConfig {
  return {
    label: (raw.label as string) ?? 'Loop',
    sourceNodeId: (raw.sourceNodeId as string) ?? '',
    sourceName: (raw.sourceName as string) ?? '',
    filterSegments: (raw.filterSegments as Segment[]) ?? [{ type: 'text', value: (raw.filterInstruction as string) ?? '' }],
    itemLabel: (raw.itemLabel as string) ?? '',
    maxIterations: (raw.maxIterations as number) ?? 10,
    sequence: (raw.sequence as 'parallel' | 'sequential') ?? 'sequential',
    errorTolerance: (raw.errorTolerance as 'stop' | 'continue') ?? 'continue',
  };
}

// ── Singular helper ───────────────────────────────────────────────────────────

function toSingular(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('ies')) return name.slice(0, -3) + 'y';
  if (lower.endsWith('ses') || lower.endsWith('xes') || lower.endsWith('zes') || lower.endsWith('ches') || lower.endsWith('shes'))
    return name.slice(0, -2);
  if (lower.endsWith('s') && !lower.endsWith('ss')) return name.slice(0, -1);
  return name;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function LoopNodeModal({ node, nodes, edges, open, onClose, onSave }: LoopNodeModalProps) {
  const [config, setConfig] = useState<LoopConfig>(defaultConfig);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [guardrailsOpen, setGuardrailsOpen] = useState(false);
  const [sampleOpen, setSampleOpen] = useState(false);

  useEffect(() => {
    if (node) {
      setConfig(hydrateConfig(node.data as Record<string, unknown>));
      setOpenGroups({});
    }
  }, [node?.id]);

  const patch = useCallback(<K extends keyof LoopConfig>(key: K, value: LoopConfig[K]) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  }, []);

  // ── Upstream discovery ──────────────────────────────────────────────────────
  const upstreamIds = node ? getUpstreamNodeIds(node.id, edges) : new Set<string>();
  const upstreamNodes = nodes.filter(n => upstreamIds.has(n.id));

  // Collection sources from upstream data source nodes
  const collectionSources = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => {
      const d = n.data as Record<string, unknown>;
      const sourceName = (d.source as string) || (d.label as string) || 'Data';
      const taskLabel = (d.taskLabel as string) || (d.label as string) || sourceName;
      return { nodeId: n.id, sourceName, taskLabel };
    });

  // Auto-set item label when source changes
  const handleSourceChange = useCallback((nodeId: string) => {
    const src = collectionSources.find(s => s.nodeId === nodeId);
    if (src) {
      const singular = toSingular(src.taskLabel || src.sourceName);
      setConfig(prev => ({
        ...prev,
        sourceNodeId: nodeId,
        sourceName: src.sourceName,
        itemLabel: prev.itemLabel || `Current ${singular}`,
      }));
    }
  }, [collectionSources]);

  // ── Variables for pill editor ───────────────────────────────────────────────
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

  // Current Item pill — generated from itemLabel
  const currentItemVars = config.itemLabel ? [
    { group: 'Current Item', label: `${config.itemLabel} Name`, token: `{{loop.${node?.id}.current.name}}` },
    { group: 'Current Item', label: `${config.itemLabel} ID`, token: `{{loop.${node?.id}.current.id}}` },
    { group: 'Current Item', label: `${config.itemLabel} Data`, token: `{{loop.${node?.id}.current.data}}` },
  ] : [];

  const allPanelVars = [...currentItemVars, ...baseVars, ...upstreamThinkVars, ...upstreamDataSourceVars];
  const panelGrouped = allPanelVars.reduce<Record<string, typeof allPanelVars>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  // ── Intent Contract ─────────────────────────────────────────────────────────
  const filterText = serializeSegments(config.filterSegments).trim();
  const intentContract = config.sourceName
    ? `I will find all ${config.sourceName}${filterText ? ` where ${filterText}` : ''}. For each one, I will pass the data to the next node. Maximum ${config.maxIterations} runs.`
    : '';

  // ── Save ────────────────────────────────────────────────────────────────────
  function handleSave() {
    if (!node) return;
    onSave(node.id, {
      ...config,
      filterInstruction: serializeSegments(config.filterSegments),
      intentContract,
      iterateOver: config.sourceName,
    });
  }

  return (
    <>
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent
        hideCloseButton
        className={cn(
          'sm:max-w-[860px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]',
        )}
      >
        <DialogTitle className="sr-only">Loop Node Configuration</DialogTitle>
        <DialogDescription className="sr-only">
          Configure the Loop node — select a collection to iterate, define filters, and set guardrails.
        </DialogDescription>

        <div className="flex" style={{ height: '82vh', maxHeight: '82vh' }}>
          {/* ── Left column ─────────────────────────────────────────────── */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-ds-12 bg-white border border-black/8 shadow-[0_2px_8px_rgba(0,0,0,0.08)] flex items-center justify-center p-1.5 shrink-0">
                  <span className="text-[#52c49d]"><LoopIcon className="w-5 h-5" /></span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[15px] font-black text-foreground tracking-tight">Loop</p>
                    <span className="text-[10px] font-bold tracking-[0.12em] text-[#52c49d] bg-[#52c49d]/10 border border-[#52c49d]/25 rounded-full px-2 py-0.5 uppercase">
                      Iterate
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Process a collection of items — one at a time or in parallel.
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

                {/* Task Label */}
                <div>
                  <MetaLabel>Task Label</MetaLabel>
                  <Input
                    value={config.label}
                    onChange={e => patch('label', e.target.value)}
                    placeholder="e.g. Process new leads"
                    className="mt-1.5 h-9 text-sm"
                  />
                </div>

                {/* Step 1: Define the Source */}
                <div>
                  <MetaLabel>Collection Source</MetaLabel>
                  <p className="text-[11px] text-muted-foreground mt-0.5 mb-2">
                    What collection should we iterate through?
                  </p>
                  {collectionSources.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      {collectionSources.map(src => {
                        const isSelected = config.sourceNodeId === src.nodeId;
                        return (
                          <button
                            key={src.nodeId}
                            type="button"
                            onClick={() => handleSourceChange(src.nodeId)}
                            className={cn(
                              'relative rounded-ds-12 border p-3 text-left transition-all flex flex-col gap-1',
                              isSelected
                                ? 'border-[#52c49d] bg-[#52c49d]/5 shadow-[0_0_0_1px_rgba(20,184,166,0.15)]'
                                : 'border-border bg-white hover:border-[#52c49d]/40',
                            )}
                          >
                            <p className={cn('text-xs font-bold', isSelected ? 'text-[#52c49d]' : 'text-foreground')}>
                              {src.taskLabel}
                            </p>
                            <p className="text-[10px] text-muted-foreground">{src.sourceName}</p>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-ds-12 border border-dashed border-border/60 p-4 text-center">
                      <p className="text-xs text-muted-foreground">
                        No upstream Data Source nodes found. Connect a data source to select a collection.
                      </p>
                    </div>
                  )}
                </div>

                {/* Filter Instruction */}
                <div>
                  <MetaLabel>What are we looking for in this list?</MetaLabel>
                  <div className="mt-1.5">
                    <ThinkPillEditor
                      resetKey={node?.id ? `loop-filter-${node.id}` : undefined}
                      segments={config.filterSegments}
                      onChange={segs => patch('filterSegments', segs)}
                      variables={allPanelVars}
                      placeholder="e.g. Only deals over £10k where the stage is 'Discovery'"
                      rows={2}
                    />
                  </div>
                </div>

                {/* Step 2: Item Label */}
                <div>
                  <MetaLabel>Item Label</MetaLabel>
                  <p className="text-[11px] text-muted-foreground mt-0.5 mb-1.5">
                    What should we call each individual record? This creates a pill for downstream nodes.
                  </p>
                  <Input
                    value={config.itemLabel}
                    onChange={e => patch('itemLabel', e.target.value)}
                    placeholder="e.g. Current Deal"
                    className="h-9 text-sm"
                  />
                  {config.itemLabel && (
                    <div className="flex items-center gap-1.5 mt-2">
                      <span className="text-[10px] text-muted-foreground">Generated pill:</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#594CE8]/10 border border-[#594CE8]/25 px-2 py-0.5 text-[10px] font-semibold text-[#594CE8]">
                        {config.itemLabel}
                      </span>
                    </div>
                  )}
                </div>

                {/* Intent Contract */}
                {intentContract && (
                  <div className="rounded-ds-12 border border-[#52c49d]/20 bg-[#52c49d]/[0.03] p-4">
                    <div className="flex items-center gap-1.5 mb-2">
                      <RefreshCw className="w-3 h-3 text-[#52c49d]" />
                      <MetaLabel>Execution Plan</MetaLabel>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed italic">
                      "{intentContract}"
                    </p>
                  </div>
                )}

                {/* Execution Guardrails (collapsible) */}
                <div>
                  <button
                    type="button"
                    className="flex items-center gap-1.5 group mb-2"
                    onClick={() => setGuardrailsOpen(o => !o)}
                  >
                    <MetaLabel>Execution Guardrails</MetaLabel>
                    <span className="text-muted-foreground group-hover:text-foreground transition-colors">
                      {guardrailsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </span>
                  </button>

                  {guardrailsOpen && (
                    <div className="flex flex-col gap-4">
                      {/* Max Iterations Slider */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-semibold text-muted-foreground">Max Iterations</span>
                          <span className="text-[11px] font-mono text-muted-foreground bg-muted/60 rounded px-1.5 py-0.5">{config.maxIterations}</span>
                        </div>
                        <Slider
                          min={1}
                          max={100}
                          step={1}
                          value={[config.maxIterations]}
                          onValueChange={([v]) => patch('maxIterations', v)}
                        />
                        <div className="flex justify-between mt-1.5">
                          <span className="text-[9px] text-muted-foreground">1</span>
                          <span className="text-[9px] text-muted-foreground">100</span>
                        </div>
                      </div>

                      {/* Sequence Toggle */}
                      <div>
                        <span className="text-[11px] font-semibold text-muted-foreground block mb-2">Sequence</span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => patch('sequence', 'parallel')}
                            className={cn(
                              'rounded-ds-12 border p-3 text-left transition-all flex items-start gap-2',
                              config.sequence === 'parallel'
                                ? 'border-[#52c49d] bg-[#52c49d]/5'
                                : 'border-border bg-white hover:border-[#52c49d]/40',
                            )}
                          >
                            <CustomBoltIcon className={cn('w-4 h-4 mt-0.5 shrink-0', config.sequence === 'parallel' ? 'text-[#52c49d]' : 'text-muted-foreground')} color="currentColor" />
                            <div>
                              <p className={cn('text-xs font-bold', config.sequence === 'parallel' ? 'text-[#52c49d]' : 'text-foreground')}>Parallel</p>
                              <p className="text-[10px] text-muted-foreground mt-0.5">All items at once. High speed.</p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => patch('sequence', 'sequential')}
                            className={cn(
                              'rounded-ds-12 border p-3 text-left transition-all flex items-start gap-2',
                              config.sequence === 'sequential'
                                ? 'border-[#52c49d] bg-[#52c49d]/5'
                                : 'border-border bg-white hover:border-[#52c49d]/40',
                            )}
                          >
                            <VeeShield className={cn('w-4 h-4 mt-0.5 shrink-0', config.sequence === 'sequential' ? 'text-[#52c49d]' : 'text-muted-foreground')} />
                            <div>
                              <p className={cn('text-xs font-bold', config.sequence === 'sequential' ? 'text-[#52c49d]' : 'text-foreground')}>Sequential</p>
                              <p className="text-[10px] text-muted-foreground mt-0.5">One by one. Rate-limit safe.</p>
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* Error Tolerance Toggle */}
                      <div>
                        <span className="text-[11px] font-semibold text-muted-foreground block mb-2">Error Tolerance</span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => patch('errorTolerance', 'stop')}
                            className={cn(
                              'rounded-ds-12 border p-3 text-left transition-all flex items-start gap-2',
                              config.errorTolerance === 'stop'
                                ? 'border-[#52c49d] bg-[#52c49d]/5'
                                : 'border-border bg-white hover:border-[#52c49d]/40',
                            )}
                          >
                            <VeeShield className={cn('w-4 h-4 mt-0.5 shrink-0', config.errorTolerance === 'stop' ? 'text-[#52c49d]' : 'text-muted-foreground')} />
                            <div>
                              <p className={cn('text-xs font-bold', config.errorTolerance === 'stop' ? 'text-[#52c49d]' : 'text-foreground')}>Stop on Error</p>
                              <p className="text-[10px] text-muted-foreground mt-0.5">Halt immediately if any item fails.</p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => patch('errorTolerance', 'continue')}
                            className={cn(
                              'rounded-ds-12 border p-3 text-left transition-all flex items-start gap-2',
                              config.errorTolerance === 'continue'
                                ? 'border-[#52c49d] bg-[#52c49d]/5'
                                : 'border-border bg-white hover:border-[#52c49d]/40',
                            )}
                          >
                            <CustomBoltIcon className={cn('w-4 h-4 mt-0.5 shrink-0', config.errorTolerance === 'continue' ? 'text-[#52c49d]' : 'text-muted-foreground')} color="currentColor" />
                            <div>
                              <p className={cn('text-xs font-bold', config.errorTolerance === 'continue' ? 'text-[#52c49d]' : 'text-foreground')}>Skip & Continue</p>
                              <p className="text-[10px] text-muted-foreground mt-0.5">Skip failed items, keep going.</p>
                            </div>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-between shrink-0">
              <div>
                {config.sourceNodeId && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSampleOpen(true)}
                    className="h-9 text-xs gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" /> Verify First Item
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold min-w-[130px] h-9 rounded-[999px] text-xs shadow-[0_2px_8px_rgba(89,76,232,0.3)]"
                >
                  Save Loop Node
                </Button>
              </div>
            </div>
          </div>

          {/* ── Right: Available Data sidebar ──────────────────────────── */}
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
                  onToggleGroup={(group) => setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }))}
                  onInsertVariable={(v) => {
                    const pill = buildPillFromInsert(v);
                    const newSegs = [...config.filterSegments, pill];
                    patch('filterSegments', newSegs);
                  }}
                />
              )}
            </div>

            <p className="text-[10px] text-muted-foreground mt-auto pt-3 border-t border-border/30">
              Type <code className="bg-muted px-0.5 rounded text-[9px]">@</code> in the filter to insert data, or click <strong>+</strong>.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <SamplePreviewPopover
      open={sampleOpen}
      onClose={() => setSampleOpen(false)}
      itemLabel={config.itemLabel}
      sampleData={config.sourceNodeId ? { id: 'sample-001', name: 'Sample Record', status: 'Active', value: '£12,500' } : null}
    />
    </>
  );
}
