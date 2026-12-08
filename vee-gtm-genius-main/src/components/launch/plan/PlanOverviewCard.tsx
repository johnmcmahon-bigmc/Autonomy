import * as React from 'react';
import { Calendar, GitBranch } from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';

// Mid-weight gradient strip for the Plan tab. Sits below the page hero and
// gives the user three at-a-glance health signals: plan health (a darker
// green-tinted score), the target launch date with countdown, and critical
// path status. Visual mirrors the LaunchHero style language but uses a
// shorter min-height + a constellation accent on the right.

interface PlanOverviewCardProps {
  readiness: LaunchReadiness;
}

function formatLaunchDate(iso: string | null): string {
  if (!iso) return 'Not set';
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function HealthRing({ value, tone }: { value: number; tone: 'healthy' | 'at_risk' | 'blocked' }) {
  const stroke = 6;
  const size = 64;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  const color = tone === 'healthy' ? '#52c49d' : tone === 'blocked' ? '#f87171' : '#f0a04d';
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(255,255,255,0.18)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          fill="none"
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-base font-bold text-white">
        {value}
      </span>
    </div>
  );
}

function ConstellationAccent() {
  return (
    <div
      aria-hidden="true"
      className="hidden lg:block absolute right-6 top-1/2 -translate-y-1/2 w-[260px] h-[170px] pointer-events-none"
    >
      <svg viewBox="0 0 260 170" className="w-full h-full" fill="none">
        <defs>
          <radialGradient id="planGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(168,148,255,0.45)" />
            <stop offset="100%" stopColor="rgba(89,76,232,0)" />
          </radialGradient>
        </defs>
        <ellipse cx="130" cy="85" rx="120" ry="60" fill="url(#planGlow)" />
        {/* Curved path connecting the milestone nodes */}
        <path
          d="M 28 100 Q 70 40, 110 70 T 200 60 T 240 90"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1.2"
          fill="none"
          strokeDasharray="2 4"
        />
        {/* Milestone nodes */}
        {[
          { x: 28, y: 100 },
          { x: 80, y: 60 },
          { x: 130, y: 80 },
          { x: 175, y: 55 },
          { x: 215, y: 75 },
        ].map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="3" fill="white" opacity="0.85" />
            <circle cx={p.x} cy={p.y} r="6" fill="white" opacity="0.18" />
          </g>
        ))}
        {/* Final completion check */}
        <circle cx="240" cy="90" r="14" fill="rgba(255,255,255,0.95)" />
        <path d="M 234 90 L 238 94 L 246 86" stroke="#594CE8" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function PlanOverviewCard({ readiness }: PlanOverviewCardProps) {
  const planHealth = Math.round(
    (readiness.completionPct + readiness.workstreams.reduce((s, w) => s + w.completion, 0) / Math.max(1, readiness.workstreams.length)) /
      2,
  );
  const planHealthLabel = readiness.scoreTone === 'healthy'
    ? 'Healthy · Minor risks'
    : readiness.scoreTone === 'blocked'
      ? 'Critical · Resolve blockers'
      : 'At risk · Watch closely';

  const criticalPathLabel = readiness.overdueTasks === 0 ? 'On Track' : `${readiness.overdueTasks} overdue`;
  const criticalPathSub = readiness.overdueTasks === 0 ? 'No delays detected' : 'Delays detected — review tasks';

  return (
    <section
      className="relative rounded-ds-16 border border-white/10 overflow-hidden shadow-card"
      style={{
        background: 'linear-gradient(135deg, #2D1B6E 0%, #4133B0 50%, #594CE8 100%)',
      }}
      aria-label="Plan overview"
    >
      <ConstellationAccent />

      <div className="relative z-10 p-6 sm:p-7">
        <div className="flex items-center gap-2.5 mb-1">
          <span className="inline-flex h-7 w-7 rounded-ds-8 items-center justify-center bg-white/12 border border-white/15">
            <GitBranch className="h-3.5 w-3.5 text-white" />
          </span>
          <h3 className="text-base font-semibold text-white">Plan Overview</h3>
        </div>
        <p className="text-[13px] text-white/70 max-w-md">
          Your end-to-end plan health, critical path, and milestone progress.
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-[680px]">
          <div>
            <p className="ds-eyebrow text-white/65 tracking-[0.14em]">PLAN HEALTH</p>
            <div className="mt-3 flex items-center gap-3">
              <HealthRing value={planHealth} tone={readiness.scoreTone} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{planHealthLabel.split(' · ')[0]}</p>
                <p className="text-[11px] text-white/65 mt-0.5">{planHealthLabel.split(' · ')[1] ?? ''}</p>
              </div>
            </div>
          </div>

          <div>
            <p className="ds-eyebrow text-white/65 tracking-[0.14em]">TARGET LAUNCH DATE</p>
            <div className="mt-3 flex items-start gap-3">
              <span className="inline-flex h-9 w-9 rounded-ds-8 items-center justify-center bg-white/10 border border-white/15">
                <Calendar className="h-4 w-4 text-white" />
              </span>
              <div className="min-w-0">
                <p className="text-base font-semibold text-white leading-tight">{formatLaunchDate(readiness.launchDate)}</p>
                <p className="text-[11px] text-white/65 mt-0.5">
                  {readiness.daysToLaunch === null
                    ? 'No date set'
                    : readiness.daysToLaunch > 0
                      ? `${readiness.daysToLaunch} days to go`
                      : readiness.daysToLaunch === 0
                        ? 'Launching today'
                        : `${Math.abs(readiness.daysToLaunch)} days past`}
                </p>
              </div>
            </div>
          </div>

          <div>
            <p className="ds-eyebrow text-white/65 tracking-[0.14em]">CRITICAL PATH</p>
            <div className="mt-3 flex items-start gap-3">
              <span
                className={cn(
                  'inline-flex h-9 w-9 rounded-ds-8 items-center justify-center border',
                  readiness.overdueTasks === 0
                    ? 'bg-[#52c49d]/20 border-[#52c49d]/40'
                    : 'bg-rose-400/20 border-rose-400/40',
                )}
              >
                <GitBranch
                  className={cn('h-4 w-4', readiness.overdueTasks === 0 ? 'text-[#52c49d]' : 'text-rose-300')}
                />
              </span>
              <div className="min-w-0">
                <p className="text-base font-semibold text-white leading-tight">{criticalPathLabel}</p>
                <p className="text-[11px] text-white/65 mt-0.5">{criticalPathSub}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
