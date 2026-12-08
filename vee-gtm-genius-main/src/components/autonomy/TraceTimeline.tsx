import { cn } from '@/lib/utils';
import { Ban } from 'lucide-react';
import { Check, Clock, X } from '@/components/icons/ds';
import type { ExecutionTraceStep } from '@/data/autonomy';

/**
 * TraceTimeline — canonical execution trace (PRD-00 EXP-005 / PRD-10).
 * Vertical timeline of steps with status dots, labels, details and
 * durations. Used on the execution detail and XFlow surfaces.
 */

const STATUS = {
  ok:      { icon: Check, ring: 'bg-mt-accent text-mt-accent-fg',       line: 'bg-mt-accent/50' },
  pending: { icon: Clock, ring: 'bg-mt-surface-sunken text-mt-ink-muted border border-dashed border-mt-border', line: 'bg-mt-border' },
  blocked: { icon: Ban,   ring: 'bg-mt-warn text-mt-accent-fg',         line: 'bg-mt-warn/40' },
  failed:  { icon: X,     ring: 'bg-mt-critical text-mt-accent-fg',     line: 'bg-mt-critical/40' },
} as const;

function fmtDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = Math.floor(ms / 60_000);
  const secs = Math.round((ms % 60_000) / 1000);
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}

export function TraceTimeline({ steps }: { steps: ExecutionTraceStep[] }) {
  return (
    <ol className="relative">
      {steps.map((s, i) => {
        const st = STATUS[s.status];
        const Icon = st.icon;
        const isLast = i === steps.length - 1;
        return (
          <li key={s.id} className="relative pl-9 pb-4 last:pb-0">
            {!isLast && (
              <span className={cn('absolute left-3 top-6 bottom-0 w-px', st.line)} aria-hidden />
            )}
            <span
              className={cn(
                'absolute left-0 top-0 h-6 w-6 rounded-full flex items-center justify-center',
                st.ring,
              )}
              aria-hidden
            >
              <Icon className="h-3.5 w-3.5" />
            </span>

            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-medium text-mt-ink">{s.label}</span>
                  <span className="text-[10px] uppercase tracking-wide text-mt-ink-subtle">{s.kind.replace('_', ' ')}</span>
                </div>
                <p className="text-xs text-mt-ink-muted mt-0.5">{s.detail}</p>
              </div>
              <span className="text-xs text-mt-ink-subtle tabular-nums shrink-0">
                {s.status === 'pending' ? '—' : fmtDuration(s.durationMs)}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
