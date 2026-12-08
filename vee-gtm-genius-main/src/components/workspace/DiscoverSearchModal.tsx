import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X, Plus, Check } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { useToast } from '@/hooks/use-toast';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useQueryClient } from '@tanstack/react-query';
import { integrationIcons } from '@/lib/integrationIcons';
import { AgentExplainerPopover } from '@/components/stars/AgentExplainerPopover';
import { SearchPills } from '@/components/discover/SearchPills';
import { scoreAgents } from '@/lib/agentSearch';
import type { StarLibraryAgent } from '@/components/discover/AgentLibraryCard';

// Duplicated from DiscoverTab — maps human-readable direction → enum value
const DIRECTION_MAP: Record<string, string> = {
  'CRM -> Internal': 'sales_to_product',
  'External -> CRM': 'marketing_to_product',
  'CRM -> CRM': 'sales_to_product',
  'Sales -> Product': 'sales_to_product',
  'Product -> Engineering': 'product_to_marketing',
  'Engineering -> Customer Success': 'cross_functional',
  'Finance -> CRM': 'cross_functional',
  'Finance -> Customer Success': 'cross_functional',
  'Finance -> Product': 'cross_functional',
  'Finance -> Finance': 'cross_functional',
  'Finance -> Internal': 'cross_functional',
  'Finance -> Executive': 'cross_functional',
  'Cross-Functional -> Executive': 'cross_functional',
  'HR -> Internal': 'cross_functional',
  'Internal -> Engineering': 'cross_functional',
  'Internal -> Sales': 'cross_functional',
  'Internal -> Internal': 'cross_functional',
  'Internal -> Operations': 'cross_functional',
  'Internal -> Support': 'cross_functional',
  'Internal -> Media': 'cross_functional',
  'Engineering -> Engineering': 'cross_functional',
  'Engineering -> Product': 'cross_functional',
  'Engineering -> Sales': 'cross_functional',
  'Engineering -> SecOps': 'cross_functional',
  'Engineering -> QA': 'cross_functional',
  'Engineering -> Executive': 'cross_functional',
  'Product -> Internal': 'product_to_marketing',
  'Product -> Legal': 'product_to_marketing',
  'Product -> CRM': 'product_to_marketing',
  'Product -> Executive': 'product_to_marketing',
  'Product -> Sales': 'product_to_marketing',
  'Support -> Engineering': 'cross_functional',
  'Support -> Internal': 'cross_functional',
  'Support -> CRM': 'cross_functional',
  'Support -> Executive': 'cross_functional',
  'CRM -> Customer Success': 'sales_to_product',
  'CRM -> Finance': 'cross_functional',
  'CRM -> Executive': 'cross_functional',
  'CRM -> SDR': 'sales_to_product',
  'CRM -> Sales': 'sales_to_product',
  'CRM -> Media': 'marketing_to_product',
  'External -> Internal': 'marketing_to_product',
  'External -> Product': 'marketing_to_product',
  'External -> Support': 'cross_functional',
  'External -> Media': 'marketing_to_product',
  'External -> Sales': 'sales_to_product',
};
function mapDirection(dir: string) { return DIRECTION_MAP[dir] ?? 'cross_functional'; }

function getIcons(agent: StarLibraryAgent): string[] {
  const all = [...(agent.context_scope ?? []), ...(agent.delivery_channels ?? [])];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of all) {
    if (!seen.has(name) && integrationIcons[name]) { seen.add(name); result.push(name); }
  }
  return result.slice(0, 3);
}

