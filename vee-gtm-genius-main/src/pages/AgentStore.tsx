import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { useToast } from '@/hooks/use-toast';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useQueryClient } from '@tanstack/react-query';
import { Search, X, Plus, ArrowRight, Wand2 } from '@/components/icons/ds';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { integrationIcons } from '@/lib/integrationIcons';

import { AgentLibraryCard } from '@/components/discover/AgentLibraryCard';
import { AgentExplainerPopover } from '@/components/stars/AgentExplainerPopover';
import type { StarLibraryAgent } from '@/components/discover/AgentLibraryCard';
import { DiscoverSidebar } from '@/components/workspace/DiscoverSidebar';
import { AgentPreviewModal } from '@/components/workspace/AgentPreviewModal';
import { mapDirection } from '@/lib/libraryAgentUtils';
import {
  applyDiscoverFilters,
  EMPTY_FILTERS,
  type DiscoverFilterState,
} from '@/lib/discoverTaxonomy';

const PLAYBOOKS_COLLECTION = 'AI-Native GTM Playbooks';
const PLAYBOOKS_BADGES = [
  'Pipeline Creation',
  'Product Launches',
  'Competitive Intelligence',
  'RevOps Automation',
  'Executive Briefings',
];

/**
 * AgentStore — premium marketplace surface for ready-made Vee agents.
 *
 * Replaces the legacy "Discover" page. The data layer (star_library +
 * star_definitions clone via create_star_definition RPC) is preserved from
 * the previous DiscoverTab; the page is restructured around an editorial
 * hero, a featured-agents row, goal tiles, and the browse/grid below.
 */

function AddedCheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path d="M8.5 12L11 14.5L15.5 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M12 2L13.91 8.36L20 10L13.91 11.64L12 18L10.09 11.64L4 10L10.09 8.36L12 2Z" fill="currentColor" />
    </svg>
  );
}

interface GoalTileConfig {
  id: string;
  label: string;
  description: string;
  icon: string;
  intent: string | null;
  search: string;
}

const GOAL_TILES: GoalTileConfig[] = [
  {
    id: 'grow-revenue',
    label: 'Grow Revenue',
    description: 'Win more, expand accounts, and boost pipeline conversion.',
    icon: '/empty-states/Growth.png',
    intent: 'Grow Revenue & Pipeline',
    search: '',
  },
  {
    id: 'reduce-churn',
    label: 'Reduce Churn',
    description: 'Predict risk, engage customers, and improve retention.',
    icon: '/empty-states/Check.png',
    intent: 'Protect & Retain Customers',
    search: '',
  },
  {
    id: 'launch-products',
    label: 'Launch Products',
    description: 'Go to market faster with insights and customer feedback.',
    icon: '/empty-states/Launch.png',
    intent: 'Align Product & Strategy',
    search: '',
  },
  {
    id: 'exec-briefings',
    label: 'Executive Briefings',
    description: 'Deliver premium updates that drive executive alignment.',
    icon: '/empty-states/People.png',
    intent: null,
    search: 'executive',
  },
  {
    id: 'monitor-competitors',
    label: 'Monitor Competitors',
    description: 'Track competitors, market shifts, and strategic threats.',
    icon: '/empty-states/Search.png',
    intent: null,
    search: 'competitor',
  },
];

function countAgentsForTile(agents: StarLibraryAgent[], tile: GoalTileConfig): number {
  return agents.filter(a => {
    if (tile.intent) {
      return applyDiscoverFilters([a], { ...EMPTY_FILTERS, intent: tile.intent }).length > 0;
    }
    const text = `${a.name} ${a.description ?? ''} ${a.cost_of_inaction ?? ''}`.toLowerCase();
    return text.includes(tile.search.toLowerCase());
  }).length;
}

