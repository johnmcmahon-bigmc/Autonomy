// QA round 7 — replaced the circled-chevron auto-generated asset with the
// user-supplied plain chevron (14×8 viewBox). Kept forwardRef + prop
// spread so every existing call site (`className`, `h-3 w-3`, etc.) still
// paints correctly. Stroke is `currentColor` so parent `text-*` wins —
// the original `#10141A` request is just the ink colour on a white bg,
// which a generic `text-foreground` would resolve to anyway.
import * as React from "react";

export interface ChevronDownIconProps extends Omit<React.SVGProps<SVGSVGElement>, "size"> {
  size?: number | string;
}

export const ChevronDown = React.forwardRef<SVGSVGElement, ChevronDownIconProps>(
  ({ size, width = size ?? "14", height = size ?? "8", ...props }, ref) => (
    <svg viewBox="0 0 14 8" fill="none" xmlns="http://www.w3.org/2000/svg" ref={ref} width={width} height={height} {...props}>
      <path d="M12.4167 0.75L6.58333 6.58333L0.75 0.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  )
);
ChevronDown.displayName = "ChevronDown";
