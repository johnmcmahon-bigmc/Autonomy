// QA round 8 — switched hard-coded `#594CE8` fill to `currentColor` so
// consumers can control tint via parent `text-*`. Removed the
// auto-generated header so the codegen doesn't clobber this on re-run.
import * as React from "react";

export interface Wand2IconProps extends Omit<React.SVGProps<SVGSVGElement>, "size"> {
  size?: number | string;
}

export const Wand2 = React.forwardRef<SVGSVGElement, Wand2IconProps>(
  ({ size, width = size ?? "16", height = size ?? "16", ...props }, ref) => (
    <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" ref={ref} width={width} height={height} {...props}>
<path fillRule="evenodd" clipRule="evenodd" d="M15.2075 7.05166L10.3833 5.49333L8.77417 0.618333C8.65167 0.243333 8.315 0.000833333 7.9175 0H7.91667C7.51917 0 7.1825 0.2425 7.05833 0.619167L5.45003 5.49333L0.6217 7.05249C0.240867 7.17999 -0.00329963 7.52082 3.37039e-05 7.92166C0.00336704 8.31833 0.250034 8.65082 0.625034 8.76916L5.4942 10.385L7.05917 15.2117C7.1825 15.5875 7.51917 15.8292 7.91667 15.8292H7.9175C8.315 15.8292 8.65167 15.5867 8.775 15.21L10.3842 10.3358L15.205 8.77082C15.5833 8.65082 15.83 8.31833 15.8333 7.92166C15.8367 7.52082 15.5925 7.17999 15.2075 7.05166Z" fill="currentColor"/>
</svg>
  )
);
Wand2.displayName = "Wand2";
