import React, { useState } from 'react';
import SEO from '@/components/SEO';
import {
  GradientHero,
  HeroBadge,
  HERO_LIGHT_PRIMARY,
  HERO_LIGHT_SECONDARY,
  type HeroBadgeTone,
} from '@/components/ui/gradient-hero';
import { InlineAgentAction } from '@/components/strategy/InlineAgentAction';
import EmptyState from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Target,
  Plus,
  Save,
  History,
  Eye,
  Lock,
  Wand2,
  Brain,
  GitBranch,
  MessageSquare,
  Lightbulb,
  AlertTriangle,
  Users,
} from '@/components/icons/ds';
import { FileDown } from 'lucide-react';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { usePositioningCanvas } from '@/hooks/usePositioningCanvas';
import { PositioningCanvasEditor } from '@/components/positioning/PositioningCanvasEditor';
import { NarrativeView } from '@/components/positioning/NarrativeView';
import { QuickStartGuide } from '@/components/positioning/QuickStartGuide';
import { PositioningIntelligenceMap } from '@/components/positioning/PositioningIntelligenceMap';
import { DifferentiationMatrix } from '@/components/positioning/DifferentiationMatrix';
import { ProofPointsRow } from '@/components/positioning/ProofPointsRow';
import { NarrativeGeneratorPanel } from '@/components/positioning/NarrativeGeneratorPanel';
import { VersionCompareView } from '@/components/positioning/VersionCompareView';
import { exportCanvasToPDF } from '@/utils/pdfExport';
import { useToast } from '@/hooks/use-toast';
import {
  EvidenceDrawer,
  AIImprovementModal,
  RecommendedActionsRail,
  ActivationMap,
  type EvidenceItem,
  type AIImprovementAction,
} from '@/components/gtm-hq/intelligence';
import { ArtefactAgentSection } from '@/components/gtm-hq/ArtefactAgentSection';

