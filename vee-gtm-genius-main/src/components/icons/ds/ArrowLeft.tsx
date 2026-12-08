// HAND-EDITED — do not regenerate from `Icon replacements.txt`.
//
// The auto-generated source for this icon embedded a raster PNG inside
// an SVG that ignored `currentColor` and inherited the wrong baked-in
// direction. Replaced with a proper stroke-based glyph that points left
// and tints to whatever colour its parent text is.
import * as React from "react";

export interface ArrowLeftIconProps extends Omit<React.SVGProps<SVGSVGElement>, "size"> {
  size?: number | string;
}

export const ArrowLeft = React.forwardRef<SVGSVGElement, ArrowLeftIconProps>(
  ({ size, width = size ?? "18", height = size ?? "13", ...props }, ref) => (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      ref={ref}
      width={width}
      height={height}
      {...props}
    >
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  )
);
ArrowLeft.displayName = "ArrowLeft";
