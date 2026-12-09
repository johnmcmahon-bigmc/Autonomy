import type { ReactNode } from 'react';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_CLASS: Record<StatusTone, string> = {
  success: 'bg-mt-accent/10 text-mt-accent border-mt-accent/25',
  warning: 'bg-mt-warn/10 text-mt-warn border-mt-warn/25',
  danger: 'bg-mt-critical/10 text-mt-critical border-mt-critical/25',
  info: 'bg-mt-info/10 text-mt-info border-mt-info/25',
  neutral: 'bg-mt-ink/5 text-mt-ink-muted border-mt-border',
};

/** PRD §6.5 StatusBadge — colour + text (never colour-only). */
export function StatusBadge({ tone = 'neutral', children }: { tone?: StatusTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${TONE_CLASS[tone]}`}
    >
      {children}
    </span>
  );
}
