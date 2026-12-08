import { useState, useMemo } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import SEO from '@/components/SEO';
import {
  GradientHero,
  HeroBadge,
  HERO_LIGHT_PRIMARY,
  HERO_LIGHT_SECONDARY,
  type HeroBadgeTone,
} from '@/components/ui/gradient-hero';
import { BattlecardsEmptyState } from '@/components/battlecards/BattlecardsEmptyState';
import { CompetitiveQuadrant, type QuadrantCompetitor } from '@/components/battlecards/CompetitiveQuadrant';
import { CompetitorSnapshot, type CompetitorSnapshotData } from '@/components/battlecards/CompetitorSnapshot';
import { MarketMovementFeed } from '@/components/battlecards/MarketMovementFeed';
import { CounterObjections } from '@/components/battlecards/CounterObjections';
import {
  AlertTriangle,
  Plus,
  Download,
  Wand2,
  Trophy,
  Brain,
  MessageSquare,
  Target,
} from '@/components/icons/ds';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { useCompetitors, competitorsQueryKey } from '@/hooks/useCompetitors';
import { useAuth } from '@/contexts/AuthContext';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { InlineAgentAction } from '@/components/strategy/InlineAgentAction';
import { ArtefactAgentSection } from '@/components/gtm-hq/ArtefactAgentSection';
import {
  RecommendedActionsRail,
  ActivationMap,
  EvidenceDrawer,
  AIImprovementModal,
  type EvidenceItem,
  type AIImprovementAction,
} from '@/components/gtm-hq/intelligence';

function quadrantPositionForCompetitor(name: string, threat: number): {
  autonomy: number;
  coverage: number;
  tier: QuadrantCompetitor['threatTier'];
} {
  const lower = name.toLowerCase();
  if (/copy\.?ai|jasper|content/.test(lower)) return { autonomy: 0.78, coverage: 0.52, tier: 'strong-challenger' };
  if (/clay|apollo|zoominfo/.test(lower)) return { autonomy: 0.72, coverage: 0.28, tier: 'niche' };
  if (/hubspot|marketo|pardot/.test(lower)) return { autonomy: 0.32, coverage: 0.85, tier: 'execution-heavy' };
  if (/salesforce|outreach/.test(lower)) return { autonomy: 0.4, coverage: 0.72, tier: 'execution-heavy' };
  const autonomy = 0.35 + (threat / 10) * 0.4;
  const coverage = 0.3 + (threat / 10) * 0.45;
  const tier: QuadrantCompetitor['threatTier'] =
    threat >= 7 ? 'strong-challenger' : threat >= 5 ? 'challenger' : threat >= 3 ? 'niche' : 'execution-heavy';
  return { autonomy, coverage, tier };
}

