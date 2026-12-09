import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from "@/components/icons/ds";
import { VeeCircleCheck, VeeRocket } from '@/components/icons/VeeIcons';
import { useUser } from '@clerk/clerk-react';
import { Button } from '@/components/ui/button';
import { StarCanvasBuilder } from '@/components/stars/canvas/StarCanvasBuilder';
import { supabase } from '@/integrations/supabase/client';
import { integrationIcons } from '@/lib/integrationIcons';
import { mapDirection, libraryAgentToStarDef } from '@/lib/libraryAgentUtils';
import type { StarLibraryAgent } from '@/components/discover/AgentLibraryCard';
import SEO from '@/components/SEO';

export default function AgentDetail() {
  const { agentId } = useParams<{ agentId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isLoaded } = useUser();

  const [agent, setAgent] = useState<StarLibraryAgent & { canvas_data?: unknown } | null>(null);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [justCreated, setJustCreated] = useState(false);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('star_library')
        .select('*')
        .eq('agent_id', agentId)
        .single();
      setAgent(data as any);
      setLoading(false);
    }
    if (agentId) load();
  }, [agentId]);

  // After auth redirect, auto-trigger "Use Template" if ?use=true
  useEffect(() => {
    if (isLoaded && user && agent && searchParams.get('use') === 'true') {
      handleUseTemplate();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, user, agent]);

  const handleUseTemplate = useCallback(async () => {
    if (!user) {
      const returnUrl = `/agents/${agentId}?use=true`;
      sessionStorage.setItem('pending_template', agentId ?? '');
      navigate(`/?redirect=${encodeURIComponent(returnUrl)}`);
      return;
    }

    if (!agent || isCreating) return;
    setIsCreating(true);

    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .single();

      if (!profileData) {
        console.error('No profile found');
        return;
      }

      const { data: teamMember } = await (supabase
        .from('team_members')
        .select('team_id, teams!inner(organization_id)')
        .eq('user_id', user.id)
        .limit(1)
        .single() as any);

      const orgId = (teamMember as any)?.teams?.organization_id;

      const productRes = await (supabase as any)
        .from('products')
        .select('id')
        .eq('organization_id', orgId)
        .limit(1)
        .single();
      const product = productRes?.data;
      const productId = product?.id ?? null;

      // Atomic clone: pass canvas_data + from_library_id straight into the
      // RPC so the star lands with its full node layout on first read. The
      // old two-phase (create → update canvas_data) pattern raced with the
      // canvas loader and could leave new clones showing only Trigger +
      // Delivery.
      const { data: newStar, error } = await supabase.rpc('create_star_definition', {
        p_user_id: user.id,
        p_organization_id: orgId,
        p_name: agent.name,
        p_description: agent.description ?? '',
        p_direction: mapDirection(agent.direction),
        p_trigger_type: agent.trigger_type,
        p_trigger_config: {},
        p_context_scope: (agent.context_scope as string[]) ?? [],
        p_action_chain: [],
        p_autonomy_level: 'automated',
        p_delivery_channels: (agent.delivery_channels as string[]) ?? [],
        p_product_id: productId,
        p_canvas_data: (agent as any).canvas_data ?? null,
        p_from_library_id: agent.id,
      } as any);

      if (error) {
        console.error('Failed to create star:', error);
        return;
      }

      const newStarId = Array.isArray(newStar) ? newStar[0]?.id : (newStar as any)?.id ?? newStar;

      setJustCreated(true);
      setTimeout(() => {
        navigate(newStarId ? `/star-registry?open=${newStarId}` : '/star-registry');
      }, 800);
    } catch (err) {
      console.error('Error using template:', err);
    } finally {
      setIsCreating(false);
    }
  }, [user, agent, agentId, isCreating, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#0c0c1d' }}>
        <div className="h-8 w-8 rounded-full border-2 border-[#594CE8] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center px-4" style={{ backgroundColor: '#0c0c1d' }}>
        <p className="text-lg font-semibold text-corp-violet-white">Agent not found</p>
        <p className="text-sm text-[#918EB1]">The agent "{agentId}" doesn't exist in the library.</p>
        <Button onClick={() => navigate('/agents')} variant="outline" className="border-white/[0.12] text-corp-violet-white hover:bg-white/[0.06]">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Agents
        </Button>
      </div>
    );
  }

  const syntheticStar = libraryAgentToStarDef(agent);
  const sources = (agent.context_scope ?? []) as string[];
  const channels = (agent.delivery_channels ?? []) as string[];
  const allPlatforms = [...new Set([...sources, ...channels])];
  const metrics = (agent.target_metrics ?? []) as string[];

  // Derive value propositions from agent data
  const valueProps = [
    agent.cost_of_inaction ? `${agent.cost_of_inaction}` : null,
    metrics.length > 0 ? `Drives ${metrics[0]}` : null,
    agent.jtbd_intent ? `${agent.jtbd_intent}` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="h-screen flex flex-col overflow-hidden font-jakarta" style={{ backgroundColor: '#0c0c1d' }}>
      <SEO
        title={agent.name}
        description={agent.description ?? `${agent.name} — a Vee GTM agent for automating go-to-market workflows.`}
        canonicalPath={`/agents/${agentId}`}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: agent.name,
          description: agent.description ?? undefined,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        }}
      />
      {/* ── Header ── */}
      <header className="sticky top-0 z-50 border-b border-white/[0.08] backdrop-blur-xl" style={{ backgroundColor: 'rgba(5,5,10,0.8)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/agents')}
              className="flex items-center gap-1.5 text-sm text-[#918EB1] hover:text-corp-violet-white transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Agents
            </button>
            <span className="text-[#676597]">/</span>
            <span className="text-sm font-medium text-corp-violet-white truncate max-w-[200px]">{agent.name}</span>
          </div>
          <Link to="/">
            <img
              src="/lovable-uploads/Vee_logo-color.svg"
              alt="Vee"
              className="h-6 object-contain"
              onError={(e) => { e.currentTarget.src = '/lovable-uploads/Vee_logo-color.jpg'; }}
            />
          </Link>
        </div>
      </header>

      {/* ── 60/40 Split ── */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 gap-6 overflow-hidden">

        {/* LEFT COLUMN — Business Case (60%) */}
        <div className="flex-1 flex flex-col gap-6 lg:overflow-y-auto pr-2">

          {/* Integration logos row */}
          {allPlatforms.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              {allPlatforms.map((name) => {
                const url = integrationIcons[name];
                if (!url) return null;
                return (
                  <div key={name} className="w-8 h-8 rounded-ds-8 bg-white/[0.06] border border-white/[0.1] flex items-center justify-center" title={name}>
                    <img
                      src={url}
                      alt={name}
                      className="h-4 w-4 object-contain"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Title + description */}
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-corp-violet-white leading-tight">{agent.name}</h1>
            {agent.description && (
              <p className="text-sm text-[#918EB1] mt-2 leading-relaxed max-w-lg">{agent.description}</p>
            )}
          </div>

          {/* Executive Value Block */}
          {valueProps.length > 0 && (
            <div className="rounded-ds-12 border border-white/[0.08] bg-white/[0.03] backdrop-blur-xl p-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#594CE8] mb-3">
                Executive Value
              </p>
              <ul className="space-y-2.5">
                {valueProps.map((prop, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <VeeCircleCheck className="w-4 h-4 text-[#52c49d] mt-0.5 shrink-0" />
                    <span className="text-sm text-corp-violet-white/80 leading-relaxed">{prop}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Social Proof */}
          <div className="flex items-center gap-3 mt-auto">
            <img
              src="/lovable-uploads/Vee_symbol-color.svg"
              alt="Vee"
              className="h-8 w-8"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
            <div>
              <p className="text-sm font-medium text-corp-violet-white">Engineered by {agent.builder}</p>
              <p className="text-xs text-[#676597]">Enterprise-grade agent</p>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN — Architecture Preview (40%) */}
        <aside className="w-full lg:w-[42%] shrink-0 flex flex-col gap-4">
          {/* Canvas preview in a glass box */}
          <div className="dark flex-1 min-h-[350px] lg:min-h-0 rounded-ds-12 border border-white/[0.08] overflow-hidden bg-[#10141A]/60 backdrop-blur-xl">
            <StarCanvasBuilder
              star={syntheticStar}
              onBack={() => navigate('/agents')}
              readOnly
            />
          </div>

          {/* Deploy CTA */}
          <div className="rounded-ds-12 border border-white/[0.08] bg-white/[0.03] p-4">
            {justCreated ? (
              <Button className="w-full gap-2 bg-[#52c49d] hover:bg-[#52c49d] text-corp-violet-white" disabled>
                <VeeCircleCheck className="h-4 w-4" />
                Added to My Agents
              </Button>
            ) : (
              <Button
                className="w-full gap-2 text-sm font-semibold bg-[#594CE8] hover:bg-[#594CE8] text-corp-violet-white"
                size="lg"
                onClick={handleUseTemplate}
                disabled={isCreating}
              >
                {isCreating ? (
                  <>
                    <div className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    Creating agent...
                  </>
                ) : (
                  <>
                    <VeeRocket className="h-4 w-4" />
                    {user ? 'Deploy to Workspace' : 'Deploy to Workspace — Sign In Free'}
                  </>
                )}
              </Button>
            )}
            {!user && (
              <p className="text-xs text-center text-[#676597] mt-2">
                Free account required. Your agent will be ready instantly.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
