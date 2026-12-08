import { useState, useEffect, useCallback } from 'react';
import type { Node, Edge } from '@xyflow/react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { X, ChevronDown, ChevronUp, Database, Copy, Check, Info } from "@/components/icons/ds";
import { Gauge } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { IntelligenceIcon, SpeedIcon, BalanceIcon, CustomSparklesIcon, CustomBoltIcon } from './icons/FlowIcons';
import { ThinkPillEditor } from './ThinkPillEditor';
import { getNodeLogo } from '@/lib/integrationIcons';
import { AvailableDataPanel, buildPillFromInsert } from './SidebarDataTokens';
import { getAvailableVariables } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import {
  type Segment,
  type ThinkNodeData,
  PROVIDER_MODELS,
  TOOL_TO_PROVIDER,
  DEFAULT_MODEL,
  inferModelTier,
  serializeSegments,
} from '@/types/thinkNode';
import { useIntelligenceSettings } from '@/hooks/useIntelligenceSettings';
import { useAvailableModels } from '@/hooks/useAvailableModels';
import { cn } from '@/lib/utils';
import { PromptPrepModal } from './PromptPrepModal';
import { SelectedCornerBadge } from './SelectedCornerBadge';

// ── Vee icon (scaled-down inline variant for the "Help me" trigger) ──────────
function VeeHelpIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 84 72" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M82.9064 2.04165L74.7208 16.2195C74.1969 17.1269 72.8872 17.1269 72.3633 16.2195L65.2964 3.97927C65.0012 3.46792 64.4556 3.15292 63.8651 3.15292H61.8879C61.2974 3.15292 60.7518 3.46792 60.4566 3.97927L53.3897 16.2195C52.8658 17.1269 51.5561 17.1269 51.0322 16.2195L45.2784 6.25367C43.6737 3.47427 45.6796 2.67152e-06 48.889 2.67152e-06H81.7277C82.7755 2.67152e-06 83.4303 1.13425 82.9064 2.04165ZM60.3966 36.5223H22.6942C21.6464 36.5223 20.9916 37.6566 21.5155 38.564L29.7011 52.7418C30.225 53.6491 31.5347 53.6491 32.0586 52.7418L39.1255 40.5015C39.4207 39.9902 39.9663 39.6752 40.5568 39.6752H42.534C43.1245 39.6752 43.6701 39.9902 43.9653 40.5015L51.0322 52.7418C51.5561 53.6491 52.8658 53.6491 53.3897 52.7418L61.5753 38.564C62.0992 37.6566 61.4444 36.5223 60.3966 36.5223ZM71.1846 18.2612H12.1511C11.1033 18.2612 10.4485 19.3954 10.9724 20.3028L19.158 34.4806C19.6819 35.388 20.9916 35.388 21.5155 34.4806L28.5824 22.2404C28.8776 21.729 29.4232 21.414 30.0137 21.414H31.9909C32.5813 21.414 33.127 21.729 33.4222 22.2404L40.4891 34.4806C41.013 35.388 42.3227 35.388 42.8466 34.4806L49.9135 22.2404C50.2087 21.729 50.7543 21.414 51.3448 21.414H53.322C53.9124 21.414 54.458 21.729 54.7533 22.2404L61.8202 34.4806C62.3441 35.388 63.6538 35.388 64.1777 34.4806L72.3633 20.3028C72.8872 19.3954 72.2323 18.2612 71.1846 18.2612ZM49.8535 54.7834H33.4822C32.4345 54.7834 31.7796 55.9177 32.3035 56.8251L40.4891 71.0029C41.0129 71.9103 42.3227 71.9103 42.8466 71.0029L51.0322 56.8251C51.556 55.9177 50.9011 54.7834 49.8535 54.7834ZM22.6342 3.97927L29.7011 16.2195C30.225 17.1269 31.5347 17.1269 32.0586 16.2195L37.8123 6.25364C39.4169 3.47423 37.4111 0 34.2017 0H1.36313C0.315359 0 -0.339497 1.13424 0.184376 2.04163L8.3698 16.2195C8.89368 17.1269 10.2034 17.1269 10.7273 16.2195L17.7942 3.97927C18.0894 3.46792 18.635 3.15292 19.2255 3.15292H21.2029C21.7934 3.15292 22.339 3.46792 22.6342 3.97927Z"
        fill="currentColor"
      />
    </svg>
  );
}

