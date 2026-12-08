import { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, ChevronRight, XCircle, Clock, AlertCircle, ExternalLink, X, Copy, Check, Cpu, RefreshCw } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomBoltIcon, CustomSparklesIcon, MonitorHeartIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { formatDistanceToNow, format, subHours, subDays, startOfHour, startOfDay } from 'date-fns';
import { AreaChart, Area } from 'recharts';
import { useStarExecutions } from '@/hooks/useStarExecutions';
import { XFlowTimeline } from '@/components/stars/XFlowTimeline';
import { RunningDots } from '@/components/stars/RunningDots';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { getNodeLogo } from '@/lib/integrationIcons';
import type { StarExecution } from '@/types/stars';
import type { XFlowNode } from '@/hooks/useXFlow';
import {
  TriggerIcon, DataIcon, IntelligenceIcon, AssetsIcon, LogicIcon,
  SystemUpdatesIcon, DeliveryIcon, HumanInTheLoopIcon, ConditionsIcon,
  AggregatorIcon, RouterIcon, LoopIcon, WaitIcon, DataFormatterIcon,
} from '@/components/stars/canvas/icons/FlowIcons';
import type { ComponentType, SVGProps } from 'react';

// Canonical node-type colours, matching CATEGORY_META in nodeLibrary.ts
const NODE_TYPE_COLORS: Record<string, string> = {
  triggerNode: '#594CE8',
  dataSourceNode: '#0D4BA8',
  intelligenceNode: '#594CE8',
  thinkNode: '#594CE8',
  assetNode: '#0D4BA8',
  gatekeeperNode: '#594CE8',
  deliveryNode: '#594CE8',
  conditionsNode: '#594CE8',
  routerNode: '#594CE8',
  aggregatorNode: '#594CE8',
  loopNode: '#594CE8',
  delayNode: '#594CE8',
  dataFormatterNode: '#594CE8',
  systemUpdateNode: '#594CE8',
  endNode: '#c9201d',
};

const NODE_TYPE_LABELS: Record<string, string> = {
  triggerNode: 'Trigger',
  dataSourceNode: 'Data Source',
  intelligenceNode: 'Intelligence',
  thinkNode: 'Think',
  assetNode: 'Asset',
  gatekeeperNode: 'Gatekeeper',
  deliveryNode: 'Delivery',
  conditionsNode: 'Condition',
  routerNode: 'Router',
  aggregatorNode: 'Aggregator',
  loopNode: 'Loop',
  delayNode: 'Delay',
  dataFormatterNode: 'Formatter',
  systemUpdateNode: 'System Update',
  endNode: 'End',
};

const NODE_TYPE_ICONS: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  triggerNode: TriggerIcon,
  dataSourceNode: DataIcon,
  intelligenceNode: IntelligenceIcon,
  thinkNode: IntelligenceIcon,
  assetNode: AssetsIcon,
  gatekeeperNode: HumanInTheLoopIcon,
  deliveryNode: DeliveryIcon,
  conditionsNode: ConditionsIcon,
  routerNode: RouterIcon,
  aggregatorNode: AggregatorIcon,
  loopNode: LoopIcon,
  delayNode: WaitIcon,
  dataFormatterNode: DataFormatterIcon,
  systemUpdateNode: SystemUpdatesIcon,
  endNode: LogicIcon,
};

const STATUS_LABELS: Record<string, string> = {
  completed: 'Completed',
  running: 'Running',
  failed: 'Failed',
  awaiting_async: 'Suspended',
  awaiting_approval: 'Suspended',
  pending: 'Pending',
  cached: 'Cached',
};

// ── Status display config ─────────────────────────────────────────────────────

