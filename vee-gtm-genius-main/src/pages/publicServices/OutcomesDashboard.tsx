import { useParams } from 'react-router-dom';
import { TrendingUp, Sparkles } from 'lucide-react';
import { TrendingDown } from '@/components/icons/ds';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { SignalMetric } from '@/components/autonomy/SignalMetric';
import { TrendSpark } from '@/components/autonomy/TrendSpark';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { proceduresForService, outcomeForProcedure, type OutcomeSeries } from '@/data/autonomy';

/**
 * Outcomes Dashboard (PRD-11) — 12-week trends per procedure with improvement
 * proposals surfaced from the deterministic dataset.
 */
export default function OutcomesDashboard() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  if (!area) return null;
  const series = proceduresForService(areaId ?? '')
    .map((p) => outcomeForProcedure(p.id))
    .filter((o): o is OutcomeSeries => Boolean(o));

  return (
    <div>
      <PageHeader
        title={`${area.name} · Outcomes`}
        description="12-week rolling outcomes per live procedure — autonomous resolution, SLA, cost — with improvement proposals."
      />

      <div className="space-y-6">
        {series.map((s) => {
          const latest = s.points[s.points.length - 1];
          const first = s.points[0];
          const deltaAuto = latest.autonomousPct - first.autonomousPct;
          const deltaCost = latest.costPerResolvedGbp - first.costPerResolvedGbp;
          const deltaSla = latest.slaBreachPct - first.slaBreachPct;
          const resolvedTotal = s.points.reduce((a, p) => a + p.resolvedCount, 0);

          return (
            <section key={s.procedureId} className="rounded-ds-12 border border-mt-border bg-mt-surface p-5">
              <header className="flex items-baseline justify-between mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-mt-ink">{s.procedureName}</h2>
                  <p className="text-xs text-mt-ink-muted">12-week window · {resolvedTotal} resolved</p>
                </div>
              </header>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
                <SignalMetric label="Resolved (wk)" value={latest.resolvedCount} tone="info" />
                <SignalMetric label="Autonomous"    value={`${latest.autonomousPct}%`} tone="success"
                              hint={`${deltaAuto >= 0 ? '+' : ''}${deltaAuto}pp / 12w`} />
                <SignalMetric label="SLA breach"    value={`${latest.slaBreachPct}%`}
                              tone={latest.slaBreachPct <= 5 ? 'success' : 'warning'}
                              hint={`${deltaSla >= 0 ? '+' : ''}${deltaSla}pp / 12w`} />
                <SignalMetric label="Cost / resolved" value={`£${latest.costPerResolvedGbp.toFixed(2)}`}
                              tone="success" hint={`£${deltaCost.toFixed(2)} / 12w`} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <TrendCard title="Autonomous %" points={s.points.map((p) => p.autonomousPct)} direction="up" delta={`${deltaAuto >= 0 ? '+' : ''}${deltaAuto}pp`} tone="accent" />
                <TrendCard title="SLA breach %" points={s.points.map((p) => p.slaBreachPct)} direction="down" delta={`${deltaSla >= 0 ? '+' : ''}${deltaSla}pp`} tone="warn" />
                <TrendCard title="Cost / resolved" points={s.points.map((p) => p.costPerResolvedGbp)} direction="down" delta={`£${deltaCost.toFixed(2)}`} tone="accent" />
              </div>

              <section className="mt-5 rounded-ds-10 border border-mt-accent/25 bg-mt-accent/5 p-4">
                <div className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-mt-accent-strong mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-mt-ink">Improvement proposals</p>
                    <ul className="mt-2 space-y-1 text-sm text-mt-ink">
                      <li>• Move the vulnerability prompt earlier in capture — saves ~40s per case.</li>
                      <li>• Auto-classify photos with a vision check — cuts human triage by ~18%.</li>
                      <li>• Add NEC retry with jitter — expected -30% connector escalations.</li>
                    </ul>
                  </div>
                </div>
              </section>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function TrendCard({
  title, points, direction, delta, tone,
}: {
  title: string; points: number[]; direction: 'up' | 'down'; delta: string; tone: 'accent' | 'warn';
}) {
  const good = direction === 'up' ? points[points.length - 1] > points[0] : points[points.length - 1] < points[0];
  const Icon = direction === 'up' ? TrendingUp : TrendingDown;
  return (
    <div className="rounded-ds-10 border border-mt-border p-3">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium text-mt-ink-muted">{title}</span>
        <span className={`inline-flex items-center gap-1 text-xs ${good ? 'text-mt-accent-strong' : 'text-mt-warn'}`}>
          <Icon className="h-3.5 w-3.5" /> {delta}
        </span>
      </div>
      <TrendSpark points={points} tone={tone} />
    </div>
  );
}
