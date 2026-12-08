import * as React from "react";
import { Minus } from "@/components/icons/ds";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

// DS §21 — Stat / metric cards.
//
// Eyebrow (12/700 uppercase) / value (40/800) / optional delta chip.
// Delta colour follows the §2.5 health gradient: positive → high-2,
// negative → low-1, flat → violete-dark3.
//
// Used anywhere we surface a "big number" — the Star Registry metrics
// bar, Analytics tiles, Dashboard header strips.
type StatDeltaTone = "positive" | "negative" | "neutral";

interface StatCardDelta {
  /** Display label, e.g. "+12%", "-3", "vs last week". */
  label: string;
  tone?: StatDeltaTone;
}

interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  eyebrow?: React.ReactNode;
  value: React.ReactNode;
  delta?: StatCardDelta;
  /** Optional icon slot at top-right (e.g. lucide icon). */
  icon?: React.ReactNode;
  /** Secondary metadata line below the value (e.g. "across 4 teams"). */
  footer?: React.ReactNode;
}

const deltaClasses: Record<StatDeltaTone, string> = {
  positive: "bg-health-high-2/20 text-health-high-2",
  negative: "bg-health-low-1/20 text-health-low-1",
  neutral: "bg-corp-violet-light text-corp-violet-dark3",
};

const deltaIcon: Record<StatDeltaTone, React.ComponentType<{ className?: string }>> = {
  positive: ArrowUpRight,
  negative: ArrowDownRight,
  neutral: Minus,
};

const StatCard = React.forwardRef<HTMLDivElement, StatCardProps>(
  ({ className, eyebrow, value, delta, icon, footer, ...props }, ref) => {
    const tone = delta?.tone ?? "neutral";
    const DeltaIcon = deltaIcon[tone];
    return (
      <div
        ref={ref}
        className={cn(
          // DS §21 — 16 px rung, 24 px padding, canonical card shadow,
          // violete-white surface.
          "flex flex-col gap-4 rounded-ds-16 border border-border bg-[#F8F8FF] p-6 shadow-card",
          className
        )}
        {...props}
      >
        <div className="flex items-start justify-between gap-3">
          {eyebrow && (
            <span className="ds-eyebrow text-corp-violet-dark3">{eyebrow}</span>
          )}
          {icon && (
            <span className="flex h-8 w-8 items-center justify-center rounded-ds-8 bg-corp-violet-light text-corp-accent">
              {icon}
            </span>
          )}
        </div>
        <div className="flex items-baseline gap-3">
          <span className="ds-h2 text-corp-violet-black">{value}</span>
          {delta && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-[600]",
                deltaClasses[tone]
              )}
            >
              <DeltaIcon className="h-3 w-3" />
              {delta.label}
            </span>
          )}
        </div>
        {footer && (
          <p className="ds-caption text-corp-violet-dark3">{footer}</p>
        )}
      </div>
    );
  }
);
StatCard.displayName = "StatCard";

export { StatCard };
export type { StatCardProps, StatCardDelta, StatDeltaTone };
