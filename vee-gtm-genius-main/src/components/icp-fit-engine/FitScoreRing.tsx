import { cn } from '@/lib/utils';

interface FitScoreRingProps {
  score: number;
  size?: number;
  label?: string;
  className?: string;
}

/** SVG donut ring used everywhere we surface a 0–100 fit score. */
export function FitScoreRing({ score, size = 96, label, className }: FitScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = size / 2 - 8;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const stroke = clamped >= 80 ? '#594CE8' : clamped >= 50 ? '#F09C4B' : '#C91E1C';
  return (
    <div className={cn('relative inline-flex items-center justify-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#E1DBFF"
          strokeWidth="6"
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={stroke}
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold text-foreground tabular-nums">{clamped}</span>
        {label && (
          <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-corp-violet-dark3 mt-0.5">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
