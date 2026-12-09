import * as React from "react";
import { X } from "@/components/icons/ds";

import { cn } from "@/lib/utils";

// DS §22 — Filter chips.
//
// Pill-shaped toggle. Two visual states:
//
//   - unselected: violete border + violete-dark text on transparent
//   - selected:   solid accent fill + violete-white text
//
// Pass `onRemove` to render a small X affordance — used when chips
// represent "active filters applied" rather than on/off toggles.
interface FilterChipProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  selected?: boolean;
  /** Optional removal handler — renders an `X` inside the chip. */
  onRemove?: (event: React.MouseEvent<HTMLSpanElement>) => void;
}

const FilterChip = React.forwardRef<HTMLButtonElement, FilterChipProps>(
  ({ className, selected = false, onRemove, children, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      aria-pressed={selected}
      className={cn(
        // DS §22 — pill: rounded-full, 12 px text at 600, 12 px / 4 px
        // padding, 150 ms colour transition.
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-[600] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        selected
          ? "border-transparent bg-corp-accent text-corp-violet-white"
          : "border-corp-violet-light bg-transparent text-corp-violet-dark3 hover:border-corp-accent/40 hover:text-corp-violet-black",
        className
      )}
      {...props}
    >
      {children}
      {onRemove && (
        // A span (not nested button) because the outer element is already
        // a button — rendering one inside would break HTML semantics and
        // accessibility. The click handler stops propagation so the chip's
        // own toggle doesn't fire when the user meant to remove it.
        <span
          role="button"
          tabIndex={-1}
          aria-label="Remove filter"
          className="inline-flex h-4 w-4 items-center justify-center rounded-full transition-colors hover:bg-corp-violet-white/20"
          onClick={(event) => {
            event.stopPropagation();
            onRemove(event);
          }}
        >
          <X className="h-3 w-3" />
        </span>
      )}
    </button>
  )
);
FilterChip.displayName = "FilterChip";

export { FilterChip };
export type { FilterChipProps };
