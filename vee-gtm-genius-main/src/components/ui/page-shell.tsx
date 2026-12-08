import * as React from "react";

import { cn } from "@/lib/utils";

// DS §26 — Page container.
//
// Every page gets the same max-width, horizontal padding, and vertical
// rhythm so the app reads as one product. Compose with the `Header` /
// `Body` / `Footer` sub-components to get the canonical page layout in
// one place.
//
// Usage:
//
//   <PageShell>
//     <PageShell.Header
//       eyebrow="Settings"
//       title="Members"
//       description="People in this workspace."
//       actions={<Button>Invite</Button>}
//     />
//     <PageShell.Body>
//       { /* page content */ }
//     </PageShell.Body>
//   </PageShell>
//
// The existing `PageHeader` component at `./page-header.tsx` is a
// navbar-title sync hook, not a visual header — unrelated to this file.
const PageShellRoot = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      // DS §26 — 1440 max, stepped horizontal padding, 40 px top/bottom.
      "mx-auto w-full max-w-[1440px] px-6 py-10 md:px-10 lg:px-16",
      className
    )}
    {...props}
  />
));
PageShellRoot.displayName = "PageShell";

interface PageShellHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  /** Small uppercase label above the title (e.g. "Settings", "Agents"). */
  eyebrow?: string;
  /** Page H2 — 40/800. Required. */
  title: React.ReactNode;
  /** One-line description under the title, 14/500 muted. */
  description?: React.ReactNode;
  /** Right-aligned action row (buttons, filters). */
  actions?: React.ReactNode;
}

const PageShellHeader = React.forwardRef<
  HTMLDivElement,
  PageShellHeaderProps
>(({ className, eyebrow, title, description, actions, children, ...props }, ref) => (
  <header
    ref={ref}
    className={cn(
      // DS §16 — page header: eyebrow / H2 / description stacked on the
      // left, actions on the right, 12 px gap, 32 px bottom margin.
      "mb-8 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end",
      className
    )}
    {...props}
  >
    <div className="flex flex-col gap-2">
      {eyebrow && <span className="ds-eyebrow text-corp-violet-dark3">{eyebrow}</span>}
      <h2 className="ds-h2 text-corp-violet-black">{title}</h2>
      {description && (
        <p className="ds-body max-w-2xl text-corp-violet-dark3">{description}</p>
      )}
      {children}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </header>
));
PageShellHeader.displayName = "PageShell.Header";

const PageShellBody = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col gap-6", className)}
    {...props}
  />
));
PageShellBody.displayName = "PageShell.Body";

const PageShellFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <footer
    ref={ref}
    className={cn(
      "mt-10 flex flex-col gap-2 border-t border-corp-violet-light pt-6 text-corp-violet-dark3",
      className
    )}
    {...props}
  />
));
PageShellFooter.displayName = "PageShell.Footer";

type PageShellComponent = typeof PageShellRoot & {
  Header: typeof PageShellHeader;
  Body: typeof PageShellBody;
  Footer: typeof PageShellFooter;
};

const PageShell = PageShellRoot as PageShellComponent;
PageShell.Header = PageShellHeader;
PageShell.Body = PageShellBody;
PageShell.Footer = PageShellFooter;

export { PageShell, PageShellHeader, PageShellBody, PageShellFooter };
export default PageShell;
