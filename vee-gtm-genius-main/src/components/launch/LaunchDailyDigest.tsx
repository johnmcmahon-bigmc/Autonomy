import * as React from 'react';
import { X, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';

// Phase 6 — daily GTM digest card. Appears at the top of the Summary tab and
// synthesises the most important signals from the readiness hook into 3-4
// plain-English bullets. No edge-function call needed — everything is derived
// client-side so it renders instantly and never blocks the page load.
//
// The card can be collapsed or dismissed for the session (state held locally
// so it reappears on next visit — a real "mark as read" table can be added
// later without touching this component's interface).

interface LaunchDailyDigestProps {
  launchName: string;
  readiness: LaunchReadiness;
}

function formatDate(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

interface Bullet {
  tone: 'positive' | 'warning' | 'neutral';
  text: string;
}

function deriveBullets(name: string, r: LaunchReadiness): Bullet[] {
  const bullets: Bullet[] = [];

  // Days to launch
  if (r.daysToLaunch !== null) {
    if (r.daysToLaunch <= 0) {
      bullets.push({ tone: 'neutral', text: `${name} has launched. Shift focus to post-launch adoption and pipeline attribution.` });
    } else if (r.daysToLaunch <= 7) {
      bullets.push({ tone: r.overdueTasks > 0 ? 'warning' : 'positive', text: `${r.daysToLaunch} day${r.daysToLaunch !== 1 ? 's' : ''} to launch — final sprint. ${r.overdueTasks > 0 ? `${r.overdueTasks} task${r.overdueTasks !== 1 ? 's' : ''} still overdue.` : 'No overdue tasks — on track.'}` });
    } else if (r.daysToLaunch <= 30) {
      bullets.push({ tone: 'neutral', text: `${r.daysToLaunch} days until launch. ${r.openTasks} open task${r.openTasks !== 1 ? 's' : ''} remaining across all workstreams.` });
    } else {
      bullets.push({ tone: 'neutral', text: `Launch is ${r.daysToLaunch} days out. Now is the time to lock messaging and complete enablement assets.` });
    }
  }

  // Readiness score
  if (r.score >= 80) {
    bullets.push({ tone: 'positive', text: `Readiness score is ${r.score}/100 — well above the go/no-go threshold. Consider scheduling the executive sign-off review.` });
  } else if (r.score >= 60) {
    bullets.push({ tone: 'neutral', text: `Readiness score is ${r.score}/100. Close out plan milestones and reduce open risks to push above 80 before launch day.` });
  } else {
    bullets.push({ tone: 'warning', text: `Readiness score is ${r.score}/100 — below recommended threshold. Prioritise top risks and overdue deliverables today.` });
  }

  // High risks
  if (r.highRisks >= 3) {
    bullets.push({ tone: 'warning', text: `${r.highRisks} high-severity risks are unresolved. Assign owners and document contingency plans to avoid launch delays.` });
  } else if (r.highRisks === 1 || r.highRisks === 2) {
    bullets.push({ tone: 'warning', text: `${r.highRisks} high-severity risk${r.highRisks > 1 ? 's' : ''} need attention. Review in the Plan tab and update mitigation status.` });
  } else if (r.totalRisks === 0) {
    bullets.push({ tone: 'positive', text: 'No risks logged yet. Use the Risks section to surface potential blockers early — the earlier, the easier to mitigate.' });
  }

  // Completion
  if (r.completionPct >= 90) {
    bullets.push({ tone: 'positive', text: `${r.completionPct}% of launch tasks complete. Final review and stakeholder alignment should be the priority today.` });
  } else if (r.completionPct < 40 && (r.daysToLaunch ?? 999) <= 30) {
    bullets.push({ tone: 'warning', text: `Only ${r.completionPct}% of tasks complete with launch approaching. Focus the team on the critical path in the Plan tab.` });
  }

  return bullets.slice(0, 4);
}

const TONE_STYLES: Record<Bullet['tone'], { dot: string; text: string }> = {
  positive: { dot: 'bg-[#52c49d]', text: 'text-[#1f7a55]' },
  warning: { dot: 'bg-amber-400', text: 'text-amber-700' },
  neutral: { dot: 'bg-[#594CE8]', text: 'text-foreground' },
};

export function LaunchDailyDigest({ launchName, readiness }: LaunchDailyDigestProps) {
  const [dismissed, setDismissed] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);

  if (dismissed) return null;

  const bullets = deriveBullets(launchName, readiness);

  return (
    <div className="rounded-ds-16 border border-[#594CE8]/20 bg-gradient-to-br from-[#F5F3FF] to-white dark:from-[#1e1b4b]/30 dark:to-background overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#594CE8]/10">
        <div className="flex items-center gap-2.5">
          <div>
            <p className="text-[12px] font-semibold text-foreground leading-none">GTM Daily Briefing</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{formatDate()}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label={collapsed ? 'Expand briefing' : 'Collapse briefing'}
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="h-6 w-6 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Dismiss briefing"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bullets */}
      {!collapsed && (
        <div className="px-5 py-4">
          <ul className="space-y-3">
            {bullets.map((b, i) => (
              <li key={i} className="flex gap-3 text-[13px]">
                <span className={cn('h-1.5 w-1.5 rounded-full shrink-0 mt-1.5', TONE_STYLES[b.tone].dot)} />
                <span className={cn('leading-snug', TONE_STYLES[b.tone].text)}>{b.text}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-center justify-between">
            <p className="text-[10px] text-muted-foreground">
              Synthesised from live launch signals · refreshes each session
            </p>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-[11px] border-[#594CE8]/30 text-[#594CE8] hover:bg-[#594CE8]/5"
              onClick={() => setDismissed(true)}
            >
              Mark as read
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
