import { Link } from 'react-router-dom';
import { Rocket } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  Target,
  Users,
  Wand2,
  MessageSquare,
  Award,
  Lightbulb,
} from '@/components/icons/ds';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';
import { ARTEFACT_IMPACT, computeAgentSplit, type Impact } from '@/components/gtm-hq/artefactImpactMap';
import { STATUS_LABEL, STATUS_COLOR } from '@/hooks/useGTMStrategyHealth';
import type { ArtefactHealth, ArtefactKey } from '@/hooks/useGTMStrategyHealth';

// Readiness Map — PRD Screen 2 left column.
// Tabular view of every artefact with status, strategic impact and the
// agents it currently unlocks vs. blocks. Each row is clickable to drill
// into the artefact, and the table acts as the "what to fix and where" anchor.

const ARTEFACT_ICON: Record<ArtefactKey, React.ComponentType<{ className?: string }>> = {
  icp: Target,
  personas: Users,
  positioning: Wand2,
  value_proposition: Lightbulb,
  messaging: MessageSquare,
  battlecards: Award,
  launch_plans: Rocket,
};

const IMPACT_BADGE: Record<Impact, string> = {
  High: 'bg-rose-100 text-rose-700 border-rose-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low: 'bg-sky-100 text-sky-700 border-sky-200',
};

interface ReadinessMapProps {
  artefacts: ArtefactHealth[];
  /** Optional handler invoked when a row is selected. Surfaces the impact panel. */
  onSelectArtefact?: (key: ArtefactKey) => void;
  selectedKey?: ArtefactKey | null;
}

export function ReadinessMap({ artefacts, onSelectArtefact, selectedKey }: ReadinessMapProps) {
  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading
          index={1}
          title="Readiness Map"
          trailing={
            <span className="text-[11px] text-muted-foreground">
              {artefacts.length} artefacts
            </span>
          }
        />

        <div className="hidden md:grid grid-cols-[1.6fr_0.9fr_0.7fr_0.8fr_0.8fr_28px] gap-3 px-2 pb-2 border-b border-border/40">
          <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground/80">
            Artefact
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground/80">
            Status
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground/80">
            Impact
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground/80 text-right">
            Unlocked
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground/80 text-right">
            Blocked
          </span>
          <span />
        </div>

        <div className="divide-y divide-border/30">
          {artefacts.map((a) => {
            const Icon = ARTEFACT_ICON[a.key];
            const impact = ARTEFACT_IMPACT[a.key];
            const { unlocked, blocked } = computeAgentSplit(a.key, a.status);
            const selected = selectedKey === a.key;
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => onSelectArtefact?.(a.key)}
                className={cn(
                  'group w-full grid grid-cols-[1fr_28px] md:grid-cols-[1.6fr_0.9fr_0.7fr_0.8fr_0.8fr_28px] gap-3 items-center px-2 py-3 text-left transition-colors rounded-ds-8',
                  selected ? 'bg-corp-violet-light/40' : 'hover:bg-background/60',
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-ds-8 bg-corp-violet-light text-corp-accent">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{a.label}</p>
                    <p className="text-[11px] text-muted-foreground truncate md:hidden">
                      {STATUS_LABEL[a.status]} · {impact.impact} impact
                    </p>
                  </div>
                </div>

                <div className="hidden md:flex">
                  <Badge
                    variant="outline"
                    className={cn('text-[10px] border', STATUS_COLOR[a.status])}
                  >
                    {STATUS_LABEL[a.status]}
                  </Badge>
                </div>

                <div className="hidden md:flex">
                  <Badge
                    variant="outline"
                    className={cn('text-[10px] border font-semibold uppercase', IMPACT_BADGE[impact.impact])}
                  >
                    {impact.impact}
                  </Badge>
                </div>

                <span className="hidden md:block text-sm font-bold text-emerald-700 text-right tabular-nums">
                  {unlocked}
                </span>
                <span className="hidden md:block text-sm font-bold text-rose-700 text-right tabular-nums">
                  {blocked}
                </span>

                <Link
                  to={a.href}
                  onClick={(e) => e.stopPropagation()}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground transition-colors"
                  aria-label={`Open ${a.label}`}
                >
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