const STATUS_CFG: Record<string, { label: string; dot: string; badge: string; icon: React.ReactNode }> = {
  completed: {
    label: 'Completed',
    dot: 'bg-[#52c49d]',
    badge: 'bg-[#F5F3FF] text-[#52c49d] border-[#E1DBFF]',
    icon: <VeeCircleCheck className="w-3 h-3" />,
  },
  running: {
    label: 'Active',
    dot: 'bg-[#0D4BA8] animate-pulse',
    badge: 'bg-[#ECF5FF] text-[#0D4BA8] border-[#E1DBFF]',
    icon: <Loader2 className="w-3 h-3 animate-spin" />,
  },
  awaiting_approval: {
    label: 'Suspended',
    dot: 'bg-[#594CE8]',
    badge: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]',
    icon: <Clock className="w-3 h-3" />,
  },
  awaiting_async: {
    label: 'Suspended',
    dot: 'bg-[#594CE8]',
    badge: 'bg-[#F5F3FF] text-[#594CE8] border-[#E1DBFF]',
    icon: <Clock className="w-3 h-3" />,
  },
  failed: {
    label: 'Failed',
    dot: 'bg-[#c9201d]',
    badge: 'bg-[#F5F3FF] text-[#c9201d] border-[#E1DBFF]',
    icon: <XCircle className="w-3 h-3" />,
  },
  approved: {
    label: 'Approved',
    dot: 'bg-[#52c49d]',
    badge: 'bg-[#F5F3FF] text-[#52c49d] border-[#E1DBFF]',
    icon: <VeeCircleCheck className="w-3 h-3" />,
  },
  queued: {
    label: 'Queued',
    dot: 'bg-[#C7C7DF]',
    badge: 'bg-[#F8F8FF] text-[#676597] border-[#E1DBFF]',
    icon: <Clock className="w-3 h-3" />,
  },
};

const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'running', label: 'Active' },
  { key: 'awaiting_approval', label: 'Suspended' },
  { key: 'completed', label: 'Completed' },
  { key: 'failed', label: 'Failed' },
];

// ── Date range config ────────────────────────────────────────────────────────

const DATE_RANGES = [
  { key: '24h', label: 'Last 24 Hours' },
  { key: '7d',  label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: 'all', label: 'All Time' },
] as const;
type DateRangeKey = typeof DATE_RANGES[number]['key'];

