import * as React from "react";

/**
 * Brand help icon: violet circle with white question mark.
 * Replaces the misleading filter glyph that was previously used as a
 * cursor-help affordance. The colour is baked in to match the design system.
 */
export interface HelpCircleVioletProps extends React.SVGProps<SVGSVGElement> {
  /** Override the circle background colour. Defaults to brand violet. */
  circleFill?: string;
}

export const HelpCircleViolet = React.forwardRef<SVGSVGElement, HelpCircleVioletProps>(
  ({ width = 18, height = 18, circleFill = "#594CE8", ...props }, ref) => (
    <svg
      ref={ref}
      width={width}
      height={height}
      viewBox="0 0 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <circle cx="9" cy="9" r="9" fill={circleFill} />
      <path
        d="M7.982 11.116C7.982 10.5653 8.11967 10.0613 8.395 9.604C8.67033 9.142 9.05067 8.778 9.536 8.512C9.746 8.4 9.90933 8.23667 10.026 8.022C10.1473 7.80267 10.208 7.56 10.208 7.294C10.208 7.04667 10.1473 6.82033 10.026 6.615C9.90467 6.40967 9.739 6.24867 9.529 6.132C9.32367 6.01067 9.09733 5.95 8.85 5.95C8.60267 5.95 8.374 6.01067 8.164 6.132C7.95867 6.24867 7.79533 6.40967 7.674 6.615C7.55267 6.82033 7.492 7.04667 7.492 7.294H5.56C5.56 6.692 5.707 6.14367 6.001 5.649C6.29967 5.15433 6.69633 4.76 7.191 4.466C7.69033 4.16733 8.24333 4.018 8.85 4.018C9.45667 4.018 10.0073 4.16733 10.502 4.466C11.0013 4.76 11.398 5.15433 11.692 5.649C11.9907 6.14367 12.14 6.692 12.14 7.294C12.14 7.91467 11.9883 8.48633 11.685 9.009C11.3863 9.53167 10.9733 9.933 10.446 10.213C10.278 10.3017 10.1473 10.4253 10.054 10.584C9.96067 10.7427 9.914 10.92 9.914 11.116H7.982ZM9.039 14.182C8.76367 14.182 8.53033 14.0863 8.339 13.895C8.15233 13.7037 8.059 13.4703 8.059 13.195C8.059 12.9243 8.15233 12.6957 8.339 12.509C8.53033 12.3223 8.76367 12.229 9.039 12.229C9.305 12.229 9.53133 12.3223 9.718 12.509C9.90933 12.6957 10.005 12.9243 10.005 13.195C10.005 13.4703 9.90933 13.7037 9.718 13.895C9.53133 14.0863 9.305 14.182 9.039 14.182Z"
        fill="white"
      />
    </svg>
  )
);
HelpCircleViolet.displayName = "HelpCircleViolet";
