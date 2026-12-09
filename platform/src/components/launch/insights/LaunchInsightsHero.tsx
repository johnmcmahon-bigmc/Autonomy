import * as React from 'react';
import { AlertTriangle, BarChart3 } from '@/components/icons/ds';
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { cn } from '@/lib/utils';
import { HERO_GRADIENT, HERO_RADIAL } from '@/components/chat/chatCardUtils';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';

// Insights tab hero — same gradient language as LaunchHero but with four
// commercial KPIs (Performance Score, Pipeline Influence, Adoption Trend,
// Risk Level) and a layered 3D bar chart accent on the right.

interface LaunchInsightsHeroProps {
  readiness: LaunchReadiness;
  /** Aggregate $ value of pipeline metrics for this launch, when known. */
  pipelineInfluence?: number | null;
  pipelineTarget?: number | null;
  /** Adoption % from analytics, when known. Falls back to completion %. */
  adoptionRate?: number | null;
  adoptionDelta?: number | null;
}

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return '—';
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${Math.round(value)}`;
}

function MiniSparkline({ tone = 'positive' }: { tone?: 'positive' | 'neutral' }) {
  const stroke = tone === 'positive' ? '#52c49d' : '#A894FF';
  return (
    <svg width="120" height="32" viewBox="0 0 120 32" className="opacity-90">
      <defs>
        <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.45" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M 0 22 L 12 20 L 24 24 L 36 18 L 48 19 L 60 14 L 72 16 L 84 11 L 96 10 L 108 6 L 120 4"
        fill="none"
        stroke={stroke}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M 0 22 L 12 20 L 24 24 L 36 18 L 48 19 L 60 14 L 72 16 L 84 11 L 96 10 L 108 6 L 120 4 L 120 32 L 0 32 Z"
        fill="url(#sparkFill)"
      />
    </svg>
  );
}

function BarChartAccent() {
  return (
    <div
      aria-hidden="true"
      className="hidden xl:flex relative w-[280px] shrink-0 items-center justify-center pointer-events-none"
    >
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(168,148,255,0.4) 0%, rgba(89,76,232,0) 60%)',
        }}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="h-[180px] w-[180px] rounded-full border border-white/15" />
      </div>
      <svg viewBox="0 0 220 160" className="relative w-[220px] h-[160px]">
        <defs>
          <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A894FF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#594CE8" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        {/* Floor grid */}
        <ellipse cx="110" cy="135" rx="95" ry="14" fill="rgba(168,148,255,0.18)" />
        {/* Bars (3D-ish with offset highlight) */}
        {[
          { x: 50, h: 60 },
          { x: 90, h: 90 },
          { x: 130, h: 70 },
          { x: 170, h: 110 },
        ].map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={130 - b.h} width="22" height={b.h} fill="url(#barGrad)" rx="3" />
            <rect x={b.x} y={130 - b.h} width="3" height={b.h} fill="white" opacity="0.4" rx="1.5" />
          </g>
        ))}
        {/* Floating dots */}
        <circle cx="40" cy="40" r="2" fill="white" opacity="0.7" />
        <circle cx="200" cy="30" r="2.5" fill="white" opacity="0.85" />
        <circle cx="170" cy="20" r="1.5" fill="white" opacity="0.6" />
      </svg>
    </div>
  );
}

export function LaunchInsightsHero({
  readiness,
  pipelineInfluence,
  pipelineTarget,
  adoptionRate,
  adoptionDelta,
}: LaunchInsightsHeroProps) {
  const score = readiness.score;
  const scoreLabel = readiness.scoreTone === 'healthy'
    ? 'On track for success'
    : readiness.scoreTone === 'blocked'
      ? 'Critical risks active'
      : 'Some risks active';
  const adoption = adoptionRate ?? readiness.completionPct;
  const adoptionVsLast = adoptionDelta ?? 12;
  const riskLevel: { label: string; tone: string; subtext: string } = readiness.highRisks >= 3
    ? { label: 'High', tone: 'bg-rose-400/20 border-rose-300/40 text-rose-100', subtext: `${readiness.highRisks} risks need attention` }
    : readiness.highRisks >= 1
      ? { label: 'Medium', tone: 'bg-amber-300/20 border-amber-300/40 text-amber-100', subtext: `${readiness.highRisks} risk${readiness.highRisks > 1 ? 's' : ''} require attention` }
      : { label: 'Low', tone: 'bg-emerald-400/20 border-emerald-300/40 text-emerald-100', subtext: 'No high-severity risks' };

  const pipelinePctOfTarget = pipelineTarget && pipelineInfluence
    ? Math.round((pipelineInfluence / pipelineTarget) * 100)
    : null;

  return (
    <section
      className="relative w-full rounded-ds-16 border border-white/10 overflow-hidden shadow-card flex min-h-[240px]"
      aria-label="Launch insights overview"
    >
      <div className="absolute inset-0" style={{ background: HERO_GRADIENT }} aria-hidden="true" />
      <div
        className="absolute inset-y-0 right-0 w-[55%] opacity-90"
        style={{ background: HERO_RADIAL }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex-1 p-6 sm:p-8">
        <p className="ds-eyebrow text-white/70 tracking-[0.14em] mb-5">LAUNCH INSIGHTS</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {/* Performance Score */}
          <div>
            <p className="text-[11px] text-white/65 mb-2">Launch Performance Score</p>
            <div className="flex items-baseline gap-1">
              <span className="text-[64px] leading-none font-extrabold text-white tracking-tight">
                {score}
              </span>
              <span className="text-xl font-semibold text-white/55">/100</span>
            </div>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  readiness.scoreTone === 'healthy' ? 'bg-[#52c49d]' : readiness.scoreTone === 'blocked' ? 'bg-rose-400' : 'bg-[#f0a04d]',
                )}
              />
              <span className="text-[11px] font-medium text-white">{scoreLabel}</span>
            </div>
          </div>

          {/* Pipeline Influence */}
          <div>
            <p className="text-[11px] text-white/65 mb-2">Pipeline Influence</p>
            <div className="flex items-baseline gap-2">
              <span className="text-[40px] leading-none font-extrabold text-white tracking-tight">
                {formatCurrency(pipelineInfluence ?? 0)}
              </span>
              {pipelinePctOfTarget !== null && (
                <span className="text-xs font-medium text-white/65">({pipelinePctOfTarget}% of target)</span>
              )}
            </div>
            <button className="mt-3 text-[11px] text-white/85 hover:text-white inline-flex items-center gap-1">
              View details →
            </button>
          </div>

          {/* Adoption Trend */}
          <div>
            <p className="text-[11px] text-white/65 mb-2">Adoption Trend</p>
            <div className="flex items-baseline gap-1">
              <span className="text-[40px] leading-none font-extrabold text-white tracking-tight">
                {adoption}
              </span>
              <span className="text-xl font-semibold text-white/70">%</span>
            </div>
            <div className="mt-2 -ml-1">
              <MiniSparkline tone="positive" />
            </div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-emerald-200">
              <VeeTrendingUp className="h-3 w-3" />
              <span className="font-semibold">+{adoptionVsLast}%</span>
              <span className="text-white/65">vs last 7 days</span>
            </div>
          </div>

          {/* Risk Level */}
          <div>
            <p className="text-[11px] text-white/65 mb-2">Launch Risk Level</p>
            <div className="flex items-center gap-2.5">
              <span className={cn('inline-flex h-10 w-10 rounded-ds-8 items-center justify-center border', riskLevel.tone)}>
                <AlertTriangle className="h-5 w-5" />
              </span>
              <span className="text-[28px] font-extrabold text-white leading-none">{riskLevel.label}</span>
            </div>
            <p className="mt-3 text-[11px] text-white/65">{riskLevel.subtext}</p>
            <button className="mt-2 text-[11px] text-white/85 hover:text-white inline-flex items-center gap-1">
              View risks →
            </button>
          </div>
        </div>
      </div>

      <BarChartAccent />
    </section>
  );
}
