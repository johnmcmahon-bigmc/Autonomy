import { cn } from '@/lib/utils';

interface ConfidenceBadgeProps {
  /** 0–1 confidence score, OR a label like 'high'/'medium'/'low'. */
  value: number | 'high' | 'medium' | 'low';
  /** Optional override for the displayed label. */
  label?: string;
  className?: string;
}

function bandFromScore(score: number): 'high' | 'medium' | 'low' {
  if (score >= 0.75) return 'high';
  if (score >= 0.5) return 'medium';
  return 'low';
}

const TONE: Record<'high' | 'medium' | 'low', string> = {
  high: 'bg-[#53C59D] text-[#F8F8FF]',
  medium: 'bg-[#F09C4B] text-[#F8F8FF]',
  low: 'bg-[#C91E1C] text-[#F8F8FF]',
};

export function ConfidenceBadge({ value, label, className }: ConfidenceBadgeProps) {
  const band = typeof value === 'number' ? bandFromScore(value) : value;
  const displayLabel =
    label ??
    (typeof value === 'number'
      ? `${band[0].toUpperCase()}${band.slice(1)} (${Math.round(value * 100)}%)`
      : `${band[0].toUpperCase()}${band.slice(1)}`);
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest',
        TONE[band],
        className,
      )}
    >
      {displayLabel}
    </span>
  );
}
