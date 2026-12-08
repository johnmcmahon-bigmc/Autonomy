import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, AlertTriangle } from '@/components/icons/ds';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';
import type { ArtefactHealth } from '@/hooks/useGTMStrategyHealth';

export interface Recommendation {
  id: string;
  title: string;
  reason: string;
  href: string;
  actionLabel: string;
  severity: 'high' | 'medium' | 'low';
}

interface RecommendedActionsProps {
  recommendations: Recommendation[];
}

const SEVERITY_BADGE: Record<Recommendation['severity'], string> = {
  high: 'bg-rose-100 text-rose-700 border-rose-200',
  medium: 'bg-amber-100 text-amber-700 border-amber-200',
  low: 'bg-sky-100 text-sky-700 border-sky-200',
};

export function RecommendedActions({ recommendations }: RecommendedActionsProps) {
  if (recommendations.length === 0) {
    return (
      <Card className="bg-card/60 backdrop-blur-sm border-border/50">
        <CardContent className="p-4 sm:p-5">
          <SectionHeading index={2} title="Recommended Actions" />
          <p className="text-xs text-muted-foreground">Nothing on fire. Your GTM strategy is in good shape.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading
          index={2}
          title="Recommended Actions"
          trailing={
            <Badge variant="outline" className="text-[10px] border-border/60 bg-background/60 font-semibold">
              {recommendations.length}
            </Badge>
          }
        />
        <div className="space-y-2.5">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-ds-12 border border-border/40 bg-background/40 p-3.5"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <Badge variant="outline" className={`text-[10px] border ${SEVERITY_BADGE[rec.severity]} font-semibold uppercase`}>
                    {rec.severity}
                  </Badge>
                  <p className="font-semibold text-sm">{rec.title}</p>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">{rec.reason}</p>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0">
                <Link to={rec.href}>
                  {rec.actionLabel}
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
 * Derive page-level recommendations from the artefact health computed by
 * `useGTMStrategyHealth`. Pure function so the page doesn't need to bundle
 * additional fetching logic.
 */
export function deriveRecommendations(artefacts: ArtefactHealth[]): Recommendation[] {
  const recs: Recommendation[] = [];

  for (const a of artefacts) {
    if (a.status === 'missing') {
      recs.push({
        id: `missing-${a.key}`,
        title: `Set up ${a.label}`,
        reason: `${a.label} is empty — start the artefact so agents have something to work with.`,
        href: a.href,
        actionLabel: 'Get started',
        severity: 'high',
      });
    } else if (a.status === 'stale') {
      recs.push({
        id: `stale-${a.key}`,
        title: `Refresh ${a.label}`,
        reason: `${a.label} hasn't been updated in over 30 days. Refresh from agent signals or recent data.`,
        href: a.href,
        actionLabel: 'Refresh',
        severity: 'medium',
      });
    } else if (a.status === 'needs_review' && a.completeness < 80) {
      recs.push({
        id: `incomplete-${a.key}`,
        title: `Complete ${a.label}`,
        reason: `${a.label} is ${a.completeness}% complete — fill remaining sections for stronger downstream output.`,
        href: a.href,
        actionLabel: 'Complete',
        severity: 'medium',
      });
    }
  }

  return recs;
}
