/**
 * Resident Experience — quick replies & welcome suggestions.
 */
import { type ReactNode } from 'react';
import { useResidentTheme } from './ThemeContext';

export interface QuickReply {
  label: string;
  icon?: ReactNode;
  emoji?: string;
}

export function QuickReplies({
  replies, layout = 'wrap', onSelect,
}: {
  replies: (string | QuickReply)[];
  layout?: 'wrap' | 'stack' | 'tray';
  onSelect?: (label: string) => void;
}) {
  const t = useResidentTheme();
  const items: QuickReply[] = replies.map((r) => (typeof r === 'string' ? { label: r } : r));
  const containerClass = layout === 'stack'
    ? 'flex flex-col gap-2'
    : layout === 'tray'
      ? 'flex flex-wrap items-center gap-2'
      : 'flex flex-wrap gap-2';

  return (
    <div className={containerClass}>
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => onSelect?.(item.label)}
          className={`resident-chip inline-flex items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold shadow-sm transition-all hover:-translate-y-px hover:shadow-md active:translate-y-0 ${
            layout === 'stack' ? 'w-full px-4 py-3' : layout === 'tray' ? 'min-h-10 px-4 py-2.5' : 'px-3.5 py-2'
          }`}
          style={{ color: 'var(--r-ink)', border: '1px solid var(--r-line)' }}
        >
          {item.emoji && <span className="text-base leading-none">{item.emoji}</span>}
          {item.icon && <span style={{ color: t.success }} className="resident-icon-green shrink-0">{item.icon}</span>}
          <span className={layout === 'stack' ? 'min-w-0 flex-1 text-left' : ''}>{item.label}</span>
        </button>
      ))}
    </div>
  );
}

export function WelcomeSuggestions({
  title = 'Or try asking about…', suggestions, onSelect,
}: {
  title?: string;
  suggestions: QuickReply[];
  onSelect?: (label: string) => void;
}) {
  const t = useResidentTheme();
  return (
    <div>
      <p className="mb-2 text-[13px] font-medium" style={{ color: t.onSurfaceMuted }}>{title}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {suggestions.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => onSelect?.(s.label)}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-left text-sm font-semibold shadow-sm transition-shadow hover:shadow-md"
            style={{ color: t.ink, border: `1px solid ${t.line}` }}
          >
            {s.icon && <span style={{ color: t.success }} className="resident-icon-green shrink-0">{s.icon}</span>}
            <span className="min-w-0 truncate">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
