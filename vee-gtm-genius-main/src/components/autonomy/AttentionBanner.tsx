import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { AlertTriangle } from '@/components/icons/ds';
import type { StatusTone } from './StatusBadge';

export interface AttentionItem {
  issue: string;
  impact: string;
  actionLabel: string;
  to: string;
  severity?: StatusTone;
}

/** PRD §6.5 AttentionBanner — surfaces only when issues exist. */
export function AttentionBanner({
  items,
  healthyLabel = 'All systems healthy',
}: {
  items: AttentionItem[];
  healthyLabel?: string;
}) {
  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2 text-xs text-mt-accent">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {healthyLabel}
      </div>
    );
  }
  return (
    <div className="rounded-ds-16 border border-mt-warn/30 bg-mt-warn/5 overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-mt-warn/20 bg-mt-warn/10">
        <AlertTriangle className="h-4 w-4 text-mt-warn" />
        <span className="text-sm font-semibold text-mt-ink">Needs attention</span>
        <span className="text-xs text-mt-ink-muted">
          · {items.length} item{items.length === 1 ? '' : 's'}
        </span>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[11px] uppercase tracking-wide text-mt-ink-muted">
            <th className="text-left font-medium px-4 py-2">Issue</th>
            <th className="text-left font-medium px-4 py-2">Impact</th>
            <th className="text-right font-medium px-4 py-2">Action</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i} className="border-t border-mt-warn/15">
              <td className="px-4 py-2.5 text-mt-ink">{it.issue}</td>
              <td className="px-4 py-2.5 text-mt-ink-muted">{it.impact}</td>
              <td className="px-4 py-2.5 text-right">
                <Link to={it.to} className="text-xs font-medium text-mt-accent hover:underline">
                  {it.actionLabel} →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
