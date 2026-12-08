import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Lightbulb } from "@/components/icons/ds";

import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// DS §18 — Empty states.
//
// Three canonical tones; `variant` picks which one:
//
//   - `zero-data`      — the surface has never been populated. Primary CTA
//                        should open the creation flow (default).
//   - `filtered-empty` — the surface has data but filters hid it all. CTA
//                        is "Clear filters" or similar.
//   - `error-empty`    — we tried to load and failed. CTA is "Retry".
//
// The legacy default export (Card-wrapped illustration + "Feature in
// development" footer) is preserved for backward-compat with the pages
// that already import it; new code should import the named `EmptyState`
// which matches the DS spec and drops the placeholder footer.
type EmptyStateVariant = "zero-data" | "filtered-empty" | "error-empty";

interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ComponentType<any>;
  title: string;
  description?: string;
  variant?: EmptyStateVariant;
  /** Primary / secondary actions — typically `<Button>` elements. */
  actions?: React.ReactNode;
}

const variantTint: Record<EmptyStateVariant, string> = {
  "zero-data":
    "bg-corp-violet-light text-corp-accent",
  "filtered-empty":
    "bg-health-mid-1/15 text-corp-violet-dark3",
  "error-empty":
    "bg-health-low-1/15 text-health-low-1",
};

// DS §18 — canonical empty state: centred, max-w-md, illustration slot on
// top, H3 title, 14/500 muted body, actions row.
const EmptyState = React.forwardRef<HTMLDivElement, EmptyStateProps>(
  ({ className, icon: Icon, title, description, variant = "zero-data", actions, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "mx-auto flex max-w-md flex-col items-center justify-center gap-4 p-8 text-center",
        className
      )}
      {...props}
    >
      {Icon && (
        <div
          className={cn(
            "flex h-14 w-14 items-center justify-center rounded-ds-16",
            variantTint[variant]
          )}
        >
          <Icon className="h-7 w-7" />
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <h3 className="ds-h3 text-corp-violet-black">{title}</h3>
        {description && (
          <p className="ds-body text-corp-violet-dark3">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 pt-2">{actions}</div>}
      {children}
    </div>
  )
);
EmptyState.displayName = "EmptyState";

// Legacy Card-wrapped variant — kept so existing imports (`import EmptyState
// from "@/components/ui/empty-state"`) continue to render. New code should
// import `{ EmptyState }` for the spec-aligned primitive above.
interface LegacyEmptyStateProps {
  icon: React.ComponentType<any>;
  title: string;
  description: string;
  children?: React.ReactNode;
}

function LegacyEmptyState({
  icon: Icon,
  title,
  description,
  children,
}: LegacyEmptyStateProps) {
  return (
    <Card className="border-dashed border-2 border-muted-foreground/25">
      <CardHeader className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-ds-12 bg-muted">
          <Icon className="h-6 w-6 text-muted-foreground" />
        </div>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="text-center">
        {children}
        <div className="mt-2 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Lightbulb className="h-4 w-4" />
          <span>Feature in development</span>
        </div>
      </CardContent>
    </Card>
  );
}

export { EmptyState };
export default LegacyEmptyState;
