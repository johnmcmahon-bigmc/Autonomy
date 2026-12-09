import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

interface FitEngineShellProps {
  eyebrow?: string;
  title: string;
  description?: string;
  step?: { current: number; total: number };
  actions?: ReactNode;
  children: ReactNode;
  /** Show the back-to-overview link in the header. Defaults to true. */
  showBack?: boolean;
  /** Override the back link href. Defaults to /icp-fit-engine. */
  backTo?: string;
  /** Override the back link label. Defaults to "Back to overview". */
  backLabel?: string;
}

/**
 * Shared shell for every ICP Fit Engine sub-page. Renders a consistent header
 * with eyebrow, title, description, optional step indicator, and action slot.
 * Centralises the visual rhythm so every screen reads as part of the same
 * journey instead of a one-off page.
 */
export function FitEngineShell({
  eyebrow = 'ICP Fit',
  title,
  description,
  step,
  actions,
  children,
  showBack = true,
  backTo = '/icp-fit-engine',
  backLabel = 'Back to overview',
}: FitEngineShellProps) {
  return (
    <div className="space-y-6">
      <header className="space-y-3">
        {showBack && (
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-corp-violet-dark3 hover:text-corp-accent transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {backLabel}
          </Link>
        )}
        <div className="flex items-start justify-between gap-6 flex-wrap">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-bold tracking-[0.1em] uppercase text-corp-accent">
                {eyebrow}
              </span>
              {step && (
                <span className="text-[11px] font-semibold text-corp-violet-dark3 tabular-nums">
                  Step {step.current} of {step.total}
                </span>
              )}
            </div>
            <h1 className="text-[28px] font-extrabold tracking-tight text-foreground leading-tight">
              {title}
            </h1>
            {description && (
              <p className="text-sm text-corp-violet-dark3 max-w-3xl">{description}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
        </div>
      </header>
      <div className={cn('space-y-6')}>{children}</div>
    </div>
  );
}
