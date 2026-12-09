/**
 * Design System §27.5 — Route transitions.
 *
 * Every authenticated page fades + lifts 8 px on mount. We do this with
 * a CSS keyframe animation rather than framer-motion because of a
 * subtle side effect: any element with an inline `transform` value
 * (which framer-motion leaves on the element after `y: 0` completes)
 * becomes a *containing block* for `position: fixed` descendants.
 * Full-screen `fixed inset-0` overlays (like the STAR canvas) would
 * end up sized against the page-body slot, not the viewport — a 0
 * height "invisible" overlay.
 *
 * CSS animations sidestep this: with the default
 * `animation-fill-mode: none`, the element returns to its un-animated
 * state after the keyframes finish, no transform is left behind, and
 * no containing block is created.
 *
 * The `prefers-reduced-motion` override in `index.css` collapses the
 * animation duration to 0 ms automatically, so we don't need a JS
 * branch here.
 *
 * Keying on `location.pathname` lets the sidebar stay mounted while
 * only the page body remounts on navigation.
 */
import { useLocation } from "react-router-dom";
import * as React from "react";

interface PageTransitionProps {
  children: React.ReactNode;
  /** Override the pathname used as the key (e.g. to group `/foo/:id` under `/foo`). */
  pathKey?: string;
}

export function PageTransition({ children, pathKey }: PageTransitionProps) {
  const location = useLocation();
  const key = pathKey ?? location.pathname;

  return (
    <div key={key} className="animate-page-enter">
      {children}
    </div>
  );
}
