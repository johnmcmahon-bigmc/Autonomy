import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// DS §5.3 — Badges are pill-shaped (rounded-full), 12 px tall text at
// 600 weight. Canonical variants: `default` (solid accent), `secondary`
// (violete wash), `destructive` (low-1 gradient), plus semantic
// `info`/`success`/`warning`/`error` wired to the §2.5 health gradients.
//
// Deprecated — kept for backward-compat but Phase C should migrate away:
//   - `outline`  → prefer `secondary` or semantic variant
//   - `accent`   → prefer `default`
//   - `soft`     → prefer `secondary`
//   - `muted`    → prefer `secondary`
const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-corp-accent text-corp-violet-white hover:bg-corp-accent/90",
        secondary:
          "border-transparent bg-corp-violet-light text-corp-violet-black hover:bg-corp-violet-light/80",
        destructive:
          "border-transparent bg-health-low-1 text-corp-violet-white hover:bg-health-low-1/90",
        info:
          "border-transparent bg-health-mid-1/20 text-corp-violet-black",
        success:
          "border-transparent bg-health-high-2/25 text-corp-violet-black",
        warning:
          "border-transparent bg-health-mid-3/30 text-corp-violet-black",
        error:
          "border-transparent bg-health-low-1/25 text-corp-violet-black",
        /** @deprecated DS §5.3 — use `secondary` or a semantic variant. */
        outline: "text-foreground border-border",
        /** @deprecated DS §5.3 — use `default`. */
        accent:
          "border-transparent bg-accent text-accent-foreground hover:bg-accent/80",
        /** @deprecated DS §5.3 — use `secondary`. */
        soft:
          "border-transparent bg-muted text-muted-foreground hover:bg-muted/80",
        /** @deprecated DS §5.3 — use `secondary`. */
        muted:
          "border-transparent bg-muted/50 text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
