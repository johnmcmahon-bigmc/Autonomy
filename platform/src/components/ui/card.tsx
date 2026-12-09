import * as React from "react"

import { cn } from "@/lib/utils"

// Design System §3 — Card primitive.
//
// Canonical card: 16 px radius (ds-16 ladder rung), `shadow-card` (maps to
// `--card-shadow`). Pass `variant="lg"` for the heavier elevation used on
// hero / dashboard tiles (`--card-shadow-lg`). The brand `vee-liquid-surface`
// glass aesthetic is preserved — it is orthogonal to the DS ladder.
//
// DS §27.6 — pass `interactive` on cards the user can click. Adds a 2px
// hover-lift and a shadow-lg swap on the sm-duration / standard-ease
// tokens. Passive cards (stat tiles, info panels) omit the prop so they
// stay still. Reduced-motion collapses the transform via the motion
// duration var override.
type CardVariant = "default" | "lg" | "glass"

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
  /** Cards that respond to click. Adds hover lift + shadow promotion. */
  interactive?: boolean
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = "default", interactive = false, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        variant === "glass"
          ? "ds-liquid-glass rounded-ds-16 text-card-foreground"
          : "vee-liquid-surface rounded-ds-16 border border-border bg-card/60 text-card-foreground",
        variant === "lg" && "shadow-card-lg",
        variant === "default" && "shadow-card",
        interactive &&
          "transition-[transform,box-shadow] duration-ds-sm ease-ds-standard hover:-translate-y-0.5 hover:shadow-card-lg",
        className
      )}
      {...props}
    />
  )
)
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-6", className)}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "text-2xl font-semibold leading-none tracking-tight",
      className
    )}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-6 pt-0", className)} {...props} />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-6 pt-0", className)}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