export default function Battlecards() {
  const { productId, product } = useCurrentProduct();
  const { competitors, competitorAnalyses, loading, generating, generateCompetitorAnalysis } = useCompetitors(productId);
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [newBattlecardOpen, setNewBattlecardOpen] = useState(false);
  const [newBattlecardName, setNewBattlecardName] = useState('');
  const [newBattlecardDescription, setNewBattlecardDescription] = useState('');
  const [creatingBattlecard, setCreatingBattlecard] = useState(false);
  const [selectedCompetitorId, setSelectedCompetitorId] = useState<string | null>(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [improvementOpen, setImprovementOpen] = useState(false);

  const quadrantData: QuadrantCompetitor[] = useMemo(() => {
    const youNode: QuadrantCompetitor = {
      id: 'you',
      name: product?.name ?? 'Vee',
      autonomy: 0.9,
      coverage: 0.88,
      threatTier: 'leader',
      isYou: true,
    };
    const competitorNodes: QuadrantCompetitor[] = competitors.slice(0, 12).map((c) => {
      const pos = quadrantPositionForCompetitor(c.name, c.threat_score ?? 5);
      return {
        id: c.id,
        name: c.name,
        autonomy: pos.autonomy,
        coverage: pos.coverage,
        threatTier: pos.tier,
      };
    });
    return [youNode, ...competitorNodes];
  }, [competitors, product?.name]);

  const selectedRaw = useMemo(
    () => competitors.find((c) => c.id === selectedCompetitorId) ?? competitors[0],
    [competitors, selectedCompetitorId],
  );

  const selectedSnapshot: CompetitorSnapshotData | null = selectedRaw
    ? {
        id: selectedRaw.id,
        name: selectedRaw.name,
        tier:
          (selectedRaw.threat_score ?? 0) >= 7
            ? 'Strong Challenger'
            : (selectedRaw.threat_score ?? 0) >= 4
              ? 'Challenger'
              : 'Niche Player',
        threatScore: Math.round((selectedRaw.threat_score ?? 4) * 10),
        description:
          selectedRaw.description ?? `AI-first GTM platform competing for ${product?.name ?? 'your'} market share.`,
        website: selectedRaw.website_url,
        strengths: [
          'Strong brand and mindshare in AI',
          'Rapid product innovation cadence',
          'Compelling content generation UX',
          'Growing enterprise adoption',
        ],
        weaknesses: [
          'Narrower GTM coverage',
          'Limited enterprise integrations',
          'Weaker CRM-native depth',
          'Lower switching costs',
        ],
        howToWin: [
          'Lead with end-to-end GTM coverage — intel to activation',
          'Highlight native CRM + automation advantage',
          'Position deeper enterprise integration + data control',
          'Showcase measurable ROI and faster time-to-value',
        ],
        freshness: 'Today',
        confidence: 84,
      }
    : null;

  const handleCreateBattlecard = async () => {
    if (!productId || !user?.id || !newBattlecardName.trim()) return;
    setCreatingBattlecard(true);
    try {
      await ensureRLSContext(user.id);
      const { error } = await supabase.from('competitors').insert({
        product_id: productId,
        name: newBattlecardName.trim(),
        description: newBattlecardDescription.trim() || null,
      });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: competitorsQueryKey(productId) });
      setNewBattlecardOpen(false);
      setNewBattlecardName('');
      setNewBattlecardDescription('');
      toast({ title: 'Battlecard added', description: `${newBattlecardName} is now tracked.` });
    } catch (e) {
      console.error(e);
      toast({ title: 'Failed to add battlecard', variant: 'destructive' });
    } finally {
      setCreatingBattlecard(false);
    }
  };

  const handleGenerateAnalysis = async () => {
    if (!product) return;
    try {
      await generateCompetitorAnalysis({
        name: product.name,
        description: product.description ?? undefined,
        targetAudience: 'SaaS companies looking to align product, marketing, and sales',
        keyFeatures: 'AI-powered Go-to-Market alignment, automated strategy execution, real-time OKR tracking',
        businessStage: 'Growth stage SaaS platform',
        geographicFocus: 'Global, primarily US and Europe',
        knownCompetitors: 'Identify relevant competitors in the GTM and product marketing space',
      });
      toast({ title: 'Analysis Generated', description: 'Competitor analysis has been generated successfully.' });
    } catch {
      toast({ title: 'Generation Failed', description: 'Failed to generate competitor analysis. Please try again.', variant: 'destructive' });
    }
  };

  const handleRunImprovement = (_action: AIImprovementAction, _prompt: string) => {
    toast({ title: 'Battlecards refreshing', description: 'Vee is rebuilding the snapshot from fresh signals.' });
    setImprovementOpen(false);
  };

  const totalCompetitors = competitors.length;
  const highThreatCount = competitors.filter((c) => (c.threat_score ?? 0) >= 7).length;
  const status: HeroBadgeTone =
    totalCompetitors === 0 ? 'missing' : highThreatCount >= 3 ? 'needs_review' : totalCompetitors < 3 ? 'stale' : 'healthy';
  const statusLabel =
    totalCompetitors === 0
      ? 'Not started'
      : highThreatCount >= 3
        ? 'High-threat alert'
        : totalCompetitors < 3
          ? 'Needs work'
          : 'Monitoring live';

  const battlecardsActions = (
    <>
      <button
        type="button"
        onClick={() => setNewBattlecardOpen(true)}
        className={HERO_LIGHT_PRIMARY}
      >
        <Plus className="h-3.5 w-3.5" />
        New Battlecard
      </button>
      <button
        type="button"
        onClick={handleGenerateAnalysis}
        disabled={generating}
        className={HERO_LIGHT_SECONDARY}
      >
        <Wand2 className="h-3.5 w-3.5" />
        {generating ? 'Vee is scanning…' : 'Ask Vee to scan competitors'}
      </button>
      <button
        type="button"
        onClick={() => setEvidenceOpen(true)}
        className={HERO_LIGHT_SECONDARY}
      >
        <Brain className="h-3.5 w-3.5" />
        Evidence
      </button>
      <button type="button" className={HERO_LIGHT_SECONDARY}>
        <Download className="h-3.5 w-3.5" />
        Export
      </button>
    </>
  );

  const evidenceItems: EvidenceItem[] = [
    {
      id: 'ev-1',
      sourceName: 'Perplexity · Competitor scan',
      sourceType: 'competitors',
      snippet: 'Northwind dropped Pro pricing by 15% in the last 48 hours — confirmed in 3 review sources.',
      supportsField: 'Pricing pressure',
      confidence: 90,
      freshness: 'Today',
      url: '#',
    },
    {
      id: 'ev-2',
      sourceName: 'G2 · Review trends',
      sourceType: 'competitors',
      snippet: 'Globex reviewers cite "slow onboarding" 4x more than last quarter.',
      supportsField: 'How to win',
      confidence: 78,
      freshness: '2d ago',
      url: '#',
    },
    {
      id: 'ev-3',
      sourceName: 'HubSpot · Closed-lost reasons',
      sourceType: 'winloss',
      snippet: '62% of lost deals cite "integration concerns" against Acme Co.',
      supportsField: 'Objections',
      confidence: 86,
      freshness: '1d ago',
      url: '#',
    },
    {
      id: 'ev-4',
      sourceName: 'Gong · Discovery calls',
      sourceType: 'calls',
      snippet: 'Buyers consistently mention Copy.ai as the primary alternative considered.',
      supportsField: 'Competitive map',
      confidence: 82,
      freshness: '3d ago',
      url: '#',
    },
  ];

  return (
    <div className="space-y-6">
      <SEO title="Competitive Intelligence Command Centre" description="Know who you are against, how to win, and what changed this week." />

      <GradientHero
        variant="light"
        eyebrow="GTM HQ · Battlecards"
        title="Competitive Battlecards"
        description="Know who you are against, how to win, and what changed this week — battlecards that stay alive from monitored signals."
        ariaLabel="Competitive intelligence"
        badges={<HeroBadge tone={status}>{statusLabel}</HeroBadge>}
        actions={battlecardsActions}
        metrics={[
          { label: 'Competitors', value: totalCompetitors.toString() },
          { label: 'High threat', value: highThreatCount.toString() },
          { label: 'New moves', value: '7' },
          { label: 'Agents powered', value: '9' },
        ]}
      />

      <InlineAgentAction
        libraryAgentId="mkt_005"
        label="Refresh competitive intel"
        description="Run the Competitor Intelligence Tracker to refresh threat scores and surface new competitor moves."
      />

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-60 w-full" />
        </div>
      ) : totalCompetitors === 0 ? (
        <BattlecardsEmptyState onGenerate={handleGenerateAnalysis} generating={generating} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6">
          <div className="space-y-6">
            <CompetitiveQuadrant
              competitors={quadrantData}
              selectedId={selectedCompetitorId ?? selectedRaw?.id}
              onSelect={(id) => setSelectedCompetitorId(id === 'you' ? null : id)}
            />

            {selectedSnapshot && (
              <CompetitorSnapshot
                competitor={selectedSnapshot}
                onViewRebuttals={() => {
                  toast({ title: 'Rebuttals ready', description: `Counter-objections for ${selectedSnapshot.name} are below.` });
                }}
                onViewSignals={() => setEvidenceOpen(true)}
                onCreateEmail={() =>
                  toast({ title: 'Displacement email queued', description: 'Vee is drafting a tailored displacement sequence.' })
                }
                onSalesAlert={() =>
                  toast({ title: 'Sales alert sent', description: 'Reps in the affected segment have been notified.' })
                }
              />
            )}

            <CounterObjections />

            <ActivationMap
              source={{ id: 'battlecards', label: 'Battlecards', status: 'active', icon: Target }}
              downstream={[
                { id: 'messaging', label: 'Messaging', status: 'active', icon: MessageSquare },
                { id: 'positioning', label: 'Positioning', status: 'partial', icon: Brain },
                { id: 'launch', label: 'Launch plans', status: 'partial', icon: Trophy },
                { id: 'enable', label: 'Enablement', status: 'unlocked', icon: Wand2 },
              ]}
              agents={[
                { id: 'briefing', label: 'Sales Briefings', status: 'active', icon: Brain },
                { id: 'sdr', label: 'AI SDR', status: 'active', icon: Wand2 },
                { id: 'obj', label: 'Objection Handler', status: 'active', icon: MessageSquare },
                { id: 'qbr', label: 'QBR Deck', status: 'partial', icon: Trophy },
              ]}
            />
          </div>

          <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
            <MarketMovementFeed
              onAction={(m) =>
                toast({ title: `Action queued · ${m.competitor}`, description: m.recommendedAction ?? 'Review and approve.' })
              }
            />

            <RecommendedActionsRail
              actions={[
                {
                  id: 'refresh',
                  title: 'Refresh Copy.ai',
                  description: 'Re-pull positioning and pricing from Copy.ai.',
                  impact: 'high',
                  icon: Wand2,
                  onRun: () => setImprovementOpen(true),
                },
                {
                  id: 'displace',
                  title: 'Create displacement email',
                  description: 'Draft a sequence targeting Northwind accounts.',
                  impact: 'high',
                  icon: MessageSquare,
                },
                {
                  id: 'alert',
                  title: 'Push sales alert',
                  description: 'Notify reps about Northwind pricing cut.',
                  impact: 'medium',
                  icon: AlertTriangle,
                },
                {
                  id: 'objections',
                  title: 'Review objections',
                  description: 'Approve 4 new rebuttals generated from this week’s calls.',
                  impact: 'medium',
                  icon: Brain,
                },
              ]}
              insight={
                highThreatCount >= 3
                  ? {
                      title: 'High-threat alert',
                      body: `${highThreatCount} competitors crossed the high-threat threshold. Refresh their battlecards before this Monday's pipeline review.`,
                    }
                  : {
                      title: 'Stable competitive map',
                      body: 'No high-threat shifts this week. Use the calm to push fresh displacement copy into outbound.',
                    }
              }
            />
          </aside>
        </div>
      )}

      <Dialog open={newBattlecardOpen} onOpenChange={setNewBattlecardOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Battlecard</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="battlecard-name" className="text-sm font-medium">
                Competitor name
              </Label>
              <Input
                id="battlecard-name"
                value={newBattlecardName}
                onChange={(e) => setNewBattlecardName(e.target.value)}
                placeholder="e.g., Acme Corp"
                className="mt-1"
                autoFocus
              />
            </div>
            <div>
              <Label htmlFor="battlecard-description" className="text-sm font-medium">
                Short description (optional)
              </Label>
              <Textarea
                id="battlecard-description"
                value={newBattlecardDescription}
                onChange={(e) => setNewBattlecardDescription(e.target.value)}
                placeholder="One-liner about what they do — Vee will enrich strengths, weaknesses and threat scores."
                rows={3}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewBattlecardOpen(false)} disabled={creatingBattlecard}>
              Cancel
            </Button>
            <Button onClick={handleCreateBattlecard} disabled={creatingBattlecard || !newBattlecardName.trim()}>
              {creatingBattlecard ? 'Creating…' : 'Create battlecard'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EvidenceDrawer
        open={evidenceOpen}
        onOpenChange={setEvidenceOpen}
        title="Competitive evidence"
        description="Where Vee learned this competitive view — pricing scans, win/loss patterns and call signals."
        items={evidenceItems}
      />

      <AIImprovementModal
        open={improvementOpen}
        onOpenChange={setImprovementOpen}
        artefactName="battlecards"
        onRun={handleRunImprovement}
      />

      <ArtefactAgentSection objectKey="battlecards" />
    </div>
  );
}
