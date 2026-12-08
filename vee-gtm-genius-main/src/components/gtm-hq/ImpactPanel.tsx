import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Wand2, Clock, Check } from '@/components/icons/ds';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';
import { formatRevenueImpact } from '@/components/gtm-hq/artefactImpactMap';
import type { ScoredAction } from '@/components/gtm-hq/NextBestActions';

// PRD Screen 2 right column. Shows the downstream impact of completing the
// selected Next Best Action — agents unlocked, readiness lift, top agents
// that depend on the artefact, and an estimated time-to-value.

interface ImpactPanelProps {
  action: ScoredAction | null;
  /** Current completeness (0-100) used to project the readiness lift. */
  currentReadiness: number;
}

const TIME_TO_VALUE: Record<ScoredAction['effort'], string> = {
  Low: '~10 min',
  Medium: '~25 min',
  High: '~45 min',
};

const READINESS_LIFT: Record<ScoredAction['effort'], number> = {
  Low: 4,
  Medium: 9,
  High: 14,
};

export function ImpactPanel({ action, currentReadiness }: ImpactPanelProps) {
  if (!action) {
    return (
      <Card className="bg-card/60 backdrop-blur-sm border-border/50">
        <CardContent className="p-4 sm:p-5">
          <SectionHeading index={3} title="Impact When Completed" />
          <div className="rounded-ds-12 border border-dashed border-border/60 bg-background/30 p-5 text-center">
            <Wand2 className="h-7 w-7 text-corp-accent/70 mx-auto mb-2" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Select an action on the left to preview how it lifts strategy readiness, unlocks
              agents and drives revenue impact.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const lift = READINESS_LIFT[action.effort];
  const projected = Math.min(100, currentReadiness + lift);

  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading index={3} title="Impact When Completed" />

        <div className="space-y-3">
          <div className="rounded-ds-12 border border-border/40 bg-background/40 p-3.5">
            <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80 mb-1">
              Selected action
            </p>
            <p className="text-sm font-semibold text-foreground">{action.title}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-ds-12 border border-border/40 bg-background/40 p-3.5">
              <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80">
                Agents unlocked
              </p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1.5">
                +{action.agentsUnlocked}
              </p>
            </div>
            <div className="rounded-ds-12 border border-border/40 bg-background/40 p-3.5">
              <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80">
                Revenue impact
              </p>
              <p className="text-2xl font-extrabold text-corp-accent mt-1.5">
                {formatRevenueImpact(action.revenueImpact)}
              </p>
            </div>
          </div>

          <div className="rounded-ds-12 border border-border/40 bg-background/40 p-3.5">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80">
                Strategy readiness lift
              </p>
              <span className="text-[11px] font-bold text-emerald-700">+{lift}%</span>
            </div>
            <div className="relative h-2 rounded-full bg-corp-violet-light/50 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-corp-accent/30"
                style={{ width: `${currentReadiness}%` }}
              />
              <div
                className="absolute inset-y-0 bg-corp-accent transition-[width] duration-500"
                style={{
                  left: `${currentReadiness}%`,
                  width: `${projected - currentReadiness}%`,
                }}
              />
            </div>
            <div className="flex justify-between mt-1 text-[10px] text-muted-foreground">
              <span>Now {currentReadiness}%</span>
              <span className="font-semibold text-foreground">
                After {projected}%
              </span>
            </div>
          </div>

          <div className="rounded-ds-12 border border-border/40 bg-background/40 p-3.5">
            <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80 mb-2">
              Top agents this unlocks
            </p>
            <div className="flex flex-wrap gap-1.5">
              {action.topAgents.map((name) => (
                <Badge
                  key={name}
                  variant="outline"
                  className="text-[11px] border-border/60 bg-background/60 font-medium"
                >
                  <Check className="h-3 w-3 text-emerald-600 mr-1" />
                  {name}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            Time-to-value:{' '}
            <span className="font-semibold text-foreground/90">
              {TIME_TO_VALUE[action.effort]}
            </span>
          </div>

          <Button asChild className="w-full bg-primary hover:bg-primary/90 text-[#F8F8FF]">
            <Link to={action.href}>
              Take action
              <ArrowRight className="h-4 w-4 ml-1.5" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
