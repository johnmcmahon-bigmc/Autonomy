import { NavLink } from 'react-router-dom';
import type { ComponentType, SVGProps } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

export interface WorkspaceNavItem {
  to: string;
  label: string;
  icon: Icon;
  end?: boolean;
}

export interface WorkspaceMeta {
  organisation: string;
  organisationLogo?: string;
  workspace: string;
  version?: string;
  overlay?: string;
}

/**
 * Service navigation is icon-only between 1024px and 1279px, then expands to
 * the user's saved desktop preference at 1280px and above.
 */
export function WorkspaceSidebar({
  meta,
  items,
  collapsed = false,
  onToggle,
}: {
  meta: WorkspaceMeta;
  items: WorkspaceNavItem[];
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const FirstIcon = items[0]?.icon;

  return (
    <aside
      className={cn(
        'fixed bottom-0 left-[68px] top-0 z-30 hidden w-[60px] flex-col border-r border-mt-border bg-transparent transition-[width] duration-200 ease-out lg:flex',
        collapsed ? 'xl:w-[60px]' : 'xl:w-60',
      )}
      aria-label={`${meta.workspace} navigation`}
    >
      <div className={cn(
        'flex min-h-[68px] items-center justify-center gap-2 border-b border-mt-border px-2 py-3',
        !collapsed && 'xl:justify-between xl:px-4 xl:py-4',
      )}>
        {!collapsed && (
          <div className="hidden min-w-0 flex-1 xl:block">
            {meta.organisationLogo ? (
              <img src={meta.organisationLogo} alt={meta.organisation} className="h-5 w-auto max-w-[130px] object-contain object-left" />
            ) : (
              <p className="text-[11px] font-medium uppercase tracking-wide text-mt-ink-subtle">{meta.organisation}</p>
            )}
            <p className="mt-1.5 truncate text-sm font-semibold text-mt-ink">{meta.workspace}</p>
            {(meta.version || meta.overlay) && (
              <p className="mt-1 truncate text-[11px] text-mt-ink-muted">{meta.version}{meta.version && meta.overlay ? ' · ' : ''}{meta.overlay}</p>
            )}
          </div>
        )}
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl text-mt-ink-muted hover:bg-mt-surface-sunken hover:text-mt-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent xl:inline-flex"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        )}
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mt-50 text-mt-accent xl:hidden" title={meta.workspace} aria-label={meta.workspace}>
          {FirstIcon ? <FirstIcon className="h-4 w-4" /> : null}
        </span>
      </div>

      <nav className={cn('flex-1 overflow-y-auto p-1.5', !collapsed && 'xl:p-2')} aria-label="Workspace sections">
        <ul className="space-y-0.5">
          {items.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                title={item.label}
                aria-label={item.label}
                className={({ isActive }) => cn(
                  'flex min-h-11 w-full items-center justify-center rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent focus-visible:ring-offset-1 focus-visible:ring-offset-transparent',
                  !collapsed && 'xl:justify-start xl:gap-2.5 xl:px-3 xl:py-2',
                  isActive ? 'bg-mt-50 text-mt-accent-strong' : 'text-mt-ink-muted hover:bg-white/60 hover:text-mt-ink',
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="hidden truncate xl:inline">{item.label}</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
