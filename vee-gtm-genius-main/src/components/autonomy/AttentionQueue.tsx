import { Link } from 'react-router-dom';
import { AlertOctagon, ShieldAlert, PlugZap, GitPullRequestClosed, ThumbsUp } from 'lucide-react';
import { AlertTriangle, Info, ChevronRight, Clock } from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import type { AttentionItem, AttentionKind, AttentionSeverity } from '@/data/autonomy';

/**
 * AttentionQueue — canonical prioritised list of items requiring a human
 * (PRD-00 EXP-005 / PRD-01 CMD-002). Groups approvals, incidents, SLA
 * risks, blocked releases, policy-gate failures and connector impact into
 * one destination-first list.
 */

const KIND_ICON: Record<AttentionKind, typeof AlertOctagon> = {
  approval:          ThumbsUp,
  incident:          AlertOctagon,
  sla_risk:          Clock,
  blocked_release:   GitPullRequestClosed,
  policy_gate_fail:  ShieldAlert,
  connector_impact:  PlugZap,
};

const SEV: Record<AttentionSeverity, { border: string; badge: string; label: string }> = {
  critical: {
    border: 'border-l-mt-critical',
    badge: 'bg-mt-critical/10 text-mt-critical border-mt-critical/25',
    label: 'Critical',
  },
  high: {
    border: 'border-l-mt-warn',
    badge: 'bg-mt-warn/10 text-mt-warn border-mt-warn/25',
    label: 'High',
  },
  medium: {
    border: 'border-l-[hsl(var(--corp-blu))]',
    badge: 'bg-[hsl(var(--corp-blu))]/10 text-[hsl(var(--corp-blu))] border-[hsl(var(--corp-blu))]/25',
    label: 'Medium',
  },
  low: {
    border: 'border-l-mt-ink-subtle',
    badge: 'bg-mt-surface-sunken text-mt-ink-muted border-mt-border',
    label: 'Low',
  },
};

export interface AttentionQueueProps {
  items: AttentionItem[];
  title?: string;
  emptyLabel?: string;
  showService?: boolean;
  limit?: number;
}

export function AttentionQueue({
  items, title = 'Needs attention', emptyLabel = 'Nothing needs attention. Services are healthy.',
  showService = true, limit,
}: AttentionQueueProps) {
  const list = typeof limit === 'number' ? items.slice(0, limit) : items;

  return (
    <section className="rounded-ds-12 border border-mt-border bg-mt-surface overflow-hidden">
      <header className="flex items-center justify-between px-4 py-3 border-b border-mt-border">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-mt-warn" aria-hidden />
          <h2 className="text-sm font-semibold text-mt-ink">{title}</h2>
          {items.length > 0 && (
            <span className="text-xs text-mt-ink-muted">· {items.length}</span>
          )}
        </div>
      </header>

      {list.length === 0 ? (
        <div className="px-4 py-8 text-sm text-mt-ink-muted flex items-center gap-2">
          <Info className="h-4 w-4" aria-hidden /> {emptyLabel}
        </div>
      ) : (
        <ul className="divide-y divide-mt-border">
          {list.map((a) => {
            const Icon = KIND_ICON[a.kind];
            const sev = SEV[a.severity];
            return (
              <li key={a.id}>
                <Link
                  to={a.targetRoute}
                  className={cn(
                    'flex items-start gap-3 px-4 py-3 border-l-2 hover:bg-mt-surface-sunken transition-colors group',
                    sev.border,
                  )}
                >
                  <Icon className="h-4 w-4 mt-0.5 text-mt-ink-muted shrink-0" aria-hidden />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-mt-ink truncate">{a.title}</span>
                      <span className={cn('text-[10px] uppercase tracking-wide px-1.5 py-0.5 border rounded-full', sev.badge)}>
                        {sev.label}
                      </span>
                      {showService && (
                        <span className="text-xs text-mt-ink-muted">· {a.serviceName}</span>
                      )}
                    </div>
                    <p className="text-xs text-mt-ink-muted mt-0.5 truncate">{a.detail}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-mt-accent-strong opacity-80 group-hover:opacity-100 hidden sm:inline">
                      {a.actionLabel}
                    </span>
                    <ChevronRight className="h-4 w-4 text-mt-ink-subtle" aria-hidden />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
