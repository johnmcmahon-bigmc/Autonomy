import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Building2,
  Users,
  AlertTriangle,
  Target,
  Lightbulb,
  ArrowRight,
  Wand2,
} from '@/components/icons/ds';
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import SEO from '@/components/SEO';
import { useICPData, icpQueryKey } from '@/hooks/useICPData';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { ICPFitEngineHero } from '@/components/icp/ICPFitEngineHero';
import { ICPDimensionCard } from '@/components/icp/ICPDimensionCard';
import { ICPHealthRail } from '@/components/icp/ICPHealthRail';
import { ICPPerformanceMetrics } from '@/components/icp/ICPPerformanceMetrics';
import { WhyThisICPWins } from '@/components/icp/WhyThisICPWins';
import { EditableBadgeGroup } from '@/components/icp/EditableBadgeGroup';
import { EditableList } from '@/components/icp/EditableList';
import { TechStackSelector } from '@/components/icp/TechStackSelector';
import { InlineAgentAction } from '@/components/strategy/InlineAgentAction';
import { CreateICPDialog } from '@/components/icp/CreateICPDialog';
import { EvidenceDrawer, AIImprovementModal } from '@/components/gtm-hq/intelligence';
import { ArtefactAgentSection } from '@/components/gtm-hq/ArtefactAgentSection';
import { exportICPToPDF } from '@/utils/icpPdfExport';
import { useToast } from '@/hooks/use-toast';

