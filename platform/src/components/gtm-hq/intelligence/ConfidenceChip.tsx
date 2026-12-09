import { cn } from '@/lib/utils';

export interface ConfidenceChipProps {
  score: number;
  label?: string;
  className?: string;
  size?: 'sm' | 'md';
}

function toneFor(score: number) {
  if (score >= 80) return { bg: 'bg-[#53C59D]/15', text: 'text-[#2E8B72]', dot: 'bg-[#53C59D]' };
  if (score >= 60) return { bg: 'bg-[#F09C4B]/15', text: 'text-[#A06A2E]', dot: 'bg-[#F09C4B]' };
  return { bg: 'bg-[#C91E1C]/12', text: 'text-[#C91E1C]', dot: 'bg-[#C91E1C]' };
}

export function ConfidenceChip({ score, label = 'Confidence', className, size = 'sm' }: ConfidenceChipProps) {
  const tone = toneFor(score);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-[600]',
        tone.bg,
        tone.text,
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
      <span className="uppercase tracking-[0.06em]">{label}</span>
      <span className="font-[700]">{score}%</span>
    </span>
  );
}

export interface FreshnessChipProps {
  /** Human-readable freshness: "2h ago", "Today", "3d ago", "Stale" */
  label: string;
  /** Optional tone hint; auto-derives from label when missing. */
  tone?: 'fresh' | 'recent' | 'stale';
  className?: string;
}

export function FreshnessChip({ label, tone, className }: FreshnessChipProps) {
  const derived: NonNullable<FreshnessChipProps['tone']> =
    tone ?? (/stale|week|month|outdated/i.test(label) ? 'stale' : /d ago|day/i.test(label) ? 'recent' : 'fresh');
  const palette =
    derived === 'fresh'
      ? 'bg-[#594CE8]/10 text-[#594CE8]'
      : derived === 'recent'
        ? 'bg-corp-violet-light text-corp-violet-dark3'
        : 'bg-[#F09C4B]/15 text-[#A06A2E]';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-[600]',
        palette,
        className,
      )}
    >
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" strokeLinecap="round" />
      </svg>
      {label}
    </span>
  );
}

export interface SourceCountChipProps {
  count: number;
  className?: string;
}

export function SourceCountChip({ count, className }: SourceCountChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-corp-violet-white2 dark:bg-corp-violet-black px-2 py-0.5 text-[11px] font-[600] text-corp-violet-dark3 dark:text-corp-violet-gray',
        className,
      )}
    >
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
      </svg>
      {count} {count === 1 ? 'source' : 'sources'}
    </span>
  );
}
