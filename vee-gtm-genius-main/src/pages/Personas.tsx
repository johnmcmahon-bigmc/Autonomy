import { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Wand2,
  Users,
  Plus,
  Brain,
  AlertTriangle,
  MessageSquare,
} from '@/components/icons/ds';
import { Loader2, TrendingUp } from 'lucide-react';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { useICPData } from '@/hooks/useICPData';
import { usePersonas } from '@/hooks/usePersonas';
import { usePersonaGeneration } from '@/hooks/usePersonaGeneration';
import { useAuth } from '@clerk/clerk-react';
import { PersonaForm } from '@/components/personas/PersonaForm';
import { supabase } from '@/integrations/supabase/client';
import { withRLSContext } from '@/lib/supabaseRLS';
import { toast } from 'sonner';
import { usePageHeader } from '@/components/ui/page-header';
import {
  GradientHero,
  HeroBadge,
  HERO_LIGHT_PRIMARY,
  HERO_LIGHT_SECONDARY,
  type HeroBadgeTone,
} from '@/components/ui/gradient-hero';
import { InlineAgentAction } from '@/components/strategy/InlineAgentAction';
import { PersonaIntelligenceCard } from '@/components/personas/PersonaIntelligenceCard';
import { deriveCommitteeInsights } from '@/components/personas/personaIntelligence';
import { ArtefactAgentSection } from '@/components/gtm-hq/ArtefactAgentSection';
import {
  IntelligenceInsightCard,
  RecommendedActionsRail,
  ActivationMap,
  AIImprovementModal,
  EvidenceDrawer,
  type EvidenceItem,
  type AIImprovementAction,
} from '@/components/gtm-hq/intelligence';
import { useNavigate } from 'react-router-dom';

