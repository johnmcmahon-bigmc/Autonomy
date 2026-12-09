import { Bot } from 'lucide-react';
import { useState, useMemo, useRef, useEffect } from 'react';
import { Search, Flag } from '@/components/icons/ds';
import { getCanvasNodeLogo } from '@/lib/canvasNodeLogo';
import {
  TriggerIcon, DataIcon, IntelligenceIcon, AssetsIcon,
  LogicIcon, SystemUpdatesIcon, DeliveryIcon, PaymentIcon,
  HumanInTheLoopIcon, ConditionsIcon, AggregatorIcon,
  RouterIcon, LoopIcon, WaitIcon, DataFormatterIcon,
} from './icons/FlowIcons';
import { ReporterBrandIcon } from './ReporterIcons';
import { ConversationCategoryIcon, CONVERSATION_ICON_MAP } from './conversationIcons';
import { CATEGORY_META, type NodeCategory, type NodeLibraryEntry } from './nodeLibrary';
import { nodeLibraryForMode } from './publicServicesConnectorNodes';
import { useIntelligenceSettings } from '@/hooks/useIntelligenceSettings';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';
import { PROVIDER_MODELS } from '@/types/thinkNode';

const LOGIC_ICONS: Record<string, React.ReactNode> = {
  HumanInTheLoop: <HumanInTheLoopIcon className="h-4 w-4" />,
  Conditions: <ConditionsIcon className="h-4 w-4" />,
  Aggregator: <AggregatorIcon className="h-4 w-4" />,
  Router: <RouterIcon className="h-4 w-4" />,
  Loop: <LoopIcon className="h-4 w-4" />,
  Wait: <WaitIcon className="h-4 w-4" />,
  DataFormatter: <DataFormatterIcon className="h-4 w-4" />,
  Reporter: <ReporterBrandIcon className="h-4 w-4" color="#594CE8" />,
  Trigger: <TriggerIcon className="h-4 w-4" />,
  Schedule: <WaitIcon className="h-4 w-4" />,
  Webhook: <DataIcon className="h-4 w-4" />,
  End: <Flag className="h-4 w-4" />,
  ...CONVERSATION_ICON_MAP,
};

const CATEGORY_ICONS: Record<NodeCategory, React.ReactNode> = {
  triggers: <TriggerIcon className="h-4 w-4" />,
  conversation: <ConversationCategoryIcon className="h-4 w-4" />,
  data: <DataIcon className="h-4 w-4" />,
  think: <IntelligenceIcon className="h-4 w-4" />,
  agents: <Bot className="h-4 w-4" />,
  assets: <AssetsIcon className="h-4 w-4" />,
  logic: <LogicIcon className="h-4 w-4" />,
  system_updates: <SystemUpdatesIcon className="h-4 w-4" />,
  delivery: <DeliveryIcon className="h-4 w-4" />,
  payment: <PaymentIcon className="h-4 w-4" />,
  end: <Flag className="h-4 w-4" />,
};

