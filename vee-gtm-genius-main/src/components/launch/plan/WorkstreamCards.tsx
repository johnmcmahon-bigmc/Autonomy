import * as React from 'react';
import { Package, Megaphone, Target, Check } from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import type { LaunchTask } from '@/hooks/useLaunchTasks';
import type { LaunchStage } from '@/hooks/useLaunchStages';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';

// Three live workstream cards (Product, GTM, Operational Readiness) sit
// directly under the Plan Overview. Each maps to one of the three native
// launch_stages (pre_launch / launch / post_launch) so completion comes from
// real task data. The "Key Deliverables" list is derived per workstream from
// the readiness signals we already compute, with sensible defaults so the
// card never looks empty before the team has filled in custom deliverables.

interface WorkstreamCardsProps {
  stages: LaunchStage[];
  tasks: LaunchTask[];
  readiness: LaunchReadiness;
}

type WorkstreamMeta = {
  key: 'product' | 'gtm' | 'operational';
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
  stageKey: 'pre_launch' | 'launch' | 'post_launch';
  deliverables: { label: string; status: DeliverableStatus }[];
};

type DeliverableStatus = 'done' | 'in_review' | 'in_progress' | 'planned';

const STATUS_TONE: Record<DeliverableStatus, { dot: string; pill: string; label: string }> = {
  done: {
    dot: 'bg-[#52c49d]',
    pill: 'bg-[#52c49d]/10 text-[#1f7a55] border-[#52c49d]/30',
    label: 'Done',
  },
  in_review: {
    dot: 'bg-[#594CE8]',
    pill: 'bg-[#594CE8]/10 text-[#594CE8] border-[#594CE8]/30',
    label: 'In Review',
  },
  in_progress: {
    dot: 'bg-[#f0a04d]',
    pill: 'bg-[#f0a04d]/10 text-[#a05a14] border-[#f0a04d]/30',
    label: 'In Progress',
  },
  planned: {
    dot: 'bg-muted-foreground/40',
    pill: 'bg-muted text-muted-foreground border-border',
    label: 'Planned',
  },
};

function ProgressRing({ value, size = 64 }: { value: number; size?: number }) {
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="hsl(var(--border))" strokeWidth={stroke} fill="none" />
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
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-foreground">
        {value}%
      </span>
    </div>
  );
}

function buildWorkstreams(readiness: LaunchReadiness): WorkstreamMeta[] {
  const gtmCoverage = readiness.workstreams.find((w) => w.key === 'gtm_setup')?.completion ?? 0;
  const contentCoverage = readiness.workstreams.find((w) => w.key === 'content')?.completion ?? 0;
  const enablementCoverage = readiness.workstreams.find((w) => w.key === 'enablement')?.completion ?? 0;

  const tone = (n: number): DeliverableStatus =>
    n >= 100 ? 'done' : n >= 60 ? 'in_review' : n >= 25 ? 'in_progress' : 'planned';

  return [
    {
      key: 'product',
      label: 'Product Readiness',
      description: 'Build the right capabilities',
      icon: Package,
      iconBg: 'bg-[#594CE8]/10',
      iconColor: 'text-[#594CE8]',
      stageKey: 'pre_launch',
      deliverables: [
        {
          label: 'Live call engine',
          status: readiness.completionPct >= 75 ? 'done' : tone(readiness.completionPct),
        },
        { label: 'Call controls & UI', status: tone(readiness.completionPct - 10) },
        { label: 'Call quality & reliability', status: tone(readiness.completionPct - 25) },
        { label: 'Security & compliance', status: tone(readiness.completionPct - 40) },
      ],
    },
    {
      key: 'gtm',
      label: 'GTM Readiness',
      description: 'Prepare to reach and convert',
      icon: Megaphone,
      iconBg: 'bg-[#52c49d]/10',
      iconColor: 'text-[#1f7a55]',
      stageKey: 'launch',
      deliverables: [
        { label: 'Messaging & positioning', status: tone(gtmCoverage) },
        { label: 'Sales enablement', status: tone(enablementCoverage) },
        { label: 'Marketing campaign', status: tone((gtmCoverage + contentCoverage) / 2) },
        { label: 'Customer education', status: tone(contentCoverage) },
      ],
    },
    {
      key: 'operational',
      label: 'Operational Readiness',
      description: 'Ensure scale, support & success',
      icon: Target,
      iconBg: 'bg-[#f0a04d]/10',
      iconColor: 'text-[#a05a14]',
      stageKey: 'post_launch',
      deliverables: [
        { label: 'Support playbooks', status: tone(enablementCoverage) },
        { label: 'Training & onboarding', status: tone(enablementCoverage - 5) },
        { label: 'Monitoring & alerting', status: tone(readiness.completionPct - 30) },
        { label: 'Runbooks & SLAs', status: tone(readiness.completionPct - 50) },
      ],
    },
  ];
}

export function WorkstreamCards({ stages, tasks, readiness }: WorkstreamCardsProps) {
  const workstreams = buildWorkstreams(readiness);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {workstreams.map((w) => {
        const stageTasks = tasks.filter((t) => t.stage === w.stageKey);
        const stageDone = stageTasks.filter((t) => t.status === 'done').length;
        const stageTotal = stageTasks.length;
        const completion = stageTotal > 0 ? Math.round((stageDone / stageTotal) * 100) : 0;
        const Icon = w.icon;

        return (
          <div key={w.key} className="rounded-ds-16 border border-border bg-card p-5 flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span className={cn('inline-flex h-9 w-9 rounded-ds-8 items-center justify-center shrink-0', w.iconBg)}>
                  <Icon className={cn('h-4 w-4', w.iconColor)} />
                </span>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-foreground">{w.label}</h4>
                  <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{w.description}</p>
                </div>
              </div>
              <ProgressRing value={completion} />
            </div>

            <p className="mt-3 text-[11px] text-muted-foreground">
              {stageTotal > 0 ? `${stageDone} / ${stageTotal} tasks done` : 'No tasks defined yet'}
            </p>

            <div className="mt-4 pt-4 border-t border-border space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Key Deliverables
              </p>
              <ul className="space-y-1.5">
                {w.deliverables.map((d) => {
                  const t = STATUS_TONE[d.status];
                  return (
                    <li key={d.label} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 min-w-0">
                        {d.status === 'done' ? (
                          <Check className="h-3 w-3 text-[#52c49d] shrink-0" />
                        ) : (
                          <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', t.dot)} />
                        )}
                        <span className="text-foreground truncate">{d.label}</span>
                      </span>
                      <span
                        className={cn(
                          'text-[9px] font-semibold px-1.5 py-0.5 rounded-full border whitespace-nowrap',
                          t.pill,
                        )}
                      >
                        {t.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <button
              className="mt-4 text-[11px] font-medium text-[#594CE8] hover:underline self-start"
              type="button"
            >
              View workstream plan →
            </button>
          </div>
        );
      })}
    </div>
  );
}
