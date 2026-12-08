import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';
import { LaunchInsightsHero } from './LaunchInsightsHero';
import { InsightsMetricStrip } from './InsightsMetricStrip';
import { ConnectedDataSourcesStrip } from './ConnectedDataSourcesStrip';

// LaunchInsightsWorkspace = the new framing for the Insights tab. It
// provides the premium hero strip, the four-card metric overview, and
// the connected data sources footer. The existing Metrics / Risks /
// Release Specifics / Release Notes sub-tabs are rendered as `children`
// below so the deep-dive surfaces are untouched.

interface LaunchInsightsWorkspaceProps {
  launchId: string;
  productId: string | null;
  readiness: LaunchReadiness;
  /** Sub-tab pill nav (Metrics / Risks / Release Specifics / Release Notes) — rendered between the metric strip and the children. */
  subTabsNav?: React.ReactNode;
  children?: React.ReactNode;
}

interface PipelineMetric {
  current_value: number | null;
  target_value: number | null;
}

export function LaunchInsightsWorkspace({
  launchId,
  productId,
  readiness,
  subTabsNav,
  children,
}: LaunchInsightsWorkspaceProps) {
  const { user } = useUser();

  // Roll up pipeline metrics so the hero can show $ influenced + % of target.
  const { data: pipeline } = useQuery<PipelineMetric>({
    queryKey: ['insights-pipeline', launchId, user?.id],
    enabled: !!launchId && !!user?.id,
    staleTime: 60_000,
    queryFn: async (): Promise<PipelineMetric> => {
      await ensureRLSContext(user!.id);
      const { data, error } = await supabase
        .from('launch_metrics')
        .select('current_value, target_value, metric_type')
        .eq('launch_id', launchId)
        .in('metric_type', ['pipeline', 'arr']);
      if (error) throw error;
      const current = (data ?? []).reduce((s, r) => s + (r.current_value ?? 0), 0);
      const target = (data ?? []).reduce((s, r) => s + (r.target_value ?? 0), 0);
      return { current_value: current || null, target_value: target || null };
    },
  });

  return (
    <div className="space-y-6">
      <LaunchInsightsHero
        readiness={readiness}
        pipelineInfluence={pipeline?.current_value ?? null}
        pipelineTarget={pipeline?.target_value ?? null}
      />

      <InsightsMetricStrip launchId={launchId} readiness={readiness} />

      {subTabsNav && (
        <div className="pt-2">{subTabsNav}</div>
      )}

      {children && (
        <div className="space-y-6">{children}</div>
      )}

      <ConnectedDataSourcesStrip productId={productId} />
    </div>
  );
}