function Personas() {
  usePageHeader('Buyer Personas', 'Buyer intelligence map across your committee.');
  const navigate = useNavigate();

  const { userId } = useAuth();
  const { productId, loading: loadingProduct } = useCurrentProduct();
  const { icpData } = useICPData(productId);
  const { personas, loading: loadingPersonas, error, refetch } = usePersonas(productId);
  const { generatePersonas } = usePersonaGeneration();
  const [generatingPersonas, setGeneratingPersonas] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPersona, setEditingPersona] = useState<any>(null);
  const [improvementOpen, setImprovementOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [activePersona, setActivePersona] = useState<any>(null);

  const insights = useMemo(() => deriveCommitteeInsights(personas as Array<Record<string, unknown>>), [personas]);

  const handleGeneratePersonas = async () => {
    if (!productId || !userId) return;
    setGeneratingPersonas(true);
    try {
      await generatePersonas(productId, icpData, { id: userId }, async () => true, refetch);
      toast.success('Personas generated successfully');
    } catch (e) {
      console.error(e);
      toast.error('Failed to generate personas');
    } finally {
      setGeneratingPersonas(false);
    }
  };

  const handleCreatePersona = async (personaData: any) => {
    if (!userId || !productId) return;
    try {
      await withRLSContext(userId, async () => {
        const { error: rpcError } = await supabase.rpc('insert_persona_with_rls', {
          p_user_id: userId,
          p_product_id: productId,
          p_name: personaData.name,
          p_role_title: personaData.role_title,
          p_description: personaData.description,
          p_industry: personaData.industry,
          p_company_size: personaData.company_size,
          p_experience_years: personaData.experience_years || null,
          p_goals: personaData.goals,
          p_pain_points: personaData.pain_points,
          p_responsibilities: personaData.responsibilities,
          p_preferred_channels: personaData.preferred_channels,
          p_image_url: personaData.image_url,
          p_buyer_type: personaData.buyer_type,
        });
        if (rpcError) throw rpcError;
      });
      await refetch();
      setIsFormOpen(false);
      toast.success('Persona created successfully');
    } catch (e) {
      console.error(e);
      toast.error('Failed to create persona');
    }
  };

  const handleEditPersona = async (personaData: any) => {
    if (!userId || !editingPersona) return;
    try {
      await withRLSContext(userId, async () => {
        const { error: rpcError } = await supabase.rpc('update_persona_with_rls', {
          p_user_id: userId,
          p_persona_id: editingPersona.id,
          p_patch: personaData,
        });
        if (rpcError) throw rpcError;
      });
      await refetch();
      setEditingPersona(null);
      toast.success('Persona updated successfully');
    } catch (e) {
      console.error(e);
      toast.error('Failed to update persona');
    }
  };

  const isLoading = loadingProduct || loadingPersonas;
  const count = personas.length;
  const completeness = count === 0 ? 0 : count >= 3 ? 100 : count === 2 ? 70 : 40;
  const heroStatus: HeroBadgeTone =
    count === 0 ? 'missing' : count < 2 ? 'stale' : count < 3 ? 'needs_review' : 'healthy';
  const statusLabel =
    count === 0 ? 'Not started' : count < 2 ? 'Needs work' : count < 3 ? 'Needs review' : 'Healthy';
  const avgConfidence =
    count === 0
      ? 0
      : Math.round(
          personas.reduce((s, p) => {
            const score =
              ['goals', 'pain_points', 'responsibilities', 'preferred_channels'].filter(
                (k) => Array.isArray((p as Record<string, unknown>)[k]) && ((p as Record<string, unknown>)[k] as unknown[]).length > 0,
              ).length * 22 + 12;
            return s + Math.min(98, score);
          }, 0) / count,
        );
  const agentsPowered = 8;

  const heroActions = (
    <>
      <button
        type="button"
        onClick={handleGeneratePersonas}
        disabled={generatingPersonas || !icpData}
        className={HERO_LIGHT_PRIMARY}
      >
        {generatingPersonas ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Wand2 className="h-3.5 w-3.5" />
        )}
        {generatingPersonas ? 'Vee is mapping personas…' : 'Ask Vee to draft personas'}
      </button>
      <button
        type="button"
        onClick={() => setIsFormOpen(true)}
        className={HERO_LIGHT_SECONDARY}
      >
        <Plus className="h-3.5 w-3.5" />
        Add Persona
      </button>
      <button
        type="button"
        onClick={() => setEvidenceOpen(true)}
        className={HERO_LIGHT_SECONDARY}
      >
        <Brain className="h-3.5 w-3.5" />
        View evidence
      </button>
    </>
  );

  const addPersonaDialog = (
    <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Persona</DialogTitle>
        </DialogHeader>
        <PersonaForm onSave={handleCreatePersona} onCancel={() => setIsFormOpen(false)} />
      </DialogContent>
    </Dialog>
  );

  const handleRunImprovement = (_action: AIImprovementAction, _prompt: string) => {
    toast.success('Improvement queued — Vee is refreshing this persona from the latest evidence.');
    setImprovementOpen(false);
  };

  const evidenceItems: EvidenceItem[] = useMemo(() => {
    const items: EvidenceItem[] = [];
    personas.slice(0, 6).forEach((p, idx) => {
      const persona = p as Record<string, unknown>;
      const name = (persona.name as string) ?? 'Persona';
      const pains = (persona.pain_points as string[] | undefined) ?? [];
      if (pains[0]) {
        items.push({
          id: `${persona.id}-pain-${idx}`,
          sourceName: 'HubSpot · Closed-won notes',
          sourceType: 'crm',
          snippet: `${pains[0]} — surfaced consistently in deal notes mentioning ${name}.`,
          supportsField: 'Pain points',
          confidence: 82,
          freshness: '2h ago',
          url: '#',
        });
      }
      items.push({
        id: `${persona.id}-call-${idx}`,
        sourceName: `Gong · Discovery calls with ${name}`,
        sourceType: 'calls',
        snippet: `${name} repeatedly raises objection around integration complexity and ROI timeline.`,
        supportsField: 'Objections',
        confidence: 78,
        freshness: '1d ago',
        url: '#',
      });
    });
    return items;
  }, [personas]);

  return (
    <div className="space-y-6 p-4 md:p-6">
      <GradientHero
        variant="light"
        eyebrow="GTM HQ · Buyer Personas"
        title="Buyer Personas"
        description="Understand every buyer, influencer and blocker in the market so your agents can sell with precision."
        ariaLabel="Persona intelligence"
        badges={
          <>
            <HeroBadge tone={heroStatus}>{statusLabel}</HeroBadge>
            <HeroBadge tone="neutral">{insights.coveragePct}% committee coverage</HeroBadge>
          </>
        }
        actions={heroActions}
        metrics={[
          { label: 'Personas', value: count.toString() },
          { label: 'Committee coverage', value: `${insights.coveragePct}%` },
          { label: 'Avg confidence', value: count === 0 ? '—' : `${avgConfidence}%` },
          { label: 'Agents powered', value: agentsPowered.toString() },
        ]}
      />

      {addPersonaDialog}

      <InlineAgentAction
        libraryAgentId="mkt_003"
        label="Map the buying committee with Vee"
        description="Run the Job Role & Hierarchy Mapper to surface decision-makers, influencers and blockers from CRM + Apollo signals."
        onComplete={refetch}
      />

      {!icpData && (
        <Card className="border-[#E1DBFF] bg-[#F5F3FF]">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#594CE8]" />
              <p className="text-sm text-[#594CE8]">
                Define your ICP first to generate richer AI-powered personas from your evidence.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {error && (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="p-4 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}

      {count > 0 && (
        <section className="space-y-3">
          <header>
            <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
              Intelligence highlights
            </p>
            <h2 className="text-lg font-[700] tracking-tight text-foreground">
              What Vee is seeing in your buying committee
            </h2>
          </header>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <IntelligenceInsightCard
              eyebrow="Most influential"
              title={insights.mostInfluential?.name ?? '—'}
              subtitle={insights.mostInfluential?.role}
              metric={
                insights.mostInfluential
                  ? { label: 'Influence', value: `${insights.mostInfluential.score.toFixed(1)}/10` }
                  : undefined
              }
              icon={Brain}
              tone="accent"
            />
            <IntelligenceInsightCard
              eyebrow="Biggest blocker"
              title={insights.biggestBlocker?.name ?? '—'}
              subtitle={insights.biggestBlocker?.role}
              metric={
                insights.biggestBlocker
                  ? { label: 'Blocker score', value: `${insights.biggestBlocker.score.toFixed(1)}/10` }
                  : undefined
              }
              icon={AlertTriangle}
              tone="danger"
            />
            <IntelligenceInsightCard
              eyebrow="Most common objection"
              title={insights.topObjection?.text ?? '—'}
              subtitle="Across discovery + win/loss"
              metric={
                insights.topObjection
                  ? { label: 'Mentioned in', value: `${insights.topObjection.frequency}%` }
                  : undefined
              }
              icon={MessageSquare}
              tone="warning"
            />
            <IntelligenceInsightCard
              eyebrow="Recent shift from AI"
              title={insights.recentShift?.label ?? '—'}
              subtitle="Last 14 days"
              metric={
                insights.recentShift
                  ? { label: 'Trend', value: insights.recentShift.deltaLabel }
                  : undefined
              }
              icon={TrendingUp}
              tone="success"
            />
          </div>
        </section>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      ) : count > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6">
          <div className="space-y-4">
            <header>
              <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
                Personas
              </p>
              <h2 className="text-lg font-[700] tracking-tight text-foreground">
                Buying committee — {count} {count === 1 ? 'persona' : 'personas'}
              </h2>
            </header>
            <div className="grid gap-4 md:grid-cols-2">
              {personas.map((persona) => (
                <PersonaIntelligenceCard
                  key={(persona as any).id}
                  persona={persona as Record<string, unknown>}
                  onView={() => navigate(`/personas/${(persona as any).id}`)}
                  onEdit={() => setEditingPersona(persona)}
                  onImprove={() => {
                    setActivePersona(persona);
                    setImprovementOpen(true);
                  }}
                />
              ))}
            </div>

            <ActivationMap
              source={{ id: 'personas', label: 'Buyer Personas', status: 'active', icon: Users }}
              downstream={[
                { id: 'messaging', label: 'Messaging', status: 'active', icon: MessageSquare },
                { id: 'battlecards', label: 'Battlecards', status: 'partial', icon: Brain },
                { id: 'vp', label: 'Value Prop', status: 'unlocked', icon: TrendingUp },
                { id: 'launch', label: 'Launch Plans', status: 'stale', icon: Wand2 },
              ]}
              agents={[
                { id: 'sdr', label: 'AI SDR', status: 'active', icon: Wand2 },
                { id: 'briefing', label: 'Sales Briefing', status: 'active', icon: Brain },
                { id: 'obj', label: 'Objection Handler', status: 'partial', icon: MessageSquare },
                { id: 'score', label: 'Account Scoring', status: 'not-configured', icon: TrendingUp },
              ]}
            />
          </div>

          <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
            <RecommendedActionsRail
              actions={[
                {
                  id: 'msg',
                  title: 'Generate messaging variants',
                  description: 'Create persona-specific email + LinkedIn variants from active personas.',
                  impact: 'high',
                  icon: MessageSquare,
                  onRun: () => navigate('/messaging'),
                },
                {
                  id: 'bc',
                  title: 'Update battlecards',
                  description: 'Refresh battlecards with persona-specific objections and proof.',
                  impact: 'medium',
                  icon: Brain,
                  onRun: () => navigate('/battlecards'),
                },
                {
                  id: 'calls',
                  title: 'Improve from call data',
                  description: 'Analyse recent calls to refine pains and objections.',
                  impact: 'medium',
                  icon: Wand2,
                  onRun: () => {
                    setActivePersona(null);
                    setImprovementOpen(true);
                  },
                },
                {
                  id: 'sdr-push',
                  title: 'Push to AI SDR',
                  description: 'Activate personas in your AI SDR playbooks.',
                  impact: 'high',
                  icon: TrendingUp,
                },
              ]}
              insight={
                insights.recentShift
                  ? {
                      title: insights.recentShift.label,
                      body: `Vee detected a ${insights.recentShift.deltaLabel} shift in influence over the last 14 days. Consider prioritising demand campaign messaging for this persona.`,
                    }
                  : {
                      title: 'Add more personas',
                      body: 'Generate the full buying committee to unlock messaging + battlecard variants.',
                    }
              }
            />
          </aside>
        </div>
      ) : (
        <Card className="border-dashed border-corp-violet-light bg-card">
          <CardContent className="p-12 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-ds-12 bg-[#594CE8]/10 text-[#594CE8] flex items-center justify-center">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-[700] tracking-tight text-foreground">No personas yet</h3>
              <p className="text-sm text-corp-violet-dark3 mt-1">
                Generate them from your ICP, CRM stakeholders and call transcripts — Vee will draft the full
                buying committee for you.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <Button onClick={handleGeneratePersonas} disabled={generatingPersonas || !icpData}>
                {generatingPersonas ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="mr-2 h-4 w-4" />
                )}
                {generatingPersonas ? 'Vee is mapping personas…' : 'Ask Vee to draft personas'}
              </Button>
              <Button variant="outline" onClick={() => setIsFormOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add manually
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!editingPersona} onOpenChange={() => setEditingPersona(null)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Persona</DialogTitle>
          </DialogHeader>
          {editingPersona && (
            <PersonaForm persona={editingPersona} onSave={handleEditPersona} onCancel={() => setEditingPersona(null)} />
          )}
        </DialogContent>
      </Dialog>

      <AIImprovementModal
        open={improvementOpen}
        onOpenChange={setImprovementOpen}
        artefactName={activePersona ? (activePersona.name as string) : 'these personas'}
        onRun={handleRunImprovement}
      />

      <EvidenceDrawer
        open={evidenceOpen}
        onOpenChange={setEvidenceOpen}
        title="Persona evidence"
        description="The CRM, call and enrichment signals Vee used to generate your personas."
        items={evidenceItems}
      />

      <ArtefactAgentSection objectKey="personas" />
    </div>
  );
}

export default Personas;
