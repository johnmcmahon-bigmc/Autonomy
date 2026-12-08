import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  // Base: 40px pill radius applied uniformly across all sizes.
  // DS §27.6 — tactile press: 3% scale-down on `:active` tracks finger
  // pressure without displacing surrounding layout. Colour + transform
  // transitions read the DS xs token so they feel instant but never
  // snappy. Reduced-motion collapses the duration via the CSS var.
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[40px] text-sm font-medium ring-offset-background transition-[background-color,color,transform,box-shadow] duration-ds-xs ease-ds-standard active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Glassmorphic Primary (DS §4.1). Backdrop-blur + diagonal violet→
        // near-black gradient at rest. On hover a darker gradient
        // (#323052 → #10141A) wipes in diagonally from bottom-left to
        // top-right via an absolutely-positioned ::before layer (see
        // `.ds-liquid-glass-primary` in index.css). Text/icons stay white.
        default: "ds-liquid-glass-primary text-white hover:text-white",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        // Glassmorphic Secondary Outline (DS §4.2 + §8.7). At rest the
        // button wears the canonical glass surface; on hover it fills
        // with the brand-accent purple gradient (handled inside the
        // `.ds-liquid-glass-btn` utility) and the label + icon flip to
        // white via `hover:text-white`. Consumers that want a
        // destructive tone on the label (e.g. Delete buttons on Teams /
        // My Agents) pass `text-destructive hover:text-destructive` in
        // `className`; tailwind-merge resolves the hover-color conflict
        // cleanly so the override wins.
        outline:
          "ds-liquid-glass-btn text-corp-accent font-[600] hover:text-white",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 px-3",
        lg: "h-11 px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
