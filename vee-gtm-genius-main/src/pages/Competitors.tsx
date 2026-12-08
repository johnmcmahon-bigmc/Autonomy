
import { useState } from 'react';
import SEO from "@/components/SEO";
import { PageHeader } from "@/components/ui/page-header";
import { GradientHero, HeroBadge, type HeroBadgeTone } from "@/components/ui/gradient-hero";
import EmptyState from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trophy, AlertTriangle, Users, Search, RefreshCw, BarChart3 } from "@/components/icons/ds";
import { Grid } from "lucide-react";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { useCompetitorHub, CompetitorHub } from "@/hooks/useCompetitorHub";
import { CompetitorTestButton } from '@/components/CompetitorTestButton';
import { useCurrentProduct } from "@/hooks/useCurrentProduct";
import { CompetitorCard } from "@/components/competitors/CompetitorCard";
import { EnhancedCompetitorCard } from "@/components/competitors/EnhancedCompetitorCard";
import { CompetitorQuadrant } from "@/components/competitors/CompetitorQuadrant";
import { CompetitorUpdatesLog } from "@/components/competitors/CompetitorUpdatesLog";
import { AddCompetitorDialog } from "@/components/competitors/AddCompetitorDialog";
import { toast } from 'sonner';

export default function Competitors() {
  const { currentProduct, productId } = useCurrentProduct();
  const organizationId = currentProduct?.portfolio?.team?.organization?.id;
  
  const { 
    competitors, 
    metrics, 
    changes, 
    loading,
    isStale,
    addCompetitor, 
    updateCompetitor, 
    deleteCompetitor,
    runDiscovery,
    refreshIntel,
    refetch
  } = useCompetitorHub(organizationId);

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingCompetitor, setEditingCompetitor] = useState<CompetitorHub | undefined>();
  const [activeTab, setActiveTab] = useState('overview');

  const metricsByCompetitor = metrics.reduce((acc, metric) => {
    acc[metric.competitor_id] = metric;
    return acc;
  }, {} as Record<string, any>);

  const handleAddCompetitor = async (competitorData: Omit<CompetitorHub, 'id' | 'created_at' | 'updated_at'>) => {
    await addCompetitor(competitorData);
  };

  const handleUpdateCompetitor = async (competitorData: Omit<CompetitorHub, 'id' | 'created_at' | 'updated_at'>) => {
    if (editingCompetitor) {
      await updateCompetitor(editingCompetitor.id, competitorData);
      setEditingCompetitor(undefined);
    }
  };

  const handleEditCompetitor = (competitor: CompetitorHub) => {
    setEditingCompetitor(competitor);
    setShowAddDialog(true);
  };

  const handleDeleteCompetitor = async (id: string) => {
    await deleteCompetitor(id);
  };

  const handleViewBattlecard = (competitor: CompetitorHub) => {
    console.log('View battlecard for:', competitor.name);
    toast.info('Battlecard view coming soon!');
  };

  const handleDialogClose = () => {
    setShowAddDialog(false);
    setEditingCompetitor(undefined);
  };

  const handleRunDiscovery = async () => {
    try {
      if (!currentProduct?.id) {
        toast.error('No product selected');
        return;
      }
      toast.info('Running AI competitor discovery...');
      const result = await runDiscovery(currentProduct.id, false);
      toast.success(`Discovery complete! Found ${result.competitors_found} competitors using OpenAI`);
    } catch (error) {
      toast.error('Failed to run discovery');
    }
  };

  const handleRefreshIntel = async () => {
    try {
      if (!organizationId || !currentProduct?.id) {
        toast.error('No organization or product selected');
        return;
      }
      toast.info('Refreshing competitor intelligence...');
      const result = await refreshIntel(organizationId, currentProduct.id);
      if (result.changes_processed > 0 || result.new_competitors_added > 0) {
        toast.success(`Intel refreshed! ${result.changes_processed} updates, ${result.new_competitors_added} new competitors`);
      } else {
        toast.info('No new competitor updates found');
      }
    } catch (error) {
      toast.error('Failed to refresh intel');
    }
  };

  const initialLoading = loading && competitors.length === 0;
  const highThreatCompetitors = competitors.filter(comp => (comp.threat_score || 0) >= 7).length;
  const categoriesCount = new Set(competitors.map(c => c.category).filter(Boolean)).size;

  return (
    <div className="space-y-6">
      <SEO title="Competitors" description="AI-powered competitor intelligence and analysis." />

      <PageHeader
        title="Competitor Intelligence Hub"
        subtitle="AI-powered competitive analysis and monitoring."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {productId && <CompetitorTestButton productId={productId} />}
            <Button onClick={handleRunDiscovery} variant="outline" disabled={loading}>
              <Search className="h-4 w-4 mr-2" />
              AI Discovery
            </Button>
            <Button onClick={() => refetch()} variant="outline" disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button onClick={() => setShowAddDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Competitor
            </Button>
          </div>
        }
      />

      {(() => {
        const total = competitors.length;
        const status: HeroBadgeTone =
          total === 0
            ? 'missing'
            : highThreatCompetitors >= 3
              ? 'needs_review'
              : total < 3
                ? 'stale'
                : 'healthy';
        const statusLabel =
          total === 0
            ? 'Not started'
            : highThreatCompetitors >= 3
              ? 'High-threat alert'
              : total < 3
                ? 'Needs work'
                : 'Healthy';
        const recentChanges = changes?.length ?? 0;
        return (
          <GradientHero
            eyebrow="Tools · Competitors"
            title="Competitor Intelligence Hub"
            description="AI-driven discovery, monitoring and signal capture across every competitor your buyers consider."
            ariaLabel="Competitor intelligence overview"
            badges={
              <>
                <HeroBadge tone={status}>{statusLabel}</HeroBadge>
                {isStale && <HeroBadge tone="neutral">Cached data</HeroBadge>}
                {loading && total > 0 && <HeroBadge tone="neutral">Refreshing…</HeroBadge>}
              </>
            }
            metrics={[
              { label: 'Competitors', value: total.toString() },
              { label: 'High threat', value: highThreatCompetitors.toString() },
              { label: 'Categories', value: categoriesCount.toString() },
              { label: 'Recent changes', value: recentChanges.toString() },
            ]}
          />
        );
      })()}

      {!organizationId ? (
        <EmptyState
          icon={Trophy}
          title="No organization found"
          description="Unable to load your organization. Please refresh the page or contact support if this persists."
        >
          <Button onClick={() => window.location.reload()} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh page
          </Button>
        </EmptyState>
      ) : initialLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : (
      <>
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Competitors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="text-2xl font-bold">{competitors.length}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">High Threat</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <span className="text-2xl font-bold text-destructive">{highThreatCompetitors}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Recent Changes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <VeeTrendingUp className="h-4 w-4 text-warning" />
              <span className="text-2xl font-bold">{changes.length}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Categories</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-muted-foreground" />
              <span className="text-2xl font-bold">{categoriesCount}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {competitors.length === 0 && !loading ? (
        <div className="space-y-4">
          <EmptyState 
            icon={Trophy} 
            title="No Competitors Added" 
            description="Start building your competitive intelligence by running AI discovery or adding your first competitor manually."
          />
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Button onClick={handleRunDiscovery} className="bg-gradient-to-r from-[#594CE8] to-[#0D4BA8] w-full sm:w-auto">
              <Search className="h-4 w-4 mr-2" />
              Run AI Discovery
            </Button>
            <Button onClick={() => setShowAddDialog(true)} variant="outline" className="w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" />
              Add Manually
            </Button>
          </div>
        </div>
      ) : competitors.length > 0 ? (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
            <TabsTrigger value="overview" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <Grid className="h-4 w-4" />
              <span className="hidden sm:inline">Overview</span>
              <span className="sm:hidden">View</span>
            </TabsTrigger>
            <TabsTrigger value="quadrant" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Quadrant</span>
              <span className="sm:hidden">Map</span>
            </TabsTrigger>
            <TabsTrigger value="updates" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <VeeTrendingUp className="h-4 w-4" />
              <span>Updates</span>
            </TabsTrigger>
            <TabsTrigger value="battlecards" className="flex items-center gap-1.5 text-xs sm:text-sm">
              <Trophy className="h-4 w-4" />
              <span className="hidden sm:inline">Battlecards</span>
              <span className="sm:hidden">Cards</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {competitors
                .sort((a, b) => (a.relevance_rank || 999) - (b.relevance_rank || 999))
                .map((competitor) => (
                <EnhancedCompetitorCard
                  key={competitor.id}
                  competitor={competitor}
                  metrics={metricsByCompetitor[competitor.id]}
                  onEdit={handleEditCompetitor}
                  onDelete={handleDeleteCompetitor}
                  onViewBattlecard={handleViewBattlecard}
                />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="quadrant">
            <CompetitorQuadrant competitors={competitors} />
          </TabsContent>

          <TabsContent value="updates">
            <CompetitorUpdatesLog changes={changes} competitors={competitors} />
          </TabsContent>

          <TabsContent value="battlecards">
            <div className="space-y-6">
              {competitors.map((competitor) => (
                <Card key={competitor.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Trophy className="h-5 w-5" />
                      {competitor.name} Battlecard
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-sm text-muted-foreground">
                      {competitor.relevance_rationale || 'Loading battlecard data...'}
                    </div>
                    {competitor.swot && (
                      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {competitor.swot.strengths && competitor.swot.strengths.length > 0 && (
                          <div>
                            <h4 className="font-medium mb-2 text-sm">Their Strengths</h4>
                            <ul className="text-xs text-muted-foreground space-y-1">
                              {competitor.swot.strengths.map((s: string, i: number) => (
                                <li key={i}>• {s}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {competitor.swot.weaknesses && competitor.swot.weaknesses.length > 0 && (
                          <div>
                            <h4 className="font-medium mb-2 text-sm">Their Weaknesses</h4>
                            <ul className="text-xs text-muted-foreground space-y-1">
                              {competitor.swot.weaknesses.map((w: string, i: number) => (
                                <li key={i}>• {w}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      ) : null}
      </>
      )}

      {organizationId && (
        <AddCompetitorDialog
          open={showAddDialog}
          onOpenChange={handleDialogClose}
          onSubmit={editingCompetitor ? handleUpdateCompetitor : handleAddCompetitor}
          organizationId={organizationId}
          competitor={editingCompetitor}
        />
      )}
    </div>
  );
}