// ── MetaLabel ─────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);





const PROVIDER_DISPLAY: Record<string, string> = {
  anthropic: 'Anthropic',
  openai:    'OpenAI',
  google:    'Google Gemini',
};

// Sub-line shown under each provider name in the switcher card. Gives the
// card real content for height parity with the Model Tier grid below and
// tells the user at a glance which model family they're choosing.
const PROVIDER_FAMILY: Record<string, string> = {
  anthropic: 'Claude family',
  openai:    'GPT family',
  google:    'Gemini family',
};

// ── Props ─────────────────────────────────────────────────────────────────────

interface ThinkNodeModalProps {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

// ── Migrate legacy intelligenceNode data to ThinkNodeData ─────────────────────

function migrateData(raw: Record<string, unknown>): ThinkNodeData {
  const toolKey = (raw.tool as string) ?? 'openai';
  const rawProvider = TOOL_TO_PROVIDER[toolKey] ?? 'openai';
  const provider = PROVIDER_MODELS[rawProvider] ? rawProvider : 'openai';
  const models = PROVIDER_MODELS[provider];
  const defaultModel = DEFAULT_MODEL[provider] ?? models[1]?.id ?? models[0]?.id;

  const existingSegments = raw.instructionSegments as Segment[] | undefined;
  const instructionSegments: Segment[] = existingSegments ?? [
    { type: 'text', value: (raw.userPrompt as string) ?? '' },
  ];

  return {
    label:               (raw.label as string) ?? 'Think',
    provider:            (raw.provider as ThinkNodeData['provider']) ?? provider as ThinkNodeData['provider'],
    model:               (raw.model as string) ?? defaultModel,
    systemBrief:         (raw.systemBrief as string) ?? (raw.systemPrompt as string) ?? '',
    instructionSegments,
    creativity:          (raw.creativity as number) ?? (raw.temperature as number) ?? 0.7,
  };
}

// ── Modal ─────────────────────────────────────────────────────────────────────

// ── Provider list for the switcher row ────────────────────────────────────────

const PROVIDER_LIST = ['openai', 'google', 'anthropic'] as const;

// ── Main Modal ─────────────────────────────────────────────────────────────────

export function ThinkNodeModal({ node, nodes, edges, open, onClose, onSave }: ThinkNodeModalProps) {
  const rawData = (node?.data ?? {}) as Record<string, unknown>;
  const [data, setData] = useState<ThinkNodeData>(() => migrateData(rawData));
  const [briefOpen, setBriefOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [promptPrepOpen, setPromptPrepOpen] = useState(false);

  // ── Workspace intelligence defaults ─────────────────────────────────────────
  const { settings, isDefaultConfig } = useIntelligenceSettings();
  const { providerModels: availableProviderModels } = useAvailableModels();

  // Track whether user has diverged from workspace defaults
  const [overridden, setOverridden] = useState(() => {
    const d = migrateData((node?.data ?? {}) as Record<string, unknown>);
    return !isDefaultConfig(d.provider, d.model);
  });

  useEffect(() => {
    if (node) {
      const d = migrateData(node.data as Record<string, unknown>);
      setData(d);
      setOverridden(!isDefaultConfig(d.provider, d.model));
      const existingSegs = (node.data as any)?.systemBriefSegments as import('@/types/thinkNode').Segment[] | undefined;
      const brief = (node.data as any)?.systemBrief as string | undefined;
      setSystemBriefSegs(existingSegs?.length ? existingSegs : brief ? [{ type: 'text', value: brief }] : [{ type: 'text', value: '' }]);
      setOpenGroups({});
    }
  }, [node?.id]);

  // System brief as segments (for @ picker support)
  const [systemBriefSegs, setSystemBriefSegs] = useState<import('@/types/thinkNode').Segment[]>(() => {
    const existing = (node?.data as any)?.systemBriefSegments as import('@/types/thinkNode').Segment[] | undefined;
    if (existing?.length) return existing;
    const brief = (node?.data as any)?.systemBrief as string | undefined;
    return brief ? [{ type: 'text', value: brief }] : [{ type: 'text', value: '' }];
  });

  const patch = useCallback(<K extends keyof ThinkNodeData>(key: K, value: ThinkNodeData[K]) => {
    setData(prev => ({ ...prev, [key]: value }));
  }, []);

  // Migrate persisted model IDs to the same tier in the current live/static
  // catalogue. This keeps older GPT-5 / Gemini selections usable after a
  // gateway roster refresh without silently changing provider.
  useEffect(() => {
    const models = availableProviderModels[data.provider] ?? PROVIDER_MODELS[data.provider] ?? [];
    if (!models.length || models.some((m) => m.id === data.model)) return;
    const replacement =
      models.find((m) => m.tier === inferModelTier(data.model)) ??
      models.find((m) => m.id === DEFAULT_MODEL[data.provider]) ??
      models[1] ??
      models[0];
    if (!replacement) return;
    setData((prev) => ({ ...prev, model: replacement.id }));
    setOverridden(!isDefaultConfig(data.provider, replacement.id));
  }, [availableProviderModels, data.provider, data.model, isDefaultConfig]);

  // ── Provider switch — preserves the current tier across providers ────────────
  const switchProvider = useCallback((newProvider: ThinkNodeData['provider']) => {
    const currentModels = availableProviderModels[data.provider] ?? PROVIDER_MODELS[data.provider] ?? [];
    const nextModels = availableProviderModels[newProvider] ?? PROVIDER_MODELS[newProvider] ?? [];
    const currentTier = currentModels.find(m => m.id === data.model)?.tier ?? inferModelTier(data.model);
    const newModel =
      nextModels.find(m => m.tier === currentTier)?.id ??
      DEFAULT_MODEL[newProvider] ??
      nextModels[1]?.id ??
      nextModels[0]?.id ??
      data.model;
    setData(prev => ({ ...prev, provider: newProvider, model: newModel }));
    setOverridden(!isDefaultConfig(newProvider, newModel));
  }, [availableProviderModels, data.provider, data.model, isDefaultConfig]);

  // Mark overridden when model is changed manually
  const patchModel = useCallback((modelId: string) => {
    patch('model', modelId);
    setOverridden(!isDefaultConfig(data.provider, modelId));
  }, [patch, isDefaultConfig, data.provider]);

  // DAG-aware variable list — only upstream nodes
  const upstreamIds = node ? getUpstreamNodeIds(node.id, edges) : new Set<string>();
  const upstreamNodes = nodes.filter(n => upstreamIds.has(n.id));
  const dataSources = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => (n.data as any).source as string)
    .filter(Boolean);
  const variables = getAvailableVariables(dataSources, upstreamNodes);

  // Upstream Think node outputs
  const upstreamThinkVars = upstreamNodes
    .filter(n => n.type === 'thinkNode' || n.type === 'intelligenceNode')
    .map(n => ({
      group: 'Think Outputs',
      label: ((n.data as any).label as string | undefined) || 'Think Node',
      token: `{{think.${n.id}.output}}`,
    }));

  // Upstream Aggregator outputs
  const upstreamAggVars = upstreamNodes
    .filter(n => n.type === 'aggregatorNode')
    .map(n => ({
      group: 'Aggregator',
      label: ((n.data as any).label as string | undefined) || 'Aggregated Output',
      token: `{{aggregator.${n.id}.output}}`,
    }));

  // Upstream DataSource node outputs — named by their task label
  const upstreamDataSourceVars = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => ({
      group: ((n.data as any).source as string | undefined) || ((n.data as any).label as string | undefined) || 'Data',
      label: ((n.data as any).taskLabel as string | undefined)
        || ((n.data as any).label as string | undefined)
        || ((n.data as any).source as string | undefined)
        || 'Data Source',
      token: `{{datasource.${n.id}.output}}`,
      description: 'Full structured output from this data source',
    }));

