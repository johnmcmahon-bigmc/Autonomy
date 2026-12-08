import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Node, Edge } from '@xyflow/react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { X, Info } from "@/components/icons/ds";
import { Settings2 } from "lucide-react";
import {
  ReporterBrandIcon,
  AvailableDataIcon,
  VeeArrowRight,
  ExecutiveIcon,
  GtmIcon,
  EngineeringIcon,
  CustomerFacingIcon,
  DensityEssentialIcon,
  DensityComprehensiveIcon,
} from './ReporterIcons';
import { cn } from '@/lib/utils';
import { SelectedCornerBadge } from './SelectedCornerBadge';
import { ThinkPillEditor } from './ThinkPillEditor';
import {
  AvailableDataPanel,
  buildPillFromInsert,
} from './SidebarDataTokens';
import { getAvailableVariables } from '@/lib/variableResolver';
import type { CanvasVariable } from '@/lib/variableResolver';
import type { Segment } from '@/types/thinkNode';
import { getUpstreamNodeIds } from './canvasUtils';
import {
  DEFAULT_REPORTER_DATA,
  FORMAT_LABEL,
  migrateReporterData,
  type ReporterAudience,
  type ReporterDataDensity,
  type ReporterFormat,
  type ReporterNodeData,
} from '@/types/reporterNode';
import { resolveOutputFormat, describeResolvedFormat } from './canvasUtils';

// Vee corp accent — used across all Reporter-specific highlights.
const ACCENT = '#594CE8';

// ── MetaLabel (mirrors pattern used in DeliveryNodeModal) ────────────────────
const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Audience card taxonomy ───────────────────────────────────────────────────
type IconCmp = React.ComponentType<{ className?: string; color?: string; style?: React.CSSProperties }>;
const AUDIENCE_OPTIONS: Array<{
  id: ReporterAudience;
  title: string;
  description: string;
  icon: IconCmp;
}> = [
  {
    id: 'executive',
    title: 'Executive Leadership',
    description: 'Bottom-Line Up Front (BLUF) structure. Macro trends.',
    icon: ExecutiveIcon,
  },
  {
    id: 'gtm',
    title: 'Go-To-Market Team',
    description: 'Actionable insights, pipeline movement & blockers.',
    icon: GtmIcon,
  },
  {
    id: 'technical',
    title: 'Technical / Engineering',
    description: 'Detailed, tabular data breakdowns. Low fluff.',
    icon: EngineeringIcon,
  },
  {
    id: 'customer_facing',
    title: 'Customer-Facing',
    description: 'Value-driven narratives and external reporting.',
    icon: CustomerFacingIcon,
  },
];

// ── Density cards ────────────────────────────────────────────────────────────
const DENSITY_OPTIONS: Array<{
  id: ReporterDataDensity;
  title: string;
  icon: IconCmp;
}> = [
  { id: 'essential', title: 'ESSENTIAL', icon: DensityEssentialIcon },
  { id: 'comprehensive', title: 'COMPREHENSIVE', icon: DensityComprehensiveIcon },
];

