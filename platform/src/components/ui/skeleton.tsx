import * as React from "react"

import { cn } from "@/lib/utils"

// DS §19 — Skeleton primitive.
//
// One component, four canonical shapes. Consumers pick a variant so the
// loading state visually matches the real content that's about to slot in.
// Pass `className` to override sizing; the variant only locks shape (radius
// and common proportions).
//
//   - `line`       — a single line of text. Override `className="w-1/3"` etc
//                    to set width; defaults to full width and 14 px tall.
//   - `avatar`     — round 40 px chip for user tiles / table rows.
//   - `card`       — 16 px rung, 128 px tall. Matches the default Card rung.
//   - `table-row`  — 48 px tall block sized for data-table row skeletons.
//   - `default`    — no shape opinion; legacy callers that relied on
//                    `bg-muted rounded-md` still work.
type SkeletonVariant = "line" | "avatar" | "card" | "table-row" | "default"

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant
}

const variantClasses: Record<SkeletonVariant, string> = {
  line: "h-4 w-full rounded-ds-8",
  avatar: "h-10 w-10 rounded-full",
  card: "h-32 w-full rounded-ds-16",
  "table-row": "h-12 w-full rounded-ds-8",
  default: "rounded-md",
}

function Skeleton({
  className,
  variant = "default",
  ...props
}: SkeletonProps) {
  return (
    <div
      className={cn(
        // DS §19 — base: animate-pulse on violete-light (#F5F3FF).
        "animate-pulse bg-corp-violet-light",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
