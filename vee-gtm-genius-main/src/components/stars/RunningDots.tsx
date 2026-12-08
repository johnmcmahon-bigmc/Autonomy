import { cn } from '@/lib/utils';

/**
 * Three small circles that cycle through Vee's brand purples to convey an
 * "in flight" agent flow — used in place of the static status dot when an
 * execution is `running` or `awaiting_async`. Inspired by the animated
 * indicator in the Claude Code CLI sidebar.
 *
 * The cycle keyframe + per-circle animation-delay live in src/index.css.
 * Respects prefers-reduced-motion (collapses to a static primary fill).
 */
export function RunningDots({ className }: { className?: string }) {
  return (
    <svg
      className={cn('vee-running-dots', className)}
      width="20"
      height="6"
      viewBox="0 0 20 6"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="3"  cy="3" r="3" className="vee-running-dot vee-running-dot-1" />
      <circle cx="10" cy="3" r="3" className="vee-running-dot vee-running-dot-2" />
      <circle cx="17" cy="3" r="3" className="vee-running-dot vee-running-dot-3" />
    </svg>
  );
}
