import { Link } from 'react-router-dom';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { ChevronRight } from '@/components/icons/ds';
import { StatusBadge, type StatusTone } from './StatusBadge';

/**
 * PRD §6.5 NavigationTile — icon · title · one-line state · chevron.
 * Whole tile is a single link. Internal → ChevronRight; external → ArrowUpRight.
 */
export function NavigationTile({
  icon: Icon,
  title,
  state,
  to,
  external = false,
  status,
  statusLabel,
}: {
  icon: LucideIcon;
  title: string;
  state: string;
  to: string;
  external?: boolean;
  status?: StatusTone;
  statusLabel?: string;
}) {
  const Arrow = external ? ArrowUpRight : ChevronRight;
  const inner = (
    <div className="group relative flex items-start gap-3 rounded-ds-16 border border-mt-border bg-mt-surface p-5 transition-colors hover:border-mt-accent/40 hover:bg-mt-surface-sunken focus-within:ring-2 focus-within:ring-mt-accent/40 h-full">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-12 bg-mt-accent/10 text-mt-accent">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-mt-ink truncate">{title}</h3>
          {status && statusLabel && <StatusBadge tone={status}>{statusLabel}</StatusBadge>}
        </div>
        <p className="text-xs text-mt-ink-muted mt-0.5 truncate">{state}</p>
      </div>
      <Arrow className="h-4 w-4 text-mt-ink-muted shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" />
    </div>
  );
  if (external) {
    return (
      <a href={to} target="_blank" rel="noopener noreferrer" className="block">
        {inner}
      </a>
    );
  }
  return (
    <Link to={to} className="block">
      {inner}
    </Link>
  );
}