function getDateCutoff(range: DateRangeKey): Date | null {
  const now = new Date();
  switch (range) {
    case '24h': return subHours(now, 24);
    case '7d':  return subDays(now, 7);
    case '30d': return subDays(now, 30);
    default:    return null;
  }
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function XFlowObservability() {
  const { executions, isLoading, retryFromNode } = useStarExecutions();
  // Honour an inbound ?search=… so deep links from the canvas Settings menu
  // ("Open this agent in XFlow") arrive pre-filtered to that agent's runs.
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inspectedNode, setInspectedNode] = useState<XFlowNode | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeKey>('7d');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // ⌘K / Ctrl+K → focus the Flight Log search. Same focus-guard pattern as
  // Members / MyChats / Integrations so we don't fight inputs that already
  // own the keystroke.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (target && (tag === 'input' || tag === 'textarea' || target.isContentEditable)) return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Time-scoped executions — all downstream computations chain from this
  const timeFiltered = useMemo(() => {
    const cutoff = getDateCutoff(dateRange);
    if (!cutoff) return executions;
    return executions.filter(e => new Date(e.created_at) >= cutoff);
  }, [executions, dateRange]);

  const filtered = useMemo(() => {
    return timeFiltered.filter((exec) => {
      const name = ((exec.star_definitions as any)?.name ?? '').toLowerCase();
      const matchSearch = !search || name.includes(search.toLowerCase());
      const matchStatus =
        statusFilter === 'all' ||
        exec.status === statusFilter ||
        (statusFilter === 'awaiting_approval' && exec.status === 'awaiting_async');
      return matchSearch && matchStatus;
    });
  }, [timeFiltered, search, statusFilter]);

  const selected = useMemo(
    () => filtered.find((e) => e.id === selectedId) ?? null,
    [filtered, selectedId],
  );

  const metrics = useMemo(() => {
    const total = timeFiltered.length;
    const succeeded = timeFiltered.filter((e) => e.status === 'completed').length;
    const failed = timeFiltered.filter((e) => e.status === 'failed').length;
    const suspended = timeFiltered.filter(
      (e) => e.status === 'awaiting_approval' || e.status === 'awaiting_async',
    ).length;
    const successRate = total ? Math.round((succeeded / total) * 100) : 0;
    const creditsUsed = timeFiltered.reduce((sum, e) => sum + (e.credits_used ?? 0), 0);

    // Average duration across executions that have both start + complete timestamps.
    const durations: number[] = [];
    for (const e of timeFiltered) {
      if (!e.completed_at || !e.created_at) continue;
      const ms = new Date(e.completed_at).getTime() - new Date(e.created_at).getTime();
      if (Number.isFinite(ms) && ms > 0) durations.push(ms);
    }
    const avgDurationMs = durations.length
      ? durations.reduce((s, n) => s + n, 0) / durations.length
      : 0;
    const formatDuration = (ms: number) => {
      if (!ms) return '—';
      const s = Math.round(ms / 1000);
      if (s < 60) return `${s}s`;
      const m = Math.floor(s / 60);
      const remS = s % 60;
      return `${m}m ${String(remS).padStart(2, '0')}s`;
    };
    const avgDuration = formatDuration(avgDurationMs);
    // Time saved: estimated 12× human-time multiplier on each completed run.
    const totalRuntimeMs = durations.reduce((s, n) => s + n, 0);
    const timeSavedHrs = (totalRuntimeMs * 12) / 3_600_000;
    const timeSaved = timeSavedHrs >= 1
      ? `${timeSavedHrs.toFixed(1)} hrs`
      : `${Math.round(timeSavedHrs * 60)} min`;

    return { total, succeeded, failed, suspended, successRate, creditsUsed, avgDuration, timeSaved };
  }, [timeFiltered]);

  const sparklineData = useMemo(() => {
    const now = new Date();
    const bucketCount = dateRange === '24h' ? 24 : dateRange === '7d' ? 7 : 30;
    const bucketFn = dateRange === '24h' ? startOfHour : startOfDay;
    const subFn = dateRange === '24h' ? subHours : subDays;

    const buckets = Array.from({ length: bucketCount }, (_, i) => ({
      time: bucketFn(subFn(now, bucketCount - 1 - i)).getTime(),
      count: 0,
    }));

    for (const exec of timeFiltered) {
      const t = bucketFn(new Date(exec.created_at)).getTime();
      const bucket = buckets.find(b => b.time === t);
      if (bucket) bucket.count++;
    }

    return buckets;
  }, [timeFiltered, dateRange]);

  return (
    <div className="gatekeeper-scope flex flex-col h-full min-h-0">
      {/* ── Header ── */}
      <div
        className="flex items-center gap-3 px-6 py-4 shrink-0 rounded-ds-12 mx-4 mt-4 mb-0"
        style={{
          backdropFilter: 'blur(28px) saturate(180%)',
          WebkitBackdropFilter: 'blur(28px) saturate(180%)',
          background: 'linear-gradient(135deg, hsla(0,0%,100%,.78), hsla(0,0%,100%,.42))',
          boxShadow: '0 24px 48px -20px rgba(0,0,0,.07), 0 8px 18px -12px rgba(0,0,0,.05), inset 1px 1px rgba(255,255,255,.92), inset -1px -1px rgba(255,255,255,.22)',
          overflow: 'hidden',
          border: '1px solid rgba(255,255,255,.6)',
        }}
      >
        {/* Date-range dropdown — left-aligned inside the header, wearing
            the same liquid-glass surface as the header band itself (pill
            shape, backdrop blur, soft inset shadows). */}
        <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRangeKey)}>
          <SelectTrigger
            className="h-8 w-[160px] text-xs focus:ring-0"
            style={{
              backdropFilter: 'blur(28px) saturate(180%)',
              WebkitBackdropFilter: 'blur(28px) saturate(180%)',
              background: 'linear-gradient(135deg, rgba(255,255,255,0.78), rgba(255,255,255,0.42))',
              boxShadow: 'rgba(0,0,0,0.07) 0px 24px 48px -20px, rgba(0,0,0,0.05) 0px 8px 18px -12px, rgba(255,255,255,0.92) 1px 1px inset, rgba(255,255,255,0.22) -1px -1px inset',
              border: '1px solid rgba(255,255,255,0.6)',
              borderRadius: 999,
              overflow: 'hidden',
            }}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DATE_RANGES.map(({ key, label }) => (
              <SelectItem key={key} value={key} className="text-xs">{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ml-auto flex items-center gap-6 pr-2">
          <RunSparkline data={sparklineData} />
          <MetricPill label="Total Runs" value={metrics.total} />
          <MetricPill label="Avg Duration" value={metrics.avgDuration} />
          <MetricPill label="Time Saved" value={metrics.timeSaved} highlightColor="text-[#52c49d]" highlight={metrics.timeSaved !== '—'} />
          <MetricPill label="Credits" value={metrics.creditsUsed > 0 ? metrics.creditsUsed.toLocaleString() : '—'} />
          <MetricPill label="Success Rate" value={`${metrics.successRate}%`} />
          <MetricPill label="Failed" value={metrics.failed} highlight={metrics.failed > 0} />
          <MetricPill label="Suspended" value={metrics.suspended} highlight={metrics.suspended > 0} highlightColor="text-[#594CE8]" />
        </div>
      </div>

      {/* ── Two-card body ── */}
      <div className="flex flex-1 min-h-0 gap-4 p-4">

        {/* LEFT CARD — Flight Log */}
        <div className="w-[288px] shrink-0 flex flex-col rounded-ds-12 border border-border shadow-sm overflow-hidden"
             style={{ backgroundColor: 'white' }}>
          {/* Search + status filter */}
          <div className="px-3 py-3 border-b border-border space-y-2 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search agents…"
                className="pl-8 h-7 text-xs bg-[#F8F8FF] border-[#E1DBFF]"
              />
            </div>
            {/* Full-width dropdown (chevron sits on the far right) on the
                same liquid-glass surface as the header band. */}
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger
                className="h-8 w-full text-xs focus:ring-0"
                style={{
                  backdropFilter: 'blur(28px) saturate(180%)',
                  WebkitBackdropFilter: 'blur(28px) saturate(180%)',
                  background: 'linear-gradient(135deg, rgba(255,255,255,0.78), rgba(255,255,255,0.42))',
                  boxShadow: 'rgba(0,0,0,0.07) 0px 24px 48px -20px, rgba(0,0,0,0.05) 0px 8px 18px -12px, rgba(255,255,255,0.92) 1px 1px inset, rgba(255,255,255,0.22) -1px -1px inset',
                  border: '1px solid rgba(255,255,255,0.6)',
                  borderRadius: 999,
                  overflow: 'hidden',
                }}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map(({ key, label }) => (
                  <SelectItem key={key} value={key} className="text-xs">{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Execution rows */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-[#918EB1]">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-xs">Loading flight log…</span>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16 px-6 text-center">
                <AlertCircle className="w-8 h-8 text-[#C7C7DF]" />
                <p className="text-xs text-[#918EB1]">No executions match your filters.</p>
              </div>
            ) : (
              filtered.map((exec) => (
                <ExecutionRow
                  key={exec.id}
                  exec={exec}
                  selected={exec.id === selectedId}
                  onClick={() => {
                    setSelectedId(exec.id);
                    setInspectedNode(null);
                  }}
                />
              ))
            )}
          </div>
        </div>

        {/* RIGHT CARD — Detail Canvas */}
        <div className="flex-1 min-w-0 flex flex-col rounded-ds-12 border border-border shadow-sm overflow-hidden"
             style={{ backgroundColor: 'white' }}>
          {!selected ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-center px-12">
              <div className="w-16 h-16 rounded-ds-16 bg-[#F5F3FF] border border-[#F5F3FF] flex items-center justify-center">
                <MonitorHeartIcon className="w-8 h-8" color="#E1DBFF" />
              </div>
              <div>
                <p className="text-sm font-medium text-[#676597] mb-1">Select an execution</p>
                <p className="text-xs text-[#918EB1] max-w-xs">
                  Every node's inputs, outputs, latency, and errors are recorded. Click any
                  row in the flight log to inspect it.
                </p>
              </div>
            </div>
          ) : (
            <DetailCanvas
              exec={selected}
              inspectedNode={inspectedNode}
              onNodeClick={setInspectedNode}
              onClearInspection={() => setInspectedNode(null)}
              onRetryNode={(nodeId) => {
                retryFromNode.mutate({
                  executionId: selected.id,
                  starId: selected.star_id,
                  nodeId,
                });
                setInspectedNode(null);
              }}
              isRetrying={retryFromNode.isPending}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Flight Log Row ────────────────────────────────────────────────────────────

function ExecutionRow({
  exec,
  selected,
  onClick,
}: {
  exec: StarExecution;
  selected: boolean;
  onClick: () => void;
}) {
  const cfg = STATUS_CFG[exec.status] ?? STATUS_CFG.queued;
  const name = (exec.star_definitions as any)?.name ?? 'Unknown Agent';

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left px-4 py-3 border-b border-[#F5F3FF] transition-colors group',
        selected
          ? 'bg-[#ECF5FF] border-l-2 border-l-[#0D4BA8] rounded-none'
          : 'hover:bg-[#F8F8FF]',
      )}
    >
      <div className="flex items-center gap-3">
        {exec.status === 'running' || exec.status === 'awaiting_async' ? (
          <RunningDots className="shrink-0" />
        ) : (
          <div className={cn('w-2 h-2 rounded-full shrink-0', cfg.dot)} />
        )}
        <div className="flex-1 min-w-0">
          <span className="text-xs font-semibold text-[#323052] truncate block">{name}</span>
          <span className="text-[10px] text-[#918EB1] mt-0.5 block">
            {formatDistanceToNow(new Date(exec.created_at), { addSuffix: true })}
          </span>
        </div>
        <ChevronRight className={cn(
          'w-3 h-3 shrink-0 transition-colors',
          selected ? 'text-[#0D4BA8]' : 'text-[#C7C7DF] group-hover:text-[#676597]',
        )} />
      </div>
    </button>
  );
}

// ── Detail Canvas (Right Card) ───────────────────────────────────────────────

function DetailCanvas({
  exec,
  inspectedNode,
  onNodeClick,
  onClearInspection,
  onRetryNode,
  isRetrying,
}: {
  exec: StarExecution;
  inspectedNode: XFlowNode | null;
  onNodeClick: (node: XFlowNode) => void;
  onClearInspection: () => void;
  onRetryNode: (nodeId: string) => void;
  isRetrying?: boolean;
}) {
  const navigate = useNavigate();
  const cfg = STATUS_CFG[exec.status] ?? STATUS_CFG.queued;
  const name = (exec.star_definitions as any)?.name ?? 'Unknown Agent';
  const credits = exec.credits_used ?? 0;
  const completedAt = exec.completed_at;
  // Bumping this remounts XFlowTimeline so the cinematic entrance fires again.
  const [cinematicKey, setCinematicKey] = useState(0);

  const duration = (() => {
    if (!completedAt) return null;
    const ms = new Date(completedAt).getTime() - new Date(exec.created_at).getTime();
    return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
  })();

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Execution header */}
      <div className="px-6 py-4 border-b border-border shrink-0">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-sm font-bold text-[#323052] truncate">{name}</h2>
            <span className={cn(
              'inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-1 rounded-full shrink-0 border',
              cfg.badge,
            )}>
              {cfg.icon}
              {cfg.label}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 text-xs"
              onClick={() => setCinematicKey((k) => k + 1)}
              title="Replay this run as an animated cinematic"
            >
              <CustomSparklesIcon className="w-3 h-3" color="#594CE8" />
              Replay
            </Button>
            {exec.star_id && (
              <Button size="sm" className="gap-1.5 text-xs bg-[#594CE8] hover:bg-[#594CE8] text-corp-violet-white shadow-sm"
                onClick={() => navigate(`/star-registry?open=${exec.star_id}`)}>
                <CustomSparklesIcon className="w-3 h-3" color="white" />
                Open Agent
              </Button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4 text-[11px] text-[#918EB1] mt-1.5 flex-wrap">
          <span>{format(new Date(exec.created_at), 'MMM d, yyyy · HH:mm:ss')}</span>
          {duration && <span>Duration: {duration}</span>}
          {credits > 0 && (
            <span>{credits.toLocaleString()} credits</span>
          )}
          <span className="font-mono text-[9px] text-[#C7C7DF]">{exec.id}</span>
        </div>
      </div>

      {/* Two-column content: Journey | Inspector */}
      <div className="flex flex-1 min-h-0 divide-x divide-border">
        {/* Column A: Execution Journey */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="px-4 pt-3 pb-1 shrink-0">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#918EB1]">
              Execution Journey
            </p>
          </div>
          <div className="flex-1 overflow-y-auto">
            <XFlowTimeline executionId={exec.id} onNodeClick={onNodeClick} cinematicKey={cinematicKey} />
          </div>
        </div>

        {/* Column B: Dynamic Inspector */}
        <div className="w-[380px] shrink-0 flex flex-col min-h-0 overflow-hidden bg-[#F8F8FF]/50">
          {inspectedNode ? (
            <NodeInspector
              node={inspectedNode}
              onClose={onClearInspection}
              onRetry={() => onRetryNode(inspectedNode.nodeId)}
              isRetrying={isRetrying}
              executionFailed={exec.status === 'failed'}
            />
          ) : (
            <OutputPayloadView exec={exec} />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Output Payload (Default Inspector State) ─────────────────────────────────

function OutputPayloadView({ exec }: { exec: StarExecution }) {
  const [copied, setCopied] = useState(false);
  const payload = exec.outputs && Object.keys(exec.outputs).length > 0
    ? JSON.stringify(exec.outputs, null, 2)
    : null;
  const handleCopy = () => {
    if (!payload) return;
    navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-4 pt-3 pb-1 shrink-0 flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#918EB1]">
          Output Payload
        </p>
        {payload && (
          <button onClick={handleCopy} className="text-[#C7C7DF] hover:text-[#676597] transition-colors" title="Copy output payload">
            {copied ? <Check className="w-3 h-3 text-[#52c49d]" /> : <Copy className="w-3 h-3" />}
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-4 pt-2">
        {exec.outputs && Object.keys(exec.outputs).length > 0 ? (
          <pre className="text-[11px] text-[#46446C] whitespace-pre-wrap font-mono leading-relaxed bg-white border border-[#E1DBFF] rounded-ds-8 p-3 max-h-full overflow-y-auto">
            {JSON.stringify(exec.outputs, null, 2)}
          </pre>
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-center">
            <p className="text-xs text-[#918EB1] italic">No output payload recorded.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Node Inspector (Active Inspector State) ──────────────────────────────────

function NodeInspector({ node, onClose, onRetry, isRetrying, executionFailed }: {
  node: XFlowNode;
  onClose: () => void;
  onRetry: () => void;
  isRetrying?: boolean;
  executionFailed?: boolean;
}) {
  const systemPrompt =
    (node.inputSnapshot?.systemBrief as string) ??
    (node.inputSnapshot?.systemPrompt as string) ??
    null;

  const resolvedPrompt = (node.inputSnapshot?.resolvedPrompt as string) ?? null;

  const segments = node.inputSnapshot?.instructionSegments as Array<{
    type: string; value?: string; resolvedPath?: string; resolvedValue?: string;
  }> | undefined;

  const templateText = segments?.length
    ? segments.map(s => s.type === 'text' ? (s.value ?? '') : `{{${s.resolvedPath ?? '?'}}}`).join('')
    : null;
  const resolvedText = segments?.length
    ? segments.map(s => s.type === 'text' ? (s.value ?? '') : (s.resolvedValue ?? s.resolvedPath ?? `{{${s.resolvedPath}}}`)).join('')
    : null;

  const model = (node.outputSnapshot?.model as string) ?? (node.inputSnapshot?.model as string) ?? null;
  const usage = node.outputSnapshot?.usage as Record<string, number> | undefined;
  const promptTokens = usage?.prompt_tokens ?? (node.outputSnapshot?.promptTokens as number) ?? null;
  const completionTokens = usage?.completion_tokens ?? (node.outputSnapshot?.completionTokens as number) ?? null;

  const latencyMs = (() => {
    if (!node.startedAt || !node.completedAt) return null;
    return new Date(node.completedAt).getTime() - new Date(node.startedAt).getTime();
  })();

  const copyPayload = JSON.stringify({
    nodeId: node.nodeId, nodeType: node.nodeType, label: node.label, status: node.status,
    latencyMs, model,
    tokens: promptTokens != null ? { prompt: promptTokens, completion: completionTokens } : undefined,
    inputSnapshot: node.inputSnapshot, outputSnapshot: node.outputSnapshot,
    errorMessage: node.errorMessage, startedAt: node.startedAt, completedAt: node.completedAt,
  }, null, 2);

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Inspector header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {(() => {
            const IconComp = NODE_TYPE_ICONS[node.nodeType];
            return IconComp ? (
              <IconComp
                className="w-5 h-5 shrink-0"
                style={{ color: NODE_TYPE_COLORS[node.nodeType] ?? '#676597' }}
              />
            ) : null;
          })()}
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-[#323052] truncate">{node.label}</h3>
            <div className="flex items-center gap-2 mt-0.5">
              <span
                className="text-[9px] font-bold tracking-[0.08em] uppercase"
                style={{ color: NODE_TYPE_COLORS[node.nodeType] ?? '#676597' }}
              >
                {NODE_TYPE_LABELS[node.nodeType] ?? node.nodeType}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {(() => {
            const nodeCfg = STATUS_CFG[node.status] ?? STATUS_CFG.queued;
            return (
              <span className={cn(
                'inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-1 rounded-full border',
                nodeCfg.badge,
              )}>
                {nodeCfg.label}
              </span>
            );
          })()}
          {node.status === 'failed' && executionFailed && (
            <Button variant="ghost" size="sm" onClick={onRetry} disabled={isRetrying}
              className="h-7 gap-1 text-[10px] text-[#c9201d] hover:text-[#c9201d] hover:bg-[#F5F3FF]">
              {isRetrying ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
              {isRetrying ? 'Retrying…' : 'Retry'}
            </Button>
          )}
        </div>
      </div>

      {/* Scrollable sections */}
      <div className="flex-1 overflow-y-auto divide-y divide-border">

        {/* Technical Metadata */}
        {(latencyMs !== null || model || promptTokens !== null) && (
          <InspectorSection title="Technical Metadata" copyValue={copyPayload}>
            <div className="grid grid-cols-3 gap-2">
              {latencyMs !== null && (
                <MetaChip icon={<Clock className="w-3 h-3" />} label="Latency"
                  value={latencyMs < 1000 ? `${latencyMs}ms` : `${(latencyMs / 1000).toFixed(2)}s`} />
              )}
              {model && (
                <MetaChip icon={<Cpu className="w-3 h-3" />} label="Model"
                  value={model.split('/').pop() ?? model} />
              )}
              {promptTokens !== null && (
                <MetaChip icon={<CustomBoltIcon className="w-3 h-3" color="currentColor" />} label="Tokens"
                  value={`${promptTokens}+${completionTokens ?? 0}`} />
              )}
            </div>
          </InspectorSection>
        )}

        {/* Variable Resolution */}
        {templateText && resolvedText && templateText !== resolvedText && (
          <InspectorSection title="Variable Resolution" copyValue={`Before:\n${templateText}\n\nAfter:\n${resolvedText}`}>
            <div className="space-y-2">
              <div>
                <p className="text-[9px] uppercase tracking-widest text-[#918EB1] mb-1">Before (template)</p>
                <pre className="text-[11px] font-mono text-[#594CE8] bg-[#F5F3FF] border border-[#E1DBFF] rounded-ds-8 p-2.5 whitespace-pre-wrap leading-relaxed max-h-24 overflow-y-auto">
                  {templateText}
                </pre>
              </div>
              <div>
                <p className="text-[9px] uppercase tracking-widest text-[#918EB1] mb-1">After (resolved)</p>
                <pre className="text-[11px] font-mono text-[#52c49d] bg-[#F5F3FF] border border-[#E1DBFF] rounded-ds-8 p-2.5 whitespace-pre-wrap leading-relaxed max-h-24 overflow-y-auto">
                  {resolvedText}
                </pre>
              </div>
            </div>
          </InspectorSection>
        )}

        {/* Node Logic */}
        {systemPrompt && (
          <InspectorSection title="Node Logic (System Prompt)" copyValue={systemPrompt}>
            <pre className="text-[11px] text-[#676597] whitespace-pre-wrap font-mono leading-relaxed max-h-36 overflow-y-auto bg-white border border-[#E1DBFF] rounded-ds-8 p-2.5">
              {systemPrompt}
            </pre>
          </InspectorSection>
        )}

        {/* Resolved Prompt */}
        {resolvedPrompt && (
          <InspectorSection title="Resolved Prompt" copyValue={resolvedPrompt}>
            <pre className="text-[11px] text-[#46446C] whitespace-pre-wrap font-mono leading-relaxed max-h-40 overflow-y-auto bg-white border border-[#E1DBFF] rounded-ds-8 p-2.5">
              {resolvedPrompt}
            </pre>
          </InspectorSection>
        )}

        {/* Output / Error */}
        <InspectorSection
          title={node.status === 'failed' ? 'Error' : 'Output'}
          copyValue={node.errorMessage ?? (node.outputSnapshot ? JSON.stringify(node.outputSnapshot, null, 2) : undefined)}
        >
          {node.outputSnapshot?.pageUrl && (
            <a href={String(node.outputSnapshot.pageUrl)} target="_blank" rel="noopener noreferrer"
               className="inline-flex items-center gap-1.5 px-3 py-1.5 mb-3 text-xs font-medium text-[#46446C] rounded-ds-8 transition-colors"
               style={{
                 backdropFilter: 'blur(28px) saturate(180%)',
                 background: 'linear-gradient(135deg, rgba(255,255,255,0.78), rgba(255,255,255,0.42))',
                 boxShadow: '0 24px 48px -20px rgba(0,0,0,.07), 0 8px 18px -12px rgba(0,0,0,.05), inset 1px 1px rgba(255,255,255,.92), inset -1px -1px rgba(255,255,255,.22)',
                 border: '1px solid rgb(255,255,255)',
               }}>
              {(() => {
                const channel = (node.outputSnapshot?.channel as string) ?? '';
                const logo = getNodeLogo(channel || node.label);
                return logo ? (
                  <img src={logo} alt="" className="w-3.5 h-3.5 object-contain" />
                ) : (
                  <ExternalLink className="w-3 h-3" />
                );
              })()}
              Open in {(node.outputSnapshot.channel === 'notion') ? 'Notion' : 'App'}
            </a>
          )}
          {node.errorMessage ? (
            <pre className="text-[11px] text-[#c9201d] whitespace-pre-wrap font-mono leading-relaxed bg-[#F5F3FF] border border-[#E1DBFF] rounded-ds-8 p-2.5 max-h-44 overflow-y-auto">
              {node.errorMessage}
            </pre>
          ) : node.outputSnapshot ? (
            <div className="rounded-ds-8 border border-[#E1DBFF] overflow-hidden">
              <div className="flex items-center justify-between px-3 py-1.5 bg-[#F5F3FF] border-b border-[#E1DBFF]">
                <span className="text-[10px] font-medium text-[#52c49d]">application/json</span>
              </div>
              <pre className="text-[11px] text-[#46446C] whitespace-pre-wrap font-mono leading-relaxed p-3 bg-white max-h-[240px] overflow-y-auto">
                {JSON.stringify(node.outputSnapshot, null, 2)}
              </pre>
            </div>
          ) : (
            <p className="text-xs text-[#918EB1] italic">No output recorded</p>
          )}
        </InspectorSection>

        {/* Input Context */}
        <InspectorSection
          title="Input Context"
          copyValue={node.inputSnapshot ? JSON.stringify(node.inputSnapshot, null, 2) : undefined}
        >
          {node.inputSnapshot ? (
            <div className="rounded-ds-8 border border-[#E1DBFF] overflow-hidden">
              <pre className="text-[11px] text-[#46446C] whitespace-pre-wrap font-mono leading-relaxed p-3 bg-[#F5F3FF]/50 max-h-[240px] overflow-y-auto">
                {JSON.stringify(node.inputSnapshot, null, 2)}
              </pre>
            </div>
          ) : (
            <p className="text-xs text-[#918EB1] italic">No input data recorded</p>
          )}
        </InspectorSection>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function InspectorSection({ title, children, copyValue }: { title: string; children: React.ReactNode; copyValue?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    if (!copyValue) return;
    navigator.clipboard.writeText(copyValue);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="px-4 py-3">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-[10px] font-semibold tracking-[0.12em] uppercase text-[#918EB1]">{title}</h4>
        {copyValue && (
          <button
            onClick={handleCopy}
            className="text-[#C7C7DF] hover:text-[#676597] transition-colors"
            title={`Copy ${title.toLowerCase()}`}
          >
            {copied ? <Check className="w-3 h-3 text-[#52c49d]" /> : <Copy className="w-3 h-3" />}
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function MetaChip({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="bg-white border border-[#E1DBFF] rounded-ds-8 px-2.5 py-2">
      <div className="flex items-center gap-1.5 text-[#918EB1] mb-1">
        {icon}
        <span className="text-[9px] uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-xs font-mono font-semibold text-[#46446C]">{value}</p>
    </div>
  );
}

function RunSparkline({ data }: { data: { count: number }[] }) {
  if (!data.length) return null;
  return (
    <AreaChart width={120} height={32} data={data}>
      <defs>
        <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#594CE8" stopOpacity={0.3} />
          <stop offset="100%" stopColor="#594CE8" stopOpacity={0.05} />
        </linearGradient>
      </defs>
      <Area
        type="monotone"
        dataKey="count"
        stroke="#594CE8"
        strokeWidth={1.5}
        fill="url(#sparkFill)"
        isAnimationActive={false}
      />
    </AreaChart>
  );
}

function MetricPill({
  label,
  value,
  highlight,
  highlightColor = 'text-[#c9201d]',
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
  highlightColor?: string;
}) {
  return (
    <div className="text-center">
      <div className={cn('text-sm font-bold', highlight ? highlightColor : 'text-foreground')}>
        {value}
      </div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}
