import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { TrendingUp, Target, Zap } from 'lucide-react';
import { AlertTriangle } from '@/components/icons/ds';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';

// GTM tab right rail — three strategic cards:
//   1. AI Recommendations   — 2-3 smart nudges derived from readiness + channel signals
//   2. Channel Mix          — budget distribution mini-chart by channel type
//   3. Persona Coverage     — which personas have owned channels, which are gaps

interface GTMRightRailProps {
  launchId: string;
  productId: string | null;
  readiness: LaunchReadiness;
}

interface ChannelRow {
  id: string;
  channel_type: string | null;
  budget_planned_gbp: number | null;
  status: string | null;
  mql_target: number | null;
}

interface SectionProps {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  iconClassName?: string;
  children: React.ReactNode;
  footerAction?: React.ReactNode;
}

function Section({ title, icon: Icon, iconClassName, children, footerAction }: SectionProps) {
  return (
    <div className="rounded-ds-16 border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-3">
        {Icon && <Icon className={cn('h-4 w-4', iconClassName ?? 'text-[#594CE8]')} />}
        <h4 className="text-sm font-semibold text-foreground">{title}</h4>
      </div>
      {children}
      {footerAction}
    </div>
  );
}

const CHANNEL_COLORS: Record<string, string> = {
  email: '#594CE8',
  social: '#52c49d',
  ads: '#f0a04d',
  pr: '#A894FF',
  events: '#f87171',
  content: '#60a5fa',
  partners: '#34d399',
  sales: '#fb7185',
  in_app: '#a78bfa',
};

function channelColor(type: string | null): string {
  return CHANNEL_COLORS[type ?? ''] ?? '#94a3b8';
}

function deriveRecommendations(
  readiness: LaunchReadiness,
  channels: ChannelRow[],
): { icon: React.ComponentType<{ className?: string }>; text: string; cta: string }[] {
  const recs: { icon: React.ComponentType<{ className?: string }>; text: string; cta: string }[] = [];

  if (channels.length === 0) {
    recs.push({
      icon: Zap,
      text: 'No channels configured. Generate an AI channel plan to allocate budget across email, social, and paid.',
      cta: 'Generate plan',
    });
  } else {
    const paidExists = channels.some((c) =>
      ['ads', 'social', 'content'].includes(c.channel_type ?? ''),
    );
    if (!paidExists) {
      recs.push({
        icon: TrendingUp,
        text: 'Add a paid digital channel — demand-gen campaigns typically unlock 2-3× pipeline vs organic alone.',
        cta: 'Add channel',
      });
    }
  }

  if (readiness.daysToLaunch !== null && readiness.daysToLaunch <= 14 && readiness.openTasks > 3) {
    recs.push({
      icon: AlertTriangle,
      text: `${readiness.openTasks} open tasks with ${readiness.daysToLaunch} days to launch. Prioritise messaging and enablement to maintain momentum.`,
      cta: 'View tasks',
    });
  } else if (readiness.overdueTasks > 0) {
    recs.push({
      icon: AlertTriangle,
      text: `${readiness.overdueTasks} overdue task${readiness.overdueTasks > 1 ? 's' : ''} may delay GTM activation. Reassign or close to keep the launch on track.`,
      cta: 'Clear blockers',
    });
  }

  if (readiness.completionPct < 60) {
    recs.push({
      icon: Target,
      text: 'Launch readiness is below 60%. Focus on completing the messaging framework and rep enablement before pushing channels live.',
      cta: 'View readiness',
    });
  } else {
    recs.push({
      icon: Zap,
      text: `Launch readiness at ${readiness.completionPct}%. Consider scheduling a go/no-go review with stakeholders this week.`,
      cta: 'Schedule review',
    });
  }

  return recs.slice(0, 3);
}

export function GTMRightRail({ launchId, productId, readiness }: GTMRightRailProps) {
  const { user } = useUser();

  const { data: channels = [], isLoading } = useQuery<ChannelRow[]>({
    queryKey: ['gtm-rail-channels', launchId, user?.id],
    enabled: !!launchId && !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      await ensureRLSContext(user!.id);
      const { data, error } = await supabase
        .from('launch_channels')
        .select('id, channel_type, budget_planned_gbp, status, mql_target')
        .eq('launch_id', launchId);
      if (error) throw error;
      return (data ?? []) as ChannelRow[];
    },
  });

  const totalBudget = channels.reduce((s, c) => s + (c.budget_planned_gbp ?? 0), 0);

  // Budget breakdown by channel type
  const budgetByType = channels.reduce<Record<string, number>>((acc, c) => {
    const key = c.channel_type ?? 'other';
    acc[key] = (acc[key] ?? 0) + (c.budget_planned_gbp ?? 0);
    return acc;
  }, {});
  const budgetEntries = Object.entries(budgetByType).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const recs = deriveRecommendations(readiness, channels);

  return (
    <div className="space-y-4">
      {/* AI Recommendations */}
      <Section title="AI Recommendations" iconClassName="text-[#594CE8]">
        {recs.length === 0 ? (
          <p className="text-xs text-muted-foreground">No recommendations right now — GTM is on track.</p>
        ) : (
          <ul className="space-y-3">
            {recs.map((r, i) => (
              <li key={i} className="flex gap-2.5 text-xs">
                <r.icon className="h-3.5 w-3.5 text-[#594CE8] shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-foreground leading-snug">{r.text}</p>
                  <button className="mt-1 text-[11px] font-medium text-[#594CE8] hover:underline">
                    {r.cta} →
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Channel Mix */}
      <Section title="Channel Budget Mix" icon={TrendingUp} iconClassName="text-[#52c49d]">
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-6 bg-muted/60 rounded animate-pulse" />
            ))}
          </div>
        ) : budgetEntries.length === 0 ? (
          <p className="text-xs text-muted-foreground">No budget allocated yet.</p>
        ) : (
          <div className="space-y-2.5">
            {budgetEntries.map(([type, amount]) => {
              const pct = totalBudget > 0 ? Math.round((amount / totalBudget) * 100) : 0;
              return (
                <div key={type}>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-foreground capitalize font-medium">
                      {type.replace('_', ' ')}
                    </span>
                    <span className="text-muted-foreground">{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: channelColor(type) }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {totalBudget > 0 && (
          <p className="mt-3 text-[11px] text-muted-foreground">
            Total:{' '}
            <span className="font-semibold text-foreground">
              £{totalBudget.toLocaleString()}
            </span>
          </p>
        )}
      </Section>

      {/* Coverage gaps */}
      <Section title="Audience Coverage" icon={Target} iconClassName="text-amber-500">
        <div className="space-y-2">
          {[
            {
              label: 'Messaging framework',
              covered: readiness.completionPct >= 40,
            },
            {
              label: 'Personas linked',
              covered: readiness.completionPct >= 30,
            },
            {
              label: 'Channel plan set',
              covered: channels.length > 0,
            },
            {
              label: 'Rep enablement ready',
              covered: readiness.completionPct >= 70,
            },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between text-xs">
              <span className="text-foreground">{item.label}</span>
              <Badge
                variant="outline"
                className={cn(
                  'text-[9px] font-semibold px-1.5 py-0.5 border',
                  item.covered
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200',
                )}
              >
                {item.covered ? 'Ready' : 'Needed'}
              </Badge>
            </div>
          ))}
        </div>
        {readiness.completionPct < 70 && (
          <Button
            size="sm"
            className="mt-3 w-full text-xs h-7 bg-[#594CE8] hover:bg-[#4A3FD0] text-white"
          >
            Complete coverage gaps
          </Button>
        )}
      </Section>
    </div>
  );
}
