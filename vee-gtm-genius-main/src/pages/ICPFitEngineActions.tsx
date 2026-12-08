import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Check, ArrowRight, Lightbulb } from '@/components/icons/ds';
import SEO from '@/components/SEO';
import { FitEngineShell } from '@/components/icp-fit-engine/FitEngineShell';
import { ConfidenceBadge } from '@/components/icp-fit-engine/ConfidenceBadge';
import { useICPFitEngine } from '@/hooks/useICPFitEngine';
import type { NextAction } from '@/types/icpFitEngine';
import { cn } from '@/lib/utils';

const IMPACT_TONE: Record<NextAction['impact'], string> = {
  high: 'bg-rose-500 text-[#F8F8FF]',
  medium: 'bg-amber-500 text-[#F8F8FF]',
  low: 'bg-corp-violet-light/60 text-corp-accent',
};

export default function ICPFitEngineActions() {
  const { engine: icp } = useICPFitEngine();
  const actions = icp.nextActions;
  const recommendedNow = actions.filter((a) => a.recommendedNow).length;
  const totalGain = actions.reduce((sum, a) => sum + a.confidenceGain, 0);

  return (
    <>
      <SEO title="Recommended Next Actions" description="Prioritise improvements that lift ICP accuracy." />
      <FitEngineShell
        title="Recommended Next Actions"
        description="AI-prioritised actions to improve your ICP."
        actions={
          <Button variant="outline">Sort by impact</Button>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
          <div className="space-y-3">
            <Card className="bg-corp-violet-white2 border-corp-violet-light/60">
              <CardContent className="p-4 flex items-center gap-3">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-corp-accent/10">
                  <Lightbulb className="w-5 h-5 text-corp-accent" />
                </span>
                <div className="flex-1">
                  <p className="text-sm font-bold text-foreground">Minor update recommended</p>
                  <p className="text-xs text-corp-violet-dark3">
                    {recommendedNow} actions could lift confidence by +{totalGain} percentage points.
                  </p>
                </div>
                <Button size="sm">Run all</Button>
              </CardContent>
            </Card>

            <Card className="bg-card/60 backdrop-blur-sm border-border/50">
              <CardContent className="p-0">
                <ul className="divide-y divide-border/40">
                  {actions.map((action) => (
                    <li
                      key={action.id}
                      className="p-4 flex items-start gap-3 hover:bg-corp-violet-white2/40 transition-colors"
                    >
                      <span className="mt-1.5 inline-flex items-center justify-center w-6 h-6 rounded-full bg-corp-accent/10 shrink-0">
                        <span className="text-[11px] font-bold text-corp-accent">
                          {actions.indexOf(action) + 1}
                        </span>
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <h4 className="text-sm font-bold text-foreground">{action.title}</h4>
                          <span
                            className={cn(
                              'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest',
                              IMPACT_TONE[action.impact],
                            )}
                          >
                            {action.impact}
                          </span>
                          {action.recommendedNow && (
                            <Badge className="bg-emerald-500 text-[#F8F8FF] uppercase tracking-widest text-[10px] font-bold">
                              <Check className="h-3 w-3 mr-1" strokeWidth={3} />
                              Now
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-corp-violet-dark3 mb-2">{action.description}</p>
                        <p className="text-[11px] font-bold text-emerald-600">
                          +{action.confidenceGain}% confidence
                        </p>
                      </div>
                      <Button size="sm" variant="outline" className="shrink-0">
                        {action.cta}
                        <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-card/60 backdrop-blur-sm border-border/50 sticky top-4">
            <CardContent className="p-4 space-y-3">
              <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3">
                ICP Health
              </p>

              <div>
                <div className="flex items-baseline justify-between mb-1">
                  <span className="text-[11px] uppercase tracking-[0.1em] font-semibold text-corp-violet-dark3">
                    Current confidence
                  </span>
                  <ConfidenceBadge value={icp.confidenceScore} />
                </div>
              </div>

              <div className="pt-3 border-t border-border/40 space-y-2">
                <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3">
                  Missing high-impact fields
                </p>
                <ul className="space-y-1.5 text-xs text-foreground">
                  <li>· Buying Committee — economic buyer evidence</li>
                  <li>· Triggers — internal hiring events</li>
                  <li>· Disqualification — late-stage budget red flags</li>
                </ul>
              </div>

              <div className="pt-3 border-t border-border/40 bg-corp-violet-white2 -mx-4 -mb-4 p-4 rounded-b-[12px]">
                <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 mb-1">
                  Projected confidence
                </p>
                <p className="text-3xl font-extrabold text-corp-accent tabular-nums">
                  {Math.min(100, Math.round(icp.confidenceScore * 100) + totalGain)}%
                </p>
                <p className="text-[11px] text-corp-violet-dark3">
                  If all recommended actions complete
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </FitEngineShell>
    </>
  );
}
