import { useEffect, useMemo, useState } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { Activity, AlertCircle, ChevronRight } from 'lucide-react';
import { AreaChart, Area } from 'recharts';
import { subDays, subHours, startOfDay, startOfHour } from 'date-fns';
import { RunningDots } from '@/components/stars/RunningDots';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useAutoSeedServiceAreas } from '@/hooks/useServiceAreas';
import { useServiceAreaProcedures } from '@/hooks/useServiceAreaProcedures';

import { useParams, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { StatusBadge } from '@/components/autonomy/StatusBadge';
import { ExecutionXFlowPanel } from '@/components/autonomy/ExecutionXFlowPanel';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';


const DATE_RANGES = [
  { key: '24h', label: 'Last 24 Hours' },
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: 'all', label: 'All Time' },
] as const;
type DateRangeKey = (typeof DATE_RANGES)[number]['key'];

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'running', label: 'Active' },
  { key: 'awaiting_approval', label: 'Suspended' },
  { key: 'completed', label: 'Completed' },
  { key: 'failed', label: 'Failed' },
];

function getDateCutoff(range: DateRangeKey): Date | null {
  const now = new Date();
  if (range === '24h') return subHours(now, 24);
  if (range === '7d') return subDays(now, 7);
  if (range === '30d') return subDays(now, 30);
  return null;
}

function isRunning(status: string) {
  return status === 'running';
}

function isSuspended(status: string) {
  return status === 'awaiting_approval' || status === 'awaiting_async';
}

interface ServiceExecution {
  id: string;
  status: string;
  procedure_version: string | null;
  primary_case_id: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  star_id: string | null;
  star_name: string | null;

  case_reference: string | null;
  case_title: string | null;
}

