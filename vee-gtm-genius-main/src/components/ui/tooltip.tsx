import * as React from "react"
import * as TooltipPrimitive from "@radix-ui/react-tooltip"

import { cn } from "@/lib/utils"

const TooltipProvider = TooltipPrimitive.Provider

const Tooltip = TooltipPrimitive.Root

const TooltipTrigger = TooltipPrimitive.Trigger

const TooltipPortal = TooltipPrimitive.Portal

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        // DS §25.1 — tooltips are dark-on-light: Corporate Black surface,
        // Violete White text, 8 px ladder rung. Shadow stays tight — tooltips
        // float over content, they are not cards.
        "z-[9999] overflow-hidden rounded-ds-8 bg-corp-black px-3 py-1.5 text-[13px] font-[500] text-corp-violet-white shadow-card animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
))
TooltipContent.displayName = TooltipPrimitive.Content.displayName

/**
 * Light-glass tooltip variant for explanatory / dwell-time content.
 *
 * The default `TooltipContent` (above) is the right pick for one-line
 * label hints — DS §25.1 calls dark-on-light there. But the dark
 * surface gets nearly illegible when a tooltip carries 2-3 lines that
 * the user dwells on (e.g. "Memory: 4 of 10 query results retained" +
 * a sentence on what that means; agent autonomy + last-run; "click to
 * deactivate" status hints next to a switch).
 *
 * This variant matches the CanvasHelpPanel surface so all persistent
 * help affordances on the agent canvas + chat header read as the same
 * control language: white-ish glass with a violet border + soft purple
 * shadow, dark heading text, muted body. Use this when a tooltip has
 * a heading + body pattern, or a single line that users will look at
 * for more than a glance. Keep TooltipContent for short label hints.
 */
const LightTooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 6, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        "z-[9999] overflow-hidden rounded-ds-12 px-3 py-2 max-w-[280px] text-[12px] leading-snug text-[#46446C]",
        "border border-[#E1DBFF]/80 shadow-[0_8px_24px_rgba(89,76,232,0.18)]",
        "animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className,
      )}
      style={{
        // Inline glass treatment matches CanvasHelpPanel byte-for-byte —
        // backdrop-filter Tailwind utilities don't include the saturate()
        // we need for the violet wash to come through, so we apply it
        // directly here.
        backdropFilter: "blur(28px) saturate(180%)",
        WebkitBackdropFilter: "blur(28px) saturate(180%)",
        background: "rgba(255, 255, 255, 0.95)",
      }}
      {...props}
    />
  </TooltipPrimitive.Portal>
))
LightTooltipContent.displayName = "LightTooltipContent"

export { Tooltip, TooltipTrigger, TooltipContent, LightTooltipContent, TooltipProvider, TooltipPortal }
