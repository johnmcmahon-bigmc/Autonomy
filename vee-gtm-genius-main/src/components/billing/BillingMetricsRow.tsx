import { Coins, LayoutGrid, Zap, Headphones } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatCreditsCount } from '@/lib/billing/planCatalogue';
import type { BillingSummary } from '@/lib/billing/types';

interface BillingMetricsRowProps {
  summary: BillingSummary;
  className?: string;
}

interface Chip {
  Icon: typeof Coins;
  value: string;
  label: string;
}

function workspaceChip(limit: number | null): string {
  if (limit === null) return 'Unlimited';
  return `Up to ${limit}`;
}

function workflowChip(limit: number | null): string {
  if (limit === null) return 'Custom';
  return `${limit}`;
}

function supportLabel(level: string | null): string {
  if (level === 'priority') return 'Priority';
  if (level === 'dedicated_csm') return 'Dedicated';
  if (level === 'standard') return 'Standard';
  return '—';
}

function supportSub(level: string | null): string {
  if (level === 'dedicated_csm') return 'CSM';
  return 'support';
}

export function BillingMetricsRow({ summary, className }: BillingMetricsRowProps) {
  const chips: Chip[] = [
    {
      Icon: Coins,
      value: formatCreditsCount(summary.included_credits),
      label: 'credits / month',
    },
    {
      Icon: LayoutGrid,
      value: workspaceChip(summary.workspace_limit),
      label: summary.workspace_limit === 1 ? 'workspace' : 'workspaces',
    },
    {
      Icon: Zap,
      value: workflowChip(summary.workflow_concurrency_limit),
      label: 'concurrent runs',
    },
    {
      Icon: Headphones,
      value: supportLabel(summary.support_level),
      label: supportSub(summary.support_level),
    },
  ];

  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-4', className)}>
      {chips.map((c) => (
        <div
          key={c.label}
          className="flex items-center gap-3 rounded-[14px] border border-[#E1DBFF] bg-white/70 px-3 py-2.5 backdrop-blur-sm"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F3FF] text-[#594CE8]">
            <c.Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-base font-semibold text-[#10141A]">{c.value}</div>
            <div className="truncate text-[11px] uppercase tracking-[0.08em] text-[#676597]">
              {c.label}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
