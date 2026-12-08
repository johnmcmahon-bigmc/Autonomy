import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ArrowRight, Wand2, AlertTriangle } from '@/components/icons/ds';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';
import {
  ARTEFACT_IMPACT,
  computeAgentSplit,
  formatRevenueImpact,
  type Impact,
} from '@/components/gtm-hq/artefactImpactMap';
import type { ArtefactHealth, ArtefactKey } from '@/hooks/useGTMStrategyHealth';

// PRD Screen 2 middle column. Next Best Actions ranks pending work by a
// weighted score — agents unlocked, revenue impact, dependency importance,
// effort, data availability, risk severity — and surfaces the top items as
// selectable cards. Selecting an action lights up the Impact panel on the
// right with the downstream unlocks.

export interface ScoredAction {
  id: ArtefactKey;
  title: string;
  reason: string;
  href: string;
  /** Computed priority score 0–100; used for sort order only. */
  score: number;
  impact: Impact;
  effort: 'Low' | 'Medium' | 'High';
  agentsUnlocked: number;
  agentsBlocked: number;
  revenueImpact: number;
  topAgents: string[];
  artefactLabel: string;
  status: ArtefactHealth['status'];
}

const IMPACT_BADGE: Record<Impact, string> = {
  High: 'bg-rose-100 text-rose-700 border-rose-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low: 'bg-sky-100 text-sky-700 border-sky-200',
};

interface NextBestActionsProps {
  actions: ScoredAction[];
  selectedId: ArtefactKey | null;
  onSelect: (id: ArtefactKey) => void;
}

export function NextBestActions({ actions, selectedId, onSelect }: NextBestActionsProps) {
  if (actions.length === 0) {
    return (
      <Card className="bg-card/60 backdrop-blur-sm border-border/50">
        <CardContent className="p-4 sm:p-5">
          <SectionHeading index={2} title="Next Best Actions" />
          <p className="text-xs text-muted-foreground">
            Nothing on fire. Your GTM strategy is in good shape.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading
          index={2}
          title="Next Best Actions"
          trailing={
            <Badge
              variant="outline"
              className="text-[10px] border-border/60 bg-background/60 font-semibold"
            >
              {actions.length}
            </Badge>
          }
        />

        <div className="space-y-2.5">
          {actions.map((action, idx) => {
            const selected = selectedId === action.id;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => onSelect(action.id)}
                className={cn(
                  'group w-full rounded-ds-12 border bg-background/40 p-3.5 text-left transition-all',
                  selected
                    ? 'border-primary/60 bg-corp-violet-light/40 ring-1 ring-primary/40'
                    : 'border-border/40 hover:border-border/80',
                )}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold',
                      selected
                        ? 'bg-primary text-[#F8F8FF]'
                        : 'bg-corp-violet-light text-corp-accent',
                    )}
                  >
                    {idx + 1}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <p className="font-semibold text-sm text-foreground">{action.title}</p>
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-[10px] border font-semibold uppercase',
                          IMPACT_BADGE[action.impact],
                        )}
                      >
                        {action.impact}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                      {action.reason}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground/90 flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <Wand2 className="h-3 w-3 text-corp-accent" />
                        Unlocks{' '}
                        <span className="font-bold text-emerald-700">
                          {action.agentsUnlocked}
                        </span>{' '}
                        agents
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Effort <span className="font-semibold text-foreground/80">{action.effort}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        Impact{' '}
                        <span className="font-bold text-foreground/90">
                          {formatRevenueImpact(action.revenueImpact)}
                        </span>
                      </span>
                    </div>
                  </div>

                  <ArrowRight
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors',
                      selected ? 'text-primary' : 'text-muted-foreground/60',
                    )}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

