import { Bot } from 'lucide-react';
import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Search, Flag, Lock } from "@/components/icons/ds";
import { getCanvasNodeLogo as getNodeLogo } from '@/lib/canvasNodeLogo';
import { useCanExecuteNode } from '@/hooks/useNodeCatalogue';
import {
  TriggerIcon, DataIcon, IntelligenceIcon, AssetsIcon,
  LogicIcon, SystemUpdatesIcon, DeliveryIcon, PaymentIcon,
  HumanInTheLoopIcon, ConditionsIcon, AggregatorIcon,
  RouterIcon, LoopIcon, WaitIcon, DataFormatterIcon,
} from './icons/FlowIcons';
import { ReporterBrandIcon } from './ReporterIcons';
import { ConversationCategoryIcon, CONVERSATION_ICON_MAP } from './conversationIcons';
import {
  CATEGORY_META,
  type NodeCategory,
  type NodeLibraryEntry,
} from './nodeLibrary';
import { nodeLibraryForMode } from './publicServicesConnectorNodes';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';
import { useIntelligenceSettings } from '@/hooks/useIntelligenceSettings';
import { PROVIDER_MODELS } from '@/types/thinkNode';

// ── Icon maps (same as AddNodeModal) ────────────────────────────────────────

const LOGIC_ICONS: Record<string, React.ReactNode> = {
  HumanInTheLoop: <HumanInTheLoopIcon className="h-4 w-4" />,
  Conditions:     <ConditionsIcon className="h-4 w-4" />,
  Aggregator:     <AggregatorIcon className="h-4 w-4" />,
  Router:         <RouterIcon className="h-4 w-4" />,
  Loop:           <LoopIcon className="h-4 w-4" />,
  Wait:           <WaitIcon className="h-4 w-4" />,
  DataFormatter:  <DataFormatterIcon className="h-4 w-4" />,
  Reporter:       <ReporterBrandIcon className="h-4 w-4" color="#594CE8" />,
  Trigger:        <TriggerIcon className="h-4 w-4" />,
  Schedule:       <WaitIcon className="h-4 w-4" />,
  Webhook:        <DataIcon className="h-4 w-4" />,
  End:            <Flag className="h-4 w-4" />,
  ...CONVERSATION_ICON_MAP,
};

const CATEGORY_ICONS: Record<NodeCategory, React.ReactNode> = {
  triggers:       <TriggerIcon className="h-4 w-4" />,
  conversation:   <ConversationCategoryIcon className="h-4 w-4" />,
  data:           <DataIcon className="h-4 w-4" />,
  think:          <IntelligenceIcon className="h-4 w-4" />,
  agents:         <Bot className="h-4 w-4" />,
  assets:         <AssetsIcon className="h-4 w-4" />,
  logic:          <LogicIcon className="h-4 w-4" />,
  system_updates: <SystemUpdatesIcon className="h-4 w-4" />,
  delivery:       <DeliveryIcon className="h-4 w-4" />,
  payment:        <PaymentIcon className="h-4 w-4" />,
  end:            <Flag className="h-4 w-4" />,
};

// ── QuickAddMenu ────────────────────────────────────────────────────────────

interface QuickAddMenuProps {
  /** Screen position to render the menu at */
  position: { x: number; y: number };
  onSelect: (type: string, data: Record<string, unknown>) => void;
  onClose: () => void;
}