  // Upstream System Update outputs (e.g. Notion page URL)
  const upstreamSystemUpdateVars = upstreamNodes
    .filter(n => n.type === 'systemUpdateNode')
    .map(n => {
      const ch = ((n.data as any).channel as string) || '';
      const dn = ch.charAt(0).toUpperCase() + ch.slice(1);
      return {
        group: dn || 'System Update',
        label: `${((n.data as any).label as string) || `${dn} Update`} — Page URL`,
        token: `{{systemUpdate.${n.id}.pageUrl}}`,
      };
    });

  // All variables for the panel (includes flow/trigger always-available ones)
  const allPanelVars = [...variables, ...upstreamThinkVars, ...upstreamAggVars, ...upstreamDataSourceVars, ...upstreamSystemUpdateVars];
  const panelGrouped = allPanelVars.reduce<Record<string, typeof allPanelVars>>((acc, v) => {
    if (!acc[v.group]) acc[v.group] = [];
    acc[v.group].push(v);
    return acc;
  }, {});

  const providerModels = availableProviderModels[data.provider] ?? PROVIDER_MODELS[data.provider] ?? PROVIDER_MODELS.openai;
  const providerLogoUrl = getNodeLogo(PROVIDER_DISPLAY[data.provider] ?? data.provider);
  const providerDisplay = PROVIDER_DISPLAY[data.provider] ?? data.provider;

