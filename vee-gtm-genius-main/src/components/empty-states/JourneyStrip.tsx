import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link, Star } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

/** Inline check icon. The DS `Check` icon hard-codes `stroke="#60BE54"` so it
 *  always renders olive-green regardless of the parent's text colour, which
 *  read as a green-on-purple smudge on the journey-strip step boxes. Drawing
 *  the check inline with `currentColor` lets the parent's text-white win. */
function StepCheckIcon({ className }: { className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 12.5L10 17.5L19 7" />
    </svg>
  );
}

interface JourneyStep {
  index: number;
  title: string;
  description: string;
  icon: ReactNode;
  done: boolean;
  href?: string;
}

interface JourneyStripProps {
  appsConnected: boolean;
  /** True once the active product has at least one saved value proposition,
   *  which we treat as proof that GTM HQ context has been populated. */
  gtmHqSetup: boolean;
  agentActivated: boolean;
}

/** Inline GTM HQ glyph — a small filled square arrangement. Matches the
 *  iconography used on the GTM HQ entry point in the nav so step 2 reads
 *  as the same destination. */
function GtmHqIcon({ className }: { className?: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </svg>
  );
}

export function JourneyStrip({ appsConnected, gtmHqSetup, agentActivated }: JourneyStripProps) {
  const navigate = useNavigate();

  const steps: JourneyStep[] = [
    {
      index: 1,
      title: 'Connect your apps',
      description: 'Link your tools to power your agents.',
      icon: <Link className="h-4 w-4" />,
      done: appsConnected,
      href: '/integrations',
    },
    {
      index: 2,
      title: 'Set up GTM HQ',
      description: 'Give Vee context about your products/services.',
      icon: <GtmHqIcon className="h-4 w-4" />,
      done: gtmHqSetup,
      href: '/value-proposition',
    },
    {
      index: 3,
      title: 'Activate your first Vee agent',
      description: 'Deploy your agent and start driving impact.',
      icon: <Star className="h-4 w-4" />,
      done: agentActivated,
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);

  return (
    <section className="rounded-[16px] border border-[#E1DBFF] bg-white px-5 py-4 shadow-[0_2px_12px_rgba(89,76,232,0.05)]">
      <div className="flex flex-col xl:flex-row xl:items-center gap-4">
        <div className="xl:w-[200px] xl:shrink-0">
          <p className="text-sm font-semibold text-foreground">Your journey to automation</p>
          <p className="text-[11px] text-muted-foreground">Follow these steps to launch your first Vee Agent.</p>
        </div>
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {steps.map((step, i) => {
            const isClickable = !!step.href;
            return (
              <div key={step.index} className="flex items-center gap-3 flex-1">
                <button
                  type="button"
                  onClick={isClickable ? () => navigate(step.href!) : undefined}
                  disabled={!isClickable}
                  className={cn(
                    'flex items-center gap-3 flex-1 min-w-0 text-left rounded-[10px] transition-colors',
                    isClickable && 'hover:bg-[#F8F8FF] cursor-pointer p-1 -m-1',
                    !isClickable && 'cursor-default',
                  )}
                >
                  <div
                    className={cn(
                      'h-9 w-9 shrink-0 rounded-[10px] grid place-items-center text-xs font-bold transition-all',
                      step.done
                        ? 'bg-[#594CE8] text-white'
                        : 'bg-[#F0EBFF] text-[#594CE8]',
                    )}
                    aria-label={step.done ? `${step.title} (complete)` : `${step.title} (pending)`}
                  >
                    {step.done ? <StepCheckIcon className="h-5 w-5" /> : <span>{step.index}</span>}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#594CE8]">{step.icon}</span>
                      <p className="text-[13px] font-semibold text-foreground truncate">{step.title}</p>
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-1">{step.description}</p>
                  </div>
                </button>
                {i < steps.length - 1 && (
                  <div className="hidden sm:block h-px flex-1 max-w-[24px] bg-gradient-to-r from-[#E1DBFF] to-transparent" />
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 xl:shrink-0 xl:pl-2 xl:border-l xl:border-[#E1DBFF]">
          <div className="relative h-12 w-12">
            <svg viewBox="0 0 36 36" className="h-12 w-12 -rotate-90">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#F0EBFF" strokeWidth="3" />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                stroke="#594CE8"
                strokeWidth="3"
                strokeDasharray={`${(percent / 100) * 97.4} 97.4`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 grid place-items-center">
              <span className="text-[11px] font-bold text-[#594CE8]">{percent}%</span>
            </div>
          </div>
          <span className="text-xs font-medium text-muted-foreground">Complete</span>
        </div>
      </div>
    </section>
  );
}
