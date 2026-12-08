import * as React from 'react';
import { Check, Users, MessageSquare, Megaphone, FolderOpen } from '@/components/icons/ds';
import { VeeRocket } from '@/components/icons/VeeIcons';
import { cn } from '@/lib/utils';
import { HERO_GRADIENT, HERO_RADIAL } from '@/components/chat/chatCardUtils';
import type { LaunchPhase, LaunchReadiness } from '@/hooks/useLaunchReadiness';

// Premium hero strip for the Launch Workspace. Mirrors the GradientHero
// visual language (deep purple gradient, radial glow, dotted texture) but
// has a custom internal layout — score panel, completion %, phase timeline,
// and KPI tile row — that the generic GradientHero metric grid can't express.

interface LaunchHeroProps {
  readiness: LaunchReadiness;
  loading?: boolean;
  className?: string;
}

const KPI_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  personas: Users,
  messages: MessageSquare,
  channels: Megaphone,
  assets: FolderOpen,
};

function formatLaunchDate(iso: string | null): string {
  if (!iso) return 'TBD';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function PhaseTimeline({ phases }: { phases: LaunchPhase[] }) {
  return (
    <div className="flex items-center gap-1 sm:gap-2 w-full">
      {phases.map((phase, idx) => {
        const isLast = idx === phases.length - 1;
        const dotClasses = cn(
          'relative z-10 h-7 w-7 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors',
          phase.status === 'complete' && 'bg-white border-white text-[#594CE8]',
          phase.status === 'current' && 'bg-white/15 border-white text-white shadow-[0_0_0_4px_rgba(255,255,255,0.18)]',
          phase.status === 'upcoming' && 'bg-transparent border-white/40 text-white/50',
        );
        return (
          <React.Fragment key={phase.key}>
            <div className="flex flex-col items-center gap-1 min-w-0">
              <div className={dotClasses}>
                {phase.status === 'complete' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : phase.status === 'current' ? (
                  <span className="h-2 w-2 rounded-full bg-white" />
                ) : null}
              </div>
              <div className="text-center">
                <p className={cn(
                  'text-[11px] font-semibold whitespace-nowrap',
                  phase.status === 'upcoming' ? 'text-white/55' : 'text-white',
                )}>
                  {phase.label}
                </p>
                {phase.date && (
                  <p className="text-[10px] text-white/55 mt-0.5">{formatLaunchDate(phase.date)}</p>
                )}
              </div>
            </div>
            {!isLast && (
              <div className="flex-1 h-px relative -translate-y-3 min-w-[16px]">
                <div className="absolute inset-0 bg-white/15" />
                {phase.status === 'complete' && (
                  <div className="absolute inset-0 bg-white" />
                )}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

interface KpiTileProps {
  iconKey: keyof typeof KPI_ICON;
  label: string;
  value: number | string;
  subtext?: string;
}

function KpiTile({ iconKey, label, value, subtext }: KpiTileProps) {
  const Icon = KPI_ICON[iconKey];
  return (
    <div className="flex items-center gap-3 rounded-ds-12 border border-white/12 bg-white/5 backdrop-blur-sm px-4 py-3">
      <div className="h-9 w-9 rounded-ds-8 bg-white/10 flex items-center justify-center shrink-0">
        <Icon className="h-4.5 w-4.5 text-white" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/65">{label}</p>
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl font-bold text-white leading-none">{value}</span>
          {subtext && <span className="text-[11px] text-white/65">{subtext}</span>}
        </div>
      </div>
    </div>
  );
}

function RocketAccent() {
  return (
    <div
      className="hidden xl:flex relative w-[260px] shrink-0 items-center justify-center pointer-events-none"
      aria-hidden="true"
    >
      {/* Concentric glow rings behind the rocket */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="h-[220px] w-[220px] rounded-full border border-white/15" />
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="h-[160px] w-[160px] rounded-full border border-white/20" />
      </div>
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          background:
            'radial-gradient(circle at 50% 55%, rgba(168,148,255,0.45) 0%, rgba(89,76,232,0) 55%)',
        }}
      />
      <VeeRocket className="relative h-28 w-28 text-white drop-shadow-[0_8px_24px_rgba(89,76,232,0.6)]" />
    </div>
  );
}

export function LaunchHero({ readiness, loading, className }: LaunchHeroProps) {
  const { score, scoreLabel, scoreTone, completionPct, daysToLaunch, launchDate, kpis, phases } = readiness;
  const remainingPct = Math.max(0, 100 - completionPct);

  const toneDot = scoreTone === 'healthy'
    ? 'bg-[#52c49d]'
    : scoreTone === 'blocked'
      ? 'bg-rose-400'
      : 'bg-[#f0a04d]';

  return (
    <section
      className={cn(
        'relative w-full rounded-ds-16 border border-white/10 overflow-hidden shadow-card flex min-h-[260px]',
        className,
      )}
      aria-label="Launch readiness overview"
    >
      <div className="absolute inset-0" style={{ background: HERO_GRADIENT }} aria-hidden="true" />
      <div
        className="absolute inset-y-0 right-0 w-[55%] opacity-90"
        style={{ background: HERO_RADIAL }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-y-0 right-0 w-[55%] opacity-30 pointer-events-none xl:opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.45) 1px, transparent 0)',
          backgroundSize: '14px 14px',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex-1 flex flex-col p-6 sm:p-8 gap-6">
        {/* Top row — score / completion / phase timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,260px)_minmax(0,260px)_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
          {/* Readiness Score */}
          <div>
            <p className="ds-eyebrow text-white/70 tracking-[0.14em]">LAUNCH READINESS SCORE</p>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-[72px] leading-none font-extrabold text-white tracking-tight">
                {loading ? '—' : score}
              </span>
              <span className="text-2xl font-semibold text-white/55">/100</span>
            </div>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1.5">
              <span className={cn('h-1.5 w-1.5 rounded-full', toneDot)} />
              <span className="text-xs font-medium text-white">{scoreLabel}</span>
            </div>
          </div>

          {/* Completion */}
          <div>
            <p className="ds-eyebrow text-white/70 tracking-[0.14em]">OVERALL COMPLETION</p>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-[56px] leading-none font-extrabold text-white tracking-tight">
                {loading ? '—' : completionPct}
              </span>
              <span className="text-2xl font-semibold text-white/70">%</span>
            </div>
            <div className="mt-4 h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-[width] duration-500"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-white/65">
              {remainingPct}% remaining
              {launchDate && ` · Target launch: ${formatLaunchDate(launchDate)}`}
            </p>
          </div>

          {/* Phase Timeline */}
          <div>
            <p className="ds-eyebrow text-white/70 tracking-[0.14em]">LAUNCH TIMELINE</p>
            <div className="mt-5">
              <PhaseTimeline phases={phases} />
            </div>
            {daysToLaunch !== null && (
              <p className="mt-3 text-[11px] text-white/65">
                {daysToLaunch > 0
                  ? `${daysToLaunch} days to launch`
                  : daysToLaunch === 0
                    ? 'Launching today'
                    : `${Math.abs(daysToLaunch)} days past target`}
              </p>
            )}
          </div>
        </div>

        {/* KPI tile row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-auto">
          <KpiTile iconKey="personas" label="Target Personas" value={kpis.personas} subtext="Defined" />
          <KpiTile iconKey="messages" label="Key Messages" value={kpis.messages} subtext="Created" />
          <KpiTile iconKey="channels" label="Planned Channels" value={kpis.channels} subtext="Configured" />
          <KpiTile
            iconKey="assets"
            label="Launch Assets"
            value={kpis.assets}
            subtext={kpis.assets > 0 ? `${kpis.assetsApproved} ready` : 'Ready'}
          />
        </div>
      </div>

      <RocketAccent />
    </section>
  );
}
