import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * SignalMetric — canonical Autonomy metric card (PRD-00 EXP-005).
 *
 * A single number plus a short label, an optional secondary value or trend,
 * and an optional status tone that colours the accent. Designed to sit in
 * a row on the Command Centre and every Service Control Room.
 */

export type SignalTone = 'neutral' | 'success' | 'warning' | 'critical' | 'info';

const TONE: Record<SignalTone, { dot: string; strong: string }> = {
  neutral:  { dot: 'bg-mt-ink-subtle',            strong: 'text-mt-ink' },
  success:  { dot: 'bg-mt-accent',                strong: 'text-mt-accent-strong' },
  warning:  { dot: 'bg-mt-warn',                  strong: 'text-mt-warn' },
  critical: { dot: 'bg-mt-critical',              strong: 'text-mt-critical' },
  info:     { dot: 'bg-mt-info',                  strong: 'text-mt-info' },
};

export interface SignalMetricProps {
  label: string;
  value: string | number;
  suffix?: string;
  hint?: string;
  tone?: SignalTone;
  icon?: LucideIcon;
  loading?: boolean;
}

export function SignalMetric({
  label, value, suffix, hint, tone = 'neutral', icon: Icon, loading,
}: SignalMetricProps) {
  if (loading) {
    return (
      <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-4 animate-pulse">
        <div className="h-3 w-24 bg-mt-surface-sunken rounded" />
        <div className="mt-3 h-7 w-16 bg-mt-surface-sunken rounded" />
        <div className="mt-2 h-3 w-32 bg-mt-surface-sunken rounded" />
      </div>
    );
  }
  const t = TONE[tone];
  return (
    <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-4 flex flex-col gap-1">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-wide text-mt-ink-muted">
        <span className={cn('h-1.5 w-1.5 rounded-full', t.dot)} aria-hidden />
        <span>{label}</span>
        {Icon && <Icon className="ml-auto h-3.5 w-3.5 text-mt-ink-subtle" aria-hidden />}
      </div>
      <div className="flex items-baseline gap-1 mt-1">
        <span className={cn('text-2xl font-semibold tabular-nums', t.strong)}>{value}</span>
        {suffix && <span className="text-sm text-mt-ink-muted">{suffix}</span>}
      </div>
      {hint && <p className="text-xs text-mt-ink-muted">{hint}</p>}
    </div>
  );
}
