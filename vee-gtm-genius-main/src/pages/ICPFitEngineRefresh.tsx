import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowRight,
  Check,
  X,
  RefreshCw,
  Plus,
  TrendingDown,
  Lightbulb,
} from '@/components/icons/ds';
import SEO from '@/components/SEO';
import { FitEngineShell } from '@/components/icp-fit-engine/FitEngineShell';
import { ConfidenceBadge } from '@/components/icp-fit-engine/ConfidenceBadge';
import { useICPFitEngine } from '@/hooks/useICPFitEngine';
import type { ChangeType } from '@/types/icpFitEngine';
import { cn } from '@/lib/utils';

const CHANGE_ICON: Record<ChangeType, typeof Plus> = {
  add: Plus,
  remove: X,
  narrow: ArrowRight,
  broaden: ArrowRight,
  reweight: RefreshCw,
  confidence_up: TrendingDown,
  confidence_down: TrendingDown,
};

const CHANGE_LABEL: Record<ChangeType, string> = {
  add: 'Add',
  remove: 'Remove',
  narrow: 'Narrow',
  broaden: 'Broaden',
  reweight: 'Reweight',
  confidence_up: 'Confidence ↑',
  confidence_down: 'Confidence ↓',
};

export default function ICPFitEngineRefresh() {
  const { engine: icp, refresh, refreshing } = useICPFitEngine();
  const delta = icp.pendingDelta;

  if (!delta) {
    return (
      <>
        <SEO title="Delta Refresh" />
        <FitEngineShell title="Delta Refresh" description="No new evidence detected.">
          <Card className="bg-card/60 backdrop-blur-sm border-border/50">
            <CardContent className="p-6 text-center">
              <p className="text-sm text-corp-violet-dark3">
                Your ICP is up to date with the latest evidence.
              </p>
            </CardContent>
          </Card>
        </FitEngineShell>
      </>
    );
  }

  return (
    <>
      <SEO title="Delta Refresh" description="Review proposed changes from new evidence." />
      <FitEngineShell
        title="ICP Change Summary"
        description={delta.summary}
        actions={
          <>
            <Button variant="outline" onClick={() => refresh()} disabled={refreshing}>
              <RefreshCw className={cn('h-3.5 w-3.5 mr-1.5', refreshing && 'animate-spin')} />
              {refreshing ? 'Recomputing…' : 'Recompute scores'}
            </Button>
            <Button variant="outline">
              <X className="h-3.5 w-3.5 mr-1.5" />
              Reject changes
            </Button>
            <Button>
              <Check className="h-3.5 w-3.5 mr-1.5" />
              Activate ICP
            </Button>
          </>
        }
      >
        <Card className="bg-card/60 backdrop-blur-sm border-border/50">
          <CardContent className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <DeltaTile
                label="Confidence"
                before={`${Math.round(delta.confidenceBefore * 100)}%`}
                after={`${Math.round(delta.confidenceAfter * 100)}%`}
                positive
              />
              <DeltaTile
                label="Fit score"
                before={String(delta.fitScoreBefore)}
                after={String(delta.fitScoreAfter)}
                positive
              />
              <DeltaTile
                label="High-fit accounts"
                before={`${(delta.highFitAccountsBefore / 1000).toFixed(1)}K`}
                after={`${(delta.highFitAccountsAfter / 1000).toFixed(1)}K`}
                positive
              />
            </div>
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-border/40">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] bg-corp-accent/10">
                  <Lightbulb className="w-4 h-4 text-corp-accent" />
                </span>
                <div>
                  <p className="text-sm font-bold text-foreground">Recommended action</p>
                  <p className="text-xs text-corp-violet-dark3">
                    {delta.recommendedAction.replace('_', ' ')}
                  </p>
                </div>
              </div>
              <ConfidenceBadge value="medium" label="Minor update" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/60 backdrop-blur-sm border-border/50">
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-foreground">
                Key changes detected ({delta.changes.length})
              </h3>
              <span className="text-[11px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3">
                Detected from new evidence
              </span>
            </div>

            <ul className="space-y-2">
              {delta.changes.map((change) => {
                const Icon = CHANGE_ICON[change.changeType];
                return (
                  <li
                    key={change.id}
                    className="flex items-start gap-3 p-3 rounded-[10px] border border-border/40 bg-card/40"
                  >
                    <span
                      className={cn(
                        'mt-0.5 inline-flex items-center justify-center w-8 h-8 rounded-[8px] shrink-0',
                        change.changeType === 'add'
                          ? 'bg-emerald-100'
                          : change.changeType === 'remove'
                            ? 'bg-rose-100'
                            : 'bg-corp-violet-light/40',
                      )}
                    >
                      <Icon
                        className={cn(
                          'w-4 h-4',
                          change.changeType === 'add'
                            ? 'text-emerald-600'
                            : change.changeType === 'remove'
                              ? 'text-rose-600'
                              : 'text-corp-accent',
                        )}
                      />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-sm font-bold text-foreground">{change.proposedValue}</span>
                        <Badge variant="outline" className="text-[10px] font-semibold border-border/60">
                          {CHANGE_LABEL[change.changeType]}
                        </Badge>
                        {change.requiresApproval && (
                          <Badge className="bg-amber-500 text-[#F8F8FF] uppercase tracking-widest text-[10px] font-bold">
                            Review
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-corp-violet-dark3 mb-1">{change.reason}</p>
                      <p className="text-[11px] text-corp-violet-dark3">
                        Field: <span className="font-semibold text-foreground">{change.fieldPath}</span>
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className="text-[11px] font-bold text-emerald-600 tabular-nums">
                        +{change.confidenceDelta}%
                      </span>
                      <Button size="sm" variant="outline">
                        Review
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </FitEngineShell>
    </>
  );
}

function DeltaTile({
  label,
  before,
  after,
  positive,
}: {
  label: string;
  before: string;
  after: string;
  positive?: boolean;
}) {
  return (
    <div className="bg-corp-violet-white2/40 rounded-[10px] p-4">
      <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 mb-2">
        {label}
      </p>
      <div className="flex items-baseline gap-2">
        <span className="text-sm text-corp-violet-dark3 line-through tabular-nums">{before}</span>
        <ArrowRight className="w-3.5 h-3.5 text-corp-violet-dark3" />
        <span
          className={cn(
            'text-2xl font-extrabold tabular-nums',
            positive ? 'text-emerald-600' : 'text-foreground',
          )}
        >
          {after}
        </span>
      </div>
    </div>
  );
}
