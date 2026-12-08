import type { ReactNode } from 'react';

/**
 * PRD §6.5 MetricCard — number, label, one-line trend/context.
 */
export function MetricCard({
  label,
  value,
  context,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  context?: ReactNode;
  tone?: 'neutral' | 'positive' | 'warning' | 'danger';
}) {
  const toneClass =
    tone === 'positive'
      ? 'text-mt-accent'
      : tone === 'warning'
      ? 'text-mt-warn'
      : tone === 'danger'
      ? 'text-mt-critical'
      : 'text-mt-ink-muted';
  return (
    <div className="rounded-ds-16 border border-mt-border bg-mt-surface p-5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-mt-ink-muted">{label}</p>
      <p className="text-[28px] leading-none font-semibold text-mt-ink tabular-nums mt-2">{value}</p>
      {context && <p className={`text-xs mt-2 ${toneClass}`}>{context}</p>}
    </div>
  );
}
