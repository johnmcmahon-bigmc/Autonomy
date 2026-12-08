import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowRight } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

// PRD ICP Screen 3 right rail. Persistent health summary that sits alongside
// the dimension card grid: completeness, avg confidence, freshness, accounts
// matched, win-rate uplift, plus a CTA to view full ICP insights.

interface ICPHealthRailProps {
  /** 0–100 overall ICP completeness. */
  completeness: number;
  /** 0–100 average dimension confidence. */
  averageConfidence: number;
  /** Relative timestamp e.g. "2m ago". Undefined → render em-dash. */
  lastRefreshed?: string;
  /** Number of accounts matched via ICP. Undefined → render em-dash. */
  accountsMatched?: number;
  /** Win-rate uplift vs non-ICP, percent. Undefined → render em-dash. */
  winRateUplift?: number;
  /** Number of agents whose context is powered by this ICP. Undefined → em-dash. */
  agentsPowered?: number;
}

const DASH = '—';

function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

interface MetricRowProps {
  label: string;
  value: string;
  trend?: string;
  tone?: 'default' | 'positive';
}

function MetricRow({ label, value, trend, tone = 'default' }: MetricRowProps) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-[11px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80">
        {label}
      </span>
      <div className="flex items-baseline gap-1.5">
        <span className="text-sm font-bold text-foreground tabular-nums">{value}</span>
        {trend && (
          <span
            className={cn(
              'text-[11px] font-semibold tabular-nums',
              tone === 'positive' ? 'text-emerald-700' : 'text-muted-foreground',
            )}
          >
            {trend}
          </span>
        )}
      </div>
    </div>
  );
}

export function ICPHealthRail({
  completeness,
  averageConfidence,
  lastRefreshed,
  accountsMatched,
  winRateUplift,
  agentsPowered,
}: ICPHealthRailProps) {
  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50 sticky top-4">
      <CardContent className="p-4 sm:p-5 space-y-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.1em] font-semibold text-muted-foreground/80 mb-2">
            ICP Health
          </p>
          <div className="flex items-end justify-between mb-1.5">
            <p className="text-3xl font-extrabold tracking-tight text-foreground tabular-nums">
              {completeness}
              <span className="text-base text-muted-foreground font-bold ml-0.5">%</span>
            </p>
            <span className="text-[11px] text-muted-foreground">complete</span>
          </div>
          <div className="relative h-1.5 rounded-full bg-corp-violet-light/40 overflow-hidden">
            <div
              className={cn(
                'absolute inset-y-0 left-0 rounded-full',
                completeness >= 80 ? 'bg-emerald-500' : completeness >= 50 ? 'bg-amber-500' : 'bg-corp-accent',
              )}
              style={{ width: `${completeness}%` }}
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <MetricRow label="Avg confidence" value={`${averageConfidence}%`} />
          <MetricRow label="Last refreshed" value={lastRefreshed ?? DASH} />
          <MetricRow
            label="Accounts matched"
            value={accountsMatched !== undefined ? formatCount(accountsMatched) : DASH}
          />
          <MetricRow
            label="Win-rate uplift"
            value={winRateUplift !== undefined ? `+${winRateUplift}%` : DASH}
            tone={winRateUplift !== undefined ? 'positive' : 'default'}
          />
          <MetricRow
            label="Agents powered"
            value={agentsPowered !== undefined ? agentsPowered.toString() : DASH}
          />
        </div>

        <div className="grid grid-cols-1 gap-2 pt-3 border-t border-border/40">
          <Button variant="outline" size="sm" asChild className="justify-between">
            <Link to="/personas">
              View ICP insights
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
