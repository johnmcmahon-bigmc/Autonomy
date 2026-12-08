import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface MetricTileProps {
  label: string;
  value: ReactNode;
  /** Small trailing badge or trend chip. */
  trend?: ReactNode;
  /** Optional caption under the value. */
  caption?: string;
  className?: string;
}

export function MetricTile({ label, value, trend, caption, className }: MetricTileProps) {
  return (
    <Card className={cn('bg-card/60 backdrop-blur-sm border-border/50 p-4', className)}>
      <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-corp-violet-dark3 mb-1.5">
        {label}
      </p>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xl font-extrabold text-foreground tabular-nums tracking-tight">
          {value}
        </span>
        {trend}
      </div>
      {caption && (
        <p className="text-xs text-corp-violet-dark3 mt-1.5 line-clamp-2">{caption}</p>
      )}
    </Card>
  );
}
