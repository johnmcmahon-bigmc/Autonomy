import * as React from "react"

import { cn } from "@/lib/utils"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        // QA r11 — flat textarea pairing with the flat Input primitive.
        // No bg, no border; placeholder locked to 14/400 / `#918EB1`
        // so every multi-line field matches the single-line ones.
        className={cn(
          "flex min-h-[80px] w-full rounded-ds-12 border border-[#E4E2F0] bg-transparent px-3 py-2 text-[14px] text-foreground ring-offset-background placeholder:text-[14px] placeholder:font-[400] placeholder:text-[#918EB1] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#594CE8]/25 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
