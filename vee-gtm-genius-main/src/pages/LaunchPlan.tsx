
import SEO from "@/components/SEO";
import {
  GradientHero,
  HeroBadge,
  HERO_LIGHT_PRIMARY,
  HERO_LIGHT_SECONDARY,
  type HeroBadgeTone,
} from "@/components/ui/gradient-hero";
import { LaunchEmptyState } from "@/components/launch/LaunchEmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, AlertCircle, RefreshCw, Eye, EyeOff, Trash2 } from "@/components/icons/ds";
import { useState } from "react";
import { useCurrentProduct } from "@/hooks/useCurrentProduct";
import { useLaunches, type Launch } from "@/hooks/useLaunches";
import { toast } from "sonner";
import { useLaunchTaskStats } from "@/hooks/useLaunchTaskStats";
import { useUser } from "@clerk/clerk-react";
import LaunchCandidateSelection from "@/components/launch/LaunchCandidateSelection";
import LaunchDraftPlan from "@/components/launch/LaunchDraftPlan";
import LaunchCard from "@/components/launch/LaunchCard";
import { ArtefactAgentSection } from "@/components/gtm-hq/ArtefactAgentSection";
import NewLaunchFlow from "@/components/launch/NewLaunchFlow";
import { InlineAgentAction } from "@/components/strategy/InlineAgentAction";

type ViewState = 'homepage' | 'candidate-selection' | 'draft-plan' | 'new-launch-flow';

