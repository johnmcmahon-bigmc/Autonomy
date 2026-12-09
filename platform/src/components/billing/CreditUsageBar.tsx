import { cn } from '@/lib/utils';
import { formatCreditsCount } from '@/lib/billing/planCatalogue';

interface CreditUsageBarProps {
  used: number;
  total: number;
  className?: string;
}

// 70%/90% are PRD §10.5 thresholds. Below 70% the bar uses the Vee purple
// gradient; 70-89% goes amber; 90%+ goes red.
function gradientFor(percent: number): string {
  if (percent >= 90) return 'linear-gradient(90deg, #C91E1C, #F4AA50)';
  if (percent >= 70) return 'linear-gradient(90deg, #F4AA50, #FFC56F)';
  return 'linear-gradient(90deg, #594CE8, #8B7BFF)';
}

export function CreditUsageBar({ used, total, className }: CreditUsageBarProps) {
  const safeTotal = total > 0 ? total : 1;
  const percent = Math.min(100, Math.round((used / safeTotal) * 100));

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-end justify-between gap-3">
        <span className="text-sm text-[#10141A]">
          <span className="font-semibold">{formatCreditsCount(used)}</span>
          <span className="text-[#676597]"> / {formatCreditsCount(total)} credits used</span>
        </span>
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#676597]">
          {percent}% used
        </span>
      </div>
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#E1DBFF]/60">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{ width: `${percent}%`, background: gradientFor(percent) }}
        />
      </div>
    </div>
  );
}
