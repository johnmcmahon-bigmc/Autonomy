import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, MoreHorizontal, Plug, Settings, Shapes } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { AccountMenu } from './AccountMenu';
import type { WorkspaceMeta, WorkspaceNavItem } from './WorkspaceSidebar';
import mountainsAsset from '@/assets/made-tech-mountains.jpg.asset.json';

const MOBILE_PRIMARY_LABELS = ['Overview', 'Cases', 'Procedures', 'Train'];

const ORGANISATION_PRIMARY_ITEMS: WorkspaceNavItem[] = [
  { to: '/public-services', label: 'Services', icon: Shapes, end: true },
  { to: '/public-services/connectors', label: 'Connectors', icon: Plug },
  { to: '/public-services/settings', label: 'Settings', icon: Settings },
];

function isItemActive(item: WorkspaceNavItem, pathname: string, search: string) {
  const [itemPath, itemSearch = ''] = item.to.split('?');
  if (itemSearch) return pathname === itemPath && search === `?${itemSearch}`;
  if (item.end) return pathname === itemPath;
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

function WorkspaceLink({
  item,
  compact = false,
  onNavigate,
}: {
  item: WorkspaceNavItem;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const { pathname, search } = useLocation();
  const active = isItemActive(item, pathname, search);
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-11 items-center gap-3 rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent',
        compact ? 'shrink-0 px-3' : 'w-full px-3 py-2.5',
        active
          ? 'bg-mt-50 text-mt-accent-strong'
          : 'text-mt-ink-muted hover:bg-mt-surface-sunken hover:text-mt-ink',
      )}
    >
      <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
      <span className={cn(compact && 'whitespace-nowrap')}>{item.label}</span>
    </Link>
  );
}

