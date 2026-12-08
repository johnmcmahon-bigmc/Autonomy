import * as React from 'react';
import { GTMHero } from './GTMHero';
import { GTMRightRail } from './GTMRightRail';
import type { LaunchReadiness } from '@/hooks/useLaunchReadiness';

// GTM tab orchestrator — wraps all 7 sub-tabs (Messaging, Personas & ICP,
// Channels, Events, Enablement, Assets, Messageboard) in a consistent premium
// layout:
//
//   GTMHero       (full width gradient strip with live channel KPIs)
//   ┌─────────────────────────┬──────────────┐
//   │ subTabsNav              │              │
//   │ children (tab content)  │ GTMRightRail │
//   └─────────────────────────┴──────────────┘
//
// The existing tab components are passed as children — no CRUD surfaces are
// modified.

interface GTMWorkspaceProps {
  launchId: string;
  productId: string | null;
  readiness: LaunchReadiness;
  /** Sub-tab pill nav rendered above the children column. */
  subTabsNav?: React.ReactNode;
  children?: React.ReactNode;
}

export function GTMWorkspace({
  launchId,
  productId,
  readiness,
  subTabsNav,
  children,
}: GTMWorkspaceProps) {
  return (
    <div className="space-y-6">
      <GTMHero launchId={launchId} readiness={readiness} />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] xl:grid-cols-[1fr_320px] gap-6">
        {/* Left: sub-tab nav + content */}
        <div className="min-w-0 space-y-6">
          {subTabsNav && <div>{subTabsNav}</div>}
          {children && <div className="space-y-6">{children}</div>}
        </div>

        {/* Right rail */}
        <div className="shrink-0">
          <GTMRightRail launchId={launchId} productId={productId} readiness={readiness} />
        </div>
      </div>
    </div>
  );
}
