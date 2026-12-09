import { Check } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface GenerationActivityStep {
  key: string;
  label: string;
}

export function ActivityDots({ className = '', stagger = 0 }: { className?: string; stagger?: number }) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)} aria-label="Working">
      {[0, 1, 2].map((dot) => (
        <span
          key={dot}
          className="h-1.5 w-1.5 rounded-full bg-current animate-bounce"
          style={{ animationDelay: `${stagger + dot * 120}ms`, animationDuration: '900ms' }}
        />
      ))}
    </span>
  );
}

export function GenerationActivity({
  title,
  detail,
  steps,
  currentKey,
  indeterminate = false,
}: {
  title: string;
  detail: string;
  steps: GenerationActivityStep[];
  currentKey?: string | null;
  indeterminate?: boolean;
}) {
  const currentIndex = currentKey ? steps.findIndex((step) => step.key === currentKey) : -1;

  return (
    <Card className="border border-mt-accent/25 bg-white p-5 shadow-card" role="status" aria-live="polite">
      <div>
        <p className="text-sm font-semibold text-mt-ink">{title}</p>
        <p className="mt-1 text-xs leading-5 text-mt-ink-muted">{detail}</p>
      </div>
      <div className="mt-4 divide-y divide-mt-border/60 rounded-ds-10 border border-mt-border/60 bg-mt-surface-sunken/40 px-4">
        {steps.map((step, index) => {
          const complete = !indeterminate && currentIndex > index;
          const active = indeterminate || currentIndex === index || (currentIndex < 0 && index === 0);
          return (
            <div key={step.key} className="flex min-h-11 items-center justify-between gap-4 py-2.5">
              <span className={cn('text-xs font-medium', complete || active ? 'text-mt-ink' : 'text-mt-ink-muted')}>{step.label}</span>
              <span className="flex h-6 min-w-8 items-center justify-center text-mt-accent">
                {complete ? <Check className="h-4 w-4" /> : active ? <ActivityDots stagger={index * 90} /> : <span className="h-1.5 w-1.5 rounded-full bg-mt-border" />}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
