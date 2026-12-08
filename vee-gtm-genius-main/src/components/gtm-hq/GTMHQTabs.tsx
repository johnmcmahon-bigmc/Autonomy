import { useLocation, useNavigate } from 'react-router-dom';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

const TABS = [
  { label: 'Overview', to: '/gtm-hq' },
  { label: 'ICP', to: '/icp' },
  { label: 'Personas', to: '/personas' },
  { label: 'Positioning', to: '/positioning-canvas' },
  { label: 'Value Proposition', to: '/value-proposition' },
  { label: 'Messaging', to: '/messaging' },
  { label: 'Battlecards', to: '/battlecards' },
  { label: 'Launch Plans', to: '/launch-plan' },
  { label: 'Agent Data', to: '/agent-data-catalog' },
] as const;

/**
 * Horizontal internal navigation for GTM HQ. Renders the canonical DS §5.2
 * segmented control (violet pill container with a sliding white chip on the
 * active option) so this strip reads identically to every other top-level
 * sub-nav in the app (Workspace mode toggle, Roles & Permissions Role
 * matrix / Catalogue, etc).
 *
 * The active tab is driven by the current pathname and clicks navigate via
 * react-router so deep-linking and the browser back button still work.
 */
export function GTMHQTabs() {
  const location = useLocation();
  const navigate = useNavigate();

  // Pathname maps onto a tab `value`. If the user is on a path that isn't
  // one of our tabs (shouldn't happen — only the eight pillar routes mount
  // this layout) Radix just leaves no trigger active and the chip hides.
  const value = TABS.find((t) => t.to === location.pathname)?.to ?? '';

  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        if (next && next !== location.pathname) navigate(next);
      }}
      className="mb-6"
    >
      <TabsList className="flex w-full max-w-full justify-start overflow-x-auto">
        {TABS.map((tab) => (
          <TabsTrigger key={tab.to} value={tab.to}>
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