interface Props {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

export function ReporterNodeModal({ node, nodes, edges, open, onClose, onSave }: Props) {
  const [data, setData] = useState<ReporterNodeData>(DEFAULT_REPORTER_DATA);
  const [objectiveSegs, setObjectiveSegs] = useState<Segment[]>([]);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!node) return;
    const d = migrateReporterData((node.data ?? {}) as Record<string, unknown>);
    setData(d);
    setObjectiveSegs(
      d.objectiveSegments.length
        ? d.objectiveSegments
        : d.objective
          ? [{ type: 'text', value: d.objective }]
          : []
    );
    setOpenGroups({});
  }, [node?.id]);

  const patch = useCallback(<K extends keyof ReporterNodeData>(key: K, value: ReporterNodeData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
  }, []);

  // ── Upstream variables for the sidebar ──────────────────────────────────
  const upstreamIds = node ? getUpstreamNodeIds(node.id, edges) : new Set<string>();
  const upstreamNodes = nodes.filter((n) => upstreamIds.has(n.id));
  const dataSources = upstreamNodes
    .filter((n) => n.type === 'dataSourceNode')
    .map((n) => (n.data as any).source as string)
    .filter(Boolean);

  const baseVars = getAvailableVariables(dataSources, upstreamNodes);

  const upstreamThinkVars: CanvasVariable[] = upstreamNodes
    .filter((n) => n.type === 'thinkNode' || n.type === 'intelligenceNode')
    .map((n) => ({
      group: 'Think Outputs',
      label: ((n.data as any).label as string) || 'Think Output',
      token: `{{think.${n.id}.output}}`,
    }));
  const upstreamAggVars: CanvasVariable[] = upstreamNodes
    .filter((n) => n.type === 'aggregatorNode')
    .map((n) => ({
      group: 'Aggregator',
      label: ((n.data as any).label as string) || 'Aggregated Output',
      token: `{{aggregator.${n.id}.output}}`,
    }));
  const upstreamDataSourceVars: CanvasVariable[] = upstreamNodes
    .filter((n) => n.type === 'dataSourceNode')
    .map((n) => ({
      group: ((n.data as any).source as string) || ((n.data as any).label as string) || 'Data',
      label:
        ((n.data as any).taskLabel as string) ||
        ((n.data as any).label as string) ||
        ((n.data as any).source as string) ||
        'Data Source',
      token: `{{datasource.${n.id}.output}}`,
    }));
  const upstreamSystemUpdateVars: CanvasVariable[] = upstreamNodes
    .filter((n) => n.type === 'systemUpdateNode')
    .map((n) => {
      const ch = ((n.data as any).channel as string) || '';
      const displayName = ch.charAt(0).toUpperCase() + ch.slice(1);
      const label = ((n.data as any).label as string) || `${displayName} Update`;
      return {
        group: displayName || 'System Update',
        label: `${label} — Page URL`,
        token: `{{systemUpdate.${n.id}.pageUrl}}`,
        description: `URL of the page created by ${label}`,
      };
    });

  // Always show FLOW (run_id, timestamp) and TRIGGER groups; mirrors the
  // screenshot layout so the sidebar never looks empty.
  const flowVars: CanvasVariable[] = [
    { group: 'Flow', label: 'Flow ID', token: '{{flow.id}}' },
    { group: 'Flow', label: 'Execution Time', token: '{{flow.timestamp}}' },
  ];
  const triggerNode = upstreamNodes.find((n) => n.type === 'triggerNode');
  const triggerVars: CanvasVariable[] = triggerNode
    ? [
        { group: 'Trigger', label: 'Trigger Payload', token: `{{trigger.${triggerNode.id}.payload}}` },
        { group: 'Trigger', label: 'Trigger Time', token: `{{trigger.${triggerNode.id}.timestamp}}` },
      ]
    : [];

  const allVars: CanvasVariable[] = [
    ...flowVars,
    ...triggerVars,
    ...baseVars,
    ...upstreamThinkVars,
    ...upstreamAggVars,
    ...upstreamDataSourceVars,
    ...upstreamSystemUpdateVars,
  ];

  const dataGrouped = allVars.reduce<Record<string, { label: string; token: string }[]>>((acc, v) => {
    const g = v.group ?? 'Data';
    if (!acc[g]) acc[g] = [];
    acc[g].push({ label: v.label, token: v.token });
    return acc;
  }, {});

  // ── Sniff destination format ────────────────────────────────────────────
  const sniffedFormat: ReporterFormat = useMemo(() => {
    if (!node) return 'auto';
    return resolveOutputFormat(node.id, nodes, edges);
  }, [node, nodes, edges]);

  const isOverride = data.formatOverride !== 'auto';
  const effectiveFormat: ReporterFormat = isOverride ? data.formatOverride : sniffedFormat;
  const sniffLabel = describeResolvedFormat(effectiveFormat, isOverride);

  const handleSave = () => {
    if (!node) return;
    // Persist both the pill-aware segments AND a plain string fallback so the
    // edge function can always resolve the objective even without pill support.
    const flattened = objectiveSegs
      .map((s) => (s.type === 'text' ? s.value : (s as any).resolvedPath ?? ''))
      .join('');
    onSave(node.id, {
      ...node.data,
      ...data,
      objective: flattened,
      objectiveSegments: objectiveSegs,
    });
  };

  if (!node) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        hideCloseButton
        className="p-0 gap-0 rounded-ds-16 border-0 overflow-hidden bg-white"
        style={{
          maxWidth: '960px',
          width: '95vw',
          boxShadow:
            '0 2px 4px rgba(0,0,0,0.04), 0 8px 20px rgba(0,0,0,0.08), 0 24px 56px rgba(0,0,0,0.13)',
        }}
      >
        <DialogTitle className="sr-only">Reporter</DialogTitle>
        <DialogDescription className="sr-only">
          Configure your Reporter node — audience, visuals, and output format.
        </DialogDescription>

        <div className="flex" style={{ height: '82vh', maxHeight: '82vh' }}>
          {/* ── Left column ─────────────────────────────────────────── */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {/* Header */}
            <div className="flex items-start gap-4 px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
              <div
                className="w-10 h-10 rounded-ds-12 flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${ACCENT}14` }}
              >
                <ReporterBrandIcon className="w-5 h-5" color={ACCENT} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[18px] font-black text-foreground tracking-tight">Reporter</p>
                  <span
                    className="text-[10px] font-bold tracking-[0.08em] rounded-full px-2.5 py-0.5"
                    style={{ color: ACCENT, backgroundColor: `${ACCENT}14`, border: `1px solid ${ACCENT}33` }}
                  >
                    Agentic Output
                  </span>
                </div>
                <p className="text-[13px] text-muted-foreground mt-1 leading-snug max-w-[520px]">
                  Automatically generate clear, audience-ready reports. Vee handles the formatting so it looks brilliant wherever you send it.
                </p>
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
              <div className="px-6 py-5 flex flex-col gap-6">
                {/* Sniff chip */}
                <div className="flex items-center gap-2 -mb-2">
                  <div
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full"
                    style={{
                      color: ACCENT,
                      backgroundColor: `${ACCENT}0D`,
                      border: `1px solid ${ACCENT}33`,
                    }}
                  >
                    <VeeArrowRight className="h-3 w-3" />
                    {sniffLabel}
                  </div>
                  {sniffedFormat === 'auto' && !isOverride && (
                    <span className="text-[10px] text-muted-foreground">
                      Wire a Delivery node downstream to negotiate the format automatically.
                    </span>
                  )}
                </div>

                {/* Node label */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-foreground">Node label</label>
                  <Input
                    value={data.label}
                    onChange={(e) => patch('label', e.target.value)}
                    placeholder="Generate Weekly Briefing"
                    className="h-10 text-sm rounded-ds-8"
                  />
                </div>

                {/* Target audience */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-1.5">
                    <label className="text-sm font-semibold text-foreground">Target audience</label>
                    <Info className="h-3 w-3 text-muted-foreground" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {AUDIENCE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const selected = data.audience === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patch('audience', opt.id)}
                          className={cn(
                            // `relative overflow-hidden` is required so the
                            // DS §8.5 SelectedCornerBadge can tuck flush
                            // into the top-right rounded corner instead of
                            // overflowing past it.
                            'relative overflow-hidden text-left rounded-ds-12 p-4 border transition-all flex flex-col gap-2',
                            selected
                              ? 'bg-[#594CE8]/[0.04]'
                              : 'bg-white hover:bg-muted/40 border-border/60'
                          )}
                          style={
                            selected
                              ? { borderColor: ACCENT, boxShadow: `0 0 0 1px ${ACCENT}` }
                              : undefined
                          }
                        >
                          {selected && <SelectedCornerBadge />}
                          <div className="flex items-start justify-between gap-2">
                            <div
                              className="w-8 h-8 rounded-ds-8 flex items-center justify-center"
                              style={{ backgroundColor: selected ? `${ACCENT}1A` : '#F8F8FF' }}
                            >
                              <Icon
                                className="w-5 h-5"
                                color={selected ? ACCENT : '#918EB1'}
                              />
                            </div>
                          </div>
                          <p className="text-[13px] font-semibold text-foreground mt-1">{opt.title}</p>
                          <p className="text-[11px] text-muted-foreground leading-snug">{opt.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Report objective (pill editor) */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-foreground">Report objective</label>
                  <ThinkPillEditor
                    segments={objectiveSegs}
                    onChange={setObjectiveSegs}
                    variables={allVars}
                    placeholder={'e.g. "Weekly Pipeline Digest" — type @ or # to insert an upstream variable.'}
                    rows={3}
                    resetKey={node.id}
                    hideHint
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Type <code className="bg-muted px-1 py-0.5 rounded text-[10px]">@</code> or{' '}
                    <code className="bg-muted px-1 py-0.5 rounded text-[10px]">#</code> to inject any token, or click{' '}
                    <strong>+</strong> on a variable in the sidebar.
                  </p>
                </div>

                {/* Visual intelligence */}
                <div
                  className="rounded-ds-12 border p-4 flex flex-col gap-4"
                  style={{ borderColor: 'rgba(0,0,0,0.08)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <DensityEssentialIcon className="h-4 w-4 mt-0.5" color={ACCENT} />
                      <div>
                        <p className="text-sm font-semibold text-foreground">Visual intelligence</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 max-w-[440px]">
                          Auto-generate charts and embed them in the report (branded with the workspace primary colour).
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={data.visualsEnabled}
                      onCheckedChange={(c) => patch('visualsEnabled', c)}
                    />
                  </div>
                  {data.visualsEnabled && (
                    <div className="flex flex-col gap-2.5">
                      <p className="text-[12px] font-medium text-foreground">Data density</p>
                      <div className="grid grid-cols-2 gap-3">
                        {DENSITY_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const selected = data.dataDensity === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => patch('dataDensity', opt.id)}
                              className={cn(
                                'relative overflow-hidden rounded-ds-12 border transition-all flex flex-col items-center justify-center gap-3 py-8 px-4',
                                selected ? 'bg-[#594CE8]/[0.04]' : 'bg-white hover:bg-muted/40 border-border/60'
                              )}
                              style={
                                selected
                                  ? { borderColor: ACCENT, boxShadow: `0 0 0 1px ${ACCENT}` }
                                  : undefined
                              }
                            >
                              {selected && <SelectedCornerBadge />}
                              <Icon
                                className="h-10 w-10"
                                color={selected ? ACCENT : '#918EB1'}
                              />
                              <p
                                className="text-[12px] font-bold tracking-[0.12em]"
                                style={{ color: selected ? ACCENT : '#676597' }}
                              >
                                {opt.title}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Advanced override */}
                <Accordion type="single" collapsible className="border border-border/60 rounded-ds-12">
                  <AccordionItem value="advanced" className="border-none">
                    <AccordionTrigger className="text-sm font-medium px-4 py-3 hover:no-underline">
                      <span className="flex items-center gap-2">
                        <Settings2 className="h-3.5 w-3.5 text-muted-foreground" />
                        Advanced override
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="px-4 pb-4 space-y-2">
                      <label className="text-xs font-medium">Output format</label>
                      <Select
                        value={data.formatOverride}
                        onValueChange={(v) => patch('formatOverride', v as ReporterFormat)}
                      >
                        <SelectTrigger className="text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(FORMAT_LABEL) as ReporterFormat[]).map((f) => (
                            <SelectItem key={f} value={f} className="text-sm">
                              {FORMAT_LABEL[f]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-[10px] text-muted-foreground">
                        Leave on Auto unless you need to bypass destination sniffing.
                      </p>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </div>
            </div>

            {/* Footer */}
            <div className="shrink-0 px-6 py-4 border-t border-border/30 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs px-4">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                className="bg-primary hover:bg-primary/90 h-9 text-xs font-semibold text-primary-foreground px-5 rounded-[999px]"
              >
                Save Node
              </Button>
            </div>
          </div>

          {/* ── Right column: Available Data sidebar ───────────────── */}
          <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] overflow-y-auto px-5 py-5 flex flex-col gap-4">
            <div className="flex items-center gap-1.5 mb-1">
              <AvailableDataIcon className="w-4 h-4 text-[#918EB1]" />
              <MetaLabel>Available Data</MetaLabel>
            </div>
            <AvailableDataPanel
              groupedVars={dataGrouped}
              openGroups={openGroups}
              onToggleGroup={(group) => setOpenGroups((prev) => ({ ...prev, [group]: !prev[group] }))}
              onInsertVariable={(v) => {
                const pill = buildPillFromInsert(v);
                setObjectiveSegs((prev) => [...prev, pill]);
              }}
            />
            <p className="text-[11px] text-muted-foreground mt-auto pt-3 border-t border-border/30 leading-snug">
              Click <strong>+</strong> to inject data into your report objective.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