  function handleSave() {
    if (!node) return;
    onSave(node.id, {
      ...data,
      systemBrief:         serializeSegments(systemBriefSegs),
      systemBriefSegments: systemBriefSegs,
      userPrompt:          serializeSegments(data.instructionSegments),
      systemPrompt:        serializeSegments(systemBriefSegs),
      temperature:         data.creativity,
      tool: Object.entries(TOOL_TO_PROVIDER).find(([, v]) => v === data.provider)?.[0] ?? data.provider,
    });
  }

  // ── Prompt Prep Agent — apply generated prompts ──────────────────────────
  const handlePromptPrepApply = useCallback((briefSegs: Segment[], instrSegs: Segment[]) => {
    setSystemBriefSegs(briefSegs);
    patch('instructionSegments', instrSegs);
    setBriefOpen(true); // expand system brief so user sees generated content
    setPromptPrepOpen(false);
  }, [patch]);

  // Icon per model tier (matches Trigger card style)
  const tierIcon = {
    fast:     <SpeedIcon className="w-5 h-5" color="currentColor" />,
    balanced: <BalanceIcon className="w-5 h-5" color="currentColor" />,
    smart:    <CustomSparklesIcon className="w-5 h-5" color="currentColor" />,
  };

  return (
    <TooltipProvider delayDuration={200}>
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent
        hideCloseButton
        className={cn(
          'sm:max-w-[860px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]',
        )}
      >
        {/* Accessibility: visually hidden title + description for screen readers */}
        <DialogTitle className="sr-only">Think Node Configuration</DialogTitle>
        <DialogDescription className="sr-only">
          Configure the AI provider, model, system brief, and instruction for this Think node.
        </DialogDescription>

        {/* ── Full-height two-column layout ──────────────────────────────── */}
        <div className="flex" style={{ height: '82vh', maxHeight: '82vh' }}>
          {/* ── Left column: header + scrollable + footer ─────────────── */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* ── Header ─────────────────────────────────────────────────── */}
          <div className="px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
          <div className="flex items-center gap-3.5">
            {/* Provider logo squircle */}
            <div className="w-10 h-10 rounded-ds-12 bg-white border border-black/8 shadow-[0_2px_8px_rgba(0,0,0,0.08)] flex items-center justify-center p-1.5 shrink-0">
              {providerLogoUrl ? (
                <img src={providerLogoUrl} alt={providerDisplay} className="w-full h-full object-contain" />
              ) : (
                <IntelligenceIcon className="w-5 h-5 text-[#594CE8]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-[15px] font-black text-foreground tracking-tight">Think</p>
                <span className="text-[10px] font-bold tracking-[0.12em] text-[#594CE8] bg-[#594CE8]/10 border border-[#594CE8]/25 rounded-full px-2 py-0.5 uppercase">
                  {providerDisplay}
                </span>
                {/* Inherited / Overridden status badge */}
                {!overridden ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="flex items-center gap-1 text-[10px] font-semibold bg-[#52c49d] text-[#F8F8FF] rounded-full px-2 py-0.5 cursor-help">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F8F8FF] inline-block" />
                        Workspace Default
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs max-w-[200px]">
                      Using the workspace default from Settings → Intelligence. Change provider or tier to override.
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-[#676597] bg-[#F5F3FF] border border-[#E1DBFF] rounded-full px-2 py-0.5 cursor-help">
                        <Info className="w-2.5 h-2.5" />
                        Overridden
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs max-w-[200px]">
                      This node's model differs from the workspace default ({PROVIDER_DISPLAY[settings.defaultProvider]} / {settings.defaultTier}).
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Instruct the AI — what should it think, write, or decide?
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

          {/* ── Scrollable content ─────────────────────────────────────── */}
          <div className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 flex flex-col gap-5">

            {/* Task Label */}
            <div>
              <MetaLabel>Task Label</MetaLabel>
              <Input
                value={data.label}
                onChange={e => patch('label', e.target.value)}
                placeholder="e.g. Generate battle card"
                className="mt-1.5 h-9 text-sm"
              />
            </div>

            {/* Model Identity */}
            <div>
              {/* Provider */}
              <div className="mb-3">
                <MetaLabel>Provider</MetaLabel>
                {/* DS §8.5 — provider selector mirrors the Model Tier 3-up
                    grid below. Three providers laid out in two columns
                    left Anthropic dangling on its own row; the canonical
                    pattern for "small fixed set of options" is a single
                    grid row with as many columns as items. */}
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {PROVIDER_LIST.map(p => {
                    const logo = getNodeLogo(PROVIDER_DISPLAY[p] ?? p);
                    const isActive = data.provider === p;
                    const isWsDefault = settings.defaultProvider === p;
                    return (
                      <Tooltip key={p}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => switchProvider(p as ThinkNodeData['provider'])}
                            className={cn(
                              // QA round 5 — Provider cards now mirror the
                              // Model Tier card layout below exactly (same
                              // p-4, flex-col, leading icon + 14/700 title
                              // + 12px sub-row) so the two grids sit at
                              // identical heights. `relative overflow-
                              // hidden` is required so DS §8.5 corner
                              // badges tuck flush into the rounded corner.
                              'relative overflow-hidden rounded-ds-12 border p-4 text-left transition-all flex flex-col gap-2',
                              isActive
                                ? 'border-[#594CE8] bg-[#594CE8]/[0.04] shadow-[0_0_0_1px_rgba(89,76,232,0.15)]'
                                : 'border-border bg-white hover:border-[#594CE8]/40 hover:bg-[#594CE8]/[0.02]',
                            )}
                          >
                            {/* Corner badge — SELECTED takes priority over
                                workspace-default so the user always knows
                                what the current choice is at a glance. */}
                            {isActive ? (
                              <SelectedCornerBadge />
                            ) : isWsDefault ? (
                              <SelectedCornerBadge label="DEFAULT" color="#52c49d" />
                            ) : null}
                            {logo ? (
                              <img src={logo} alt={PROVIDER_DISPLAY[p]} className="w-6 h-6 object-contain shrink-0" />
                            ) : (
                              <span className="w-6 h-6" aria-hidden="true" />
                            )}
                            <div>
                              <p className={cn('text-sm font-bold transition-colors', isActive ? 'text-[#594CE8]' : 'text-foreground')}>
                                {PROVIDER_DISPLAY[p]}
                              </p>
                              {/* Sub-line for height parity with the Model
                                  Tier card's `displayName`. Shows the
                                  provider family so the card carries real
                                  content rather than blank filler. */}
                              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                {PROVIDER_FAMILY[p] ?? ''}
                              </p>
                            </div>
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="text-xs">
                          {isWsDefault ? 'Workspace default provider' : PROVIDER_DISPLAY[p]}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>

              {/* Tier / Model cards */}
              <MetaLabel>Model Tier</MetaLabel>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {providerModels.map(model => {
                  const isSelected = data.model === model.id;
                  // A model is the "workspace default" card when it matches the ws provider+tier
                  const isWsDefaultCard =
                    data.provider === settings.defaultProvider &&
                    model.tier === settings.defaultTier;

                  return (
                    <Tooltip key={model.id}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => patchModel(model.id)}
                          className={cn(
                            // QA round 5 — Model Tier cards migrated from
                            // the orange #594CE8 accent to the DS accent
                            // violet #594CE8 so the selected state matches
                            // every other large-card selector in the app
                            // (Reporter, Trigger, Provider above).
                            // `relative overflow-hidden` is required so
                            // the DS §8.5 corner badge tucks flush into
                            // the rounded corner.
                            'relative overflow-hidden rounded-ds-12 border p-4 text-left transition-all flex flex-col gap-2',
                            isSelected
                              ? 'border-[#594CE8] bg-[#594CE8]/[0.04] shadow-[0_0_0_1px_rgba(89,76,232,0.15)]'
                              : 'border-border bg-white hover:border-[#594CE8]/40 hover:bg-[#594CE8]/[0.02]',
                          )}
                        >
                          {/* DS §8.5 corner badge. SELECTED takes priority;
                              DEFAULT (emerald) appears on the workspace
                              default when it's not currently selected. */}
                          {isSelected ? (
                            <SelectedCornerBadge />
                          ) : isWsDefaultCard ? (
                            <SelectedCornerBadge label="DEFAULT" color="#52c49d" />
                          ) : null}

                          <span className={cn('transition-colors', isSelected ? 'text-[#594CE8]' : 'text-muted-foreground')}>
                            {tierIcon[model.tier]}
                          </span>
                          <div>
                            <p className={cn('text-sm font-bold transition-colors', isSelected ? 'text-[#594CE8]' : 'text-foreground')}>
                              {model.friendlyLabel}
                            </p>
                            {/* DS §1 — 12px floor on body text. The
                                model's display name was rendering at
                                10px (`text-[10px]`) which falls below
                                the system's smallest legal body size. */}
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">{model.displayName}</p>
                            {/* PRD §23.6 / §28 — flat per-call credit cost per tier. */}
                            <p className={cn('text-[11px] font-medium mt-1', isSelected ? 'text-[#594CE8]' : 'text-muted-foreground')}>
                              {model.tier === 'fast' ? '2' : model.tier === 'balanced' ? '10' : '40'} credits / call
                            </p>
                          </div>
                        </button>
                      </TooltipTrigger>
                      {isWsDefaultCard && (
                        <TooltipContent side="bottom" className="text-xs">
                          Workspace default — {PROVIDER_DISPLAY[settings.defaultProvider]} / {settings.defaultTier}
                        </TooltipContent>
                      )}
                    </Tooltip>
                  );
                })}
              </div>
            </div>

            {/* System Brief (collapsible) */}
            <div>
              <button
                type="button"
                className="flex items-center gap-1.5 group mb-1.5"
                onClick={() => setBriefOpen(o => !o)}
              >
                <MetaLabel>System Brief</MetaLabel>
                {/* DS §27.6 — single chevron that rotates rather than
                    a swap, so the indicator animates in step with the
                    accordion body instead of snapping between glyphs. */}
                <span className="text-muted-foreground group-hover:text-foreground transition-colors">
                  <ChevronDown
                    className={cn(
                      'w-3 h-3 transition-transform duration-ds-md ease-ds-standard',
                      briefOpen ? 'rotate-180' : 'rotate-0',
                    )}
                  />
                </span>
                {!briefOpen && serializeSegments(systemBriefSegs).trim() && (
                  // DS §1 — 12px floor. The collapsed system-brief preview
                  // was rendering at 10px which fell below the body-text
                  // floor and read as a stylistic afterthought.
                  <span className="text-xs text-muted-foreground italic truncate max-w-[200px]">
                    {serializeSegments(systemBriefSegs).slice(0, 45)}…
                  </span>
                )}
              </button>
              {/* DS §27.6 — silk-smooth accordion expansion via the
                  grid-template-rows: 0fr → 1fr trick on the DS motion
                  tokens. Replaces the previous instant `{briefOpen &&
                  …}` toggle so the brief editor slides into view
                  rather than snapping in. */}
              <div
                className={cn(
                  'grid transition-[grid-template-rows,opacity] duration-ds-md ease-ds-standard',
                  briefOpen ? 'grid-rows-[1fr] opacity-100 mt-1.5' : 'grid-rows-[0fr] opacity-0',
                )}
                aria-hidden={!briefOpen}
              >
                <div className="overflow-hidden">
                  <ThinkPillEditor
                    resetKey={node?.id ? `brief-${node.id}` : undefined}
                    segments={systemBriefSegs}
                    onChange={setSystemBriefSegs}
                    variables={allPanelVars}
                    placeholder="You are an expert GTM strategist. Respond concisely and in UK English…"
                    rows={3}
                  />
                </div>
              </div>
            </div>

            {/* User Instruction */}
            <div>
              <div className="flex items-center justify-between">
                <MetaLabel>Instruction</MetaLabel>
                {/* DS §1 — Help-me action sits next to the INSTRUCTION
                    eyebrow on its own row. Was 10px which read as a
                    typo'd footnote next to the section label; bumped to
                    the 12px body floor and dropped to muted-foreground
                    so it inherits the same neutral weight as
                    surrounding helper copy. */}
                <button
                  type="button"
                  onClick={() => setPromptPrepOpen(true)}
                  className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <VeeHelpIcon className="w-4 h-4" />
                  <span>Help me</span>
                </button>
              </div>
              <div className="mt-1.5">
                <ThinkPillEditor
                  resetKey={node?.id}
                  segments={data.instructionSegments}
                  onChange={segs => patch('instructionSegments', segs)}
                  variables={allPanelVars}
                  placeholder="Describe what this node should do, or click 'Help me' above →"
                  rows={5}
                />
              </div>
            </div>

            {/* Creativity Slider */}
            <div className="pb-1">
              <div className="flex items-center justify-between mb-2">
                <MetaLabel>Creativity</MetaLabel>
                <div className="flex items-center gap-1.5">
                  <CustomBoltIcon className="w-3 h-3" color="#594CE8" />
                  <span className="text-xs font-mono text-muted-foreground">{data.creativity.toFixed(1)}</span>
                </div>
              </div>
              <Slider
                min={0}
                max={1}
                step={0.1}
                value={[data.creativity]}
                onValueChange={([v]) => patch('creativity', v)}
              />
              <div className="flex justify-between mt-1.5">
                {/* DS §1 — slider end-labels at the 12px body floor. */}
                <span className="text-xs text-muted-foreground">Predictable</span>
                <span className="text-xs text-muted-foreground">Creative</span>
              </div>
            </div>

          </div>
          </div>{/* end scrollable content */}

          {/* ── Footer — inside left column ─────────────────────────────── */}
          <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-end gap-3 shrink-0">
            <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold min-w-[130px] h-9 rounded-[999px] text-xs shadow-[0_2px_8px_rgba(89,76,232,0.3)]"
            >
              Save Think Node
            </Button>
          </div>
          </div>{/* end left column */}

          {/* ── Right: Available Data sidebar ──────────────────────────── */}
          <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] overflow-y-auto px-5 py-5 flex flex-col gap-4">

            {/* Header */}
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <Database className="w-3.5 h-3.5 text-[#594CE8]" />
                <MetaLabel>Available Data</MetaLabel>
              </div>

              {allPanelVars.length === 0 ? (
                <p className="text-xs text-muted-foreground italic leading-snug">
                  No upstream data connected. Add a Data Source node upstream to see variables.
                </p>
              ) : (
                <AvailableDataPanel
                  groupedVars={panelGrouped}
                  openGroups={openGroups}
                  onToggleGroup={(group) => setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }))}
                  onInsertVariable={(v) => {
                    const pill = buildPillFromInsert(v);
                    const newSegs = [...data.instructionSegments, pill];
                    patch('instructionSegments', newSegs);
                  }}
                />
              )}
            </div>

            {/* Footer hint — DS §1 — 12px body floor. */}
            <p className="text-xs text-muted-foreground mt-auto pt-3 border-t border-border/30">
              Type <code className="bg-muted px-1 rounded text-xs">@</code> in the instruction or system brief to insert, or click <strong>+</strong> to copy.
            </p>
          </div>
        </div>{/* end outer flex */}
      </DialogContent>
    </Dialog>

    {/* ── Prompt Prep Agent modal ───────────────────────────────────────── */}
    <PromptPrepModal
      open={promptPrepOpen}
      onClose={() => setPromptPrepOpen(false)}
      onApply={handlePromptPrepApply}
      allPanelVars={allPanelVars}
      selectedModel={data.model}
      selectedProvider={data.provider}
      existingSystemBrief={systemBriefSegs}
      existingInstruction={data.instructionSegments}
    />
    </TooltipProvider>
  );
}