export default function ICP() {
  const { productId, currentProduct: selectedProduct, loading: loadingProduct } = useCurrentProduct();
  const { icpData, loading: loadingICP, saving, saveICPData, progress } = useICPData(productId);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [improvementOpen, setImprovementOpen] = useState(false);

  const loading = loadingProduct || loadingICP;

  const handleUpdateFirmographics = (field: string, value: string[]) => {
    saveICPData({
      firmographics: {
        ...icpData.firmographics,
        [field]: value,
      },
    });
  };

  const handleUpdateTechnographics = (field: string, value: string[] | string) => {
    saveICPData({
      technographics: {
        ...icpData.technographics,
        [field]: value,
      },
    });
  };

  const handleUpdatePsychographics = (field: string, value: string[]) => {
    saveICPData({
      psychographics: {
        ...icpData.psychographics,
        [field]: value,
      },
    });
  };

  const handleUpdateBuyingProcess = (field: 'committee' | 'triggers' | 'disqualifiers', value: string[]) => {
    saveICPData({
      buying_process: {
        ...icpData.buying_process,
        [field]: value,
      },
    });
  };

  // Per-dimension confidence + filled-count derived from the data shape.
  const firmographicsCount = useMemo(() => {
    const fields = [
      icpData.firmographics.company_sizes,
      icpData.firmographics.revenue_ranges,
      icpData.firmographics.industries,
      icpData.firmographics.regions,
      icpData.firmographics.business_models,
    ];
    return {
      filled: fields.filter((f) => f.length > 0).length,
      total: 5,
    };
  }, [icpData.firmographics]);

  const technographicsCount = useMemo(() => {
    const fields = [
      icpData.technographics.tech_stack.length > 0,
      Boolean(icpData.technographics.maturity_level),
      icpData.technographics.integration_requirements.length > 0,
    ];
    return { filled: fields.filter(Boolean).length, total: 3 };
  }, [icpData.technographics]);

  const psychographicsCount = useMemo(() => {
    const fields = [
      icpData.psychographics.pain_points,
      icpData.psychographics.goals,
      icpData.psychographics.decision_factors,
    ];
    return {
      filled: fields.filter((f) => f.length > 0).length,
      total: 3,
    };
  }, [icpData.psychographics]);

  const committeeCount = icpData.buying_process.committee?.length ?? 0;
  const triggersCount = icpData.buying_process.triggers?.length ?? 0;
  const disqualifiersCount = icpData.buying_process.disqualifiers?.length ?? 0;

  const firmConf = Math.round((firmographicsCount.filled / firmographicsCount.total) * 100);
  const techConf = Math.round((technographicsCount.filled / technographicsCount.total) * 100);
  const psyConf = Math.round((psychographicsCount.filled / psychographicsCount.total) * 100);
  const committeeConf = committeeCount > 0 ? Math.min(100, committeeCount * 25) : 0;
  const triggersConf = triggersCount > 0 ? Math.min(100, triggersCount * 25) : 0;
  const disqConf = disqualifiersCount > 0 ? Math.min(100, disqualifiersCount * 25) : 0;

  const averageConfidence = Math.round(
    (firmConf + techConf + psyConf + committeeConf + triggersConf + disqConf) / 6,
  );

  const strategicChips = useMemo(() => {
    const chips: string[] = [];
    if (icpData.psychographics.pain_points.length > 0) chips.push('Strong automation pain');
    if (icpData.technographics.tech_stack.length > 0) chips.push('Integration-ready stack');
    if (icpData.firmographics.revenue_ranges.length > 0) chips.push('High ACV potential');
    if (icpData.psychographics.goals.length > 0) chips.push('Complex buying committee');
    return chips.slice(0, 4);
  }, [icpData]);

  const icpName = icpData.firmographics.industries[0]
    ? `${icpData.firmographics.industries[0]} Companies`
    : 'Your ICP';

  const lastRefreshed = icpData.updated_at
    ? `${formatDistanceToNow(new Date(icpData.updated_at))} ago`
    : undefined;

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: icpQueryKey(productId) });
    toast({ title: 'Refreshing ICP', description: 'Pulling the latest from your sources.' });
  };

  const handleExport = async () => {
    try {
      await exportICPToPDF(icpData, icpName, selectedProduct?.name);
    } catch (error) {
      toast({
        title: 'Export failed',
        description: error instanceof Error ? error.message : 'Could not open print window.',
        variant: 'destructive',
      });
    }
  };

  if (!loadingProduct && !productId) {
    return <Navigate to="/settings/products" replace />;
  }

  return (
    <div className="space-y-6">
      <SEO title="Ideal Customer Profile" description="Define and analyze your ideal customer segments." />

      <ICPFitEngineHero
        completeness={progress}
        icpName={icpName}
        strategicChips={strategicChips}
        onRegenerate={() => setImprovementOpen(true)}
        onEvidence={() => setEvidenceOpen(true)}
        onCreate={() => setCreateOpen(true)}
        onExport={handleExport}
        onRefresh={handleRefresh}
        saving={saving}
      />

      <Card className="bg-corp-violet-white2 border-corp-violet-light/60">
        <CardContent className="p-4 flex items-center gap-4 flex-wrap">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-corp-accent/10 shrink-0">
            <Wand2 className="w-5 h-5 text-corp-accent" />
          </span>
          <div className="flex-1 min-w-[260px]">
            <p className="text-sm font-bold text-foreground">Try the new ICP Fit Engine</p>
            <p className="text-xs text-corp-violet-dark3">
              Agent-led, evidence-backed ICP generation, scoring, matched accounts and delta refresh — all in one place.
            </p>
          </div>
          <Button asChild>
            <Link to="/icp-fit-engine">
              Open Fit Engine
              <ArrowRight className="h-4 w-4 ml-1.5" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      <InlineAgentAction
        libraryAgentId="mkt_001"
        label="Refresh ICP from live signals"
        description="Run the ICP Refinement Analyst to re-tune your ideal customer profile from CRM deal patterns and recent wins."
      />

      {/* Why This ICP Wins */}
      <WhyThisICPWins
        aiSummary={null}
        aiConfidence={0}
        provenOutcomes={[]}
        wonPatterns={[]}
        lostPatterns={[]}
        onRegenerate={() => setImprovementOpen(true)}
      />

      {/* Dimension cards + Health rail */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="bg-card/50 backdrop-blur-sm border-border/50">
                <CardHeader>
                  <Skeleton className="h-6 w-40" />
                </CardHeader>
                <CardContent className="space-y-3">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-20 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5 items-start">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. Firmographics */}
            <ICPDimensionCard
              icon={Building2}
              title="Firmographics"
              description="Company size, revenue, industry, region and business model."
              confidence={firmConf}
              filledCount={firmographicsCount.filled}
              totalCount={firmographicsCount.total}
              isEmpty={firmographicsCount.filled === 0}
              accent="violet"
            >
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Company size
                </p>
                <EditableBadgeGroup
                  items={icpData.firmographics.company_sizes}
                  onUpdate={(items) => handleUpdateFirmographics('company_sizes', items)}
                  placeholder="e.g., 500–1,000 employees"
                />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Revenue
                </p>
                <EditableBadgeGroup
                  items={icpData.firmographics.revenue_ranges}
                  onUpdate={(items) => handleUpdateFirmographics('revenue_ranges', items)}
                  placeholder="e.g., $25M–$500M ARR"
                />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Industry
                </p>
                <EditableBadgeGroup
                  items={icpData.firmographics.industries}
                  onUpdate={(items) => handleUpdateFirmographics('industries', items)}
                  placeholder="e.g., B2B SaaS"
                />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Regions
                </p>
                <EditableBadgeGroup
                  items={icpData.firmographics.regions}
                  onUpdate={(items) => handleUpdateFirmographics('regions', items)}
                  placeholder="e.g., North America"
                />
              </div>
            </ICPDimensionCard>

            {/* 2. Technographics */}
            <ICPDimensionCard
              icon={VeeTrendingUp}
              title="Technographics"
              description="Tech stack, infrastructure, data maturity and integration readiness."
              confidence={techConf}
              filledCount={technographicsCount.filled}
              totalCount={technographicsCount.total}
              isEmpty={technographicsCount.filled === 0}
              accent="sky"
            >
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Tech stack
                </p>
                <TechStackSelector
                  selectedTools={icpData.technographics.tech_stack}
                  onUpdate={(tools) => handleUpdateTechnographics('tech_stack', tools)}
                />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Maturity
                </p>
                {icpData.technographics.maturity_level ? (
                  <Badge variant="secondary">{icpData.technographics.maturity_level}</Badge>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Integrations required
                </p>
                <EditableList
                  items={icpData.technographics.integration_requirements}
                  onUpdate={(items) => handleUpdateTechnographics('integration_requirements', items)}
                  placeholder="e.g., REST API support"
                />
              </div>
            </ICPDimensionCard>

            {/* 3. Pain & Motivation */}
            <ICPDimensionCard
              icon={AlertTriangle}
              title="Pain & Motivation"
              description="Operational pain, goals, decision drivers and emotional triggers."
              confidence={psyConf}
              filledCount={psychographicsCount.filled}
              totalCount={psychographicsCount.total}
              isEmpty={psychographicsCount.filled === 0}
              accent="rose"
            >
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Top pains
                </p>
                <EditableList
                  items={icpData.psychographics.pain_points}
                  onUpdate={(items) => handleUpdatePsychographics('pain_points', items)}
                  placeholder="e.g., Manual data entry"
                />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Goals
                </p>
                <EditableList
                  items={icpData.psychographics.goals}
                  onUpdate={(items) => handleUpdatePsychographics('goals', items)}
                  placeholder="e.g., Reduce costs by 20%"
                />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Decision drivers
                </p>
                <EditableList
                  items={icpData.psychographics.decision_factors}
                  onUpdate={(items) => handleUpdatePsychographics('decision_factors', items)}
                  placeholder="e.g., Implementation time"
                />
              </div>
            </ICPDimensionCard>

            {/* 4. Buying Committee */}
            <ICPDimensionCard
              icon={Users}
              title="Buying Committee"
              description="Roles, stakeholders and the decision-maker chain inside the buyer org."
              confidence={committeeConf}
              filledCount={committeeCount > 0 ? Math.min(committeeCount, 4) : 0}
              totalCount={4}
              isEmpty={committeeCount === 0}
              accent="amber"
            >
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Stakeholders
                </p>
                <EditableList
                  items={icpData.buying_process.committee ?? []}
                  onUpdate={(items) => handleUpdateBuyingProcess('committee', items)}
                  placeholder="e.g., VP of Operations"
                />
              </div>
            </ICPDimensionCard>

            {/* 5. Buying Triggers */}
            <ICPDimensionCard
              icon={Target}
              title="Buying Triggers"
              description="Signals that indicate this ICP is in-market and ready to talk."
              confidence={triggersConf}
              filledCount={triggersCount > 0 ? Math.min(triggersCount, 4) : 0}
              totalCount={4}
              isEmpty={triggersCount === 0}
              accent="emerald"
            >
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Triggering events
                </p>
                <EditableList
                  items={icpData.buying_process.triggers ?? []}
                  onUpdate={(items) => handleUpdateBuyingProcess('triggers', items)}
                  placeholder="e.g., New leadership hire"
                />
              </div>
            </ICPDimensionCard>

            {/* 6. Disqualification Criteria */}
            <ICPDimensionCard
              icon={Lightbulb}
              title="Disqualification Criteria"
              description="Red flags that mean this account is not a good fit — saves cycles for sales."
              confidence={disqConf}
              filledCount={disqualifiersCount > 0 ? Math.min(disqualifiersCount, 4) : 0}
              totalCount={4}
              isEmpty={disqualifiersCount === 0}
              accent="rose"
            >
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-semibold mb-1.5">
                  Disqualifiers
                </p>
                <EditableList
                  items={icpData.buying_process.disqualifiers ?? []}
                  onUpdate={(items) => handleUpdateBuyingProcess('disqualifiers', items)}
                  placeholder="e.g., Pre-revenue / early-stage"
                />
              </div>
            </ICPDimensionCard>
          </div>

          <ICPHealthRail
            completeness={progress}
            averageConfidence={averageConfidence}
            lastRefreshed={lastRefreshed}
          />
        </div>
      )}

      <ICPPerformanceMetrics />


      {/* Cross-link strip */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground/80">
          Powers
        </span>
        <Button variant="outline" size="sm" asChild>
          <a href="/personas">Personas</a>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <a href="/value-proposition">Value Proposition</a>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <a href="/messaging">Messaging</a>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <a href="/battlecards">Battlecards</a>
        </Button>
      </div>

      <CreateICPDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSave={async (draft) => {
          await saveICPData({
            firmographics: draft.firmographics,
            technographics: draft.technographics,
            psychographics: draft.psychographics,
            buying_process: draft.buying_process,
          });
        }}
      />

      <ArtefactAgentSection objectKey="icp" />

      <EvidenceDrawer
        open={evidenceOpen}
        onOpenChange={setEvidenceOpen}
        title="ICP evidence"
        description="CRM patterns, intent signals and tech-stack data behind this ICP."
        items={[]}
      />

      <AIImprovementModal
        open={improvementOpen}
        onOpenChange={setImprovementOpen}
        artefactName="icp"
        onRun={() => setImprovementOpen(false)}
      />
    </div>
  );
}