export default function ServiceAreaXFlow() {
  const { areaId } = useParams<{ areaId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedExecutionId = searchParams.get('execution');
  const { user } = useAuth();
  const { data: areas } = useAutoSeedServiceAreas();
  const area = areas?.find((candidate) => candidate.slug === areaId);
  const [selectedId, setSelectedId] = useState<string | null>(() => requestedExecutionId);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [dateRange, setDateRange] = useState<DateRangeKey>('7d');
  const [statusFilter, setStatusFilter] = useState('all');
  const { data: procedures } = useServiceAreaProcedures(area?.id);


  const query = useQuery<ServiceExecution[], Error>({
    queryKey: ['service-area-xflow', area?.id, user?.id],
    enabled: Boolean(area?.id && user?.id),
    refetchInterval: 10_000,
    retry: 1,
    queryFn: async (): Promise<ServiceExecution[]> => {
      const { data, error } = await (supabase as any).rpc('list_service_area_executions_for_user', {
        p_user_id: user!.id,
        p_service_area_id: area!.id,
        p_limit: 100,
      });
      if (error) {
        console.error('[ServiceAreaXFlow] execution query failed', {
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint,
          serviceAreaId: area!.id,
        });
        throw error;
      }
      return (data ?? []) as ServiceExecution[];
    },
  });

  const timeFiltered = useMemo(() => {
    const cutoff = getDateCutoff(dateRange);
    const rows = query.data ?? [];
    if (!cutoff) return rows;
    return rows.filter((execution) => new Date(execution.created_at) >= cutoff);
  }, [query.data, dateRange]);

  const visibleExecutions = useMemo(() => {
    if (statusFilter === 'all') return timeFiltered;
    return timeFiltered.filter((execution) =>
      statusFilter === 'awaiting_approval' ? isSuspended(execution.status) : execution.status === statusFilter,
    );
  }, [timeFiltered, statusFilter]);

  const metrics = useMemo(() => {
    const total = timeFiltered.length;
    const succeeded = timeFiltered.filter((execution) => execution.status === 'completed').length;
    const failed = timeFiltered.filter((execution) => execution.status === 'failed').length;
    const suspended = timeFiltered.filter((execution) => isSuspended(execution.status)).length;
    const successRate = total ? Math.round((succeeded / total) * 100) : 0;

    const durations: number[] = [];
    for (const execution of timeFiltered) {
      if (!execution.completed_at || !execution.created_at) continue;
      const ms = new Date(execution.completed_at).getTime() - new Date(execution.created_at).getTime();
      if (Number.isFinite(ms) && ms > 0) durations.push(ms);
    }
    const avgMs = durations.length ? durations.reduce((sum, n) => sum + n, 0) / durations.length : 0;
    const formatDuration = (ms: number) => {
      if (!ms) return '\u2014';
      const seconds = Math.round(ms / 1000);
      if (seconds < 60) return `${seconds}s`;
      return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
    };
    const totalRuntimeMs = durations.reduce((sum, n) => sum + n, 0);
    const savedHours = (totalRuntimeMs * 12) / 3_600_000;
    const timeSaved = savedHours >= 1 ? `${savedHours.toFixed(1)} hrs` : `${Math.round(savedHours * 60)} min`;

    return { total, failed, suspended, successRate, avgDuration: formatDuration(avgMs), timeSaved };
  }, [timeFiltered]);

  const sparklineData = useMemo(() => {
    const now = new Date();
    const bucketCount = dateRange === '24h' ? 24 : dateRange === '7d' ? 7 : 30;
    const bucketFn = dateRange === '24h' ? startOfHour : startOfDay;
    const subFn = dateRange === '24h' ? subHours : subDays;
    const buckets = Array.from({ length: bucketCount }, (_, index) => ({
      time: bucketFn(subFn(now, bucketCount - 1 - index)).getTime(),
      count: 0,
    }));
    for (const execution of timeFiltered) {
      const bucket = buckets.find((candidate) => candidate.time === bucketFn(new Date(execution.created_at)).getTime());
      if (bucket) bucket.count += 1;
    }
    return buckets;
  }, [timeFiltered, dateRange]);

  useEffect(() => {
    const executions = query.data;
    if (!executions) return;

    if (requestedExecutionId && executions.some((execution) => execution.id === requestedExecutionId)) {
      if (selectedId !== requestedExecutionId) setSelectedId(requestedExecutionId);
      return;
    }

    if (!selectedId && executions[0]) {
      setSelectedId(executions[0].id);
      return;
    }

    if (selectedId && !executions.some((execution) => execution.id === selectedId)) {
      setSelectedId(executions[0]?.id ?? null);
    }
  }, [query.data, requestedExecutionId, selectedId]);

  if (!area) return null;
  const selected = query.data?.find((execution) => execution.id === selectedId) ?? null;
  const errorMessage = query.error instanceof Error ? query.error.message : null;
  const matchingProcedure = selected?.star_id
    ? procedures?.find((procedure) => procedure.star_definition_id === selected.star_id)
    : undefined;
  const canvasHref = matchingProcedure ? `/public-services/${areaId}/procedures/${matchingProcedure.id}/canvas` : undefined;


  function chooseExecution(id: string) {
    setSelectedId(id);
    setSelectorOpen(false);
    const next = new URLSearchParams(searchParams);
    next.set('execution', id);
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${area.name} · XFlow`}
        description="Observe live and historical agent execution, including waits, human decisions, connector writes and failures."
      />

      <div className="flex flex-wrap items-center gap-4 rounded-ds-12 border border-mt-border bg-mt-surface px-4 py-3 shadow-sm">
        <Select value={dateRange} onValueChange={(value) => setDateRange(value as DateRangeKey)}>
          <SelectTrigger className="h-9 w-[160px] rounded-full border-mt-border text-xs focus:ring-0"><SelectValue /></SelectTrigger>
          <SelectContent>
            {DATE_RANGES.map(({ key, label }) => (
              <SelectItem key={key} value={key} className="text-xs">{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto flex flex-wrap items-center gap-5">
          <RunSparkline data={sparklineData} />
          <Metric label="Total runs" value={metrics.total} />
          <Metric label="Avg duration" value={metrics.avgDuration} />
          <Metric label="Time saved" value={metrics.timeSaved} highlight={metrics.timeSaved !== '\u2014'} highlightClass="text-mt-accent" />
          <Metric label="Success rate" value={`${metrics.successRate}%`} />
          <Metric label="Failed" value={metrics.failed} highlight={metrics.failed > 0} highlightClass="text-mt-critical" />
          <Metric label="Suspended" value={metrics.suspended} highlight={metrics.suspended > 0} highlightClass="text-mt-accent-strong" />
        </div>
      </div>

      {selected && (
        <button type="button" onClick={() => setSelectorOpen(true)} className="flex min-h-16 w-full items-center gap-3 rounded-ds-12 border border-mt-border bg-white px-4 py-3 text-left shadow-sm lg:hidden">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mt-accent/10 text-mt-accent"><Activity className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Selected execution</span><span className="mt-0.5 block truncate text-sm font-semibold text-mt-ink">{selected.star_name ?? selected.procedure_version ?? 'Procedure execution'}</span>{selected.case_reference && <span className="mt-0.5 block truncate text-xs text-mt-ink-muted">{selected.case_reference}{selected.case_title ? ` · ${selected.case_title}` : ''}</span>}</span>
          <StatusBadge tone={tone(selected.status)}>{selected.status.replaceAll('_', ' ')}</StatusBadge>
          <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
        </button>
      )}

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <section className="hidden overflow-hidden rounded-ds-12 border border-mt-border bg-mt-surface lg:block">
          <div className="space-y-2 border-b border-mt-border px-4 py-3">
            <div className="text-sm font-semibold">Executions</div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-full rounded-full border-mt-border text-xs focus:ring-0"><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map(({ key, label }) => (
                  <SelectItem key={key} value={key} className="text-xs">{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ExecutionList query={query} executions={visibleExecutions} selectedId={selectedId} onSelect={chooseExecution} errorMessage={errorMessage} />
        </section>

        {selected ? (
          <ExecutionXFlowPanel executionId={selected.id} canvasHref={canvasHref ?? undefined} />

        ) : query.isLoading ? (
          <div className="rounded-ds-12 border border-dashed border-mt-border p-12 text-center text-sm text-mt-ink-muted">Loading executions…</div>
        ) : query.error ? (
          <div className="rounded-ds-12 border border-mt-critical/30 bg-mt-critical/5 p-6 text-sm text-mt-critical">Executions could not be loaded.{errorMessage ? ` ${errorMessage}` : ''}</div>
        ) : (
          <div className="rounded-ds-12 border border-dashed border-mt-border p-12 text-center text-sm text-mt-ink-muted">No executions have been recorded for this service.</div>
        )}
      </div>

      <Sheet open={selectorOpen} onOpenChange={setSelectorOpen}>
        <SheetContent side="bottom" className="max-h-[86vh] overflow-y-auto rounded-t-3xl p-0">
          <SheetHeader className="border-b border-mt-border px-5 py-5 text-left"><SheetTitle>Choose an execution</SheetTitle></SheetHeader>
          <ExecutionList query={query} executions={visibleExecutions} selectedId={selectedId} onSelect={chooseExecution} errorMessage={errorMessage} />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ExecutionList({
  query,
  executions,
  selectedId,
  onSelect,
  errorMessage,
}: {
  query: UseQueryResult<ServiceExecution[], Error>;
  executions: ServiceExecution[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  errorMessage: string | null;
}) {
  if (query.isLoading) return <p className="p-6 text-center text-sm text-mt-ink-muted">Loading executions…</p>;
  if (query.error) return <div className="space-y-3 p-4"><div className="flex items-start gap-2 text-sm text-mt-critical"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><div><p className="font-medium">Executions could not be loaded.</p>{errorMessage && <p className="mt-1 break-words text-xs text-mt-ink-muted">{errorMessage}</p>}</div></div><button type="button" onClick={() => query.refetch()} className="min-h-11 text-xs font-medium text-mt-accent-strong hover:underline">Try again</button></div>;
  if (!executions.length) return <div className="flex flex-col items-center gap-2 p-8 text-center"><Activity className="h-6 w-6 text-mt-ink-subtle" /><p className="text-sm text-mt-ink-muted">No executions match these filters.</p></div>;

  return (
    <div className="max-h-[700px] divide-y divide-mt-border overflow-auto">
      {executions.map((execution) => (
        <button key={execution.id} type="button" onClick={() => onSelect(execution.id)} className={cn('min-h-20 w-full px-4 py-3 text-left hover:bg-mt-surface-sunken', selectedId === execution.id && 'bg-mt-accent/5')}>
          <div className="flex items-start justify-between gap-2">{(isRunning(execution.status) || isSuspended(execution.status)) && <RunningDots className="mt-running-dots mt-1.5 shrink-0" />}<span className="min-w-0 flex-1 truncate text-sm font-medium text-mt-ink">{execution.star_name ?? execution.procedure_version ?? 'Procedure execution'}</span><StatusBadge tone={tone(execution.status)}>{execution.status.replaceAll('_', ' ')}</StatusBadge></div>
          <p className="mt-1 truncate font-mono text-[11px] text-mt-ink-subtle">{execution.id}</p>
          {execution.case_reference && <p className="mt-1 truncate text-xs text-mt-ink-muted">{execution.case_reference}{execution.case_title ? ` · ${execution.case_title}` : ''}</p>}
          <p className="mt-1 text-[11px] text-mt-ink-subtle">{new Date(execution.created_at).toLocaleString('en-GB')}</p>
        </button>
      ))}
    </div>
  );
}

function tone(status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'completed' || status === 'approved') return 'success';
  if (status === 'awaiting_approval' || status === 'awaiting_async') return 'warning';
  if (status === 'failed') return 'danger';
  if (status === 'running') return 'info';
  return 'neutral';
}

function RunSparkline({ data }: { data: { count: number }[] }) {
  if (!data.length) return null;
  return (
    <AreaChart width={120} height={32} data={data}>
      <defs>
        <linearGradient id="mtSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0F766E" stopOpacity={0.32} />
          <stop offset="100%" stopColor="#0F766E" stopOpacity={0.04} />
        </linearGradient>
      </defs>
      <Area type="monotone" dataKey="count" stroke="#0F766E" strokeWidth={1.5} fill="url(#mtSparkFill)" isAnimationActive={false} />
    </AreaChart>
  );
}

function Metric({
  label,
  value,
  highlight,
  highlightClass = 'text-mt-critical',
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
  highlightClass?: string;
}) {
  return (
    <div className="text-center">
      <div className={cn('text-sm font-bold', highlight ? highlightClass : 'text-mt-ink')}>{value}</div>
      <div className="text-[10px] text-mt-ink-muted">{label}</div>
    </div>
  );
}
