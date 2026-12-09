import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { cn } from '@/lib/utils';
import { HERO_GRADIENT, HERO_RADIAL } from '@/components/chat/chatCardUtils';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';

// GTM tab hero — same gradient language as LaunchHero / LaunchInsightsHero.
// Four commercial KPIs: Budget Allocated, Pipeline Generated, MQLs, Active
// Channels. Data pulled live from launch_channels; falls back to synthesised
// signals when no channels exist yet.

interface GTMHeroProps {
  launchId: string;
  readiness: LaunchReadiness;
}

interface ChannelRow {
  budget_planned_gbp: number | null;
  actual_pipeline_gbp: number | null;
  forecast_pipeline_gbp: number | null;
  mql_target: number | null;
  status: string | null;
  channel_type: string | null;
}

function formatCurrency(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${Math.round(value)}`;
}

function ChannelRadarAccent({ channelCount }: { channelCount: number }) {
  const rings = [60, 90, 120];
  const dotCount = Math.max(3, Math.min(channelCount, 8));
  const dots = Array.from({ length: dotCount }, (_, i) => {
    const angle = (i / dotCount) * Math.PI * 2 - Math.PI / 2;
    const r = 50 + (i % 3) * 20;
    return { cx: 110 + Math.cos(angle) * r, cy: 110 + Math.sin(angle) * r };
  });

  return (
    <div
      aria-hidden="true"
      className="hidden xl:flex relative w-[260px] shrink-0 items-center justify-center pointer-events-none"
    >
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(168,148,255,0.35) 0%, rgba(89,76,232,0) 65%)',
        }}
      />
      <svg viewBox="0 0 220 220" className="relative w-[220px] h-[220px]">
        {rings.map((r, i) => (
          <circle
            key={i}
            cx="110"
            cy="110"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="1"
          />
        ))}
        {/* Connecting lines from centre to each dot */}
        {dots.map((d, i) => (
          <line
            key={i}
            x1="110"
            y1="110"
            x2={d.cx}
            y2={d.cy}
            stroke="rgba(168,148,255,0.4)"
            strokeWidth="1"
          />
        ))}
        {/* Channel dots */}
        {dots.map((d, i) => (
          <circle key={i} cx={d.cx} cy={d.cy} r="5" fill="rgba(168,148,255,0.9)" />
        ))}
        {/* Centre */}
        <circle cx="110" cy="110" r="10" fill="rgba(255,255,255,0.2)" />
        <circle cx="110" cy="110" r="5" fill="white" opacity="0.85" />
      </svg>
    </div>
  );
}

export function GTMHero({ launchId, readiness }: GTMHeroProps) {
  const { user } = useUser();

  const { data: channels = [] } = useQuery<ChannelRow[]>({
    queryKey: ['gtm-hero-channels', launchId, user?.id],
    enabled: !!launchId && !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      await ensureRLSContext(user!.id);
      const { data, error } = await supabase
        .from('launch_channels')
        .select('budget_planned_gbp, actual_pipeline_gbp, forecast_pipeline_gbp, mql_target, status, channel_type')
        .eq('launch_id', launchId);
      if (error) throw error;
      return (data ?? []) as ChannelRow[];
    },
  });

  const totalBudget = channels.reduce((s, c) => s + (c.budget_planned_gbp ?? 0), 0);
  const actualPipeline = channels.reduce((s, c) => s + (c.actual_pipeline_gbp ?? 0), 0);
  const forecastPipeline = channels.reduce((s, c) => s + (c.forecast_pipeline_gbp ?? 0), 0);
  const pipelineDisplay = actualPipeline > 0 ? actualPipeline : forecastPipeline;
  const totalMQLs = channels.reduce((s, c) => s + (c.mql_target ?? 0), 0);
  const activeCount = channels.filter((c) => c.status === 'active' || c.status === 'live').length || channels.length;

  const roi = totalBudget > 0 && pipelineDisplay > 0
    ? Math.round((pipelineDisplay / totalBudget) * 100)
    : null;

  return (
    <section
      className="relative w-full rounded-ds-16 border border-white/10 overflow-hidden shadow-card flex min-h-[220px]"
      aria-label="GTM workspace overview"
    >
      <div className="absolute inset-0" style={{ background: HERO_GRADIENT }} aria-hidden="true" />
      <div
        className="absolute inset-y-0 right-0 w-[55%] opacity-90"
        style={{ background: HERO_RADIAL }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex-1 p-6 sm:p-8">
        <p className="ds-eyebrow text-white/70 tracking-[0.14em] mb-5">GTM COMMAND CENTRE</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {/* Budget Allocated */}
          <div>
            <p className="text-[11px] text-white/65 mb-2">Budget Allocated</p>
            <div className="flex items-baseline gap-1">
              <span className="text-[44px] leading-none font-extrabold text-white tracking-tight">
                {totalBudget > 0 ? formatCurrency(totalBudget) : '—'}
              </span>
            </div>
            {roi !== null ? (
              <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#52c49d]" />
                <span className="text-[11px] font-medium text-white">{roi}% projected ROI</span>
              </div>
            ) : (
              <p className="mt-3 text-[11px] text-white/50">No channels configured yet</p>
            )}
          </div>

          {/* Pipeline Generated */}
          <div>
            <p className="text-[11px] text-white/65 mb-2">
              {actualPipeline > 0 ? 'Pipeline Generated' : 'Pipeline Forecast'}
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-[44px] leading-none font-extrabold text-white tracking-tight">
                {pipelineDisplay > 0 ? formatCurrency(pipelineDisplay) : '—'}
              </span>
            </div>
            <button className="mt-3 text-[11px] text-white/85 hover:text-white inline-flex items-center gap-1">
              View attribution →
            </button>
          </div>

          {/* MQLs */}
          <div>
            <p className="text-[11px] text-white/65 mb-2">MQLs Targeted</p>
            <div className="flex items-baseline gap-1">
              <span className="text-[44px] leading-none font-extrabold text-white tracking-tight">
                {totalMQLs > 0 ? totalMQLs.toLocaleString() : '—'}
              </span>
            </div>
            <p className="mt-3 text-[11px] text-white/65">
              {totalMQLs > 0
                ? `Across ${channels.length} channel${channels.length !== 1 ? 's' : ''}`
                : 'Configure channels to set targets'}
            </p>
          </div>

          {/* Active Channels */}
          <div>
            <p className="text-[11px] text-white/65 mb-2">Active Channels</p>
            <div className="flex items-baseline gap-2">
              <span className="text-[44px] leading-none font-extrabold text-white tracking-tight">
                {activeCount}
              </span>
              {channels.length > 0 && channels.length !== activeCount && (
                <span className="text-[16px] font-medium text-white/55">/ {channels.length}</span>
              )}
            </div>
            <div className="mt-3 flex gap-1.5 flex-wrap">
              {Array.from(new Set(channels.map((c) => c.channel_type).filter(Boolean)))
                .slice(0, 4)
                .map((type) => (
                  <span
                    key={type}
                    className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-medium text-white capitalize"
                  >
                    {(type as string).replace('_', ' ')}
                  </span>
                ))}
              {channels.length === 0 && (
                <span className="text-[11px] text-white/50">Add channels below</span>
              )}
            </div>
          </div>
        </div>
      </div>

      <ChannelRadarAccent channelCount={Math.max(activeCount, 4)} />
    </section>
  );
}
