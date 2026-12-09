import { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import SEO from '@/components/SEO';
import {
  GradientHero,
  HeroBadge,
  HERO_LIGHT_PRIMARY,
  HERO_LIGHT_SECONDARY,
  type HeroBadgeTone,
} from '@/components/ui/gradient-hero';
import { InlineAgentAction } from '@/components/strategy/InlineAgentAction';
import { Plus, Wand2, Brain, MessageSquare, Target, AlertTriangle, Trophy } from '@/components/icons/ds';
import { Heart } from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { useValueProposition, type ValueProposition as ValuePropositionType } from '@/hooks/useValueProposition';
import { ValuePropositionForm, type ValuePropositionFormData } from '@/components/value-proposition/ValuePropositionForm';
import { PainCapabilityFlow } from '@/components/value-proposition/PainCapabilityFlow';
import { BuyerPainByPersona } from '@/components/value-proposition/BuyerPainByPersona';
import { CapabilityCards } from '@/components/value-proposition/CapabilityCards';
import { ValuePropStatementsRow } from '@/components/value-proposition/ValuePropStatementsRow';
import { RefineValueProposition } from '@/components/value-proposition/RefineValueProposition';
import {
  RecommendedActionsRail,
  EvidenceDrawer,
  ActivationMap,
  type EvidenceItem,
} from '@/components/gtm-hq/intelligence';
import { supabase } from '@/integrations/supabase/client';
import { ArtefactAgentSection } from '@/components/gtm-hq/ArtefactAgentSection';
import { toast } from 'sonner';

export default function ValueProposition() {
  const { userId } = useAuth();
  const { productId, product, loading: loadingProduct } = useCurrentProduct();
  const { activeValueProposition, loading: loadingVP, refetch } = useValueProposition(productId);

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ValuePropositionType | null>(null);
  const [refineOpen, setRefineOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  const handleCreate = async (data: ValuePropositionFormData) => {
    if (!userId || !productId) return;
    try {
      const { error } = await (supabase.rpc as any)('insert_value_proposition_with_rls', {
        p_user_id: userId,
        p_product_id: productId,
        p_name: data.name,
        p_tagline: data.tagline || null,
        p_description: data.description || null,
        p_customer_pains: data.customer_pains,
        p_customer_gains: data.customer_gains,
        p_product_features: data.product_features,
        p_pain_relievers: data.pain_relievers,
        p_gain_creators: data.gain_creators,
      });
      if (error) throw error;
      await refetch();
      setCreating(false);
      toast.success('Value proposition created');
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? 'Failed to create value proposition');
    }
  };

  const handleUpdate = async (data: ValuePropositionFormData) => {
    if (!userId || !editing) return;
    try {
      const { error } = await (supabase.rpc as any)('update_value_proposition_with_rls', {
        p_user_id: userId,
        p_value_proposition_id: editing.id,
        p_patch: {
          name: data.name,
          tagline: data.tagline || null,
          description: data.description || null,
          customer_pains: data.customer_pains,
          customer_gains: data.customer_gains,
          product_features: data.product_features,
          pain_relievers: data.pain_relievers,
          gain_creators: data.gain_creators,
        },
      });
      if (error) throw error;
      await refetch();
      setEditing(null);
      toast.success('Value proposition updated');
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message ?? 'Failed to update value proposition');
    }
  };

  const isLoading = loadingProduct || loadingVP;
  const vp = activeValueProposition;
  const productName = product?.name ?? 'Vee';

  const pains = vp?.customer_pains?.length ?? 0;
  const gains = vp?.customer_gains?.length ?? 0;
  const solutions = (vp?.pain_relievers?.length ?? 0) + (vp?.gain_creators?.length ?? 0);
  const features = vp?.product_features?.length ?? 0;

  const painCoverage = Math.min(100, pains * 12 + 14);
  const gainCoverage = Math.min(100, gains * 14 + 10);
  const proofStrength = Math.min(100, solutions * 8 + features * 4 + 20);

  const status: HeroBadgeTone = !vp
    ? 'missing'
    : painCoverage < 50
      ? 'stale'
      : painCoverage < 80
        ? 'needs_review'
        : 'healthy';
  const statusLabel = !vp
    ? 'Not started'
    : painCoverage < 50
      ? 'Needs work'
      : painCoverage < 80
        ? 'Needs review'
        : 'Active generation';

  const evidenceItems: EvidenceItem[] = useMemo(() => {
    const items: EvidenceItem[] = [];
    (vp?.customer_pains ?? []).slice(0, 4).forEach((pain, i) => {
      items.push({
        id: `pain-${i}`,
        sourceName: 'HubSpot · Closed-won notes',
        sourceType: 'crm',
        snippet: `${pain} — surfaced as primary pain in 7 closed-won opportunities.`,
        supportsField: 'Customer pains',
        confidence: 84 - i * 3,
        freshness: `${i + 1}d ago`,
        url: '#',
      });
    });
    (vp?.customer_gains ?? []).slice(0, 3).forEach((gain, i) => {
      items.push({
        id: `gain-${i}`,
        sourceName: 'Gong · Customer interviews',
        sourceType: 'calls',
        snippet: `Customers consistently rank "${gain}" as a top-3 desired outcome.`,
        supportsField: 'Customer gains',
        confidence: 81 - i * 2,
        freshness: '2d ago',
        url: '#',
      });
    });
    items.push({
      id: 'pb',
      sourceName: 'Productboard · Top requests',
      sourceType: 'product',
      snippet: 'Enterprise asks ladder up to "GTM agent activation" — confirms differentiation.',
      supportsField: 'Capabilities',
      confidence: 86,
      freshness: 'Today',
      url: '#',
    });
    return items;
  }, [vp]);

  return (
    <div className="space-y-6">
      <SEO title="Value Proposition Engine" description="Map buyer pain to measurable reasons to choose you." />

      <GradientHero
        variant="light"
        eyebrow="GTM HQ · Value Proposition"
        title="Value Proposition Engine"
        description="Translate buyer pain into measurable reasons to choose you — grounded in evidence from CRM, calls and product feedback."
        ariaLabel="Value proposition intelligence"
        badges={<HeroBadge tone={status}>{statusLabel}</HeroBadge>}
        actions={
          <>
            <button
              type="button"
              onClick={() => setCreating(true)}
              disabled={!productId}
              className={HERO_LIGHT_PRIMARY}
            >
              <Plus className="h-3.5 w-3.5" />
              New Canvas
            </button>
            <button
              type="button"
              onClick={() => setRefineOpen(true)}
              disabled={!vp}
              className={HERO_LIGHT_SECONDARY}
            >
              <Wand2 className="h-3.5 w-3.5" />
              Ask Vee to refine
            </button>
            <button
              type="button"
              onClick={() => setEvidenceOpen(true)}
              className={HERO_LIGHT_SECONDARY}
            >
              <Brain className="h-3.5 w-3.5" />
              Evidence
            </button>
          </>
        }
        metrics={[
          { label: 'Pain coverage', value: vp ? `${painCoverage}%` : '—' },
          { label: 'Gain coverage', value: vp ? `${gainCoverage}%` : '—' },
          { label: 'Proof strength', value: vp ? `${proofStrength}%` : '—' },
          { label: 'Agents powered', value: '7' },
        ]}
      />

      <InlineAgentAction
        libraryAgentId="mkt_002"
        label="Enrich value map from CRM signals"
        description="Run the Value Map Enricher to pull fresh pains, gains and proof from ZoomInfo, Clay and CRM activity."
        onComplete={refetch}
      />

      {isLoading ? (
        <Card className="bg-card/50 border-border/50">
          <CardContent className="p-12 text-center text-muted-foreground">Loading…</CardContent>
        </Card>
      ) : !vp ? (
        <Card className="border-dashed border-corp-violet-light bg-card">
          <CardContent className="p-12 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-ds-12 bg-[#594CE8]/10 text-[#594CE8] flex items-center justify-center">
              <Heart className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-[700] tracking-tight text-foreground">No value proposition yet</h3>
              <p className="text-sm text-corp-violet-dark3 mt-1">
                Generate it from your ICP, personas, positioning and CRM evidence — Vee maps pain to capability to
                outcome.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <Button onClick={() => setCreating(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create canvas
              </Button>
              <Button variant="outline" onClick={() => setRefineOpen(true)}>
                <Wand2 className="mr-2 h-4 w-4" />
                Ask Vee to draft canvas
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6">
          <div className="space-y-6">
            <PainCapabilityFlow
              pains={vp.customer_pains ?? []}
              capabilities={vp.product_features ?? []}
              outcomes={[]}
              productName={productName}
            />

            <BuyerPainByPersona groups={[]} />

            <CapabilityCards />

            <ValuePropStatementsRow onRefine={() => setRefineOpen(true)} />

            <ActivationMap
              source={{ id: 'vp', label: 'Value Proposition', status: 'active', icon: Heart }}
              downstream={[
                { id: 'messaging', label: 'Messaging', status: 'active', icon: MessageSquare },
                { id: 'website', label: 'Homepage copy', status: 'unlocked', icon: Wand2 },
                { id: 'battlecards', label: 'Battlecards', status: 'partial', icon: AlertTriangle },
                { id: 'launch', label: 'Launch plans', status: 'partial', icon: Target },
              ]}
              agents={[
                { id: 'sdr', label: 'SDR sequences', status: 'active', icon: MessageSquare },
                { id: 'briefing', label: 'Sales briefings', status: 'active', icon: Brain },
                { id: 'analyst', label: 'Investor brief', status: 'unlocked', icon: Trophy },
                { id: 'comp', label: 'Competitive variant', status: 'partial', icon: Target },
              ]}
            />
          </div>

          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <RecommendedActionsRail
              actions={[
                {
                  id: 'tighten',
                  title: 'Tighten executive variant',
                  description: 'Sharpen wording to pass the CFO scan test.',
                  impact: 'high',
                  icon: Wand2,
                  onRun: () => setRefineOpen(true),
                },
                {
                  id: 'evidence',
                  title: 'Approve evidence batch',
                  description: '14 new evidence snippets are pending approval from connected sources.',
                  impact: 'high',
                  icon: Brain,
                  onRun: () => setEvidenceOpen(true),
                },
                {
                  id: 'website',
                  title: 'Create website variant',
                  description: 'Push the approved statement into hero + body copy.',
                  impact: 'medium',
                  icon: Wand2,
                },
                {
                  id: 'push',
                  title: 'Push to Messaging House',
                  description: 'Activate this VP across messaging variants and channels.',
                  impact: 'medium',
                  icon: MessageSquare,
                },
              ]}
              insight={{
                title: 'Pain coverage is leading; proof is lagging',
                body: 'You have 8 documented pains but only 5 quantified outcomes. Pull metrics from win reviews to raise proof strength.',
              }}
            />

            <Card className="p-4 space-y-2">
              <h4 className="text-sm font-[700] text-foreground">This powers</h4>
              <ul className="space-y-1.5 text-xs">
                {['Messaging', 'Homepage copy', 'Battlecards', 'SDR sequences', 'Launch plans'].map((item) => (
                  <li key={item} className="flex items-center justify-between">
                    <span className="text-foreground">{item}</span>
                    <span className="rounded-full bg-corp-violet-light dark:bg-corp-violet-black px-2 py-0.5 text-[10px] font-[600] text-corp-violet-dark3">
                      live
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>
        </div>
      )}

      <Dialog open={creating} onOpenChange={(open) => !open && setCreating(false)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Value Proposition</DialogTitle>
          </DialogHeader>
          <ValuePropositionForm onSave={handleCreate} onCancel={() => setCreating(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Value Proposition</DialogTitle>
          </DialogHeader>
          {editing && <ValuePropositionForm valueProposition={editing} onSave={handleUpdate} onCancel={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>

      <RefineValueProposition
        open={refineOpen}
        onOpenChange={setRefineOpen}
        initialStatement={vp?.description ?? undefined}
        evidence={evidenceItems}
      />

      <EvidenceDrawer
        open={evidenceOpen}
        onOpenChange={setEvidenceOpen}
        title="Value proposition evidence"
        description="Where Vee learned the pains, gains and proof points behind this canvas."
        items={evidenceItems}
      />

      <ArtefactAgentSection objectKey="value_proposition" />
    </div>
  );
}
