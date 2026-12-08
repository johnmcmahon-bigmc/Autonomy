import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { GTMHQTabs } from './GTMHQTabs';
import { GTMHQHeader } from './GTMHQHeader';
import { useGTMHQPrefetch } from '@/hooks/useGTMHQPrefetch';

/**
 * GTM HQ shared shell — keeps the tab strip mounted across the eight pillar
 * routes so switching between Overview / ICP / Personas / Positioning / Value
 * Proposition / Messaging / Battlecards / Launch Plans feels like an in-place
 * tab change instead of a full route swap.
 *
 * The inner content uses framer-motion `AnimatePresence` in `popLayout` mode
 * so the outgoing tab is taken out of flow while the incoming tab takes its
 * place — a clean opacity crossfade with no horizontal travel and no spring
 * overshoot. Pillar pages have very different heights (Overview's grids vs
 * ICP's stacked sections), and any sliding/wobbling motion made cards look
 * like they were settling into wrong positions mid-transition. A quick fade
 * keeps everything calm.
 *
 * Mount via a parent route that wraps `<DashboardLayout pathKey="gtm-hq">`,
 * so the outer page-enter lift+fade stays quiet on tab switches.
 */
export function GTMHQLayout() {
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  // Eagerly fetch all seven pillar artefacts in parallel so subsequent tab
  // clicks hit the TanStack Query cache and render instantly.
  useGTMHQPrefetch();
  return (
    <div className="space-y-6">
      <GTMHQHeader />
      <GTMHQTabs />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={location.pathname}
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.18, ease: 'easeOut' }
          }
        >
          <Outlet />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
