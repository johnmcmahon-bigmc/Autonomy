import { INTENT_PILLS, ROLE_PILLS } from '@/lib/agentSearch';

interface SearchPillsProps {
  onSelect: (label: string) => void;
  variant: 'dark' | 'light';
}

/**
 * Zero-state discovery pills shown when the search field is empty.
 * Two rows: Filter by Intent and Filter by Role.
 */
export function SearchPills({ onSelect, variant }: SearchPillsProps) {
  const isDark = variant === 'dark';

  const labelClass = isDark
    ? 'text-[10px] font-semibold uppercase tracking-wider text-corp-violet-white/40'
    : 'text-[10px] font-semibold uppercase tracking-wider text-muted-foreground';

  const pillClass = isDark
    ? 'px-3 py-1.5 rounded-full text-xs font-medium border border-white/[0.12] bg-white/[0.06] text-corp-violet-white/70 hover:bg-white/[0.12] hover:text-corp-violet-white transition-all cursor-pointer'
    : 'px-3 py-1.5 rounded-full text-xs font-medium border border-border bg-muted/50 text-muted-foreground hover:bg-primary/10 hover:text-primary hover:border-primary/30 transition-all cursor-pointer';

  return (
    <div className="space-y-3">
      <div>
        <p className={`${labelClass} mb-2`}>What do you want to do?</p>
        <div className="flex flex-wrap gap-1.5">
          {INTENT_PILLS.map(intent => (
            <button
              key={intent}
              onClick={() => onSelect(intent)}
              className={pillClass}
            >
              {intent}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className={`${labelClass} mb-2`}>What role do you do?</p>
        <div className="flex flex-wrap gap-1.5">
          {ROLE_PILLS.map(role => (
            <button
              key={role}
              onClick={() => onSelect(role)}
              className={pillClass}
            >
              {role}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
