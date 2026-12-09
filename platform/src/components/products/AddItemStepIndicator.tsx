import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

interface Props {
  steps: { label: string }[];
  /** 1-indexed current step. */
  current: number;
}

export function AddItemStepIndicator({ steps, current }: Props) {
  return (
    <div className="flex items-center justify-between px-1 py-2">
      {steps.map((meta, idx) => {
        const stepNum = idx + 1;
        const isCompleted = current > stepNum;
        const isCurrent = current === stepNum;
        return (
          <div key={stepNum} className="flex items-center flex-1">
            <div className="flex items-center gap-2 shrink-0">
              <div
                className={cn(
                  'h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-semibold border transition-colors',
                  isCompleted
                    ? 'bg-primary border-primary text-primary-foreground'
                    : isCurrent
                      ? 'border-primary text-primary bg-primary/10'
                      : 'border-border/50 text-muted-foreground bg-transparent',
                )}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" /> : stepNum}
              </div>
              <span
                className={cn(
                  'text-[12px] font-medium hidden sm:block',
                  isCurrent ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {meta.label}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={cn(
                  'flex-1 h-px mx-3 transition-colors',
                  current > stepNum ? 'bg-primary' : 'bg-border/50',
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