export default function LaunchPlan() {
  const [viewState, setViewState] = useState<ViewState>('homepage');
  const [selectedCandidate, setSelectedCandidate] = useState<any>(null);
  const [showArchived, setShowArchived] = useState(false);
  const { user } = useUser();
  const { product, loading: productLoading } = useCurrentProduct();
  const { launches, isLoading: launchesLoading, refetch: refetchLaunches, deleteLaunch } = useLaunches(product?.id);

  // Bulk-delete selection — mirrors the StarRegistry pattern. The Delete
  // button toggles selection mode; cards swap from "click to open" to
  // "click to toggle selection" while it's on.
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const toggleSelectionMode = () => {
    setSelectionMode((prev) => {
      const next = !prev;
      if (!next) setSelectedIds(new Set());
      return next;
    });
  };

  const toggleLaunchSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0 || isBulkDeleting) return;
    setIsBulkDeleting(true);
    const ids = Array.from(selectedIds);
    try {
      await Promise.all(ids.map((id) => deleteLaunch(id)));
      toast.success(`${ids.length} launch${ids.length === 1 ? '' : 'es'} removed`);
      setSelectedIds(new Set());
      setSelectionMode(false);
    } catch (err: any) {
      toast.error(err?.message ?? 'Bulk delete failed');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const hasSelection = selectedIds.size > 0;
  const { stats: taskStats } = useLaunchTaskStats(launches?.map(l => l.id) || []);

  // Only show loading if we're actually loading, not if data is missing
  const isPageLoading = productLoading || launchesLoading;
  
  // Filter launches based on showArchived toggle
  const filteredLaunches = launches?.filter(launch => 
    showArchived ? true : launch.status !== 'archived'
  ) || [];
  
  console.log('LaunchPlan render state:', { 
    user: !!user, 
    product: !!product, 
    productLoading, 
    launchesLoading, 
    isPageLoading, 
    launchesCount: launches?.length || 0,
    filteredCount: filteredLaunches?.length || 0,
    showArchived
  });

  const hasLaunches = filteredLaunches && filteredLaunches.length > 0;

  const handleGenerateNewLaunch = () => {
    setViewState('new-launch-flow');
  };

  const handleCandidateSelected = (candidate: any) => {
    setSelectedCandidate(candidate);
    setViewState('draft-plan');
  };

  const handleBackToSelection = () => {
    setViewState('candidate-selection');
  };

  const handleLaunchLocked = () => {
    console.info('Launch locked, returning to homepage and refetching data');
    setViewState('homepage');
    setSelectedCandidate(null);
    
    // Refetch launches immediately to show the new launch
    refetchLaunches?.();
    
    // Optional: Also refetch after a short delay for robustness
    setTimeout(() => {
      refetchLaunches?.();
    }, 1000);
  };

  const handleRefresh = () => {
    window.location.reload();
  };

  const renderEmptyState = () => (
    <LaunchEmptyState
      onCreateNew={() => setViewState('new-launch-flow')}
    />
  );

  const renderWorkspaceError = () => (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <Card className="max-w-md border-destructive/20 bg-destructive/5">
        <CardHeader className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-ds-8 bg-destructive/10">
            <AlertCircle className="h-6 w-6 text-destructive" />
          </div>
          <CardTitle className="text-destructive">Workspace Setup Issue</CardTitle>
          <CardDescription>
            We couldn't find or access your workspace. This might be a temporary issue.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-sm text-muted-foreground">
            Try refreshing the page, or contact support if the issue persists.
          </p>
          <Button 
            onClick={handleRefresh}
            variant="outline"
            className="w-full"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh Page
          </Button>
        </CardContent>
      </Card>
    </div>
  );

  const renderLaunchesGrid = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Your Launches</h2>
        <p className="text-muted-foreground">Manage your product launch plans</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredLaunches?.map((launch) => {
          const launchStats = taskStats.find(s => s.launchId === launch.id);
          return (
            <LaunchCard
              key={launch.id}
              launch={launch}
              taskStats={launchStats}
              productId={product?.id}
              selectionMode={selectionMode}
              isSelected={selectedIds.has(launch.id)}
              onToggleSelect={toggleLaunchSelected}
            />
          );
        })}
      </div>
    </div>
  );

  const launchActions = (
    <>
      <button type="button" onClick={handleGenerateNewLaunch} className={HERO_LIGHT_PRIMARY}>
        <Plus className="h-3.5 w-3.5" />
        Create New Launch
      </button>
      <button
        type="button"
        onClick={() => setViewState('candidate-selection')}
        className={HERO_LIGHT_SECONDARY}
      >
        Create from Integration
      </button>
      <button type="button" onClick={() => setShowArchived(!showArchived)} className={HERO_LIGHT_SECONDARY}>
        {showArchived ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        {showArchived ? 'Hide Archived' : 'Show Archived'}
      </button>
      {hasSelection ? (
        <button
          type="button"
          onClick={handleBulkDelete}
          disabled={isBulkDeleting}
          className={HERO_LIGHT_SECONDARY}
        >
          {isBulkDeleting ? 'Deleting…' : `Delete Now? (${selectedIds.size})`}
        </button>
      ) : (
        <button type="button" onClick={toggleSelectionMode} className={HERO_LIGHT_SECONDARY}>
          {selectionMode ? (
            'Cancel'
          ) : (
            <>
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </>
          )}
        </button>
      )}
    </>
  );

  if (viewState === 'new-launch-flow') {
    return (
      <div className="space-y-6">
        <SEO title="Launch Plan - Create New Launch" description="Create a new launch plan using templates." />
        <NewLaunchFlow 
          onBack={() => setViewState('homepage')}
          onComplete={() => setViewState('homepage')}
        />
      </div>
    );
  }

  if (viewState === 'candidate-selection') {
    return (
      <div className="space-y-6">
        <SEO title="Launch Plan - Select Candidate" description="Choose what to launch from your roadmap tools." />
        <LaunchCandidateSelection 
          onCandidateSelected={handleCandidateSelected}
          onBack={() => setViewState('homepage')}
        />
      </div>
    );
  }

  if (viewState === 'draft-plan') {
    return (
      <div className="space-y-6">
        <SEO title="Launch Plan - Draft Plan" description="AI-generated launch plan ready for customization." />
        <LaunchDraftPlan 
          candidate={selectedCandidate}
          onBack={handleBackToSelection}
          onLocked={handleLaunchLocked}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SEO title="Launch Plan" description="Comprehensive product and feature launch planning." />

        {(() => {
          const total = launches?.length ?? 0;
          const active = launches?.filter((l: Launch) =>
            ['planning', 'in_progress', 'active'].includes(l.status ?? '')
          ).length ?? 0;
          const totalTasks = taskStats?.reduce((s, t) => s + t.totalTasks, 0) ?? 0;
          const completedTasks = taskStats?.reduce((s, t) => s + t.completedTasks, 0) ?? 0;
          const openTasks = totalTasks - completedTasks;
          const status: HeroBadgeTone =
            total === 0 ? 'missing' : active === 0 ? 'stale' : 'healthy';
          const statusLabel =
            total === 0 ? 'Not started' : active === 0 ? 'No active launches' : 'Healthy';
          return (
            <GradientHero
              variant="light"
              eyebrow="GTM HQ · Launch"
              title="Launch Plan"
              description="Plan, sequence, and ship every product launch with confidence — from first signal to GTM-wide roll-out."
              ariaLabel="Launch Plan health"
              badges={<HeroBadge tone={status}>{statusLabel}</HeroBadge>}
              actions={launchActions}
              metrics={[
                { label: 'Active launches', value: active.toString() },
                { label: 'Total launches', value: total.toString() },
                { label: 'Tasks open', value: openTasks.toString() },
                { label: 'Tasks done', value: completedTasks.toString() },
              ]}
            />
          );
        })()}

        {product && (
          <InlineAgentAction
            libraryAgentId="prd_008"
            label="Find launch opportunities with Vee"
            description="Run the Product Launch Opportunity Monitor to surface candidates from product activity and customer signals."
            onComplete={() => refetchLaunches?.()}
          />
        )}

        {isPageLoading ? (
          <div className="flex items-center justify-center min-h-[40vh]">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        ) : !user ? (
          <div className="flex items-center justify-center min-h-[40vh] text-center">
            <p className="text-muted-foreground">Please sign in to view launches.</p>
          </div>
        ) : !product ? (
          renderWorkspaceError()
        ) : hasLaunches ? (
          renderLaunchesGrid()
        ) : (
          renderEmptyState()
        )}

        <ArtefactAgentSection objectKey="launch_plans" />
    </div>
  );
}
