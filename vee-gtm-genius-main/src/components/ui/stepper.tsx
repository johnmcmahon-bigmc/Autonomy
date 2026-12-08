import * as React from "react";
import { Check } from "@/components/icons/ds";

import { cn } from "@/lib/utils";

// DS §20 — Stepper / wizard indicator.
//
// Horizontal numbered circles with a connector line between them. Three
// visual states per step:
//
//   - `completed` — solid accent circle with a check mark
//   - `active`    — solid accent circle with the step number, ring-accent
//   - `pending`   — dashed violete border, violete-dark3 number
//
// Used by StarFormDialog, Onboarding, ICP, Setup flows.
interface StepperStep {
  /** Short label shown under the circle. */
  label: string;
  /** Optional second line (e.g. a description or status). */
  description?: string;
}

interface StepperProps extends React.HTMLAttributes<HTMLDivElement> {
  steps: StepperStep[];
  /** Zero-indexed current step. Steps before it are `completed`, the
   * step itself is `active`, steps after are `pending`. */
  current: number;
}

const Stepper = React.forwardRef<HTMLDivElement, StepperProps>(
  ({ className, steps, current, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex w-full items-start gap-2", className)}
      {...props}
    >
      {steps.map((step, index) => {
        const state =
          index < current ? "completed" : index === current ? "active" : "pending";
        const isLast = index === steps.length - 1;
        return (
          <React.Fragment key={index}>
            <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <div
                className={cn(
                  // DS §20 — 28 px circle, centred content.
                  "flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-[700] transition-colors",
                  state === "completed" &&
                    "bg-corp-accent text-corp-violet-white",
                  state === "active" &&
                    "bg-corp-accent text-corp-violet-white ring-4 ring-corp-accent/20",
                  state === "pending" &&
                    "border border-dashed border-corp-violet-light text-corp-violet-dark3"
                )}
                aria-current={state === "active" ? "step" : undefined}
              >
                {state === "completed" ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                ) : (
                  index + 1
                )}
              </div>
              <div className="flex flex-col items-center text-center">
                <span
                  className={cn(
                    "ds-caption",
                    state === "pending"
                      ? "text-corp-violet-dark3"
                      : "text-corp-violet-black"
                  )}
                >
                  {step.label}
                </span>
                {step.description && (
                  <span className="text-[12px] text-corp-violet-dark3">
                    {step.description}
                  </span>
                )}
              </div>
            </div>
            {!isLast && (
              <div
                className={cn(
                  // DS §20 — connector: 2 px tall line, accent once the step
                  // it originates from is completed.
                  "mt-3 h-0.5 flex-1 rounded-full transition-colors",
                  index < current
                    ? "bg-corp-accent"
                    : "bg-corp-violet-light"
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  )
);
Stepper.displayName = "Stepper";

export { Stepper };
export type { StepperProps, StepperStep };
