import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, AlertCircle } from '@/components/icons/ds';
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { useIntegrations } from '@/hooks/useIntegrations';

// ICP performance — measured against closed-won deal data from the customer's
// CRM. Three metrics describe whether deals that match the ICP outperform
// deals that don't, across the rolling period in `period`.
//
// Sourcing: a metric ships as `value` only when we can compute it from real
// CRM data; otherwise the card renders the formula and a Connect-CRM CTA so
// the user understands what each card will become once data lands. We never
// fabricate placeholders.

const SUPPORTED_CRMS = ['hubspot', 'salesforce', 'pipedrive'] as const;

interface ICPPerformanceMetric {
  label: string;
  /** What this number compares against (e.g. "vs non-ICP"). */
  comparison: string;
  /** Plain-English description of the calculation. */
  formula: string;
  /** Headline value (e.g. "68%"). Undefined when not yet computed. */
  value?: string;
  /** Signed delta vs the comparison cohort (e.g. "+12%"). */
  delta?: string;
  /** True when delta represents a positive outcome. */
  positive?: boolean;
}

export interface ICPPerformanceData {
  /** Rolling window over which the metrics are computed. */
  period: string;
  /** ISO timestamp of the last successful sync. */
  lastSyncedAt?: string;
  /** Number of closed-won deals that contributed to the calculation. */
  sampleSize?: number;
  metrics: ICPPerformanceMetric[];
}

interface ICPPerformanceMetricsProps {
  /** Computed performance data once a CRM is connected and the sync completes. */
  data?: ICPPerformanceData;
}

const DEFAULT_METRICS: ICPPerformanceMetric[] = [
  {
    label: 'Win rate (ICP vs non-ICP)',
    comparison: 'vs non-ICP',
    formula:
      'Closed-won opportunities that match this ICP, divided by all opportunities that match this ICP — then compared with the same calculation for accounts that do not match.',
  },
  {
    label: 'Avg deal size',
    comparison: 'vs non-ICP',
    formula:
      'Average amount of closed-won opportunities on ICP-matched accounts, compared with the same average on non-ICP accounts.',
  },
  {
    label: 'Sales cycle',
    comparison: 'vs non-ICP',
    formula:
      'Mean number of days between opportunity created date and close date on closed-won ICP deals, compared with non-ICP deals over the same window.',
  },
];

export function ICPPerformanceMetrics({ data }: ICPPerformanceMetricsProps) {
  const { productId } = useCurrentProduct();
  const { connectedTypes } = useIntegrations(productId ?? undefined);
  const connectedCRM = SUPPORTED_CRMS.find((crm) => connectedTypes.has(crm));
  const metrics = data?.metrics ?? DEFAULT_METRICS;

  const computed = metrics.some((m) => m.value !== undefined);

  return (
    <section className="space-y-3">
      <header className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-[#594CE8]">
            ICP Performance
          </p>
          <h2 className="text-lg font-[700] tracking-tight text-foreground">
            How ICP-matched deals are performing
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">
            Vee compares your closed-won pipeline against deals that don't match this ICP. Each
            metric is recomputed every time your CRM syncs.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {connectedCRM ? (
            <Badge
              variant="outline"
              className="text-[10px] font-semibold border-emerald-200 bg-emerald-50 text-emerald-700"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 mr-1.5" aria-hidden="true" />
              {capitalise(connectedCRM)} connected
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-[10px] font-semibold border-amber-200 bg-amber-50 text-amber-700"
            >
              <AlertCircle className="h-3 w-3 mr-1" />
              No CRM connected
            </Badge>
          )}
          {data?.period && (
            <span className="text-[11px] text-muted-foreground">{data.period}</span>
          )}
          {data?.sampleSize !== undefined && (
            <span className="text-[11px] text-muted-foreground">
              · {data.sampleSize.toLocaleString()} deals analysed
            </span>
          )}
        </div>
      </header>

      <div className="grid md:grid-cols-3 gap-4">
        {metrics.map((metric) => (
          <MetricCard key={metric.label} metric={metric} connectedCRM={connectedCRM} />
        ))}
      </div>

      {!connectedCRM && (
        <Card className="bg-[#F8F8FF] border-[#E1DBFF]">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-ds-8 bg-[#594CE8]/10 text-[#594CE8]">
                <VeeTrendingUp className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-[600] text-foreground">
                  Connect a CRM to activate these metrics
                </p>
                <p className="text-xs text-muted-foreground mt-0.5 max-w-xl">
                  Vee reads opportunity stage, amount and lifecycle dates from HubSpot, Pipedrive or
                  Salesforce, matches each account to your ICP, and computes the rolling 90-day
                  comparison automatically.
                </p>
              </div>
            </div>
            <Button asChild size="sm" className="bg-[#594CE8] hover:bg-[#594CE8]/90 shrink-0">
              <Link to="/integrations">
                Connect CRM
                <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {connectedCRM && !computed && (
        <Card className="bg-[#F8F8FF] border-[#E1DBFF]">
          <CardContent className="p-4 flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-ds-8 bg-[#594CE8]/10 text-[#594CE8]">
              <VeeTrendingUp className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-[600] text-foreground">
                Waiting on closed-won deals
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-xl">
                {capitalise(connectedCRM)} is connected but no closed-won opportunities have been
                matched to this ICP yet. Metrics will populate after the next sync resolves with
                qualifying deals.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </section>
  );
}

function MetricCard({
  metric,
  connectedCRM,
}: {
  metric: ICPPerformanceMetric;
  connectedCRM: (typeof SUPPORTED_CRMS)[number] | undefined;
}) {
  const hasValue = metric.value !== undefined;
  return (
    <Card className="bg-card/50 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 space-y-2">
        <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80">
          {metric.label}
        </p>
        {hasValue ? (
          <>
            <p className="text-2xl font-extrabold text-primary tabular-nums">{metric.value}</p>
            {metric.delta && (
              <p
                className={
                  metric.positive
                    ? 'text-xs text-emerald-700 font-semibold'
                    : 'text-xs text-rose-700 font-semibold'
                }
              >
                {metric.delta} {metric.comparison}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-sm font-[600] text-muted-foreground">
              {connectedCRM ? 'Awaiting first sync' : 'Not yet available'}
            </p>
            <p className="text-[11px] text-muted-foreground/80 leading-snug">{metric.formula}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
