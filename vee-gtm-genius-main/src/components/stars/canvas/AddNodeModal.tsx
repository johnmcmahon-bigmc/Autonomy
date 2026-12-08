import { Bot } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Search, Flag, Lock } from '@/components/icons/ds';
import { useCanExecuteNode, type NodeTier } from '@/hooks/useNodeCatalogue';
import { getCanvasNodeLogo as getNodeLogo } from '@/lib/canvasNodeLogo';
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

interface AddNodeModalProps {
  open: boolean;
  onClose: () => void;
  onAddNode: (type: string, data: Record<string, unknown>) => void;
  /** Existing types are retained for API compatibility. Legacy nodes remain on
   * the canvas, but are deliberately not reintroduced into the Public Services
   * add-node palette. */
  existingNodeTypes?: string[];
}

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

const CATEGORIES: NodeCategory[] = [
  'triggers', 'conversation', 'data', 'think', 'assets',
  'logic', 'system_updates', 'delivery', 'payment', 'end',
];

function NodeItem({
  entry, onSelect, showCategoryBadge, locked, tier,
}: {
  entry: NodeLibraryEntry;
  onSelect: () => void;
  showCategoryBadge?: boolean;
  locked?: boolean;
  tier?: NodeTier;
}) {
  const meta = CATEGORY_META[entry.category];
  const logoUrl = getNodeLogo(entry.iconKey);
  const logicIcon = LOGIC_ICONS[entry.iconKey];
  const [logoFailed, setLogoFailed] = useState(false);
  const connectorStatus = entry.data.connectorStatus as string | undefined;
  const unavailable = connectorStatus === 'not_connected' || connectorStatus === 'coming_soon';
  const effectiveLocked = Boolean(locked || unavailable);

  const button = (
    <button
      type="button"
      onClick={effectiveLocked ? undefined : onSelect}
      aria-disabled={effectiveLocked}
      className={cn(
        'flex items-center gap-3 w-full px-3 py-2.5 rounded-ds-8 transition-colors text-left group',
        effectiveLocked ? 'opacity-50 cursor-not-allowed' : 'hover:bg-accent/50',
      )}
    >
      <div className="w-8 h-8 rounded-ds-8 bg-white border border-black/8 shadow-sm flex items-center justify-center shrink-0">
        {logicIcon ? (
          <span style={{ color: meta.color }}>{logicIcon}</span>
        ) : logoUrl && !logoFailed ? (
          <img src={logoUrl} alt="" className="w-5 h-5 object-contain" onError={() => setLogoFailed(true)} />
        ) : (
          <span style={{ color: meta.color }}>{CATEGORY_ICONS[entry.category]}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate flex items-center gap-1.5">
          {entry.label}
          {effectiveLocked && <Lock className="h-3 w-3 text-muted-foreground shrink-0" />}
        </p>
        {entry.description && <p className="text-[11px] text-muted-foreground truncate">{entry.description}</p>}
      </div>
      {connectorStatus && (
        <span className="text-[9px] uppercase tracking-wide rounded-full border px-2 py-0.5">
          {connectorStatus.replace('_', ' ')}
        </span>
      )}
      {tier && tier !== 'standard' && (
        <span className="text-[9px] font-semibold uppercase tracking-wider rounded-full px-2 py-0.5 bg-[#F5F3FF] text-[#594CE8] border border-[#E1DBFF]">
          {tier}
        </span>
      )}
      {showCategoryBadge && (
        <span className="text-[9px] font-semibold uppercase tracking-wider rounded-full px-2 py-0.5"
          style={{ color: meta.color, backgroundColor: `${meta.color}15`, border: `1px solid ${meta.color}30` }}>
          {meta.label}
        </span>
      )}
    </button>
  );

  if (!effectiveLocked) return button;
  const message = unavailable
    ? 'Connect or enable this system in Public Services Connectors before adding it to a live procedure.'
    : tier === 'restricted'
      ? 'Restricted node. Ask a Workspace Admin or Owner for access.'
      : 'Your current role cannot execute this node.';
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild><span className="block w-full">{button}</span></TooltipTrigger>
        <TooltipContent side="right" className="max-w-xs text-xs">{message}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function AddNodeModal({ open, onClose, onAddNode }: AddNodeModalProps) {
  const [activeCategory, setActiveCategory] = useState<NodeCategory>('data');
  const [searchQuery, setSearchQuery] = useState('');
  const { mode } = useWorkspaceMode();
  const { settings, getDefaultModel } = useIntelligenceSettings();
  const { canExecute } = useCanExecuteNode();

  const modeLibrary = useMemo(() => nodeLibraryForMode(mode), [mode]);
  const visibleCategories = useMemo(
    () => CATEGORIES.filter((category) => modeLibrary.some((entry) => entry.category === category)),
    [modeLibrary],
  );

  useEffect(() => {
    if (!visibleCategories.includes(activeCategory)) setActiveCategory(visibleCategories[0] ?? 'end');
  }, [activeCategory, visibleCategories]);

  const isSearching = searchQuery.trim().length > 0;
  const searchResults = useMemo(() => {
    if (!isSearching) return [];
    const lower = searchQuery.trim().toLowerCase();
    return modeLibrary.filter((entry) =>
      entry.label.toLowerCase().includes(lower)
      || entry.category.replace('_', ' ').includes(lower)
      || entry.subGroup?.toLowerCase().includes(lower)
      || entry.description?.toLowerCase().includes(lower)
      || entry.iconKey.toLowerCase().includes(lower),
    );
  }, [isSearching, modeLibrary, searchQuery]);

  const categoryEntries = useMemo(
    () => modeLibrary.filter((entry) => entry.category === activeCategory),
    [activeCategory, modeLibrary],
  );
  const grouped = useMemo(() => {
    const groups: Record<string, NodeLibraryEntry[]> = {};
    const ungrouped: NodeLibraryEntry[] = [];
    for (const entry of categoryEntries) {
      if (entry.subGroup) (groups[entry.subGroup] ??= []).push(entry);
      else ungrouped.push(entry);
    }
    return { groups, ungrouped };
  }, [categoryEntries]);

  function gate(entry: NodeLibraryEntry) {
    const resolved = canExecute(entry.nodeType, entry.data as Record<string, unknown>);
    return { locked: !resolved.allowed, tier: resolved.tier };
  }

  function handleSelect(entry: NodeLibraryEntry) {
    const permission = gate(entry);
    if (permission.locked) return;
    let nodeData = { ...entry.data };
    if (entry.category === 'think') {
      const templateProvider = nodeData.provider as string | undefined;
      const effectiveProvider = templateProvider && PROVIDER_MODELS[templateProvider]
        ? templateProvider
        : PROVIDER_MODELS[settings.defaultProvider] ? settings.defaultProvider : 'openai';
      const defaultTierModel = PROVIDER_MODELS[effectiveProvider]?.find((model) => model.tier === settings.defaultTier);
      nodeData = {
        ...nodeData,
        provider: effectiveProvider,
        model: defaultTierModel?.id ?? getDefaultModel(),
        tool: effectiveProvider,
      };
    }
    onAddNode(entry.nodeType, nodeData);
    onClose();
    setSearchQuery('');
  }

  const renderEntry = (entry: NodeLibraryEntry, showCategoryBadge = false) => {
    const permission = gate(entry);
    return (
      <NodeItem key={entry.id} entry={entry} onSelect={() => handleSelect(entry)}
        showCategoryBadge={showCategoryBadge} locked={permission.locked} tier={permission.tier} />
    );
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) { onClose(); setSearchQuery(''); } }}>
      <DialogContent className="max-w-2xl p-0 gap-0 overflow-hidden" style={{ maxHeight: '80vh' }}>
        <DialogHeader className="px-5 pt-5 pb-0">
          <DialogTitle className="text-base font-semibold">Add Node</DialogTitle>
        </DialogHeader>
        <div className="px-5 pt-3 pb-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder={mode === 'public_sector' ? 'Search public-service systems and capabilities…' : 'Search integrations, tools and logic…'}
              value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} className="pl-9 h-9 text-sm" autoFocus />
          </div>
        </div>
        <div className="flex flex-1 min-h-0" style={{ height: 'calc(80vh - 130px)' }}>
          {!isSearching && (
            <div className="w-44 shrink-0 border-r border-border py-2 px-2">
              {visibleCategories.map((category) => {
                const meta = CATEGORY_META[category];
                const selected = activeCategory === category;
                return (
                  <button key={category} type="button" onClick={() => setActiveCategory(category)}
                    className={cn('flex items-center gap-2.5 w-full px-3 py-2 rounded-ds-8 text-sm font-medium transition-colors',
                      selected ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-accent/50')}>
                    <span style={{ color: selected ? meta.color : undefined }}>{CATEGORY_ICONS[category]}</span>
                    <span className="truncate">{meta.label}</span>
                  </button>
                );
              })}
            </div>
          )}
          <ScrollArea className="flex-1">
            <div className="p-4">
              {isSearching ? (
                <>
                  <p className="text-xs text-muted-foreground mb-3">{searchResults.length} result{searchResults.length === 1 ? '' : 's'} for “{searchQuery}”</p>
                  <div className="space-y-0.5">
                    {searchResults.length ? searchResults.map((entry) => renderEntry(entry, true))
                      : <p className="text-sm text-muted-foreground text-center py-8">No matching nodes found</p>}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="text-[10px] font-semibold uppercase tracking-wider rounded-full px-2 py-0.5"
                      style={{ color: CATEGORY_META[activeCategory].color, backgroundColor: `${CATEGORY_META[activeCategory].color}15`, border: `1px solid ${CATEGORY_META[activeCategory].color}30` }}>
                      {CATEGORY_META[activeCategory].label}
                    </span>
                    <span className="text-xs text-muted-foreground">{CATEGORY_META[activeCategory].description}</span>
                  </div>
                  {grouped.ungrouped.length > 0 && <div className="space-y-0.5 mb-4">{grouped.ungrouped.map((entry) => renderEntry(entry))}</div>}
                  {Object.entries(grouped.groups).map(([group, entries]) => (
                    <div key={group} className="mb-4">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-1.5">{group}</p>
                      <div className="space-y-0.5">{entries.map((entry) => renderEntry(entry))}</div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}