interface DiscoverSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function DiscoverSearchModal({ open, onClose }: DiscoverSearchModalProps) {
  const { user } = useUser();
  const { toast } = useToast();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState('');
  const [agents, setAgents] = useState<StarLibraryAgent[]>([]);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [addingId, setAddingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load agents when first opened
  useEffect(() => {
    if (!open) { setQuery(''); return; }
    setTimeout(() => inputRef.current?.focus(), 30);
    if (agents.length) return; // already loaded
    supabase
      .from('star_library')
      .select('*')
      .order('value_score', { ascending: false })
      .then(({ data }) => setAgents((data as StarLibraryAgent[]) ?? []));
  }, [open]);

  // Load which agents user has already added
  useEffect(() => {
    if (!open || !user?.id || !workspace?.organization_id) return;
    (supabase as any)
      .from('star_definitions')
      .select('from_library_id')
      .eq('organization_id', workspace.organization_id)
      .not('from_library_id', 'is', null)
      .then(({ data }: { data: { from_library_id: string }[] | null }) => {
        if (data) setAddedIds(new Set(data.map(r => r.from_library_id)));
      });
  }, [open, user?.id, workspace?.organization_id]);

  // Escape to close
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return agents.slice(0, 8);
    return scoreAgents(agents, q).slice(0, 10);
  }, [agents, query]);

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

      // Atomic clone: see DiscoverTab.handleAdd for rationale.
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
      toast({ title: 'Failed to add agent', description: err.message, variant: 'destructive' });
    } finally {
      setAddingId(null);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh]">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative z-10 w-full max-w-xl mx-4 bg-card rounded-ds-12 shadow-card-lg border border-border overflow-hidden">
        {/* Search bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search by role, metric, or intent..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="flex-1 text-sm bg-transparent outline-none text-foreground placeholder:text-muted-foreground"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="ml-1 text-[10px] text-muted-foreground border border-border rounded px-1.5 py-0.5 font-mono leading-none">esc</kbd>
        </div>

        {/* Results */}
        <div className="max-h-[420px] overflow-y-auto">
          {agents.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">Loading agents…</div>
          ) : !query ? (
            <div>
              {/* Zero-state: pills + top agents */}
              <div className="px-4 pt-3 pb-2">
                <SearchPills variant="light" onSelect={setQuery} />
              </div>
              <p className="px-4 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Top agents
              </p>
              {filtered.map(agent => (
                <AgentRow
                  key={agent.id}
                  agent={agent}
                  isAdded={addedIds.has(agent.id)}
                  isAdding={addingId === agent.id}
                  onAdd={handleAdd}
                  disabled={!user}
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">No agents match "{query}"</div>
          ) : (
            <div>
              {filtered.map(agent => (
                <AgentRow
                  key={agent.id}
                  agent={agent}
                  isAdded={addedIds.has(agent.id)}
                  isAdding={addingId === agent.id}
                  onAdd={handleAdd}
                  disabled={!user}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Agent result row ─────────────────────────────────────────────────────────

function AgentRow({
  agent,
  isAdded,
  isAdding,
  onAdd,
  disabled,
}: {
  agent: StarLibraryAgent;
  isAdded: boolean;
  isAdding: boolean;
  onAdd: (a: StarLibraryAgent) => void;
  disabled: boolean;
}) {
  const icons = getIcons(agent);

  return (
    <div className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50 border-b border-border last:border-0">
      {/* Icons */}
      <div className="flex items-center gap-1 shrink-0 w-12">
        {icons.length > 0
          ? icons.map(name => (
              <img key={name} src={integrationIcons[name]} alt={name}
                className="h-4 w-4 object-contain rounded"
                onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
            ))
          : <CustomBoltIcon className="h-4 w-4" color="currentColor" />}
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{agent.name}</p>
        {agent.description && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">{agent.description}</p>
        )}
        {agent.cost_of_inaction && (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#594CE8] mt-0.5">
            ⚡ {agent.cost_of_inaction}
          </span>
        )}
      </div>

      {/* Explainer */}
      <AgentExplainerPopover star={agent as any} />

      {/* Add button */}
      <button
        onClick={() => !isAdded && onAdd(agent)}
        disabled={isAdded || isAdding || disabled}
        className={`shrink-0 flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-all ${
          isAdded
            ? 'bg-[#52c49d] text-[#F8F8FF] cursor-default'
            : isAdding
            ? 'bg-muted text-muted-foreground cursor-wait'
            : 'bg-primary/10 text-primary border border-primary/20 hover:bg-primary hover:text-corp-violet-white hover:border-transparent'
        }`}
      >
        {isAdded
          ? <><Check className="h-3 w-3" /> Added</>
          : isAdding
          ? 'Adding…'
          : <><Plus className="h-3 w-3" /> Add</>}
      </button>
    </div>
  );
}