const STATUS_REASON: Record<ArtefactHealth['status'], (label: string, completeness: number) => string> = {
  missing: (label) =>
    `${label} is empty. Setting it up gives Vee the foundation it needs to recommend personas, accounts and copy.`,
  stale: (label) =>
    `${label} hasn't been updated in over 30 days. Refreshing it lifts confidence across every downstream agent.`,
  needs_review: (label, c) =>
    `${label} is ${c}% complete — finishing the remaining fields will materially improve agent output quality.`,
  healthy: (label) => `${label} is healthy. Keep an eye on it and refresh quarterly.`,
};

const STATUS_EFFORT: Record<ArtefactHealth['status'], ScoredAction['effort']> = {
  missing: 'High',
  stale: 'Medium',
  needs_review: 'Low',
  healthy: 'Low',
};

const STATUS_VERB: Record<ArtefactHealth['status'], string> = {
  missing: 'Define',
  stale: 'Refresh',
  needs_review: 'Complete',
  healthy: 'Review',
};

/**
 * Rank artefacts by the Next Best Action weighted score (PRD §10):
 *   25% agents unlocked · 25% revenue impact · 20% dependency importance ·
 *   10% effort · 10% data availability · 10% risk severity
 *
 * Higher = more urgent. Healthy artefacts are deprioritised.
 */
export function deriveScoredActions(artefacts: ArtefactHealth[]): ScoredAction[] {
  const actions: ScoredAction[] = [];

  for (const a of artefacts) {
    if (a.status === 'healthy') continue;

    const impact = ARTEFACT_IMPACT[a.key];
    const split = computeAgentSplit(a.key, a.status);

    // Agents unlocked weight (25%)
    const unlockedScore = (split.blocked / impact.totalAgents) * 25;
    // Revenue impact weight (25%) — scale by 2M cap
    const revenueScore = Math.min(impact.revenueImpact / 2_000_000, 1) * 25;
    // Dependency importance (20%) — High=20, Medium=12, Low=6
    const dependencyScore = impact.impact === 'High' ? 20 : impact.impact === 'Medium' ? 12 : 6;
    // Risk severity (10%) — missing=10, stale=8, needs_review=4
    const riskScore =
      a.status === 'missing' ? 10 : a.status === 'stale' ? 8 : a.status === 'needs_review' ? 4 : 0;
    // Effort (10%) — Low effort = full points
    const effortScore =
      STATUS_EFFORT[a.status] === 'Low' ? 10 : STATUS_EFFORT[a.status] === 'Medium' ? 6 : 3;
    // Data availability (10%) — same as 1 - completeness gap
    const dataScore = Math.min(a.completeness / 100, 1) * 10;

    const score = Math.round(unlockedScore + revenueScore + dependencyScore + riskScore + effortScore + dataScore);

    actions.push({
      id: a.key,
      title: `${STATUS_VERB[a.status]} ${a.label}`,
      reason: STATUS_REASON[a.status](a.label, a.completeness),
      href: a.href,
      score,
      impact: impact.impact,
      effort: STATUS_EFFORT[a.status],
      agentsUnlocked: split.blocked, // blocked agents become unlocked when fixed
      agentsBlocked: split.blocked,
      revenueImpact: impact.revenueImpact,
      topAgents: impact.topAgents,
      artefactLabel: a.label,
      status: a.status,
    });
  }

  return actions.sort((a, b) => b.score - a.score).slice(0, 6);
}

interface ReadinessActionStripProps {
  actions: ScoredAction[];
}

/** Compact stat strip — shows the impact preview for the top action. */
export function ReadinessActionStrip({ actions }: ReadinessActionStripProps) {
  if (actions.length === 0) return null;
  const top = actions[0];
  return (
    <div className="flex items-center gap-3 rounded-ds-12 border border-amber-200/70 bg-amber-50/60 px-3.5 py-2.5">
      <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
      <p className="text-xs text-amber-900 flex-1 min-w-0">
        <span className="font-semibold">Top priority:</span> {top.title} — unlocks{' '}
        <span className="font-bold">{top.agentsUnlocked} agents</span> and ~
        <span className="font-bold">{formatRevenueImpact(top.revenueImpact)}</span> revenue impact.
      </p>
    </div>
  );
}
