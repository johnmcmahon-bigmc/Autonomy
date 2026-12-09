import * as React from 'react';
import { Check, Calendar } from '@/components/icons/ds';
import { VeeRocket } from '@/components/icons/VeeIcons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';

// Six-milestone critical path strip per PRD §2.3.3. The dates are derived
// from the launch_date by working backwards using a sensible interval map
// (planning takes ~16w, beta ~10w, GTM ready ~8w, go/no-go 2w out, launch
// is the launch_date itself). When no launch_date is set we leave dates
// blank but still surface the structure so the team can plan against it.

interface MilestoneTimelineStripProps {
  readiness: LaunchReadiness;
}

type MilestoneState = 'complete' | 'current' | 'upcoming';

interface Milestone {
  key: string;
  label: string;
  daysBeforeLaunch: number;
  state: MilestoneState;
  date?: string | null;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function deriveMilestones(readiness: LaunchReadiness): Milestone[] {
  const baseDates: { key: string; label: string; daysBeforeLaunch: number; thresholdPct: number }[] = [
    { key: 'plan_complete', label: 'Plan Complete', daysBeforeLaunch: 120, thresholdPct: 15 },
    { key: 'requirements_locked', label: 'Requirements Locked', daysBeforeLaunch: 105, thresholdPct: 30 },
    { key: 'beta_complete', label: 'Beta Complete', daysBeforeLaunch: 75, thresholdPct: 55 },
    { key: 'gtm_readiness', label: 'GTM Readiness', daysBeforeLaunch: 55, thresholdPct: 75 },
    { key: 'go_no_go', label: 'Go/No-Go', daysBeforeLaunch: 14, thresholdPct: 95 },
    { key: 'launch', label: 'Launch', daysBeforeLaunch: 0, thresholdPct: 100 },
  ];

  // Determine current milestone — first one whose threshold isn't yet met.
  const completion = readiness.completionPct;
  let currentIdx = baseDates.findIndex((m) => completion < m.thresholdPct);
  if (currentIdx === -1) currentIdx = baseDates.length - 1;

  return baseDates.map((m, i) => {
    let date: string | null = null;
    if (readiness.launchDate) {
      const launchTime = new Date(readiness.launchDate).getTime();
      const milestoneTime = launchTime - m.daysBeforeLaunch * 24 * 60 * 60 * 1000;
      date = new Date(milestoneTime).toISOString();
    }
    const state: MilestoneState = i < currentIdx ? 'complete' : i === currentIdx ? 'current' : 'upcoming';
    return { key: m.key, label: m.label, daysBeforeLaunch: m.daysBeforeLaunch, state, date };
  });
}

export function MilestoneTimelineStrip({ readiness }: MilestoneTimelineStripProps) {
  const milestones = deriveMilestones(readiness);

  return (
    <section className="rounded-ds-16 border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 rounded-ds-8 items-center justify-center bg-[#594CE8]/10">
            <Calendar className="h-3.5 w-3.5 text-[#594CE8]" />
          </span>
          <h3 className="text-sm font-semibold text-foreground">Milestone Timeline (Critical Path)</h3>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="text-xs h-8">Review Critical Path</Button>
          <Button size="sm" className="text-xs h-8 bg-[#594CE8] hover:bg-[#4A3FD0] text-white">
            + Add Milestone
          </Button>
        </div>
      </div>

      <div className="relative overflow-x-auto pb-2">
        <div className="flex items-start gap-1 sm:gap-2 min-w-[760px] lg:min-w-0">
          {milestones.map((m, idx) => {
            const isLast = idx === milestones.length - 1;
            const dotClasses = cn(
              'relative z-10 h-9 w-9 rounded-full flex items-center justify-center border-2 shrink-0 transition-colors',
              m.state === 'complete' && 'bg-[#52c49d] border-[#52c49d] text-white',
              m.state === 'current' && 'bg-[#594CE8] border-[#594CE8] text-white shadow-[0_0_0_4px_rgba(89,76,232,0.18)]',
              m.state === 'upcoming' && 'bg-card border-border text-muted-foreground',
            );
            const isLaunch = m.key === 'launch';
            const dependsOn = idx > 0 ? milestones[idx - 1].label : null;

            return (
              <React.Fragment key={m.key}>
                <div className="flex flex-col items-center gap-2 min-w-[110px] flex-1">
                  <div className={dotClasses}>
                    {m.state === 'complete' ? (
                      <Check className="h-4 w-4" />
                    ) : isLaunch && m.state !== 'upcoming' ? (
                      <VeeRocket className="h-4 w-4" />
                    ) : isLaunch ? (
                      <VeeRocket className="h-4 w-4" />
                    ) : (
                      <span className={cn('h-2 w-2 rounded-full', m.state === 'current' ? 'bg-white' : 'bg-muted-foreground/40')} />
                    )}
                  </div>
                  <div className="text-center px-1">
                    <p
                      className={cn(
                        'text-[12px] font-semibold whitespace-nowrap',
                        m.state === 'upcoming' ? 'text-muted-foreground' : 'text-foreground',
                      )}
                    >
                      {m.label}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{formatDate(m.date)}</p>
                    {dependsOn && idx > 0 && (
                      <p className="text-[9px] text-muted-foreground/80 mt-1.5 leading-tight">
                        Depends on:
                        <br />
                        <span className="font-medium">{dependsOn}</span>
                      </p>
                    )}
                  </div>
                </div>

                {!isLast && (
                  <div className="flex-1 h-px relative -translate-y-[36px] min-w-[24px]">
                    <div className="absolute inset-0 bg-border" />
                    {milestones[idx].state === 'complete' && (
                      <div className="absolute inset-0 bg-[#52c49d]" />
                    )}
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
}
