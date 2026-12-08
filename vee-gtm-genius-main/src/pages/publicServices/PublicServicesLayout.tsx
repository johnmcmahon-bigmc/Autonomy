import type { ReactNode } from 'react';
import { AutonomyAppShell } from '@/components/autonomy/shell/AutonomyAppShell';
import type {
  WorkspaceMeta,
  WorkspaceNavItem,
} from '@/components/autonomy/shell/WorkspaceSidebar';

/**
 * Public Services workspace shell — thin wrapper over AutonomyAppShell
 * (PRD §5.1). The `subnav`/`breadcrumb` props are kept for backward
 * compatibility with existing callers but the shell now expresses workspace
 * navigation as a left sidebar rather than a horizontal strip.
 */
export function PublicServicesLayout({
  children,
  workspace,
  workspaceItems,
  /** @deprecated use `workspaceItems` — retained so existing callers still compile. */
  subnav: _subnav,
  /** @deprecated the workspace sidebar now carries context. */
  breadcrumb: _breadcrumb,
}: {
  children: ReactNode;
  workspace?: WorkspaceMeta;
  workspaceItems?: WorkspaceNavItem[];
  subnav?: ReactNode;
  breadcrumb?: ReactNode;
}) {
  return (
    <AutonomyAppShell workspace={workspace} workspaceItems={workspaceItems}>
      {children}
    </AutonomyAppShell>
  );
}