function FlyoutNodeItem({ entry, onSelect }: { entry: NodeLibraryEntry; onSelect: () => void }) {
  const meta = CATEGORY_META[entry.category];
  const logoUrl = getCanvasNodeLogo(entry.iconKey);
  const logicIcon = LOGIC_ICONS[entry.iconKey];
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <button onClick={onSelect} className="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-ds-8 hover:bg-[#F8F8FF] transition-colors text-left group">
      <div className="w-7 h-7 rounded-ds-8 bg-[#F8F8FF] border border-[#E1DBFF]/80 flex items-center justify-center shrink-0">
        {logicIcon ? (
          <span style={{ color: meta.color }}>{logicIcon}</span>
        ) : logoUrl && !logoFailed ? (
          <img src={logoUrl} alt={entry.label} className="w-4 h-4 object-contain" onError={() => setLogoFailed(true)} />
        ) : (
          <span style={{ color: meta.color }}>{CATEGORY_ICONS[entry.category]}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-[#323052] truncate">{entry.label}</p>
        {entry.description && <p className="text-[10px] text-[#918EB1] truncate">{entry.description}</p>}
      </div>
    </button>
  );
}

interface ToolbarFlyoutProps {
  category: NodeCategory;
  anchorY: number;
  onSelect: (type: string, data: Record<string, unknown>) => void;
  onClose: () => void;
}

export function ToolbarFlyout({ category, anchorY, onSelect, onClose }: ToolbarFlyoutProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const { settings, getDefaultModel } = useIntelligenceSettings();
  const { mode } = useWorkspaceMode();
  const meta = CATEGORY_META[category];

  const modeLibrary = useMemo(() => nodeLibraryForMode(mode), [mode]);
  const entries = useMemo(() => {
    const all = modeLibrary.filter((entry) => entry.category === category);
    if (!search.trim()) return all;
    const lower = search.toLowerCase();
    return all.filter((entry) =>
      entry.label.toLowerCase().includes(lower)
      || (entry.subGroup?.toLowerCase().includes(lower) ?? false)
      || (entry.description?.toLowerCase().includes(lower) ?? false),
    );
  }, [category, modeLibrary, search]);

  const grouped = useMemo(() => {
    const groups: Record<string, NodeLibraryEntry[]> = {};
    const ungrouped: NodeLibraryEntry[] = [];
    for (const entry of entries) {
      if (entry.subGroup) (groups[entry.subGroup] ??= []).push(entry);
      else ungrouped.push(entry);
    }
    return { groups, ungrouped };
  }, [entries]);

  function handleSelect(entry: NodeLibraryEntry) {
    let nodeData = { ...entry.data };
    if (entry.category === 'think') {
      const defaultModel = getDefaultModel();
      const templateProvider = entry.data.provider as string | undefined;
      const effectiveProvider = templateProvider && PROVIDER_MODELS[templateProvider]
        ? templateProvider
        : PROVIDER_MODELS[settings.defaultProvider] ? settings.defaultProvider : 'openai';
      const defaultTierModel = PROVIDER_MODELS[effectiveProvider]?.find((model) => model.tier === settings.defaultTier);
      nodeData = { ...nodeData, provider: effectiveProvider, model: defaultTierModel?.id ?? defaultModel, tool: effectiveProvider };
    }
    onSelect(entry.nodeType, nodeData);
  }

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as HTMLElement)) {
        const toolbar = panelRef.current.parentElement?.querySelector('[data-toolbar]');
        if (toolbar?.contains(event.target as HTMLElement)) return;
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [onClose]);

  useEffect(() => setSearch(''), [category]);
  const clampedY = Math.max(0, Math.min(anchorY, window.innerHeight - 440));

  return (
    <div ref={panelRef} className="w-64 max-h-[420px] flex flex-col rounded-ds-16 border border-[#E1DBFF]/80 bg-white/90 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] overflow-hidden" style={{ marginTop: clampedY }}>
      <div className="px-3 pt-3 pb-2 border-b border-[#F5F3FF]">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[9px] font-bold uppercase tracking-[0.14em] rounded-full px-2 py-0.5" style={{ color: meta.color, backgroundColor: `${meta.color}18`, border: `1px solid ${meta.color}30` }}>{meta.label}</span>
          <span className="text-[10px] text-[#918EB1]">{meta.description}</span>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[#C7C7DF]" />
          <input type="text" placeholder={`Filter ${meta.label.toLowerCase()}...`} value={search} onChange={(event) => setSearch(event.target.value)} className="w-full bg-[#F8F8FF] border border-[#E1DBFF]/80 rounded-ds-8 pl-7 pr-3 py-1.5 text-xs text-[#323052] placeholder:text-[#C7C7DF] outline-none focus:border-[#C7C7DF] transition-colors" autoFocus />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain p-1.5">
        {entries.length === 0 ? (
          <p className="text-xs text-[#C7C7DF] text-center py-6">No matching nodes</p>
        ) : (
          <>
            {grouped.ungrouped.length > 0 && <div className="mb-1">{grouped.ungrouped.map((entry) => <FlyoutNodeItem key={entry.id} entry={entry} onSelect={() => handleSelect(entry)} />)}</div>}
            {Object.entries(grouped.groups).map(([group, groupEntries]) => (
              <div key={group} className="mb-1">
                <p className="text-[9px] font-semibold text-[#918EB1] uppercase tracking-wider px-2.5 pt-2 pb-1">{group}</p>
                {groupEntries.map((entry) => <FlyoutNodeItem key={entry.id} entry={entry} onSelect={() => handleSelect(entry)} />)}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
