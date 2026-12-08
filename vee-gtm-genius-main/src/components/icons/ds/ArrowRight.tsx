// HAND-EDITED — do not regenerate from `Icon replacements.txt`.
//
// The auto-generated source for this icon embedded a raster PNG inside
// an SVG and applied a `matrix(-1 0 0 1 …)` clip-path transform that
// flipped it horizontally. The result rendered as an arrow pointing
// LEFT, with a baked-in colour that ignored `currentColor`. We need a
// proper stroke-based glyph that:
//   1. Actually points right (matches the component name).
//   2. Inherits its colour from the surrounding text via `currentColor`,
//      so a "View all 170+" link can tint the arrow to match.
// If the brand source is ever fixed, regenerate the rest of the icon
// set but skip this file (the generator script can be patched to
// respect a `// HAND-EDITED` marker).
import * as React from "react";

export interface ArrowRightIconProps extends Omit<React.SVGProps<SVGSVGElement>, "size"> {
  size?: number | string;
}

export const ArrowRight = React.forwardRef<SVGSVGElement, ArrowRightIconProps>(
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
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  )
);
ArrowRight.displayName = "ArrowRight";
