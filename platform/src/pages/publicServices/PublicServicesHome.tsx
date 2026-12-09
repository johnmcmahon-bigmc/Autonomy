import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  Home,
  Coins,
  Landmark,
  Recycle,
  HeartHandshake,
  Scale,
  CircleCheck,
  type LucideIcon,
} from 'lucide-react';
import { ArrowRight, Building2 } from '@/components/icons/ds';
import { PublicServicesHero } from '@/components/publicServices/PublicServicesHero';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PublicServicesLayout } from './PublicServicesLayout';
import { useAutoSeedServiceAreas, useServiceAreaProcedureCounts } from '@/hooks/useServiceAreas';
import { supabase } from '@/integrations/supabase/client';

const DOMAIN_ICON: Record<string, LucideIcon> = {
  housing: Home,
  benefits: Coins,
  planning: Landmark,
  waste: Recycle,
  adult_social_care: HeartHandshake,
  justice: Scale,
};

const currencyFormatter = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const ZERO_SAVINGS = currencyFormatter.format(0);
const TWELVE_WEEKS_MS = 12 * 7 * 24 * 60 * 60 * 1000;
const OPEN_STATUSES = new Set(['running', 'awaiting_approval', 'awaiting_async']);

interface ServiceExecution {
  id: string;
  status: string;
  created_at: string;
  completed_at: string | null;
  star_id: string | null;
}

interface ExecutionSummary {
  byArea: Record<string, ServiceExecution[]>;
  all: ServiceExecution[];
}

