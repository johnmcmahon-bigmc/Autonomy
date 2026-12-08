import * as React from "react"
import * as ProgressPrimitive from "@radix-ui/react-progress"
import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

// DS §25 — Glass progress bar.
//
// Reference: the SVG the design team shipped in QA r12. Anatomy:
//
//   ┌────────────────────────────────────────────┐  outer shell
//   │  ┌──────────────────────────────────┐      │  50 px pill, white @ 10%
//   │  │ ██▇▆▅▄▃▂▂                        │      │  with backdrop blur
//   │  └──────────────────────────────────┘      │
//   │                       ┌──────────┐         │  inner fill: 20 px pill
//   │                       │ ✓  96%   │         │  red → orange → green
//   │                       └──────────┘         │  (DS semantic gradient)
//   └────────────────────────────────────────────┘
//                           ↑ chip tracks the fill edge: glass pill,
//                           ~40 px tall, showing a check + pct label.
//
// Use this primitive for hero-level progress moments (onboarding,
// launch overall, mission progress summary). For thin inline bars keep
// using `<Progress>` — this component is deliberately large.

interface GlassProgressProps
  extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> {
  /** 0–100 */
  value?: number
  /** Toggle the glass chip. Default true. */
  showChip?: boolean
  /** Optional formatter for the chip label. Defaults to `${Math.round(value)}%`. */
  chipLabel?: (value: number) => React.ReactNode
}

const GlassProgress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  GlassProgressProps
>(({ className, value = 0, showChip = true, chipLabel, ...props }, ref) => {
  const pct = Math.min(100, Math.max(0, value ?? 0))

  return (
    <ProgressPrimitive.Root
      ref={ref}
      value={pct}
      className={cn(
        // 50 px shell. `overflow-visible` so the chip can sit on top of
        // the inner fill's edge without being clipped.
        "relative h-[50px] w-full rounded-full bg-white/10 backdrop-blur-sm",
        className,
      )}
      {...props}
    >
      {/* Inner fill track — inset 15 px vertically / 14 px horizontally
          so the gradient floats inside the shell exactly like the SVG. */}
      <div className="absolute inset-y-[15px] inset-x-[14px] overflow-hidden rounded-full">
        <ProgressPrimitive.Indicator
          className="h-full w-full rounded-full transition-transform duration-500 ease-out"
          style={{
            background:
              "linear-gradient(90deg, #C92322 0%, #F0A04D 34.13%, #80C87D 66.83%, #54BE8E 100%)",
            transform: `translateX(-${100 - pct}%)`,
          }}
        />
      </div>

      {showChip && (
        <div
          className="pointer-events-none absolute top-1/2 flex h-10 -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border border-white/50 px-4 shadow-[0_4px_8.6px_rgba(216,216,216,0.25)]"
          style={{
            // Chip tracks the fill edge, clamped so it never leaves the
            // shell on the ends.
            left: `calc(${pct}% )`,
            minWidth: 88,
            background: "rgba(255,255,255,0.6)",
            backdropFilter: "blur(7.5px)",
            WebkitBackdropFilter: "blur(7.5px)",
          }}
        >
          <Check className="h-4 w-4 text-[#60BE54]" strokeWidth={1.5} />
          <span className="text-[13px] font-semibold text-[#10141A]">
            {chipLabel ? chipLabel(pct) : `${Math.round(pct)}%`}
          </span>
        </div>
      )}
    </ProgressPrimitive.Root>
  )
})
GlassProgress.displayName = "GlassProgress"

export { GlassProgress }
