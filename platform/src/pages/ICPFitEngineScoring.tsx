import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Edit, History, RefreshCw, Check, X } from '@/components/icons/ds';
import SEO from '@/components/SEO';
import { FitEngineShell } from '@/components/icp-fit-engine/FitEngineShell';
import { FitScoreRing } from '@/components/icp-fit-engine/FitScoreRing';
import { ConfidenceBadge } from '@/components/icp-fit-engine/ConfidenceBadge';
import { useICPFitEngine } from '@/hooks/useICPFitEngine';
import { cn } from '@/lib/utils';

export default function ICPFitEngineScoring() {
  const { engine } = useICPFitEngine();
  const model = engine.scoringModel;

  return (
    <>
      <SEO title="ICP Scoring Model" description="How accounts are scored against your ICP." />
      <FitEngineShell
        title="ICP Scoring Model"
        description="How accounts are scored against your ICP — weighted dimensions, positive signals, evidence."
        actions={
          <>
            <Button variant="outline">
              <Edit className="h-3.5 w-3.5 mr-1.5" />
              Edit model
            </Button>
            <Button variant="outline">
              <History className="h-3.5 w-3.5 mr-1.5" />
              Change history
            </Button>
            <Button>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Recalculate
            </Button>
          </>
        }
      >
        <Card className="bg-card/60 backdrop-blur-sm border-border/50">
          <CardContent className="p-5">
            <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-6 items-center">
              <div className="flex flex-col items-center gap-2">
                <FitScoreRing score={model.overallScore} size={132} label="of 100" />
                <span className="text-sm font-bold text-emerald-600">Strong Fit</span>
              </div>
              <div className="space-y-3 min-w-0">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Metric label="Model version" value={model.version} />
                  <Metric label="Model status" value="Active" tone="success" />
                  <Metric label="Last recalculated" value="2m ago" />
                  <Metric label="Accounts scored" value="24.6K" />
                </div>
                <p className="text-sm text-corp-violet-dark3">
                  Accounts scoring 70+ have a <strong className="text-foreground">2.4× higher win-rate</strong>{' '}
                  than non-ICP accounts.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/60 backdrop-blur-sm border-border/50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-foreground">Weighted scoring dimensions</h3>
              <span className="text-[11px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3">
                {model.dimensions.length} dimensions
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 border-b border-border/40">
                    <th className="pb-2 pr-3">Dimension</th>
                    <th className="pb-2 pr-3 text-right">Weight</th>
                    <th className="pb-2 pr-3">Score</th>
                    <th className="pb-2 pr-3">Confidence</th>
                    <th className="pb-2">Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {model.dimensions.map((d) => (
                    <tr key={d.name} className="align-middle">
                      <td className="py-3 pr-3 font-semibold text-foreground">{d.name}</td>
                      <td className="py-3 pr-3 text-right tabular-nums">
                        {Math.round(d.weight * 100)}%
                      </td>
                      <td className="py-3 pr-3">
                        <ScoreBar score={d.currentScore} max={d.maxScore} />
                      </td>
                      <td className="py-3 pr-3">
                        <ConfidenceBadge value={d.confidence} />
                      </td>
                      <td className="py-3 text-xs text-corp-violet-dark3 max-w-[280px]">
                        {d.evidenceSummary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="bg-card/60 backdrop-blur-sm border-border/50">
            <CardContent className="p-5">
              <h3 className="text-base font-bold text-foreground mb-3">Top positive signals</h3>
              <ul className="space-y-2">
                {model.topPositiveSignals.map((s) => (
                  <li key={s} className="flex items-start gap-2.5 text-sm">
                    <Check
                      className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5"
                      strokeWidth={3}
                    />
                    <span className="text-foreground">{s}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="bg-card/60 backdrop-blur-sm border-border/50">
            <CardContent className="p-5">
              <h3 className="text-base font-bold text-foreground mb-3">Top negative signals</h3>
              <ul className="space-y-2">
                {model.topNegativeSignals.map((s) => (
                  <li key={s} className="flex items-start gap-2.5 text-sm">
                    <X
                      className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5"
                      strokeWidth={3}
                    />
                    <span className="text-foreground">{s}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </FitEngineShell>
    </>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'success';
}) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 mb-1">
        {label}
      </p>
      <p
        className={cn(
          'text-sm font-bold tabular-nums',
          tone === 'success' ? 'text-emerald-600' : 'text-foreground',
        )}
      >
        {value}
      </p>
    </div>
  );
}

function ScoreBar({ score, max }: { score: number; max: number }) {
  const pct = (score / max) * 100;
  return (
    <div className="flex items-center gap-2 min-w-[140px]">
      <div className="relative flex-1 h-2 rounded-full bg-corp-violet-light/40 overflow-hidden">
        <div
          className={cn(
            'absolute inset-y-0 left-0 rounded-full',
            pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-corp-accent' : 'bg-amber-500',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs font-bold tabular-nums text-foreground shrink-0">
        {score.toFixed(1)}/{max}
      </span>
    </div>
  );
}
