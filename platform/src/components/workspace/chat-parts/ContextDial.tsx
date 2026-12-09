import { useMemo } from 'react';
import { LightTooltipContent, Tooltip, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface Props {
  /** How many tool results are currently retained in the LLM-visible history. */
  used: number;
  /** Hard ceiling — see MAX_TOOL_RESULTS_IN_HISTORY in chat-parts/types.ts. */
  total: number;
  className?: string;
}

const ACCENT_COOL = '#594CE8';   // primary accent — under 70% fill
const ACCENT_WARM = '#D97706';   // amber — 70-90%
const ACCENT_HOT  = '#C9201D';   // rose — 90%+
const TRACK       = 'rgba(50,48,82,0.12)';

/**
 * Claude-style micro donut showing how full the conversation's
 * data-memory budget is. Each tool result the model can see in the
 * history fills one slot; once we're at the cap the oldest slot drops
 * off when the next data query lands.
 *
 * Colour ramps cool → warm → hot as the budget fills, mirroring the
 * UX cue the user expects from Claude's own context indicator. The
 * ring is intentionally tiny (24x24) so it can sit unobtrusively in
 * the chat header next to the share/pin buttons; the tooltip carries
 * the explanation.
 */
export function ContextDial({ used, total, className }: Props) {
  const ratio = total > 0 ? Math.min(used / total, 1) : 0;
  const stroke = useMemo(() => {
    if (ratio >= 0.9) return ACCENT_HOT;
    if (ratio >= 0.7) return ACCENT_WARM;
    return ACCENT_COOL;
  }, [ratio]);

  // Geometry: 24x24 viewport, radius 9 → circumference ≈ 56.5.
  const RADIUS = 9;
  const CIRC = 2 * Math.PI * RADIUS;
  const offset = CIRC * (1 - ratio);

  const label =
    used === 0
      ? 'Memory empty'
      : ratio >= 1
        ? `Memory full · ${used} of ${total} query results`
        : `${used} of ${total} query results retained`;

  const detail =
    ratio >= 1
      ? 'Older results will drop from the model’s view as new queries land. Re-ask if you need the original context back.'
      : ratio >= 0.7
        ? 'Approaching the limit. Once full, the oldest result drops off when the next data query runs.'
        : 'Tool results from earlier turns are kept here so follow-up questions can reuse the data without re-querying.';

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className={cn(
              'inline-flex items-center justify-center h-7 w-7 rounded-full hover:bg-muted/60 transition-colors shrink-0',
              className,
            )}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              role="img"
              aria-hidden="false"
              aria-label={label}
            >
              <circle cx="12" cy="12" r={RADIUS} fill="none" stroke={TRACK} strokeWidth="2.5" />
              <circle
                cx="12"
                cy="12"
                r={RADIUS}
                fill="none"
                stroke={stroke}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={CIRC}
                strokeDashoffset={offset}
                transform="rotate(-90 12 12)"
                style={{ transition: 'stroke-dashoffset 320ms ease, stroke 200ms ease' }}
              />
              <text
                x="12"
                y="15"
                textAnchor="middle"
                fontSize="9"
                fontWeight="700"
                fill="#46446C"
                style={{ fontFamily: 'inherit' }}
              >
                {used}
              </text>
            </svg>
          </button>
        </TooltipTrigger>
        {/* LightTooltipContent — shared light-glass variant from
            tooltip.tsx. Used here (and elsewhere on the canvas) so every
            dwell-time tooltip reads as the same surface as
            CanvasHelpPanel. */}
        <LightTooltipContent side="bottom" align="end">
          <p className="text-sm font-semibold text-[#1a1825]">{label}</p>
          <p className="text-[12px] text-[#676597] mt-1 leading-snug">{detail}</p>
        </LightTooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