export function QuickAddMenu({ position, onSelect, onClose }: QuickAddMenuProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const { settings, getDefaultModel } = useIntelligenceSettings();
  const { canExecute } = useCanExecuteNode();
  const { mode } = useWorkspaceMode();
  const modeLibrary = useMemo(() => nodeLibraryForMode(mode), [mode]);

  // Search results — show all when empty, search when typing
  const results = useMemo(() => {
    if (!query.trim()) {
      // Show a curated subset: one per category for quick access
      const seen = new Set<NodeCategory>();
      const picks: NodeLibraryEntry[] = [];
      for (const entry of modeLibrary) {
        if (!seen.has(entry.category)) {
          seen.add(entry.category);
          picks.push(entry);
        }
      }
      return picks;
    }
    const lower = query.toLowerCase();
    return modeLibrary.filter(
      e =>
        e.label.toLowerCase().includes(lower) ||
        e.category.replace('_', ' ').includes(lower) ||
        (e.subGroup?.toLowerCase().includes(lower) ?? false) ||
        (e.description?.toLowerCase().includes(lower) ?? false) ||
        e.iconKey.toLowerCase().includes(lower)
    ).slice(0, 12);
  }, [query, modeLibrary]);

  // Reset selected index when results change
  useEffect(() => { setSelectedIndex(0); }, [results]);

  // Auto-focus
  useEffect(() => { inputRef.current?.focus(); }, []);

  // Click-outside to close
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as HTMLElement)) {
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [onClose]);

  const handleSelectEntry = useCallback((entry: NodeLibraryEntry) => {
    // RBAC Phase C — refuse denied nodes at the UI. Server re-validates on save.
    const gate = canExecute(entry.nodeType, entry.data as Record<string, unknown>);
    if (!gate.allowed) return;

    let nodeData = { ...entry.data };

    if (entry.category === 'think') {
      const defaultModel = getDefaultModel();
      const templateProvider = (entry.data as Record<string, unknown>).provider as string | undefined;
      const effectiveProvider = templateProvider && PROVIDER_MODELS[templateProvider]
        ? templateProvider
        : (PROVIDER_MODELS[settings.defaultProvider] ? settings.defaultProvider : 'openai');
      const providerModels = PROVIDER_MODELS[effectiveProvider];
      const defaultTierModel = providerModels?.find(m => m.tier === settings.defaultTier);
      nodeData = {
        ...nodeData,
        provider: effectiveProvider,
        model: defaultTierModel?.id ?? defaultModel,
        tool: effectiveProvider,
      };
    }

    onSelect(entry.nodeType, nodeData);
  }, [onSelect, settings, getDefaultModel, canExecute]);

  // Keyboard navigation
  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(i => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const entry = results[selectedIndex];
      if (entry) {
        const gate = canExecute(entry.nodeType, entry.data as Record<string, unknown>);
        if (!gate.allowed) return;
        handleSelectEntry(entry);
      }
    }
  }, [results, selectedIndex, handleSelectEntry, onClose, canExecute]);

  // Scroll selected item into view
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const item = list.children[selectedIndex] as HTMLElement;
    if (item) item.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  // Position clamping to stay in viewport
  const left = Math.min(position.x, window.innerWidth - 300);
  const top = Math.min(position.y, window.innerHeight - 380);

  return (
    <div
      ref={panelRef}
      className="fixed z-50 w-72 max-h-[360px] flex flex-col rounded-ds-16 border border-border/60 bg-white shadow-card-lg overflow-hidden"
      style={{ left, top }}
    >
      {/* Search input */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search nodes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            className="w-full bg-muted/40 border border-border/60 rounded-ds-8 pl-8 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-[#594CE8] focus:ring-1 focus:ring-[#594CE8]/30 transition-colors"
          />
        </div>
        {!query && (
          <p className="text-[10px] text-muted-foreground mt-1.5 px-1">
            Type to search, <kbd className="text-foreground bg-muted border border-border/60 rounded px-1 py-0.5 text-[9px]">&uarr;&darr;</kbd> to navigate, <kbd className="text-foreground bg-muted border border-border/60 rounded px-1 py-0.5 text-[9px]">Enter</kbd> to select
          </p>
        )}
      </div>

      {/* Results */}
      <div ref={listRef} className="flex-1 overflow-y-auto overscroll-contain px-1.5 pb-1.5">
        {results.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">No matching nodes</p>
        ) : (
          results.map((entry, i) => {
            const meta = CATEGORY_META[entry.category];
            const logoUrl = getNodeLogo(entry.iconKey);
            const logicIcon = LOGIC_ICONS[entry.iconKey];
            const isSelected = i === selectedIndex;
            const gate = canExecute(entry.nodeType, entry.data as Record<string, unknown>);
            const locked = !gate.allowed;

            return (
              <button
                key={entry.id}
                onClick={() => handleSelectEntry(entry)}
                onMouseEnter={() => setSelectedIndex(i)}
                aria-disabled={locked}
                data-rbac-denied={locked || undefined}
                title={
                  locked
                    ? gate.tier === 'restricted'
                      ? 'Restricted node — only Workspace Admins + Owners can add this.'
                      : 'Premium node — your current role cannot run this.'
                    : undefined
                }
                className={`flex items-center gap-2.5 w-full px-2.5 py-2 rounded-ds-8 transition-colors text-left ${
                  locked ? 'opacity-50 cursor-not-allowed' : isSelected ? 'bg-muted' : 'hover:bg-muted/50'
                }`}
              >
                <div className="w-7 h-7 rounded-ds-8 bg-muted/60 border border-border/60 flex items-center justify-center shrink-0">
                  {logicIcon ? (
                    <span style={{ color: meta.color }}>{logicIcon}</span>
                  ) : logoUrl ? (
                    <img src={logoUrl} alt={entry.label} className="w-4 h-4 object-contain" />
                  ) : (
                    <span style={{ color: meta.color }}>{CATEGORY_ICONS[entry.category]}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate flex items-center gap-1">
                    {entry.label}
                    {locked ? <Lock className="h-3 w-3 text-muted-foreground shrink-0" /> : null}
                  </p>
                  {entry.description && (
                    <p className="text-[10px] text-muted-foreground truncate">{entry.description}</p>
                  )}
                </div>
                {gate.tier !== 'standard' ? (
                  <span
                    className={`text-[8px] font-bold uppercase tracking-wider rounded-full px-1.5 py-0.5 shrink-0 ${
                      gate.tier === 'premium'
                        ? 'bg-[#F5F3FF] text-[#594CE8] border border-[#E1DBFF]'
                        : 'bg-[#F5F3FF] text-[#c9201d] border border-[#E1DBFF]'
                    }`}
                  >
                    {gate.tier}
                  </span>
                ) : (
                  <span
                    className="text-[8px] font-bold uppercase tracking-wider rounded-full px-1.5 py-0.5 shrink-0"
                    style={{
                      color: meta.color,
                      backgroundColor: `${meta.color}15`,
                    }}
                  >
                    {meta.label}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
