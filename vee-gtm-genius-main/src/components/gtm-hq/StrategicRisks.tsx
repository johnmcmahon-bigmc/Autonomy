import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { ArrowRight, AlertTriangle } from '@/components/icons/ds';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';
import type { ArtefactHealth } from '@/hooks/useGTMStrategyHealth';

export interface StrategicRisk {
  id: string;
  title: string;
  severity: 'High' | 'Medium' | 'Low';
  suggestedAction: string;
  href: string;
}

const SEVERITY_BADGE: Record<StrategicRisk['severity'], string> = {
  High: 'bg-rose-100 text-rose-700 border-rose-200',
  Medium: 'bg-amber-100 text-amber-700 border-amber-200',
  Low: 'bg-sky-100 text-sky-700 border-sky-200',
};

interface StrategicRisksProps {
  risks: StrategicRisk[];
}

export function StrategicRisks({ risks }: StrategicRisksProps) {
  if (risks.length === 0) return null;

  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading
          index={3}
          title="Strategic Risks & Gaps"
          trailing={
            <Badge variant="outline" className="text-[10px] border-border/60 bg-background/60 font-semibold">
              {risks.length}
            </Badge>
          }
        />
        <div className="space-y-2.5">
          {risks.map((risk) => (
            <div
              key={risk.id}
              className="flex items-center gap-3 rounded-ds-12 border border-border/40 bg-background/40 p-3.5"
            >
              <AlertTriangle className="w-4 h-4 text-[#C91E1C] shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{risk.title}</p>
                <p className="text-xs text-muted-foreground line-clamp-2">{risk.suggestedAction}</p>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0">
                <Link to={risk.href}>
                  Address
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Derive risks from artefact health. Risks are framed in business language
 * (not "30 days stale" but "Battlecards are out of date"), and ordered by
 * severity. Same artefact never produces both a recommendation and a risk —
 * `RecommendedActions` covers the "what to do next" framing; risks are the
 * "what's broken" framing for the strategy review surface.
 */
export function deriveRisks(artefacts: ArtefactHealth[]): StrategicRisk[] {
  const risks: StrategicRisk[] = [];

  for (const a of artefacts) {
    if (a.status === 'missing') {
      risks.push({
        id: `missing-${a.key}`,
        title: `${a.label} is not set up`,
        severity: 'High',
        suggestedAction: `Agents that depend on ${a.label} cannot run effectively until this artefact exists.`,
        href: a.href,
      });
    } else if (a.completeness < 50) {
      risks.push({
        id: `incomplete-${a.key}`,
        title: `${a.label} is under-defined`,
        severity: 'High',
        suggestedAction: `Only ${a.completeness}% of ${a.label} is filled in. Critical fields are missing.`,
        href: a.href,
      });
    } else if (a.status === 'stale') {
      risks.push({
        id: `stale-${a.key}`,
        title: `${a.label} is going stale`,
        severity: 'Medium',
        suggestedAction: `${a.label} hasn't been updated in over 30 days. Refresh before relying on it for downstream work.`,
        href: a.href,
      });
    }
  }

  return risks;
}
