import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '@clerk/clerk-react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight } from '@/components/icons/ds';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { mapDirection } from '@/lib/libraryAgentUtils';
import { AgentPreviewModal } from '@/components/workspace/AgentPreviewModal';
import { getAgentGradient } from '@/components/stars/registry/AgentCardCover';
import { IntegrationConstellation } from '@/components/discover/IntegrationConstellation';
import { integrationIcons } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';
import type { StarLibraryAgent } from '@/components/discover/AgentLibraryCard';

/** agent_id values for the four featured recommendations. The set is
 *  hard-coded so first-time users always see the same curated quartet,
 *  regardless of what's currently top of the library by value_score. */
const FEATURED_AGENT_IDS = ['vee_006', 'vee_005', 'vee_013', 'ast_002'] as const;

/** Short, colour-coded display labels for the featured quartet. The DB
 *  `category` column carries the long taxonomy ("Asset Generation & Media
 *  Synthesis"), but the pill reads better — and rotates through four
 *  distinct tints — when we collapse to the canonical Sales / Product /
 *  Strategy / Revenue buckets. Keyed by agent_id so the mapping stays
 *  tied to the curated quartet above. */
const FEATURED_SHORT_CATEGORY: Record<string, string> = {
  vee_006: 'Sales',
  vee_005: 'Product',
  vee_013: 'Strategy',
  ast_002: 'Revenue',
};

/** Category chip colour mapping. */
const CATEGORY_TINTS: Record<string, string> = {
  'Sales': 'bg-[#E1DBFF] text-[#594CE8]',
  'Sales Enablement': 'bg-[#E1DBFF] text-[#594CE8]',
  'Sales & Revenue': 'bg-[#E1DBFF] text-[#594CE8]',
  'Product': 'bg-[#DBF4E6] text-[#1F8A5C]',
  'Product Strategy': 'bg-[#DBF4E6] text-[#1F8A5C]',
  'Strategy': 'bg-[#FFE9D6] text-[#C0571E]',
  'Executive': 'bg-[#FFE9D6] text-[#C0571E]',
  'Exec Operations': 'bg-[#FFE9D6] text-[#C0571E]',
  'Revenue': 'bg-[#FFE1ED] text-[#C0277A]',
  'Customer Success': 'bg-[#FFE1ED] text-[#C0277A]',
};

function categoryTint(category: string | null | undefined): string {
  if (!category) return 'bg-[#E1DBFF] text-[#594CE8]';
  return CATEGORY_TINTS[category] ?? 'bg-[#E1DBFF] text-[#594CE8]';
}

function getIcons(agent: StarLibraryAgent): string[] {
  const sources = (agent.context_scope ?? []) as string[];
  const channels = (agent.delivery_channels ?? []) as string[];
  const all = [...sources, ...channels];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of all) {
    if (!seen.has(name) && integrationIcons[name]) {
      seen.add(name);
      result.push(name);
    }
  }
  return result;
}

interface Props {
  onViewAll?: () => void;
}

export function RecommendedAgentsRow({ onViewAll }: Props) {
  const navigate = useNavigate();
  const { user } = useUser();
  const { toast } = useToast();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  const [agents, setAgents] = useState<StarLibraryAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewAgent, setPreviewAgent] = useState<StarLibraryAgent | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    supabase
      .from('star_library')
      .select('*')
      .in('agent_id', FEATURED_AGENT_IDS as unknown as string[])
      .then(({ data }) => {
        const rows = (data as StarLibraryAgent[]) ?? [];
        // Preserve the order specified in FEATURED_AGENT_IDS rather than
        // whatever order the DB returns — UI consistency matters here.
        const byId = new Map(rows.map(r => [r.agent_id, r]));
        const ordered: StarLibraryAgent[] = [];
        for (const id of FEATURED_AGENT_IDS) {
          const row = byId.get(id);
          if (row) ordered.push(row);
        }
        setAgents(ordered);
        setLoading(false);
      });
  }, []);

  // Track which featured agents are already in this user's My Agents (via
  // from_library_id) so the modal CTA shows "Added" instead of "Use Template".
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

  const featured = useMemo(() => agents, [agents]);

  const handleUseTemplate = async (agent: StarLibraryAgent) => {
    if (!user || !workspace?.organization_id || addingId) return;
    setAddingId(agent.id);
    try {
      const { data: productData } = await (supabase as any)
        .from('products')
        .select('id')
        .eq('organization_id', workspace.organization_id)
        .limit(1)
        .single();

      const { data: newId, error } = await supabase.rpc('create_star_definition', {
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
        p_canvas_data: (agent as any).canvas_data ?? null,
        p_from_library_id: agent.id,
      } as any);

      if (error) throw error;

      setAddedIds(prev => new Set([...prev, agent.id]));
      queryClient.invalidateQueries({ queryKey: ['star-definitions'] });
      // Mark the journey-strip "agent activated" step done.
      try { localStorage.setItem('vee.empty-state.agents.template-opened', '1'); } catch { /* swallow */ }

      toast({ title: 'Agent added', description: `"${agent.name}" is now in My Agents.` });
      setPreviewAgent(null);

      if (newId && typeof newId === 'string') {
        navigate(`/star-registry/${newId}`);
      }
    } catch (err: any) {
      console.error('Failed to add recommended agent:', err);
      toast({ title: 'Failed to add agent', description: err.message, variant: 'destructive' });
    } finally {
      setAddingId(null);
    }
  };

  return (
    <>
      <section className="rounded-[24px] border border-[#E1DBFF] bg-white p-5 shadow-[0_2px_12px_rgba(89,76,232,0.05)]">
        <div className="flex items-end justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-foreground">Recommended agents</h3>
            <p className="text-xs text-muted-foreground">Pre-built Vee agents to help you get started fast.</p>
          </div>
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#594CE8] hover:underline"
            >
              View all
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-[340px] rounded-[16px] bg-muted/30 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {featured.map((agent) => {
              const icons = getIcons(agent);
              const chipLabel = FEATURED_SHORT_CATEGORY[agent.agent_id] ?? agent.category;
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => setPreviewAgent(agent)}
                  className="group text-left rounded-[16px] border border-[#E1DBFF] bg-white overflow-hidden hover:border-[#594CE8] hover:shadow-[0_8px_24px_rgba(89,76,232,0.12)] transition-all duration-200"
                >
                  <div className="relative h-[200px] overflow-hidden">
                    {agent.cover_image_url ? (
                      <img
                        src={agent.cover_image_url}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className="absolute inset-0 flex items-center justify-center"
                        style={{ background: getAgentGradient(agent.name) }}
                        aria-hidden="true"
                      >
                        <IntegrationConstellation integrations={icons.slice(0, 3)} />
                      </div>
                    )}
                  </div>
                  <div className="p-3 space-y-1.5">
                    <p className="text-sm font-semibold text-foreground leading-tight line-clamp-2 min-h-[2.4rem]">
                      {agent.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 min-h-[2.2rem]">
                      {agent.description}
                    </p>
                    {chipLabel && (
                      <span
                        className={cn(
                          'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold',
                          categoryTint(chipLabel),
                        )}
                      >
                        {chipLabel}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <AgentPreviewModal
        agent={previewAgent}
        open={!!previewAgent}
        onClose={() => setPreviewAgent(null)}
        onUseTemplate={handleUseTemplate}
        isAdded={previewAgent ? addedIds.has(previewAgent.id) : false}
        isAdding={previewAgent ? addingId === previewAgent.id : false}
      />
    </>
  );
}