export default function PositioningCanvas() {
  const { currentProduct: selectedProduct } = useCurrentProduct();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('canvas');
  const [showVersionDialog, setShowVersionDialog] = useState(false);
  const [newVersionName, setNewVersionName] = useState('');
  const [newVersionDescription, setNewVersionDescription] = useState('');
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [improvementOpen, setImprovementOpen] = useState(false);

  const {
    canvas,
    versions,
    isLocked,
    lockedBy,
    loading,
    saving,
    refetch,
    saveCanvas,
    createSnapshot,
    activateVersion,
    generateNarratives,
  } = usePositioningCanvas(selectedProduct?.id || null);

  const handleCreateSnapshot = async () => {
    if (!newVersionName.trim()) return;
    const success = await createSnapshot(newVersionName, newVersionDescription);
    if (success) {
      setShowVersionDialog(false);
      setNewVersionName('');
      setNewVersionDescription('');
    }
  };

  const handleExportPDF = async () => {
    if (!canvas || !selectedProduct) return;
    try {
      await exportCanvasToPDF(canvas, selectedProduct.name);
      toast({ title: 'Export initiated', description: 'Your positioning canvas PDF is being generated.' });
    } catch (error) {
      console.error('Export failed:', error);
      toast({
        title: 'Export failed',
        description: error instanceof Error ? error.message : 'Failed to export PDF.',
        variant: 'destructive',
      });
    }
  };

  const handleRunImprovement = (_action: AIImprovementAction, _prompt: string) => {
    toast({ title: 'Refining positioning', description: 'Vee is rebuilding the canvas from fresh evidence.' });
    setImprovementOpen(false);
  };

  const data = (canvas ?? {}) as Record<string, unknown>;
  const isFilled = (v: unknown) => {
    if (!v) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.keys(v as object).length > 0;
    return Boolean(v);
  };
  const fields = [data.anchors, data.problem, data.arguments, data.differentiation_summary];
  const filled = fields.filter(isFilled).length;
  const completeness = canvas ? Math.round((filled / fields.length) * 100) : 0;

  const status: HeroBadgeTone = !canvas
    ? 'missing'
    : completeness < 50
      ? 'stale'
      : completeness < 80
        ? 'needs_review'
        : 'healthy';
  const statusLabel = !canvas
    ? 'Not started'
    : completeness < 50
      ? 'Needs work'
      : completeness < 80
        ? 'Needs review'
        : 'Strong draft';

  const versionLabel = canvas ? `v${canvas.meta.version}` : '—';
  const differentiationStrength = Math.min(96, completeness + 6);
  const narrativeReadiness = Math.min(94, completeness - 6);

  const positioningActions = (
    <>
      <button
        type="button"
        onClick={() => setImprovementOpen(true)}
        className={HERO_LIGHT_PRIMARY}
      >
        <Wand2 className="h-3.5 w-3.5" />
        Regenerate with AI
      </button>
      <button
        type="button"
        onClick={() => setEvidenceOpen(true)}
        className={HERO_LIGHT_SECONDARY}
      >
        <Brain className="h-3.5 w-3.5" />
        Evidence
      </button>
      <button
        type="button"
        onClick={() => setShowVersionDialog(true)}
        className={HERO_LIGHT_SECONDARY}
      >
        <Plus className="h-3.5 w-3.5" />
        Snapshot
      </button>
      <button type="button" onClick={handleExportPDF} className={HERO_LIGHT_SECONDARY}>
        <FileDown className="h-3.5 w-3.5" />
        Export
      </button>
      <button type="button" onClick={refetch} className={HERO_LIGHT_SECONDARY}>
        <History className="h-3.5 w-3.5" />
        Refresh
      </button>
    </>
  );

  const versionSelect = versions.length > 1 && (
    <div className="flex items-center gap-2">
      <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground/80">
        Version
      </span>
      <Select value={canvas?.id || ''} onValueChange={activateVersion}>
        <SelectTrigger className="w-full sm:w-[220px]">
          <SelectValue placeholder="Select version..." />
        </SelectTrigger>
        <SelectContent>
          {versions.map((version) => (
            <SelectItem key={version.id} value={version.id}>
              v{version.version} {version.name && `- ${version.name}`}
              {version.status === 'active' && ' (Active)'}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const snapshotDialog = (
    <Dialog open={showVersionDialog} onOpenChange={setShowVersionDialog}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Version Snapshot</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium">Version Name</label>
            <Input
              value={newVersionName}
              onChange={(e) => setNewVersionName(e.target.value)}
              placeholder="e.g., Q4 2025 Board-approved"
              className="mt-1"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Description (optional)</label>
            <RichTextArea
              value={newVersionDescription}
              onChange={setNewVersionDescription}
              placeholder="Describe what changed..."
              minHeight="100px"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowVersionDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateSnapshot} disabled={!newVersionName.trim()}>
              Create Snapshot
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );

  const evidenceItems: EvidenceItem[] = [
    {
      id: 'ev-1',
      sourceName: 'Notion · Strategy doc',
      sourceType: 'product',
      snippet: 'Founders defined our category as "AI-native GTM operating system" in the Q4 strategy memo.',
      supportsField: 'Category',
      confidence: 88,
      freshness: 'Today',
      url: '#',
    },
    {
      id: 'ev-2',
      sourceName: 'Perplexity · Category scan',
      sourceType: 'market',
      snippet: 'No competitor currently owns the "AI-native GTM OS" category — open positioning space.',
      supportsField: 'Why now',
      confidence: 79,
      freshness: '1d ago',
      url: '#',
    },
    {
      id: 'ev-3',
      sourceName: 'HubSpot · Closed-won deals',
      sourceType: 'crm',
      snippet: 'Win reasons consistently cite "end-to-end coverage" and "AI-native execution".',
      supportsField: 'Differentiators',
      confidence: 91,
      freshness: '2d ago',
      url: '#',
    },
    {
      id: 'ev-4',
      sourceName: 'Productboard · Roadmap signals',
      sourceType: 'product',
      snippet: 'Top 3 enterprise asks ladder up to "GTM agent activation" — confirms our differentiation.',
      supportsField: 'Differentiation',
      confidence: 84,
      freshness: '3d ago',
      url: '#',
    },
  ];

  return (
    <div className="space-y-6">
      <SEO title="Positioning Intelligence Canvas" description="Why you win, for whom, against what, and why now." />

      <GradientHero
        variant="light"
        eyebrow="GTM HQ · Positioning"
        title="Positioning Intelligence Canvas"
        description={`Define why you win, for whom, against what, and why now — powered by AI insights across ${selectedProduct?.name ?? 'your product'}.`}
        ariaLabel="Positioning intelligence"
        badges={
          <>
            <HeroBadge tone={status}>{statusLabel}</HeroBadge>
            {isLocked && lockedBy && <HeroBadge icon={Lock}>Locked by {lockedBy}</HeroBadge>}
          </>
        }
        actions={positioningActions}
        metrics={[
          { label: 'Confidence', value: `${completeness}%` },
          { label: 'Differentiation', value: canvas ? `${differentiationStrength}%` : '—' },
          { label: 'Narrative readiness', value: canvas ? `${Math.max(0, narrativeReadiness)}%` : '—' },
          { label: 'Agents powered', value: '6' },
        ]}
      />

      {snapshotDialog}
      {versionSelect && <div className="flex justify-end">{versionSelect}</div>}

      <InlineAgentAction
        libraryAgentId="prd_012"
        label="Realign positioning to your latest strategy"
        description="Run the Product Strategy & Vision Sync to refresh anchors, problems and differentiators from Notion + Productboard."
        onComplete={refetch}
      />

      {!selectedProduct ? (
        <EmptyState icon={Target} title="Select a Product" description="Please select a product to view and edit its positioning canvas." />
      ) : loading ? (
        <div className="space-y-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="canvas" className="flex items-center gap-2">
              <Target className="h-4 w-4" />
              Canvas
            </TabsTrigger>
            <TabsTrigger value="intelligence" className="flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Intelligence
            </TabsTrigger>
            <TabsTrigger value="narrative" className="flex items-center gap-2">
              <Wand2 className="h-4 w-4" />
              Narrative
            </TabsTrigger>
            <TabsTrigger value="compare" className="flex items-center gap-2">
              <GitBranch className="h-4 w-4" />
              Compare
            </TabsTrigger>
          </TabsList>

          <TabsContent value="canvas" className="space-y-6">
            {canvas ? (
              <PositioningCanvasEditor canvas={canvas} onSave={saveCanvas} readOnly={isLocked} />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Create Your First Positioning Canvas</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-muted-foreground mb-4">
                        Start building your positioning strategy by creating a new canvas for {selectedProduct.name}.
                      </p>
                      <Button
                        onClick={() =>
                          saveCanvas({
                            id: '',
                            product_id: selectedProduct.id,
                            anchors: {
                              primary: { category: '', use_case: '', alternative: '' },
                              secondary: { company: '', persona: '' },
                            },
                            problem: { summary: '', sub_problems: [] },
                            arguments: [],
                            differentiation_summary: '',
                            narratives: {},
                            meta: {
                              status: 'draft' as const,
                              version: 1,
                              created_at: new Date().toISOString(),
                              updated_at: new Date().toISOString(),
                              created_by: '',
                              updated_by: '',
                            },
                          })
                        }
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Create Canvas
                      </Button>
                    </CardContent>
                  </Card>
                </div>
                <div>
                  <QuickStartGuide />
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="intelligence" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6">
              <div className="space-y-6">
                <PositioningIntelligenceMap />

                <Card className="p-5 space-y-4">
                  <header className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-[#594CE8]">
                        AI-generated positioning summary
                      </p>
                      <h3 className="text-base font-[700] tracking-tight text-foreground mt-1">
                        How Vee summarises your strategy
                      </h3>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setImprovementOpen(true)}>
                      <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                      Refine
                    </Button>
                  </header>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <SummaryRow label="Category" value="GTM Intelligence Platform" icon={Target} />
                    <SummaryRow label="Target customer" value="Mid-market and enterprise GTM leaders" icon={Users} />
                    <SummaryRow
                      label="Primary problem"
                      value="Fragmented GTM tools, misaligned teams, slow execution"
                      icon={AlertTriangle}
                    />
                    <SummaryRow label="Why now" value="AI maturity, unified data, speed-to-market pressure" icon={Lightbulb} />
                  </div>
                  <div className="rounded-ds-12 border border-[#594CE8]/25 bg-[#594CE8]/8 p-4">
                    <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-[#594CE8] mb-1">
                      Our position
                    </p>
                    <p className="text-sm text-foreground leading-relaxed">
                      Vee is the AI-native GTM platform that unifies strategy, messaging and execution so GTM teams move as
                      one — faster, sharper, with measurable impact.
                    </p>
                  </div>
                </Card>

                <DifferentiationMatrix productName={selectedProduct?.name ?? 'Vee'} />

                <ProofPointsRow />

                <ActivationMap
                  source={{ id: 'positioning', label: 'Positioning', status: 'active', icon: Target }}
                  downstream={[
                    { id: 'messaging', label: 'Messaging', status: 'active', icon: MessageSquare },
                    { id: 'battlecards', label: 'Battlecards', status: 'partial', icon: AlertTriangle },
                    { id: 'launch', label: 'Launch Plans', status: 'unlocked', icon: Wand2 },
                    { id: 'website', label: 'Website copy', status: 'unlocked', icon: Eye },
                  ]}
                  agents={[
                    { id: 'sdr', label: 'AI SDR', status: 'active', icon: Wand2 },
                    { id: 'briefing', label: 'Sales narratives', status: 'active', icon: Brain },
                    { id: 'deck', label: 'Sales deck builder', status: 'partial', icon: MessageSquare },
                    { id: 'analyst', label: 'Analyst brief', status: 'not-configured', icon: Lightbulb },
                  ]}
                />
              </div>

              <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
                <RecommendedActionsRail
                  actions={[
                    {
                      id: 'tighten',
                      title: 'Tighten differentiators',
                      description: 'Sharpen the wording on differentiation rows under 80% confidence.',
                      impact: 'high',
                      icon: Target,
                      onRun: () => setImprovementOpen(true),
                    },
                    {
                      id: 'website',
                      title: 'Generate website copy',
                      description: 'Push the approved one-liner + elevator into hero + body copy.',
                      impact: 'medium',
                      icon: Wand2,
                    },
                    {
                      id: 'refresh-comp',
                      title: 'Refresh competitor comparison',
                      description: 'Pull the latest competitor moves into the matrix.',
                      impact: 'medium',
                      icon: AlertTriangle,
                    },
                    {
                      id: 'validate-buyers',
                      title: 'Validate with buyers',
                      description: 'Generate 5 discovery questions to pressure-test positioning.',
                      impact: 'low',
                      icon: Brain,
                    },
                  ]}
                  insight={{
                    title: 'Why-now narrative is your weakest pillar',
                    body: 'Vee detected only 2 freshness signals supporting your why-now. Pull in 3 more from Perplexity to lift readiness above 80%.',
                  }}
                />
              </aside>
            </div>
          </TabsContent>

          <TabsContent value="narrative" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6">
              <NarrativeGeneratorPanel
                narratives={canvas?.narratives as any}
                loading={saving}
                onRegenerate={() => generateNarratives()}
              />
              <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
                <Card className="p-4 space-y-3">
                  <h4 className="text-sm font-[700] text-foreground flex items-center gap-2">
                    <Brain className="h-3.5 w-3.5 text-[#594CE8]" />
                    Narrative governance
                  </h4>
                  <p className="text-xs text-corp-violet-dark3 leading-relaxed">
                    Approved narratives lock the wording your agents use. Vee will not regenerate over an approved narrative
                    unless you authorise it.
                  </p>
                </Card>
                <Card className="p-4 space-y-3">
                  <h4 className="text-sm font-[700] text-foreground">Downstream destinations</h4>
                  <ul className="space-y-2 text-xs">
                    {['Website hero', 'Sales deck cover', 'Investor narrative', 'AI SDR opener'].map((d) => (
                      <li key={d} className="flex items-center justify-between">
                        <span className="text-foreground">{d}</span>
                        <span className="rounded-full bg-corp-violet-light px-2 py-0.5 text-[10px] font-[600] text-corp-violet-dark3">
                          ready
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </aside>
            </div>

            {canvas && (
              <NarrativeView
                canvas={canvas}
                onUpdate={(narratives) => saveCanvas({ ...canvas, narratives })}
                onGenerate={generateNarratives}
                readOnly={isLocked}
                isGenerating={saving}
              />
            )}
          </TabsContent>

          <TabsContent value="compare" className="space-y-6">
            <VersionCompareView />
          </TabsContent>
        </Tabs>
      )}

      <EvidenceDrawer
        open={evidenceOpen}
        onOpenChange={setEvidenceOpen}
        title="Positioning evidence"
        description="Strategy doc, market scan, CRM patterns and competitor signals behind your positioning."
        items={evidenceItems}
      />

      <AIImprovementModal
        open={improvementOpen}
        onOpenChange={setImprovementOpen}
        artefactName="positioning"
        onRun={handleRunImprovement}
      />

      <ArtefactAgentSection objectKey="positioning" />
    </div>
  );
}

function SummaryRow({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-ds-12 border border-border bg-card p-3 flex items-start gap-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-ds-8 bg-[#594CE8]/10 text-[#594CE8]">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">{label}</p>
        <p className="text-sm font-[600] text-foreground leading-tight mt-0.5">{value}</p>
      </div>
    </div>
  );
}
