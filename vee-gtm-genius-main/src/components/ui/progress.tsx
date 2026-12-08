import * as React from "react"
import * as ProgressPrimitive from "@radix-ui/react-progress"

import { cn } from "@/lib/utils"

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> & {
    showZeroGradient?: boolean;
  }
>(({ className, value, showZeroGradient, ...props }, ref) => {
  // Determine gradient based on progress value
  const getGradientClass = (progressValue: number | undefined) => {
    if (!progressValue) return "bg-muted"
    
    if (progressValue >= 70) {
      // High progress: Green to light green gradient
      return "bg-gradient-to-r from-[#52c49d] to-[#52c49d]"
    } else if (progressValue >= 50) {
      // Medium-high progress: Green to yellow gradient  
      return "bg-gradient-to-r from-[#52c49d] to-[#594CE8]"
    } else if (progressValue >= 30) {
      // Medium progress: Yellow to orange gradient
      return "bg-gradient-to-r from-[#594CE8] to-[#594CE8]"
    } else {
      // Low progress: Orange to red gradient
      return "bg-gradient-to-r from-[#594CE8] to-[#c9201d]"
    }
  }

  return (
    <ProgressPrimitive.Root
      ref={ref}
      className={cn(
        "relative h-4 w-full overflow-hidden rounded-full backdrop-blur-sm",
        showZeroGradient && value === 0 
          ? "bg-gradient-to-r from-[#c9201d] to-[#c9201d]" 
          : "bg-white/10",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className={cn(
          "h-full w-full flex-1 transition-all duration-500 ease-out",
          value === 0 ? "opacity-0" : getGradientClass(value)
        )}
        style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
      />
    </ProgressPrimitive.Root>
  )
})
Progress.displayName = ProgressPrimitive.Root.displayName

export { Progress }
