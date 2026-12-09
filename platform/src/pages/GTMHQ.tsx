import { useEffect, useMemo, useState } from 'react';
import SEO from '@/components/SEO';
import { usePageHeader } from '@/components/ui/page-header';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { useGTMStrategyHealth } from '@/hooks/useGTMStrategyHealth';
import { useIntegrations } from '@/hooks/useIntegrations';
import { useAuth } from '@/contexts/AuthContext';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { supabase } from '@/integrations/supabase/client';
import { withRLSContext } from '@/lib/supabaseRLS';
import { GTMReadinessHero } from '@/components/gtm-hq/GTMReadinessHero';
import { ReadinessMap } from '@/components/gtm-hq/ReadinessMap';
import { NextBestActions, deriveScoredActions } from '@/components/gtm-hq/NextBestActions';
import { ImpactPanel } from '@/components/gtm-hq/ImpactPanel';
import { ConnectedAgents } from '@/components/gtm-hq/ConnectedAgents';
import { RecentChanges } from '@/components/gtm-hq/RecentChanges';
import { DataSourcesPanel } from '@/components/gtm-hq/DataSourcesPanel';
import { QuickActions } from '@/components/gtm-hq/QuickActions';
import { computeAgentSplit } from '@/components/gtm-hq/artefactImpactMap';
import type { ArtefactKey } from '@/hooks/useGTMStrategyHealth';

export default function GTMHQ() {
  usePageHeader('GTM HQ', 'The strategic system of record for your go-to-market.');

  const { user } = useAuth();
  const { workspace } = useAppBootstrap();
  const { productId } = useCurrentProduct();
  const orgId = workspace?.organization_id ?? null;
  const [activeAgentCount, setActiveAgentCount] = useState(0);
  const [selectedActionId, setSelectedActionId] = useState<ArtefactKey | null>(null);

  const { artefacts, overallCompleteness, status } = useGTMStrategyHealth(productId);
  const { integrations } = useIntegrations(productId ?? undefined);

  useEffect(() => {
    let cancelled = false;
    async function loadAgentCount() {
      if (!user?.id || !orgId) return;
      try {
        await withRLSContext(user.id, async () => {
          const { count } = await supabase
            .from('star_definitions')
            .select('id', { count: 'exact', head: true })
            .eq('organization_id', orgId)
            .eq('enabled', true);
          if (!cancelled) setActiveAgentCount(count ?? 0);
        });
      } catch (err) {
        console.error('Failed to load active agent count:', err);
      }
    }
    loadAgentCount();
    return () => {
      cancelled = true;
    };
  }, [user?.id, orgId]);

  const scoredActions = useMemo(() => deriveScoredActions(artefacts), [artefacts]);

  const { agentsUnlocked, agentsBlocked } = useMemo(() => {
    let u = 0;
    let b = 0;
    for (const a of artefacts) {
      const split = computeAgentSplit(a.key, a.status);
      u += split.unlocked;
      b += split.blocked;
    }
    return { agentsUnlocked: u, agentsBlocked: b };
  }, [artefacts]);

  const criticalGaps = useMemo(
    () => artefacts.filter((a) => a.status === 'missing' || a.completeness < 50).length,
    [artefacts],
  );

  const dataFreshness = useMemo(() => {
    const connected = (integrations ?? []).length;
    if (connected === 0) return 0;
    // Heuristic: fresh sources count as 100%; total mapped sources is 20.
    return Math.min(100, Math.round((connected / Math.max(connected, 6)) * 92));
  }, [integrations]);

  const selectedAction =
    scoredActions.find((a) => a.id === selectedActionId) ?? scoredActions[0] ?? null;

  // Auto-select the top action when actions first load.
  useEffect(() => {
    if (!selectedActionId && scoredActions.length > 0) {
      setSelectedActionId(scoredActions[0].id);
    }
  }, [scoredActions, selectedActionId]);

  return (
    <div className="space-y-6">
      <SEO title="GTM HQ" description="The strategic system of record for your go-to-market." />

      <GTMReadinessHero
        completeness={overallCompleteness}
        status={status}
        artefacts={artefacts}
        agentsUnlocked={agentsUnlocked}
        agentsBlocked={agentsBlocked}
        criticalGaps={criticalGaps}
        recommendedActions={scoredActions.length}
        dataFreshness={dataFreshness}
        topActionHref={selectedAction?.href ?? null}
        topActionLabel={
          scoredActions.length > 0 ? 'Fix highest-impact gap' : 'Your GTM is healthy'
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ReadinessMap
          artefacts={artefacts}
          selectedKey={selectedActionId}
          onSelectArtefact={(key) => setSelectedActionId(key)}
        />
        <NextBestActions
          actions={scoredActions}
          selectedId={selectedActionId}
          onSelect={setSelectedActionId}
        />
        <ImpactPanel action={selectedAction} currentReadiness={overallCompleteness} />
      </div>

      <div id="strategy-pack-section" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <DataSourcesPanel />
        <ConnectedAgents />
        <RecentChanges />
        <QuickActions />
      </div>
    </div>
  );
}
