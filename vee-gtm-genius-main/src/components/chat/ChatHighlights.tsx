import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { ArrowDownRight, ArrowUpRight, MessageSquare } from 'lucide-react';
import { Minus } from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import { deriveDelta } from './chatCardUtils';
import type { WorkspaceChatStats } from '@/hooks/useWorkspaceSessions';

interface ChatHighlightsProps {
  stats: WorkspaceChatStats;
}

const ACCENT = '#594CE8';
const TRACK = '#E1DBFF';

type Tone = 'positive' | 'negative' | 'neutral';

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

/**
 * Chat insights panel — mirrors My Agents' Today's Highlights.
 *
 * Four tiles:
 *   1. Chats this week (with delta vs last week)
 *   2. Messages this week (with delta vs last week)
 *   3. Pinned share — donut showing pinned / total
 *   4. Activity — 24h sparkline of message volume
 *
 * All four are computed server-side by the workspace_chat_stats RPC. The
 * deltas are derived in JS so we don't have to push prior-period state into
 * the SQL contract.
 */
export function ChatHighlights({ stats }: ChatHighlightsProps) {
  const chatsDelta = deriveDelta(stats.chats_this_week, stats.chats_last_week);
  const messagesDelta = deriveDelta(stats.messages_this_week, stats.messages_last_week);

  const pinnedPct = stats.chats_total > 0
    ? Math.round((stats.pinned_count / stats.chats_total) * 100)
    : 0;

  const ringData = [
    { name: 'pinned', value: Math.max(pinnedPct, 0) },
    { name: 'rest', value: Math.max(100 - pinnedPct, 0) },
  ];
  const sparkData = stats.hourly_messages_24h.map((v) => ({ v }));

  return (
    <div className="rounded-ds-16 border border-border bg-[#F8F8FF] shadow-card p-6 flex flex-col gap-6 h-full">
      <div className="flex items-center gap-1.5">
        <h3 className="ds-eyebrow tracking-[0.14em]">Chat insights</h3>
        <MessageSquare className="h-3.5 w-3.5 text-corp-accent" aria-hidden="true" />
      </div>

      <div className="grid grid-cols-2 gap-x-6 gap-y-5 flex-1">
        <Tile label="Chats this week">
          <div className="flex items-baseline gap-2 mt-2 flex-wrap">
            <span className="text-[40px] font-extrabold text-corp-violet-black leading-none">
              {stats.chats_this_week}
            </span>
            {chatsDelta && <DeltaChip delta={chatsDelta} />}
          </div>
        </Tile>

        <Tile label="Messages this week">
          <div className="flex items-baseline gap-2 mt-2 flex-wrap">
            <span className="text-[40px] font-extrabold text-corp-violet-black leading-none">
              {stats.messages_this_week}
            </span>
            {messagesDelta && <DeltaChip delta={messagesDelta} />}
          </div>
        </Tile>

        <Tile label="Pinned threads">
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
              <span className="text-[18px] font-bold text-corp-violet-black leading-none">
                {stats.pinned_count}
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-corp-violet-dark3 mt-1">
                of {stats.chats_total}
              </span>
            </div>
          </div>
        </Tile>

        <Tile label="Activity (24h)">
          <div className="h-[64px] mt-2">
            <ResponsiveContainer>
              <AreaChart data={sparkData} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="ch-spark" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={ACCENT} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={ACCENT}
                  strokeWidth={1.5}
                  fill="url(#ch-spark)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Tile>
      </div>
    </div>
  );
}

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="ds-eyebrow text-corp-violet-dark3">{label}</p>
      {children}
    </div>
  );
}

function DeltaChip({ delta }: { delta: { label: string; tone: Tone } }) {
  const Icon = toneIcon[delta.tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        toneClasses[delta.tone],
      )}
    >
      <Icon className="h-3 w-3" />
      {delta.label}
    </span>
  );
}
