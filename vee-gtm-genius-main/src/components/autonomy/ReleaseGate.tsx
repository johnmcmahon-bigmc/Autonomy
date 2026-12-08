import { CheckCircle2 } from 'lucide-react';
import { XCircle, AlertTriangle, Clock } from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import type { ReleaseGateStatus } from '@/data/autonomy';

/** ReleaseGate — canonical release-gate list (PRD-09). */
const STATUS = {
  pass:    { icon: CheckCircle2, tone: 'text-mt-accent-strong bg-mt-accent/10 border-mt-accent/25', label: 'Pass' },
  warn:    { icon: AlertTriangle, tone: 'text-mt-warn bg-mt-warn/10 border-mt-warn/25', label: 'Warn' },
  fail:    { icon: XCircle,      tone: 'text-mt-critical bg-mt-critical/10 border-mt-critical/25', label: 'Fail' },
  pending: { icon: Clock,        tone: 'text-mt-ink-muted bg-mt-surface-sunken border-mt-border', label: 'Pending' },
} as const;

export function ReleaseGate({ gates }: { gates: ReleaseGateStatus[] }) {
  return (
    <ul className="divide-y divide-mt-border rounded-ds-12 border border-mt-border bg-mt-surface overflow-hidden">
      {gates.map((g) => {
        const st = STATUS[g.status];
        const Icon = st.icon;
        return (
          <li key={g.label} className="px-4 py-3 flex items-start gap-3">
            <span className={cn('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border', st.tone)}>
              <Icon className="h-4 w-4" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-mt-ink">{g.label}</span>
                <span className={cn('text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded-full border', st.tone)}>
                  {st.label}
                </span>
              </div>
              <p className="text-xs text-mt-ink-muted mt-0.5">{g.detail}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