export default function AgentStore() {
  const navigate = useNavigate();
  const { user } = useUser();
  const { toast } = useToast();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  const [agents, setAgents] = useState<StarLibraryAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [addingId, setAddingId] = useState<string | null>(null);
  const [previewAgent, setPreviewAgent] = useState<StarLibraryAgent | null>(null);
  const [filters, setFilters] = useState<DiscoverFilterState>(EMPTY_FILTERS);
  const [searchQuery, setSearchQuery] = useState('');

  const searchInputRef = useRef<HTMLInputElement>(null);
  const featuredRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // ⌘K → focus search (preserved from DiscoverTab).
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        e.stopPropagation();
        (e as unknown as { stopImmediatePropagation?: () => void }).stopImmediatePropagation?.();
        const el = searchInputRef.current;
        if (!el) return;
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        requestAnimationFrame(() => {
          el.focus();
          el.select();
        });
      }
    };
    document.addEventListener('keydown', handler, { capture: true });
    return () => document.removeEventListener('keydown', handler, { capture: true });
  }, []);

  useEffect(() => {
    supabase
      .from('star_library')
      .select('*')
      .order('value_score', { ascending: false })
      .then(({ data }) => {
        setAgents((data as StarLibraryAgent[]) ?? []);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!user?.id || !workspace?.organization_id) return;
    (supabase as any)
      .from('star_definitions')
      .select('from_library_id')
      .eq('organization_id', workspace.organization_id)
      .not('from_library_id', 'is', null)
      .then(({ data }: { data: { from_library_id: string }[] | null }) => {
        if (data) setAddedIds(new Set(data.map(r => r.from_library_id)));
      });
  }, [user?.id, workspace?.organization_id]);

  const filtered = useMemo(() => {
    const afterFilters = applyDiscoverFilters(agents, filters);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return afterFilters;
    return afterFilters.filter(a => {
      const haystacks: (string | null | undefined)[] = [
        a.name,
        a.description,
        a.category,
        a.jtbd_intent,
        a.jtbd_role,
        a.cost_of_inaction,
        a.collection,
        ...(a.target_roles ?? []),
        ...(a.target_metrics ?? []),
        ...(a.semantic_synonyms ?? []),
        ...((a.context_scope ?? []) as string[]),
        ...((a.delivery_channels ?? []) as string[]),
      ];
      return haystacks.some(h => typeof h === 'string' && h.toLowerCase().includes(q));
    });
  }, [agents, filters, searchQuery]);

  // AI-Native GTM Playbooks — the curated collection surfaced as a
  // standalone section above the goal tiles. Sorted by `value_score` so
  // featured agents lead the section without an explicit order column.
  const playbookAgents = useMemo(
    () =>
      agents
        .filter(a => a.collection === PLAYBOOKS_COLLECTION)
        .sort((a, b) => (b.value_score ?? 0) - (a.value_score ?? 0)),
    [agents],
  );

  // Three featured agents — explicit is_featured first, padded with the
  // highest value_score agents so the section never collapses on a cold
  // library.
  const featuredAgents = useMemo(() => {
    const explicit = agents.filter(a => a.is_featured);
    if (explicit.length >= 3) return explicit.slice(0, 3);
    const remaining = agents.filter(a => !a.is_featured).slice(0, 3 - explicit.length);
    return [...explicit, ...remaining];
  }, [agents]);

  const goalCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tile of GOAL_TILES) counts[tile.id] = countAgentsForTile(agents, tile);
    return counts;
  }, [agents]);

  const heroStats = useMemo(() => {
    const apps = new Set<string>();
    for (const a of agents) {
      (a.context_scope as string[] | null | undefined)?.forEach(x => typeof x === 'string' && apps.add(x));
      (a.delivery_channels as string[] | null | undefined)?.forEach(x => typeof x === 'string' && apps.add(x));
    }
    const categories = new Set(agents.map(a => a.category).filter(Boolean));
    return {
      agents: agents.length,
      apps: apps.size,
      categories: categories.size,
    };
  }, [agents]);

  const handleAdd = async (agent: StarLibraryAgent) => {
    if (!user || addingId || !workspace?.organization_id) return;
    setAddingId(agent.id);
    try {
      const { data: productData } = await (supabase as any)
        .from('products')
        .select('id')
        .eq('organization_id', workspace.organization_id)
        .limit(1)
        .single();

      const { error } = await supabase.rpc('create_star_definition', {
        p_user_id: user.id,
        p_organization_id: workspace.organization_id,
        p_name: agent.name,
        p_description: agent.description ?? '',
        p_direction: mapDirection(agent.direction),
        p_trigger_type: agent.trigger_type,
        p_trigger_config: {},
        p_context_scope: (agent.context_scope as string[]) ?? [],
        p_action_chain: [],
        p_autonomy_level: 'auto',
        p_delivery_channels: (agent.delivery_channels as string[]) ?? [],
        p_product_id: productData?.id ?? null,
        p_canvas_data: agent.canvas_data ?? null,
        p_from_library_id: agent.id,
      } as any);

      if (error) throw error;

      setAddedIds(prev => new Set([...prev, agent.id]));
      queryClient.invalidateQueries({ queryKey: ['star-definitions'] });
      toast({ title: 'Agent added', description: `"${agent.name}" is now in My Agents.` });
    } catch (err: any) {
      console.error('Error adding agent:', err);
      toast({ title: 'Failed to add agent', description: err.message, variant: 'destructive' });
    } finally {
      setAddingId(null);
    }
  };

  const handleGoalClick = (tile: GoalTileConfig) => {
    const isActive =
      (tile.intent && filters.intent === tile.intent) ||
      (!tile.intent && searchQuery.toLowerCase().includes(tile.search.toLowerCase()) && tile.search.length > 0);

    if (isActive) {
      setFilters(EMPTY_FILTERS);
      setSearchQuery('');
      return;
    }

    setFilters({ ...filters, intent: tile.intent });
    setSearchQuery(tile.search);
    requestAnimationFrame(() => {
      gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const scrollToFeatured = () => {
    featuredRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const isTileActive = (tile: GoalTileConfig): boolean => {
    if (tile.intent) return filters.intent === tile.intent;
    return !!tile.search && searchQuery.toLowerCase().includes(tile.search.toLowerCase());
  };

  return (
    <div className="px-6 py-6 space-y-8">
      {/* Header row — H1 + subtitle + search pill */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pt-12 sm:pt-0">
        <div>
          <h1 className="text-[40px] font-extrabold leading-tight tracking-tight text-foreground">
            AgentStore
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse, install, and activate ready-made Vee agents.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-card/45 hover:bg-card/60 transition-all w-full sm:w-[360px] focus-within:bg-card/60">
          <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search agents, outcomes, or roles..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="flex-1 bg-transparent outline-none text-xs text-foreground placeholder:text-muted-foreground min-w-0"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-muted-foreground hover:text-foreground shrink-0"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex h-5 items-center gap-0.5 rounded border border-border/50 bg-muted/50 px-1.5 text-xs font-medium text-muted-foreground shrink-0">
              ⌘K
            </kbd>
          )}
        </div>
      </div>

      <AgentStoreHero
        stats={heroStats}
        onBrowseFeatured={scrollToFeatured}
        onBuildCustom={() => navigate('/workspace')}
      />

      {featuredAgents.length > 0 && (
        <section ref={featuredRef} className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-[22px] font-semibold tracking-tight text-foreground">Featured agents</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Hand-picked agents that deliver measurable outcomes.</p>
            </div>
            <button
              onClick={() => { setFilters(EMPTY_FILTERS); setSearchQuery(''); gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
              className="text-xs font-semibold text-[#594CE8] hover:underline whitespace-nowrap"
            >
              View all featured →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {featuredAgents.map(agent => {
              const isAdded = addedIds.has(agent.id);
              const isAdding = addingId === agent.id;
              return (
                <FeaturedAgentTile
                  key={agent.id}
                  agent={agent}
                  isAdded={isAdded}
                  isAdding={isAdding}
                  onView={() => setPreviewAgent(agent)}
                  onAdd={() => handleAdd(agent)}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Goal tiles */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-[22px] font-semibold tracking-tight text-foreground">Recommended for your goals</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Pick an outcome — we'll show the agents that move it.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {GOAL_TILES.map(tile => (
            <GoalTile
              key={tile.id}
              tile={tile}
              count={goalCounts[tile.id] ?? 0}
              active={isTileActive(tile)}
              onClick={() => handleGoalClick(tile)}
            />
          ))}
        </div>
      </section>

      {playbookAgents.length > 0 && (
        <PlaybooksCollectionSection
          agents={playbookAgents}
          addedIds={addedIds}
          addingId={addingId}
          onPreview={setPreviewAgent}
          onAdd={handleAdd}
          onViewAll={() => {
            setFilters({ ...EMPTY_FILTERS, collection: PLAYBOOKS_COLLECTION });
            setSearchQuery('');
            requestAnimationFrame(() => {
              gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
          }}
        />
      )}

      {/* Browse rail + agent grid */}
      <div ref={gridRef} className="flex flex-col md:flex-row gap-6 pt-2">
        <DiscoverSidebar filters={filters} onChange={setFilters} />

        <div className="flex-1 min-w-0 space-y-4">
          <p className="text-xs text-muted-foreground">
            {loading ? 'Loading…' : `${filtered.length} agent${filtered.length === 1 ? '' : 's'}`}
          </p>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-48 rounded-[12px] bg-muted animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 rounded-[20px] border border-dashed border-[#E1DBFF] bg-white/40">
              <p className="text-sm font-medium text-foreground">No agents match your filters.</p>
              <p className="text-xs text-muted-foreground mt-1">Try changing your filters or search terms.</p>
              <button
                onClick={() => { setFilters(EMPTY_FILTERS); setSearchQuery(''); }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full px-4 h-9 text-xs font-semibold bg-white border border-[#E1DBFF] text-[#594CE8] hover:bg-[#F5F3FF] transition-colors"
              >
                <X className="h-3 w-3" />
                Clear filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map(agent => {
                const isAdded = addedIds.has(agent.id);
                const isAdding = addingId === agent.id;
                return (
                  <AgentLibraryCard
                    key={agent.id}
                    agent={agent}
                    onClick={() => setPreviewAgent(agent)}
                    coverImageUrl={agent.cover_image_url}
                    actionSlot={
                      <div className="flex items-center gap-2 w-full">
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            setPreviewAgent(agent);
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-4 h-9 text-xs font-semibold bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] text-[#F8F8FF] hover:opacity-95 transition-opacity"
                        >
                          View agent
                          <ArrowRight className="h-3 w-3" />
                        </button>
                        <AgentExplainerPopover star={agent as unknown as Record<string, unknown>} />
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            if (!isAdded) handleAdd(agent);
                          }}
                          disabled={isAdded || isAdding || !user}
                          aria-label={isAdded ? 'Added' : 'Add agent'}
                          className={`rounded-full h-9 w-9 inline-flex items-center justify-center transition-colors ${
                            isAdded
                              ? 'bg-[#F5F3FF] text-[#918EB1] cursor-default'
                              : isAdding
                              ? 'bg-[#F5F3FF] text-[#918EB1] cursor-wait'
                              : 'bg-white border border-[#E1DBFF] text-[#594CE8] hover:bg-[#F5F3FF]'
                          }`}
                        >
                          {isAdded ? (
                            <AddedCheckIcon className="h-4 w-4" />
                          ) : isAdding ? (
                            <div className="h-3.5 w-3.5 rounded-full border border-t-transparent border-current animate-spin" />
                          ) : (
                            <Plus className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    }
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      <AgentPreviewModal
        agent={previewAgent}
        open={!!previewAgent}
        onClose={() => setPreviewAgent(null)}
        onUseTemplate={agent => {
          handleAdd(agent);
          setPreviewAgent(null);
        }}
        isAdded={previewAgent ? addedIds.has(previewAgent.id) : false}
        isAdding={previewAgent ? addingId === previewAgent.id : false}
      />
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────
// Hero
// ────────────────────────────────────────────────────────────────────────

interface HeroStats {
  agents: number;
  apps: number;
  categories: number;
}

function AgentStoreHero({
  stats,
  onBrowseFeatured,
  onBuildCustom,
}: {
  stats: HeroStats;
  onBrowseFeatured: () => void;
  onBuildCustom: () => void;
}) {
  // Use real counts where we have them; fall back to the PRD's reference
  // numbers so the hero never looks empty during the initial paint.
  const agentLabel = stats.agents > 0 ? `${stats.agents}+` : '170+';
  const appLabel = stats.apps > 0 ? `${stats.apps}` : '30';
  const categoryLabel = stats.categories > 0 ? `${stats.categories}` : '5';

  return (
    <section className="relative overflow-hidden rounded-[24px] border border-[#E1DBFF] bg-gradient-to-br from-white via-[#F8F8FF] to-[#EFEAFF] px-6 sm:px-8 lg:px-10 py-6 sm:py-8 lg:py-10 shadow-[0_4px_24px_rgba(89,76,232,0.08)]">
      <div className="absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#594CE8]/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 right-1/3 w-80 h-80 rounded-full bg-[#E1DBFF]/40 blur-3xl pointer-events-none" />

      <div className="relative grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] gap-8 items-center">
        <div className="space-y-5 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#E1DBFF] text-[11px] font-bold text-[#594CE8] uppercase tracking-[0.1em] shadow-sm">
            <SparkleIcon className="h-3 w-3" />
            Welcome to AgentStore
          </span>

          <h2 className="text-[32px] sm:text-[40px] lg:text-[44px] font-extrabold leading-[1.1] tracking-tight text-foreground">
            Install agents that{' '}
            <span className="bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] bg-clip-text text-transparent">
              drive revenue
            </span>
            , reduce risk, and align your team
          </h2>

          <p className="text-sm sm:text-base text-muted-foreground max-w-lg">
            Pre-built Vee agents work across your stack to turn data, context, and goals into measurable outcomes.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={onBrowseFeatured}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] text-[#F8F8FF] hover:opacity-95 px-5 h-10 text-sm font-semibold shadow-[0_6px_20px_rgba(89,76,232,0.3)] transition-opacity"
            >
              <SparkleIcon className="h-3.5 w-3.5" />
              Browse featured agents
            </button>
            <button
              onClick={onBuildCustom}
              className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E1DBFF] text-[#46446C] hover:bg-[#F5F3FF] px-5 h-10 text-sm font-semibold transition-colors"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Build custom agent
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E1DBFF]/60 mt-5">
            <HeroStatCell value={agentLabel} label="Agents" />
            <HeroStatCell value={appLabel} label="Apps integrated" />
            <HeroStatCell value={categoryLabel} label="Categories" />
            <HeroStatCell value="24/7" label="Always working" />
          </div>
        </div>

        <div className="hidden lg:flex justify-end items-center relative">
          <img
            src="/empty-states/Agents.png"
            alt="Vee agents working across your stack"
            className="w-full max-w-[460px] h-auto select-none pointer-events-none drop-shadow-[0_30px_60px_rgba(89,76,232,0.2)]"
            draggable={false}
          />
        </div>
      </div>
    </section>
  );
}

function HeroStatCell({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="text-[22px] font-extrabold leading-none text-foreground tracking-tight">{value}</div>
      <div className="text-[11px] uppercase tracking-[0.1em] font-bold text-[#676597] mt-1.5">{label}</div>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────
// Featured Agent Tile
// ────────────────────────────────────────────────────────────────────────

/** Derive the same de-duped integration-icon list AgentLibraryCard uses, so
 *  the featured row and the grid stay visually identical. */
function getAgentIcons(agent: StarLibraryAgent): string[] {
  const sources = (agent.context_scope ?? []) as string[];
  const channels = (agent.delivery_channels ?? []) as string[];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of [...sources, ...channels]) {
    if (!seen.has(name) && integrationIcons[name]) {
      seen.add(name);
      result.push(name);
    }
  }
  return result.slice(0, 6);
}

function FeaturedAgentTile({
  agent,
  isAdded,
  isAdding,
  onView,
  onAdd,
}: {
  agent: StarLibraryAgent;
  isAdded: boolean;
  isAdding: boolean;
  onView: () => void;
  onAdd: () => void;
}) {
  const icons = getAgentIcons(agent);
  const chipIcons = icons.slice(0, 3);
  const overflowCount = Math.max(0, icons.length - chipIcons.length);

  return (
    <article
      onClick={onView}
      role="button"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onView();
        }
      }}
      className="group relative flex flex-col cursor-pointer overflow-hidden rounded-[20px] border border-[#E1DBFF] bg-white shadow-[0_2px_12px_rgba(89,76,232,0.06)] hover:shadow-[0_8px_28px_rgba(89,76,232,0.16)] transition-shadow"
    >
      <span className="absolute top-0 right-0 z-10 bg-[#594CE8] text-[#F8F8FF] text-[9px] font-[800] uppercase tracking-widest px-3 py-1 rounded-bl-[12px]">
        Featured
      </span>

      <div className="relative h-[170px] bg-gradient-to-br from-[#EFEAFF] via-[#E1DBFF] to-[#C7C7DF]/60 overflow-hidden">
        {agent.cover_image_url ? (
          <img
            src={agent.cover_image_url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            aria-hidden="true"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <img
              src="/empty-states/Agents.png"
              alt=""
              className="h-36 w-auto opacity-95 drop-shadow-[0_8px_20px_rgba(89,76,232,0.25)] transition-transform duration-300 group-hover:scale-[1.03]"
              aria-hidden="true"
            />
          </div>
        )}
      </div>

      <div className="p-5 flex flex-col gap-3 flex-1">
        <h3 className="text-[16px] font-semibold leading-tight text-foreground line-clamp-1">{agent.name}</h3>
        <p className="text-[12px] text-muted-foreground leading-relaxed line-clamp-2 flex-1">
          {agent.description || 'Outcome-driven agent ready to deploy across your stack.'}
        </p>

        {chipIcons.length > 0 && (
          <div className="flex items-center gap-1.5">
            {chipIcons.map(name => (
              <TooltipProvider key={name} delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="h-7 w-7 flex items-center justify-center rounded-full bg-card/55 backdrop-blur-md border border-border/40">
                      <img
                        src={integrationIcons[name]}
                        alt={name}
                        className="h-3.5 w-3.5 object-contain"
                        loading="lazy"
                      />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">{name}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            ))}
            {overflowCount > 0 && (
              <span className="text-[11px] font-medium text-[#918EB1]">+{overflowCount}</span>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={e => {
              e.stopPropagation();
              onView();
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-4 h-9 text-xs font-semibold bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] text-[#F8F8FF] hover:opacity-95 transition-opacity"
          >
            View agent
            <ArrowRight className="h-3 w-3" />
          </button>
          <AgentExplainerPopover star={agent as unknown as Record<string, unknown>} />
          <button
            onClick={e => {
              e.stopPropagation();
              if (!isAdded) onAdd();
            }}
            disabled={isAdded || isAdding}
            aria-label={isAdded ? 'Added' : 'Add agent'}
            className={`rounded-full h-9 w-9 inline-flex items-center justify-center transition-colors ${
              isAdded
                ? 'bg-[#F5F3FF] text-[#918EB1] cursor-default'
                : isAdding
                ? 'bg-[#F5F3FF] text-[#918EB1] cursor-wait'
                : 'bg-white border border-[#E1DBFF] text-[#594CE8] hover:bg-[#F5F3FF]'
            }`}
          >
            {isAdded ? (
              <AddedCheckIcon className="h-4 w-4" />
            ) : isAdding ? (
              <div className="h-3.5 w-3.5 rounded-full border border-t-transparent border-current animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

// ────────────────────────────────────────────────────────────────────────
// Goal Tile
// ────────────────────────────────────────────────────────────────────────

function GoalTile({
  tile,
  count,
  active,
  onClick,
}: {
  tile: GoalTileConfig;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`group relative text-left rounded-[20px] border bg-white p-5 transition-all overflow-hidden ${
        active
          ? 'border-[#594CE8] shadow-[0_6px_24px_rgba(89,76,232,0.18)]'
          : 'border-[#E1DBFF] shadow-[0_1px_6px_rgba(89,76,232,0.06)] hover:shadow-[0_8px_24px_rgba(89,76,232,0.14)] hover:border-[#C7C7DF]'
      }`}
    >
      <div className="absolute inset-x-0 -top-12 h-32 bg-gradient-to-b from-[#F5F3FF] to-transparent pointer-events-none opacity-80" />

      <div className="relative flex flex-col gap-3 min-h-[170px]">
        <img
          src={tile.icon}
          alt=""
          className="h-14 w-14 select-none pointer-events-none drop-shadow-[0_10px_20px_rgba(89,76,232,0.18)] transition-transform duration-300 group-hover:-translate-y-0.5"
          draggable={false}
        />
        <div className="space-y-1">
          <h3 className="text-[14px] font-semibold leading-tight text-foreground">{tile.label}</h3>
          <p className="text-[12px] text-muted-foreground leading-snug line-clamp-2">{tile.description}</p>
        </div>
        <div className="mt-auto flex items-center justify-between pt-1.5">
          <span className="text-[10px] font-[700] uppercase tracking-[0.1em] text-[#676597]">
            {count} agent{count === 1 ? '' : 's'}
          </span>
          <span
            className={`inline-flex items-center justify-center h-5 w-5 rounded-full transition-colors ${
              active
                ? 'bg-[#594CE8] text-[#F8F8FF]'
                : 'bg-[#F5F3FF] text-[#918EB1] group-hover:bg-[#E1DBFF] group-hover:text-[#594CE8]'
            }`}
          >
            <ArrowRight className="h-3 w-3" />
          </span>
        </div>
      </div>
    </button>
  );
}

// ────────────────────────────────────────────────────────────────────────
// AI-Native GTM Playbooks — curated collection section
// ────────────────────────────────────────────────────────────────────────

function PlaybooksCollectionSection({
  agents,
  addedIds,
  addingId,
  onPreview,
  onAdd,
  onViewAll,
}: {
  agents: StarLibraryAgent[];
  addedIds: Set<string>;
  addingId: string | null;
  onPreview: (agent: StarLibraryAgent) => void;
  onAdd: (agent: StarLibraryAgent) => void;
  onViewAll: () => void;
}) {
  const visible = agents.slice(0, 6);

  return (
    <section className="space-y-4">
      <div className="relative overflow-hidden rounded-[24px] border border-[#E1DBFF] bg-gradient-to-br from-white via-[#F8F8FF] to-[#EFEAFF] px-6 sm:px-8 py-6 shadow-[0_4px_24px_rgba(89,76,232,0.06)]">
        <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-[#594CE8]/8 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 border border-[#E1DBFF] text-[10px] font-bold text-[#594CE8] uppercase tracking-[0.1em] shadow-sm">
              <SparkleIcon className="h-2.5 w-2.5" />
              Featured collection
            </span>
            <h2 className="text-[22px] sm:text-[26px] font-extrabold leading-tight tracking-tight text-foreground">
              AI-Native GTM Playbooks
            </h2>
            <p className="text-sm text-muted-foreground max-w-xl">
              Install the GTM workflows used by modern revenue teams; rebuilt as autonomous Vee agents.
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {PLAYBOOKS_BADGES.map(badge => (
                <span
                  key={badge}
                  className="text-[10px] font-[700] uppercase tracking-wider px-2 py-0.5 rounded-[6px] bg-[#F5F3FF] text-[#594CE8] border border-[#E1DBFF]"
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>
          <button
            onClick={onViewAll}
            className="self-start sm:self-end text-xs font-semibold text-[#594CE8] hover:underline whitespace-nowrap"
          >
            View all {agents.length} playbooks →
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map(agent => {
          const isAdded = addedIds.has(agent.id);
          const isAdding = addingId === agent.id;
          return (
            <AgentLibraryCard
              key={agent.id}
              agent={agent}
              onClick={() => onPreview(agent)}
              coverImageUrl={agent.cover_image_url}
              actionSlot={
                <div className="flex items-center gap-2 w-full">
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      onPreview(agent);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full px-4 h-9 text-xs font-semibold bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] text-[#F8F8FF] hover:opacity-95 transition-opacity"
                  >
                    View agent
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <AgentExplainerPopover star={agent as unknown as Record<string, unknown>} />
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      if (!isAdded) onAdd(agent);
                    }}
                    disabled={isAdded || isAdding}
                    aria-label={isAdded ? 'Added' : 'Add agent'}
                    className={`rounded-full h-9 w-9 inline-flex items-center justify-center transition-colors ${
                      isAdded
                        ? 'bg-[#F5F3FF] text-[#918EB1] cursor-default'
                        : isAdding
                        ? 'bg-[#F5F3FF] text-[#918EB1] cursor-wait'
                        : 'bg-white border border-[#E1DBFF] text-[#594CE8] hover:bg-[#F5F3FF]'
                    }`}
                  >
                    {isAdded ? (
                      <AddedCheckIcon className="h-4 w-4" />
                    ) : isAdding ? (
                      <div className="h-3.5 w-3.5 rounded-full border border-t-transparent border-current animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                  </button>
                </div>
              }
            />
          );
        })}
      </div>
    </section>
  );
}
