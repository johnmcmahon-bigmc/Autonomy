import { useMemo, useState } from 'react';
import { Activity, CheckCircle2, Clock3, GitBranch, Loader2, MessageSquareMore, Sparkles } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useResidentJourneyPerformance, type ResidentJourneyPerformancePoint } from '@/hooks/useResidentJourneyPerformance';

interface MetricDefinition {
  key: 'completionRate' | 'medianCompletionSeconds' | 'clarificationRate' | 'procedureStartSuccess';
  label: string;
  description: string;
  icon: typeof Activity;
  format: (value: number) => string;
  seriesValue: (point: ResidentJourneyPerformancePoint) => number | null;
}

const METRICS: MetricDefinition[] = [
  {
    key: 'completionRate',
    label: 'Completion rate',
    description: 'Journeys that reached the governed completion boundary.',
    icon: CheckCircle2,
    format: (value) => `${value.toFixed(value % 1 === 0 ? 0 : 1)}%`,
    seriesValue: (point) => point.completionRate,
  },
  {
    key: 'medianCompletionSeconds',
    label: 'Median completion time',
    description: 'Median elapsed time between real journey start and completion events.',
    icon: Clock3,
    format: formatDuration,
    seriesValue: (point) => point.medianCompletionSeconds,
  },
  {
    key: 'clarificationRate',
    label: 'Clarification rate',
    description: 'Journeys where Journey Intelligence needed a bounded clarification.',
    icon: MessageSquareMore,
    format: (value) => `${value.toFixed(value % 1 === 0 ? 0 : 1)}%`,
    seriesValue: (point) => point.clarificationRate,
  },
  {
    key: 'procedureStartSuccess',
    label: 'Procedure start success',
    description: 'Procedure invocations that started successfully after resident submission.',
    icon: GitBranch,
    format: (value) => `${value.toFixed(value % 1 === 0 ? 0 : 1)}%`,
    seriesValue: (point) => point.procedureStartSuccess,
  },
];

export function ResidentJourneyPerformancePanel({ serviceAreaId, procedureKey }: {
  serviceAreaId: string;
  procedureKey?: string;
}) {
  const [days, setDays] = useState(30);
  const performance = useResidentJourneyPerformance(serviceAreaId, procedureKey, days);

  const metricCards = useMemo(() => {
    const data = performance.data;
    if (!data) return [];
    return METRICS.flatMap((definition) => {
      const value = data.metrics[definition.key];
      if (value === null) return [];
      return [{ definition, value }];
    });
  }, [performance.data]);

  if (!procedureKey) return null;

  return (
    <section className="mt-6 space-y-4" aria-labelledby="journey-performance-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-mt-accent" />
            <h3 id="journey-performance-title" className="text-lg font-semibold text-mt-ink">Journey performance</h3>
          </div>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-mt-ink-muted">
            Live journey telemetry only. Metrics appear when the resident runtime has emitted enough real events to calculate them.
          </p>
        </div>
        <Select value={String(days)} onValueChange={(value) => setDays(Number(value))}>
          <SelectTrigger className="w-full bg-white sm:w-40" aria-label="Journey performance period">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {performance.isLoading && (
        <Card className="flex min-h-32 items-center justify-center gap-3 border border-mt-border/60 bg-white p-5 text-sm text-mt-ink-muted shadow-card">
          <Loader2 className="h-5 w-5 animate-spin text-mt-accent" /> Loading live journey events…
        </Card>
      )}

      {performance.isError && (
        <Card className="border border-amber-200 bg-amber-50 p-5 shadow-none">
          <p className="text-sm font-semibold text-amber-950">Journey performance is unavailable</p>
          <p className="mt-1 text-xs leading-5 text-amber-900">{performance.error instanceof Error ? performance.error.message : 'The live performance query could not be completed.'}</p>
        </Card>
      )}

      {performance.data && performance.data.sample.starts === 0 && (
        <Card className="border border-mt-border/60 bg-white p-6 shadow-card">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10 bg-mt-surface-sunken text-mt-accent"><Activity className="h-5 w-5" /></span>
            <div>
              <p className="text-sm font-semibold text-mt-ink">No instrumented resident journeys in this period</p>
              <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Performance cards and sparklines are intentionally hidden until real <code>journey_started</code> events exist for this Service and Procedure.</p>
            </div>
          </div>
        </Card>
      )}

      {performance.data && performance.data.sample.starts > 0 && (
        <>
          {metricCards.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {metricCards.map(({ definition, value }) => {
                const Icon = definition.icon;
                const series = performance.data!.series
                  .map(definition.seriesValue)
                  .filter((item): item is number => item !== null);
                return (
                  <Card key={definition.key} className="border border-mt-border/60 bg-white p-4 shadow-card">
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-ds-10 bg-mt-surface-sunken text-mt-accent"><Icon className="h-4 w-4" /></span>
                      {series.length >= 2 && <Sparkline values={series} label={`${definition.label} trend`} />}
                    </div>
                    <p className="mt-4 text-xs font-semibold text-mt-ink-muted">{definition.label}</p>
                    <p className="mt-1 text-2xl font-semibold tracking-tight text-mt-ink">{definition.format(value)}</p>
                    <p className="mt-2 text-xs leading-5 text-mt-ink-muted">{definition.description}</p>
                  </Card>
                );
              })}
            </div>
          )}

          <Card className="border border-mt-border/60 bg-white p-5 shadow-card">
            <div className="flex items-center gap-2"><Activity className="h-4 w-4 text-mt-accent" /><p className="text-sm font-semibold text-mt-ink">Observed journey activity</p></div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <ObservedStat label="Journey starts" value={performance.data.sample.starts} />
              <ObservedStat label="Completed journeys" value={performance.data.sample.completions} />
              <ObservedStat label="Interactions presented" value={performance.data.sample.interactions} />
              <ObservedStat label="Semantic facts resolved" value={performance.data.sample.factsResolved} />
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-mt-border/60 pt-4 text-xs text-mt-ink-muted">
              {performance.data.metrics.interactionsPerCompletion !== null && <span><strong className="text-mt-ink">{performance.data.metrics.interactionsPerCompletion}</strong> interactions per completed journey</span>}
              {performance.data.metrics.modelResolvedFactShare !== null && <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-violet-600" /><strong className="text-mt-ink">{performance.data.metrics.modelResolvedFactShare}%</strong> of resolved facts came from bounded AI interpretation</span>}
              {performance.data.sample.procedureInvocations > 0 && <span><strong className="text-mt-ink">{performance.data.sample.procedureInvocations}</strong> Procedure start attempt{performance.data.sample.procedureInvocations === 1 ? '' : 's'}</span>}
            </div>
          </Card>
        </>
      )}
    </section>
  );
}

function ObservedStat({ label, value }: { label: string; value: number }) {
  return <div><p className="text-xs text-mt-ink-muted">{label}</p><p className="mt-1 text-xl font-semibold text-mt-ink">{value.toLocaleString()}</p></div>;
}

function Sparkline({ values, label }: { values: number[]; label: string }) {
  const width = 92;
  const height = 32;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * width;
    const y = height - 3 - ((value - min) / range) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="text-mt-accent">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function formatDuration(seconds: number) {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.round(seconds % 60);
  if (minutes < 60) return remainder ? `${minutes}m ${remainder}s` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins ? `${hours}h ${mins}m` : `${hours}h`;
}