function percentage(part: number, total: number) {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const points = values
    .map((value, index) => {
      const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
      const y = 28 - (value / max) * 22;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 100 32" className="h-8 w-full" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function PublicServicesHome() {
  const { userId } = useAuth();
  const { data: areas, isLoading, isSeeding } = useAutoSeedServiceAreas();
  const { data: procedureCounts } = useServiceAreaProcedureCounts();

  const areaIds = useMemo(() => (areas ?? []).map((area) => area.id), [areas]);

  const { data: executionSummary } = useQuery<ExecutionSummary>({
    queryKey: ['public-services-home-executions', userId, areaIds],
    enabled: Boolean(userId && areaIds.length),
    refetchInterval: 10_000,
    staleTime: 0,
    queryFn: async () => {
      const entries = await Promise.all(
        areaIds.map(async (serviceAreaId) => {
          const { data, error } = await (supabase as any).rpc('list_service_area_executions_for_user', {
            p_user_id: userId!,
            p_service_area_id: serviceAreaId,
            p_limit: 500,
          });
          if (error) throw error;
          return [serviceAreaId, (data ?? []) as ServiceExecution[]] as const;
        }),
      );

      const byArea = Object.fromEntries(entries) as Record<string, ServiceExecution[]>;
      return { byArea, all: Object.values(byArea).flat() };
    },
  });

  const liveServiceAreas = areas?.filter((area) => area.ready).length ?? 0;
  const allExecutions = executionSummary?.all ?? [];
  const cutoff = Date.now() - TWELVE_WEEKS_MS;
  const recentExecutions = allExecutions.filter((execution) => new Date(execution.created_at).getTime() >= cutoff);
  const openExecutions = allExecutions.filter((execution) => OPEN_STATUSES.has(execution.status)).length;

  const weeklyExecutions = useMemo(() => {
    const now = Date.now();
    const week = 7 * 24 * 60 * 60 * 1000;
    const buckets = Array.from({ length: 12 }, () => 0);
    for (const execution of recentExecutions) {
      const age = now - new Date(execution.created_at).getTime();
      const bucketFromEnd = Math.floor(age / week);
      const bucket = 11 - bucketFromEnd;
      if (bucket >= 0 && bucket < 12) buckets[bucket] += 1;
    }
    return buckets;
  }, [recentExecutions]);

  return (
    <PublicServicesLayout>
      <PublicServicesHero />

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-foreground">At a glance</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="min-h-[124px] border border-border/60 bg-white/80 p-4 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <span className="text-3xl font-semibold tabular-nums">{areas?.length ?? 0}</span>
              <span className="rounded-ds-12 bg-mt-accent/10 p-2 text-mt-accent"><Building2 className="h-5 w-5" /></span>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Service areas</p>
          </Card>
          <Card className="min-h-[124px] border border-border/60 bg-white/80 p-4 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <span className="text-3xl font-semibold tabular-nums">{liveServiceAreas}</span>
              <span className="rounded-ds-12 bg-mt-accent/10 p-2 text-mt-accent"><CircleCheck className="h-5 w-5" /></span>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Live services</p>
          </Card>
          <Card className="min-h-[124px] border border-border/60 bg-white/80 p-4 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <span className="text-3xl font-semibold tabular-nums">{openExecutions}</span>
              <span className="rounded-ds-12 bg-mt-accent/10 p-2 text-mt-accent"><Activity className="h-5 w-5" /></span>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">Open executions</p>
            <div className="mt-2 text-mt-accent"><Sparkline values={weeklyExecutions} /></div>
          </Card>
        </div>
      </section>

      <section id="service-areas" className="scroll-mt-24">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Your service areas</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
              Design, govern and operate complete public-facing services from one coherent workspace.
            </p>
          </div>
        </div>

        {isLoading || isSeeding ? (
          <div className="rounded-ds-12 border border-dashed border-border/60 p-10 text-center text-sm text-muted-foreground">
            {isSeeding ? 'Setting up your service areas…' : 'Loading service areas…'}
          </div>
        ) : !areas || areas.length === 0 ? (
          <div className="rounded-ds-12 border border-dashed border-border/60 p-10 text-center text-sm text-muted-foreground">
            No service areas yet.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="hidden px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground lg:grid lg:grid-cols-[minmax(260px,1fr)_110px_110px_120px_150px_24px] lg:gap-4">
              <span>Area</span><span>Status</span><span>Live procedures</span><span>Savings</span><span>Completion</span><span />
            </div>

            {areas.map((area) => {
              const Icon = DOMAIN_ICON[area.domain] ?? Building2;
              const counts = procedureCounts?.[area.id];
              const areaExecutions = (executionSummary?.byArea[area.id] ?? []).filter(
                (execution) => new Date(execution.created_at).getTime() >= cutoff,
              );
              const completed = areaExecutions.filter((execution) => execution.status === 'completed').length;
              const failed = areaExecutions.filter((execution) => execution.status === 'failed').length;
              const areaCompletion = percentage(completed, completed + failed);

              return (
                <Link
                  key={area.id}
                  to={`/public-services/${area.slug}`}
                  className="group block rounded-ds-16 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Card className="border border-border/60 bg-white/85 p-4 shadow-card transition-all duration-200 hover:border-mt-accent/30 hover:shadow-card-hover lg:grid lg:grid-cols-[minmax(260px,1fr)_110px_110px_120px_150px_24px] lg:items-center lg:gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ds-12 bg-mt-accent/10 text-mt-accent">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-foreground">{area.name}</h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{area.description}</p>
                      </div>
                    </div>

                    <div className="mt-4 lg:mt-0">
                      <Badge
                        variant="outline"
                        className={area.ready ? 'border-mt-accent/20 bg-mt-accent/5 text-mt-accent' : 'border-amber-200 bg-amber-50 text-amber-700'}
                      >
                        {area.ready ? 'Live' : 'Configuring'}
                      </Badge>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-sm lg:mt-0 lg:block">
                      <span className="text-muted-foreground lg:hidden">Live procedures</span>
                      <span className="font-semibold tabular-nums text-foreground">{counts?.live ?? 0}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-sm lg:mt-0 lg:block">
                      <span className="text-muted-foreground lg:hidden">Savings</span>
                      <span className="font-semibold tabular-nums text-foreground">{ZERO_SAVINGS}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-sm lg:mt-0 lg:block">
                      <span className="text-muted-foreground lg:hidden">Completion</span>
                      <span className="font-semibold tabular-nums text-foreground">{areaCompletion}%</span>
                    </div>
                    <ArrowRight className="mt-3 h-4 w-4 text-mt-accent transition-transform group-hover:translate-x-0.5 lg:mt-0" />
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </PublicServicesLayout>
  );
}
