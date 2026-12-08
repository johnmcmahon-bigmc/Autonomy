import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { GlobalRail } from './GlobalRail';
import { WorkspaceSidebar, type WorkspaceMeta, type WorkspaceNavItem } from './WorkspaceSidebar';
import { MobileWorkspaceNavigation } from './MobileWorkspaceNavigation';
import { FEATURES } from '@/lib/features';

const COLLAPSE_STORAGE_KEY = 'autonomy.workspaceSidebar.collapsed';

/**
 * Canonical Autonomy application shell. Desktop retains the global rail and
 * contextual workspace sidebar; tablet and mobile recompose the same
 * navigation into touch-first navigation.
 */
export function AutonomyAppShell({
  workspace,
  workspaceItems,
  banner,
  children,
}: {
  workspace?: WorkspaceMeta;
  workspaceItems?: WorkspaceNavItem[];
  banner?: ReactNode;
  children: ReactNode;
}) {
  const hasWorkspace = Boolean(workspace && workspaceItems && workspaceItems.length > 0);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(COLLAPSE_STORAGE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  const desktopSidebarWidth = hasWorkspace ? (collapsed ? 60 : 240) : 0;
  const desktopOffsetPx = 68 + desktopSidebarWidth;
  const tabletOffsetPx = hasWorkspace ? 128 : 68;
  const shellStyle = {
    '--autonomy-shell-offset': `${desktopOffsetPx}px`,
    '--autonomy-tablet-offset': `${tabletOffsetPx}px`,
  } as CSSProperties;

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.getAttribute('data-mode');
    root.setAttribute('data-mode', 'public_sector');
    return () => {
      if (previous) root.setAttribute('data-mode', previous);
      else root.removeAttribute('data-mode');
    };
  }, []);

  return (
    <div data-surface="autonomy" style={shellStyle} className="min-h-screen w-full bg-mt-surface-sunken">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-y-0 left-0 right-0 z-0 bg-cover bg-top bg-no-repeat transition-[left] duration-200 ease-out lg:left-[68px]"
        style={{ backgroundImage: 'url(/mt-gradient.svg)' }}
      />

      <GlobalRail />
      {hasWorkspace && (
        <WorkspaceSidebar
          meta={workspace!}
          items={workspaceItems!}
          collapsed={collapsed}
          onToggle={() => setCollapsed((previous) => !previous)}
        />
      )}

      <MobileWorkspaceNavigation workspace={workspace} workspaceItems={workspaceItems} />

      <div className="relative z-10 flex min-h-screen flex-col transition-[padding-left] duration-200 ease-out lg:pl-[var(--autonomy-tablet-offset)] xl:pl-[var(--autonomy-shell-offset)]">
        {(FEATURES.PUBLIC_SERVICES_DEMO_BANNER || banner) && (
          <div className="sticky top-16 z-30 lg:top-0">
            {FEATURES.PUBLIC_SERVICES_DEMO_BANNER && (
              <div className="flex items-center justify-center gap-2 bg-mt-accent px-4 py-1.5 text-xs font-medium text-mt-accent-fg">
                <span className="opacity-90">Staging environment</span>
                <span className="opacity-60">·</span>
                <span className="hidden opacity-80 sm:inline">Data and executions are illustrative.</span>
              </div>
            )}
            {banner}
          </div>
        )}

        <main className="w-full flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
          <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6 lg:px-6 lg:py-7 xl:px-8 xl:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
