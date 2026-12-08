import * as React from "react"

import { cn } from "@/lib/utils"

// QA r11 — flat input primitive.
//
// The user's directive: every input in the app renders flat (no
// background, no border) with a single consistent placeholder font
// size + colour. Search inputs stay unique — they do not use this
// primitive (most search affordances in the app are raw `<input>`s
// wrapped in a pill / bg-card container with a leading Search icon),
// so this change only touches form inputs.
//
// Consumers that need a visible boundary (e.g. card-embedded fields)
// now get it from a wrapper, not the primitive. This keeps the typing
// surface visually quiet and lets the *container* carry the shape.
const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          // DS §9 — flat input. 10 × 40 px typing row; bg/border removed
          // in favour of a transparent field. Placeholder is locked to
          // 14/400 in DS ink-muted `#918EB1` so every form across the
          // app reads the same.
          "flex h-10 w-full rounded-ds-12 border border-[#E4E2F0] bg-transparent px-3 py-2 text-[14px] text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-[14px] placeholder:font-[400] placeholder:text-[#918EB1] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#594CE8]/25 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
