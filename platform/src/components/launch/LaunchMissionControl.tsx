import * as React from 'react';
import { AlertTriangle, Check, Users } from '@/components/icons/ds';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { CustomSparklesIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { useExecutiveSummary } from '@/hooks/useExecutiveSummary';
import { useLaunchTasks } from '@/hooks/useLaunchTasks';
import { useLaunchStages } from '@/hooks/useLaunchStages';
import { useSlackUsers } from '@/hooks/useSlackUsers';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useQuery } from '@tanstack/react-query';
import ExecutiveSummary from './ExecutiveSummary';
import type { LaunchReadiness, WorkstreamHealth } from '@/hooks/useLaunchReadiness';

// Mission Control = the redesigned Summary tab body. It frames the screen
// with a 2-col layout: AI Executive Summary teaser + Workstream Checklist on
// the left, and a strategic right rail (Next Actions, Blockers, Cross-
// Functional Readiness, Team & Workstream Status) on the right. The full
// existing ExecutiveSummary detail surface drops in below when the user
// expands it — we keep that component as the deep work surface rather than
// duplicating the structured-data view.

interface LaunchMissionControlProps {
  launchId: string;
  productboardReleaseId?: string;
  productId?: string | null;
  readiness: LaunchReadiness;
}

// ---------- Workstream Checklist Row ----------

function ProgressRing({ value, size = 56 }: { value: number; size?: number }) {
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  const isComplete = value >= 100;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="hsl(var(--border))"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#594CE8"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          fill="none"
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {isComplete ? (
          <Check className="h-5 w-5 text-[#52c49d]" />
        ) : (
          <span className="text-[11px] font-bold text-foreground">{value}%</span>
        )}
      </div>
    </div>
  );
}