export function MobileWorkspaceNavigation({
  workspace,
  workspaceItems = [],
}: {
  workspace?: WorkspaceMeta;
  workspaceItems?: WorkspaceNavItem[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname, search } = useLocation();
  const servicePrimary = useMemo(
    () => MOBILE_PRIMARY_LABELS.map((label) => workspaceItems.find((item) => item.label === label)).filter(Boolean) as WorkspaceNavItem[],
    [workspaceItems],
  );
  const hasServiceWorkspace = workspaceItems.length > 0;
  const mobilePrimary = hasServiceWorkspace ? servicePrimary : ORGANISATION_PRIMARY_ITEMS;
  const secondary = workspaceItems.filter((item) => !servicePrimary.some((candidate) => candidate.to === item.to));

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-mt-border/80 bg-white/92 shadow-[0_1px_0_rgba(16,57,45,0.04)] backdrop-blur-2xl lg:hidden">
        <div className="flex min-h-[72px] items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-transparent text-mt-ink-muted transition-colors hover:border-mt-border hover:bg-mt-50 hover:text-mt-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/public-services" className="flex min-w-0 flex-1 items-center gap-3" aria-label="Made Tech Autonomy services">
            <span className="flex h-11 w-14 shrink-0 items-center justify-center">
              <img src={mountainsAsset.url} alt="" className="h-8 w-auto object-contain" />
            </span>
            <span className="min-w-0 border-l border-mt-border pl-3">
              <span className="block truncate text-[11px] font-medium uppercase tracking-[0.08em] text-mt-ink-subtle">
                {workspace?.organisation ?? 'Made Tech Autonomy'}
              </span>
              <span className="mt-0.5 block truncate text-base font-semibold text-mt-ink">
                {workspace?.workspace ?? 'Public services'}
              </span>
            </span>
          </Link>
          <AccountMenu />
        </div>

        {hasServiceWorkspace && (
          <nav className="hidden overflow-x-auto border-t border-mt-border/70 px-4 py-2 md:flex lg:hidden" aria-label="Workspace sections">
            <div className="flex min-w-max gap-1">
              {workspaceItems.map((item) => <WorkspaceLink key={item.to} item={item} compact />)}
            </div>
          </nav>
        )}
      </header>

      <nav
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 overflow-hidden rounded-[24px] border border-white/75 bg-white/90 p-1.5 shadow-[0_18px_50px_rgba(10,44,34,0.18)] backdrop-blur-2xl md:hidden"
        aria-label={hasServiceWorkspace ? 'Mobile workspace navigation' : 'Mobile Autonomy navigation'}
      >
        <div className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${Math.max(mobilePrimary.length + 1, 2)}, minmax(0, 1fr))` }}>
          {mobilePrimary.map((item) => {
            const active = isItemActive(item, pathname, search);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-[18px] px-1 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent',
                  active ? 'bg-mt-50 text-mt-accent-strong' : 'text-mt-ink-muted hover:bg-mt-surface-sunken',
                )}
              >
                <item.icon className="h-5 w-5" aria-hidden="true" />
                <span className="max-w-full truncate">{item.label}</span>
                {active && <span className="absolute inset-x-5 bottom-1 h-0.5 rounded-full bg-mt-accent" aria-hidden="true" />}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-[18px] px-1 text-[10px] font-semibold text-mt-ink-muted transition-colors hover:bg-mt-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent"
            aria-label="More navigation"
          >
            <MoreHorizontal className="h-5 w-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[min(88vw,360px)] overflow-y-auto border-r border-mt-border bg-[#fbfcfa] p-0 sm:max-w-[360px]">
          <SheetHeader className="border-b border-mt-border bg-white px-5 py-5 text-left">
            <SheetTitle className="flex items-center gap-3">
              <span className="flex h-12 w-16 items-center justify-center rounded-xl bg-mt-50"><img src={mountainsAsset.url} alt="" className="h-7 w-auto" /></span>
              <span className="min-w-0">
                <span className="block truncate text-[11px] font-medium uppercase tracking-[0.08em] text-mt-ink-subtle">{workspace?.organisation ?? 'Made Tech Autonomy'}</span>
                <span className="mt-1 block truncate text-base">{workspace?.workspace ?? 'Public services'}</span>
              </span>
            </SheetTitle>
          </SheetHeader>
          <div className="space-y-6 p-4">
            {hasServiceWorkspace && (
              <div>
                <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-mt-ink-subtle">Service</p>
                <nav className="space-y-1" aria-label="Service navigation">
                  {workspaceItems.map((item) => <WorkspaceLink key={item.to} item={item} onNavigate={() => setMenuOpen(false)} />)}
                </nav>
              </div>
            )}
            <div>
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-mt-ink-subtle">Autonomy</p>
              <nav className="space-y-1" aria-label="Autonomy navigation">
                <GlobalMobileLink to="/public-services" label="Services" icon={Shapes} onNavigate={() => setMenuOpen(false)} />
                <GlobalMobileLink to="/public-services/connectors" label="Connectors" icon={Plug} onNavigate={() => setMenuOpen(false)} />
                <GlobalMobileLink to="/public-services/settings" label="Settings" icon={Settings} onNavigate={() => setMenuOpen(false)} />
              </nav>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="max-h-[82vh] overflow-y-auto rounded-t-[28px] border-t border-mt-border bg-[#fbfcfa] px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6">
          <SheetHeader className="text-left"><SheetTitle>More</SheetTitle></SheetHeader>
          <div className="mt-5 space-y-5">
            {secondary.length > 0 && (
              <nav className="space-y-1" aria-label="Additional service navigation">
                {secondary.map((item) => <WorkspaceLink key={item.to} item={item} onNavigate={() => setMoreOpen(false)} />)}
              </nav>
            )}
            <div className={cn(secondary.length > 0 && 'border-t border-mt-border pt-4')}>
              <GlobalMobileLink to="/public-services" label="Services" icon={Shapes} onNavigate={() => setMoreOpen(false)} />
              <GlobalMobileLink to="/public-services/connectors" label="Connectors" icon={Plug} onNavigate={() => setMoreOpen(false)} />
              <GlobalMobileLink to="/public-services/settings" label="Settings" icon={Settings} onNavigate={() => setMoreOpen(false)} />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function GlobalMobileLink({
  to,
  label,
  icon: Icon,
  onNavigate,
}: {
  to: string;
  label: string;
  icon: typeof Shapes;
  onNavigate?: () => void;
}) {
  const { pathname } = useLocation();
  const active = pathname === to || pathname.startsWith(`${to}/`);
  return (
    <Link
      to={to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent',
        active ? 'bg-mt-50 text-mt-accent-strong' : 'text-mt-ink-muted hover:bg-mt-surface-sunken hover:text-mt-ink',
      )}
    >
      <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', active ? 'bg-white text-mt-accent' : 'bg-white text-mt-ink-muted')}><Icon className="h-[18px] w-[18px]" aria-hidden="true" /></span>
      {label}
    </Link>
  );
}
