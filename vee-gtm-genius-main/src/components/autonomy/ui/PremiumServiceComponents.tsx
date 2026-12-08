import { isValidElement, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PremiumSurface({
  children,
  className,
  as: Component = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'article' | 'div';
}) {
  return <Component className={cn('autonomy-premium-surface', className)}>{children}</Component>;
}

const ICON_TILE_GLYPH = '[&>svg]:h-4 [&>svg]:w-4 [&>svg]:max-w-4 [&>svg]:shrink-0';

export function PremiumIconTile({ icon: Icon, className }: { icon: LucideIcon | ReactNode; className?: string }) {
  if (isValidElement(Icon)) {
    return <span className={cn('autonomy-icon-tile', ICON_TILE_GLYPH, className)}>{Icon}</span>;
  }
  const Component = Icon as LucideIcon;
  return (
    <span className={cn('autonomy-icon-tile', ICON_TILE_GLYPH, className)}>
      <Component className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}



export function ServiceStatus({ status }: { status: string }) {
  const live = status.toLowerCase() === 'live';
  return (
    <span className={cn(
      'autonomy-status-badge inline-flex min-h-8 items-center gap-2 border px-3 text-xs font-semibold',
      live
        ? 'border-emerald-300/50 bg-emerald-50/90 text-emerald-800'
        : 'border-white/20 bg-white/10 text-white',
    )}>
      <span className={cn('h-2 w-2 rounded-full', live ? 'bg-emerald-500' : 'bg-white/60')} aria-hidden="true" />
      {humanise(status)}
    </span>
  );
}

export function ServiceMetric({
  value,
  label,
  icon,
  warning = false,
}: {
  value: string | number;
  label: string;
  icon: LucideIcon | ReactNode;
  warning?: boolean;
}) {
  return (
    <div className="flex min-h-20 items-center gap-3 px-4 py-4 sm:px-5">
      <PremiumIconTile icon={icon} className={warning ? 'bg-amber-50 text-amber-800' : undefined} />
      <div className="min-w-0">
        <p className={cn('text-2xl font-semibold leading-none', warning ? 'text-amber-800' : 'text-mt-ink')}>{value}</p>
        <p className="mt-1.5 text-xs font-medium text-mt-ink-muted">{label}</p>
      </div>
    </div>
  );
}

export function ServiceAction({
  icon,
  label,
  description,
  onClick,
  href,
  className,
}: {
  icon: LucideIcon;
  label: string;
  description?: string;
  onClick?: () => void;
  href?: string;
  className?: string;
}) {
  const content = (
    <>
      <PremiumIconTile icon={icon} />
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-semibold text-mt-ink">{label}</span>
        {description && <span className="mt-0.5 block truncate text-[11px] text-mt-ink-muted">{description}</span>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" aria-hidden="true" />
    </>
  );
  const classes = cn('autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5', className);
  if (href) return <a href={href} className={classes}>{content}</a>;
  return <button type="button" onClick={onClick} className={classes}>{content}</button>;
}

export function ReadinessProgress({ complete, total }: { complete: number; total: number }) {
  const safeTotal = Math.max(total, 1);
  const percentage = Math.max(0, Math.min(100, Math.round((complete / safeTotal) * 100)));
  return (
    <div className="space-y-2" aria-label={`${complete} of ${total} setup items complete`}>
      <div className="flex items-center justify-between gap-4 text-xs">
        <span className="font-semibold text-mt-ink">Service setup</span>
        <span className="text-mt-ink-muted">{complete} of {total} complete</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-amber-100">
        <div className="h-full rounded-full bg-amber-500 transition-[width] duration-300" style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

function humanise(value: string) {
  return value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}
