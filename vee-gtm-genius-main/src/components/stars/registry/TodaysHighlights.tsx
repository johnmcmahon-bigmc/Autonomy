import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Minus } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

interface TodaysHighlightsProps {
  stats: {
    agentsActive: number;
    agentsTotal: number;
    tasksCompletedToday: number;
    tasksCompletedYesterday: number;
    onTrackPct: number;
    hourlyTasksLast24h: number[];
  };
}

const ACCENT = '#594CE8';
const TRACK = '#E1DBFF';

type Tone = 'positive' | 'negative' | 'neutral';

function deriveDelta(today: number, yesterday: number): { label: string; tone: Tone } | null {
  if (yesterday === 0 && today === 0) return null;
  if (yesterday === 0) return { label: `+${today} vs yesterday`, tone: 'positive' };
  const diff = today - yesterday;
  if (diff === 0) return { label: 'flat vs yesterday', tone: 'neutral' };
  const pct = Math.round((diff / yesterday) * 100);
  return {
    label: `${diff > 0 ? '+' : ''}${pct}% vs yesterday`,
    tone: diff > 0 ? 'positive' : 'negative',
  };
}

const toneClasses: Record<Tone, string> = {
  positive: 'bg-health-high-2/20 text-health-high-2',
  negative: 'bg-health-low-1/20 text-health-low-1',
  neutral: 'bg-corp-violet-light text-corp-violet-dark3',
};

const toneIcon: Record<Tone, React.ComponentType<{ className?: string }>> = {
  positive: ArrowUpRight,
  negative: ArrowDownRight,
  neutral: Minus,
};

export function TodaysHighlights({ stats }: TodaysHighlightsProps) {
  const delta = deriveDelta(stats.tasksCompletedToday, stats.tasksCompletedYesterday);
  const ringData = [
    { name: 'on-track', value: Math.max(stats.onTrackPct, 0) },
    { name: 'rest', value: Math.max(100 - stats.onTrackPct, 0) },
  ];
  const sparkData = stats.hourlyTasksLast24h.map((v) => ({ v }));

  return (
    <div className="rounded-ds-16 border border-border bg-[#F8F8FF] shadow-card p-6 flex flex-col gap-6 h-full">
      <div className="flex items-center gap-1.5">
        <h3 className="ds-eyebrow tracking-[0.14em]">Today's highlights</h3>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="text-corp-accent">
          <path
            d="M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3z"
            fill="currentColor"
          />
        </svg>
      </div>

      {/* 2×2 grid: top row = scalar metrics, bottom row = visual metrics */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 flex-1">
        {/* Tile 1 — Agents active */}
        <div className="min-w-0">
          <p className="ds-eyebrow text-corp-violet-dark3">Agents active</p>
          <div className="flex items-baseline gap-1.5 mt-2">
            <span className="text-[40px] font-extrabold text-corp-violet-black leading-none">{stats.agentsActive}</span>
            <span className="text-xs text-corp-violet-dark3">of {stats.agentsTotal}</span>
          </div>
        </div>

        {/* Tile 2 — Tasks completed today */}
        <div className="min-w-0">
          <p className="ds-eyebrow text-corp-violet-dark3">Tasks completed</p>
          <div className="flex items-baseline gap-2 mt-2 flex-wrap">
            <span className="text-[40px] font-extrabold text-corp-violet-black leading-none">{stats.tasksCompletedToday}</span>
            {delta && (() => {
              const Icon = toneIcon[delta.tone];
              return (
                <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', toneClasses[delta.tone])}>
                  <Icon className="h-3 w-3" />
                  {delta.label}
                </span>
              );
            })()}
          </div>
        </div>

        {/* Tile 3 — Success rate (donut) */}
        <div className="min-w-0">
          <p className="ds-eyebrow text-corp-violet-dark3">Success rate</p>
          <div className="relative h-[128px] w-[128px] mx-auto mt-2">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={ringData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={59}
                  outerRadius={64}
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                  isAnimationActive={false}
                >
                  <Cell fill={ACCENT} />
                  <Cell fill={TRACK} />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[18px] font-bold text-corp-violet-black leading-none">{stats.onTrackPct}%</span>
              <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-corp-violet-dark3 mt-1">On track</span>
            </div>
          </div>
        </div>

        {/* Tile 4 — Task distribution (24h sparkline) */}
        <div className="min-w-0">
          <p className="ds-eyebrow text-corp-violet-dark3">Task distribution</p>
          <div className="h-[64px] mt-2">
            <ResponsiveContainer>
              <AreaChart data={sparkData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="td-spark" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={ACCENT} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={ACCENT}
                  strokeWidth={1.5}
                  fill="url(#td-spark)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