function WorkstreamChecklist({ workstreams }: { workstreams: WorkstreamHealth[] }) {
  const overallComplete = workstreams.every((w) => w.completion >= 100);
  const aheadOfSchedule = workstreams.filter((w) => w.completion >= 75).length >= 3;

  return (
    <div className="rounded-ds-16 border border-border bg-card overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          Launch Checklist
        </h3>
        <button className="text-[11px] font-medium text-[#594CE8] hover:underline">View all</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-px bg-border">
        {workstreams.map((w, idx) => (
          <div
            key={w.key}
            className="bg-card p-4 flex flex-col gap-3 relative"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-foreground truncate">{w.label}</p>
                <p className="text-[11px] text-muted-foreground leading-snug mt-0.5 line-clamp-2">
                  {w.description}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-center mt-auto pt-1">
              <ProgressRing value={w.completion} />
            </div>
            {/* connecting dot trail */}
            {idx < workstreams.length - 1 && (
              <div className="hidden lg:block absolute top-[58%] -right-1 z-10">
                <div className="h-1 w-2 rounded-full bg-[#594CE8]/40" />
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="px-6 py-3 border-t border-border bg-[#594CE8]/5">
        <p className="text-xs text-foreground flex items-center gap-2">
          <span aria-hidden="true">{overallComplete ? '🎉' : aheadOfSchedule ? '🚀' : '✨'}</span>
          {overallComplete
            ? 'All workstreams complete — ready to launch.'
            : aheadOfSchedule
              ? "Keep momentum! You're ahead of schedule."
              : 'Focus on the workstreams below 50% to stay on track.'}
        </p>
      </div>
    </div>
  );
}

// ---------- AI Executive Summary teaser ----------

function AIExecutiveSummaryTeaser({
  launchId,
  productboardReleaseId,
  expanded,
  onToggleExpand,
}: {
  launchId: string;
  productboardReleaseId?: string;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const { summary, isLoading, generateSummary } = useExecutiveSummary(launchId);
  const [generating, setGenerating] = React.useState(false);

  const handleGenerate = async () => {
    try {
      setGenerating(true);
      await generateSummary(productboardReleaseId);
    } catch (err) {
      console.error('Failed to generate executive summary:', err);
    } finally {
      setGenerating(false);
    }
  };

  const oneLiner = summary?.data?.releaseOverview?.oneSentence;
  const valueNarrative = summary?.data?.releaseOverview?.valueNarrative;

  return (
    <div
      className="relative rounded-ds-16 border border-border bg-gradient-to-br from-[#F4F1FF] via-card to-[#EEF2FF] overflow-hidden"
    >
      <div
        className="absolute -top-10 -right-10 h-48 w-48 rounded-full opacity-60 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(168,148,255,0.45) 0%, rgba(168,148,255,0) 65%)',
        }}
        aria-hidden="true"
      />
      <div className="absolute top-6 right-6 hidden md:flex h-16 w-16 rounded-full border border-[#594CE8]/20 items-center justify-center bg-white/70 backdrop-blur-sm">
        <span className="text-[10px] font-bold text-[#594CE8] tracking-wider">AI</span>
      </div>

      <div className="relative p-6 sm:p-7">
        <div className="flex items-center gap-2">
          <CustomSparklesIcon className="w-4 h-4" color="#594CE8" />
          <h3 className="text-sm font-semibold text-foreground">AI Executive Summary</h3>
        </div>

        {isLoading ? (
          <div className="mt-4 space-y-2">
            <div className="h-3 bg-muted/70 rounded animate-pulse w-full" />
            <div className="h-3 bg-muted/70 rounded animate-pulse w-5/6" />
            <div className="h-3 bg-muted/70 rounded animate-pulse w-4/6" />
          </div>
        ) : oneLiner || valueNarrative ? (
          <p className="mt-3 text-sm text-foreground leading-relaxed max-w-2xl whitespace-pre-line">
            {oneLiner || valueNarrative}
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed max-w-2xl">
            Your launch is ready for an AI-generated executive brief. Vee will summarise
            messaging readiness, GTM coverage, and stakeholder alignment to help you communicate
            momentum to leadership.
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {summary ? (
            <Button
              size="sm"
              variant="outline"
              onClick={onToggleExpand}
              className="bg-white/80 border-[#594CE8]/20 text-[#594CE8] hover:bg-[#594CE8]/10"
            >
              <CustomSparklesIcon className="w-3.5 h-3.5 mr-1.5" color="#594CE8" />
              {expanded ? 'Hide full brief' : 'View full brief'}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handleGenerate}
              disabled={generating}
              className="bg-[#594CE8] hover:bg-[#4A3FD0] text-white shadow-card"
            >
              <CustomSparklesIcon className="w-3.5 h-3.5 mr-1.5" color="white" />
              {generating ? 'Generating…' : 'Generate Executive Brief'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Right rail cards ----------

function RailCard({
  title,
  icon: Icon,
  count,
  children,
  iconClassName,
  viewAllAction,
}: {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  count?: number;
  children: React.ReactNode;
  iconClassName?: string;
  viewAllAction?: () => void;
}) {
  return (
    <div className="rounded-ds-16 border border-border bg-card p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {Icon && <Icon className={cn('h-4 w-4', iconClassName ?? 'text-[#594CE8]')} />}
          <h4 className="text-sm font-semibold text-foreground">{title}</h4>
        </div>
        {typeof count === 'number' && count > 0 && (
          <Badge variant="muted" className="text-[10px] font-semibold">{count}</Badge>
        )}
      </div>
      {children}
      {viewAllAction && (
        <button
          onClick={viewAllAction}
          className="mt-3 text-[11px] font-medium text-[#594CE8] hover:underline"
        >
          View all
        </button>
      )}
    </div>
  );
}

function NextActionsCard({ launchId }: { launchId: string }) {
  const { tasks, isLoading } = useLaunchTasks(launchId);

  const nextActions = React.useMemo(() => {
    return [...tasks]
      .filter((t) => t.status !== 'done')
      .sort((a, b) => {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
      })
      .slice(0, 3);
  }, [tasks]);

  return (
    <RailCard title="Next Actions" count={tasks.filter((t) => t.status !== 'done').length}>
      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 bg-muted/60 rounded animate-pulse" />
          ))}
        </div>
      ) : nextActions.length === 0 ? (
        <p className="text-xs text-muted-foreground">No open tasks. Nice work.</p>
      ) : (
        <ul className="space-y-2.5">
          {nextActions.map((t) => (
            <li key={t.id} className="flex items-center gap-2.5 text-xs">
              <span className="h-4 w-4 rounded-full border border-border shrink-0" />
              <span className="flex-1 text-foreground line-clamp-1">{t.title}</span>
              {t.due_date && (
                <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                  Due {new Date(t.due_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </RailCard>
  );
}

interface LaunchRiskRow {
  id: string;
  title: string;
  status: string | null;
  risk_score: number | null;
}

function BlockersCard({ launchId }: { launchId: string }) {
  const { user } = useUser();
  const { data: risks = [], isLoading } = useQuery<LaunchRiskRow[]>({
    queryKey: ['launch-blockers', launchId, user?.id],
    enabled: !!launchId && !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      await ensureRLSContext(user!.id);
      const { data, error } = await supabase
        .from('launch_risks')
        .select('id, title, status, risk_score')
        .eq('launch_id', launchId)
        .order('risk_score', { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as LaunchRiskRow[];
    },
  });

  const active = risks.filter((r) => r.status !== 'mitigated' && r.status !== 'resolved');
  const top = active.slice(0, 2);

  const severity = (score: number | null): { label: string; tone: string } => {
    const s = score ?? 0;
    if (s >= 8) return { label: 'High', tone: 'bg-rose-50 text-rose-700 border-rose-200' };
    if (s >= 5) return { label: 'Medium', tone: 'bg-amber-50 text-amber-700 border-amber-200' };
    return { label: 'Low', tone: 'bg-slate-50 text-slate-700 border-slate-200' };
  };

  return (
    <RailCard
      title="Blockers"
      icon={AlertTriangle}
      iconClassName="text-rose-500"
      count={active.length}
    >
      {isLoading ? (
        <div className="space-y-2">
          <div className="h-9 bg-muted/60 rounded animate-pulse" />
          <div className="h-9 bg-muted/60 rounded animate-pulse" />
        </div>
      ) : top.length === 0 ? (
        <p className="text-xs text-muted-foreground">No active blockers.</p>
      ) : (
        <ul className="space-y-2.5">
          {top.map((r) => {
            const sev = severity(r.risk_score);
            return (
              <li key={r.id} className="flex items-center gap-2.5 text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
                <span className="flex-1 text-foreground line-clamp-1">{r.title}</span>
                <span
                  className={cn(
                    'text-[9px] font-semibold px-1.5 py-0.5 rounded-full border whitespace-nowrap',
                    sev.tone,
                  )}
                >
                  {sev.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </RailCard>
  );
}

function CrossFunctionalReadinessCard({ workstreams }: { workstreams: WorkstreamHealth[] }) {
  // Map workstreams onto the cross-functional teams the PRD expects to see.
  // Static order keeps the visual rhythm consistent across launches.
  const map: { label: string; completion: number }[] = [
    { label: 'Product', completion: workstreams.find((w) => w.key === 'strategy')?.completion ?? 0 },
    { label: 'Marketing', completion: workstreams.find((w) => w.key === 'gtm_setup')?.completion ?? 0 },
    { label: 'Sales', completion: workstreams.find((w) => w.key === 'enablement')?.completion ?? 0 },
    { label: 'CS', completion: workstreams.find((w) => w.key === 'enablement')?.completion ?? 0 },
    { label: 'Legal', completion: workstreams.find((w) => w.key === 'launch_readiness')?.completion ?? 0 },
    { label: 'Finance', completion: workstreams.find((w) => w.key === 'launch_readiness')?.completion ?? 0 },
  ];

  const tone = (n: number) => {
    if (n >= 75) return { dot: 'bg-emerald-500', icon: <Check className="h-2.5 w-2.5 text-emerald-600" /> };
    if (n >= 25) return { dot: 'bg-amber-500', icon: <AlertTriangle className="h-2.5 w-2.5 text-amber-600" /> };
    return { dot: 'bg-rose-500', icon: <AlertTriangle className="h-2.5 w-2.5 text-rose-600" /> };
  };

  const ready = map.filter((m) => m.completion >= 75).length;

  return (
    <RailCard
      title="Cross-Functional Readiness"
      count={map.length}
    >
      <div className="flex flex-wrap gap-1.5">
        {map.map((m) => {
          const t = tone(m.completion);
          return (
            <span
              key={m.label}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2 py-1 text-[10px] font-medium text-foreground"
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', t.dot)} />
              {m.label}
            </span>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">
        {ready} of {map.length} teams ready
      </p>
    </RailCard>
  );
}

function TeamWorkstreamStatusCard({ launchId, productId }: { launchId: string; productId?: string | null }) {
  const { stages } = useLaunchStages(launchId);
  const { tasks } = useLaunchTasks(launchId);
  const { users } = useSlackUsers(productId ?? undefined);

  // Contributors = unique owners across stages and tasks.
  const contributorIds = new Set<string>();
  stages.forEach((s) => {
    if (s.stage_owner_id) contributorIds.add(s.stage_owner_id);
  });
  tasks.forEach((t) => {
    if (t.task_owner_id) contributorIds.add(t.task_owner_id);
  });
  const contributorCount = contributorIds.size;
  const activeWorkstreams = stages.length;

  const avatars = users
    .filter((u) => contributorIds.has(u.slack_user_id ?? ''))
    .slice(0, 5);
  const overflow = Math.max(0, contributorCount - avatars.length);

  return (
    <RailCard title="Team & Workstream Status" icon={Users}>
      <div className="flex items-center gap-3">
        <div className="flex -space-x-2">
          {avatars.length > 0 ? (
            avatars.map((u, i) => (
              <div
                key={u.slack_user_id ?? i}
                className="h-7 w-7 rounded-full border-2 border-card overflow-hidden bg-muted flex items-center justify-center text-[10px] font-semibold text-foreground"
                title={u.display_name}
              >
                {u.avatar_url ? (
                  <img src={u.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span>{(u.display_name ?? '?').charAt(0).toUpperCase()}</span>
                )}
              </div>
            ))
          ) : (
            <div className="h-7 w-7 rounded-full border-2 border-card bg-muted" />
          )}
          {overflow > 0 && (
            <div className="h-7 w-7 rounded-full border-2 border-card bg-muted text-[10px] font-semibold text-foreground flex items-center justify-center">
              +{overflow}
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <p className="text-2xl font-bold text-foreground leading-none">{contributorCount}</p>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground mt-1">Contributors</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground leading-none">{activeWorkstreams}</p>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground mt-1">Active Workstreams</p>
        </div>
      </div>
    </RailCard>
  );
}

// ---------- Main Mission Control ----------

export function LaunchMissionControl({
  launchId,
  productboardReleaseId,
  productId,
  readiness,
}: LaunchMissionControlProps) {
  const [briefExpanded, setBriefExpanded] = React.useState(false);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)] gap-6">
      {/* Left column */}
      <div className="space-y-6 min-w-0">
        <AIExecutiveSummaryTeaser
          launchId={launchId}
          productboardReleaseId={productboardReleaseId}
          expanded={briefExpanded}
          onToggleExpand={() => setBriefExpanded((v) => !v)}
        />

        <WorkstreamChecklist workstreams={readiness.workstreams} />

        {briefExpanded && (
          <div className="rounded-ds-16 border border-border bg-card p-6">
            <ExecutiveSummary launchId={launchId} productboardReleaseId={productboardReleaseId} />
          </div>
        )}
      </div>

      {/* Right rail */}
      <div className="space-y-4">
        <NextActionsCard launchId={launchId} />
        <BlockersCard launchId={launchId} />
        <CrossFunctionalReadinessCard workstreams={readiness.workstreams} />
        <TeamWorkstreamStatusCard launchId={launchId} productId={productId} />
      </div>
    </div>
  );
}
