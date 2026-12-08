import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { AccountMenu } from './AccountMenu';
import mountainsAsset from '@/assets/made-tech-mountains.jpg.asset.json';
import {
  RailSettingsIcon, RailServicesIcon, RailConnectorsIcon,
} from './GlobalRailIcons';

/** Desktop global navigation. Tablet and mobile use MobileWorkspaceNavigation. */
export function GlobalRail() {
  const { pathname } = useLocation();
  const overviewActive = (pathname === '/public-services' || pathname.startsWith('/public-services/'))
    && !pathname.startsWith('/public-services/connectors') && !pathname.startsWith('/public-services/settings');
  const connectorsActive = pathname.startsWith('/public-services/connectors');
  const settingsActive = pathname.startsWith('/public-services/settings');

  return (
    <TooltipProvider delayDuration={150}>
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden w-[68px] flex-col items-center border-r border-mt-border bg-mt-surface py-3 lg:flex"
        aria-label="Autonomy primary navigation"
      >
        <Link
          to="/public-services"
          aria-label="Made Tech Autonomy home"
          className="mb-4 flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-white transition-colors hover:bg-mt-50"
        >
          <img src={mountainsAsset.url} alt="" className="h-6 w-auto object-contain" />
        </Link>

        <div className="mb-3 h-px w-8 bg-mt-border" aria-hidden />

        <nav className="flex flex-1 flex-col items-center gap-1" aria-label="Sections">
          <RailLink to="/public-services" label="Services" active={overviewActive}>
            <RailServicesIcon className="h-5 w-5" />
          </RailLink>
          <RailLink to="/public-services/connectors" label="Connectors" active={connectorsActive}>
            <RailConnectorsIcon className="h-5 w-5" />
          </RailLink>
          <RailLink to="/public-services/settings" label="Settings" active={settingsActive}>
            <RailSettingsIcon className="h-5 w-5" />
          </RailLink>

        </nav>

        <div className="flex flex-col items-center gap-2"><AccountMenu /></div>
      </aside>
    </TooltipProvider>
  );
}

function RailLink({
  to, label, active, badge, children,
}: {
  to: string; label: string; active: boolean; badge?: number; children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={to}
          aria-label={label}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent focus-visible:ring-offset-2 focus-visible:ring-offset-mt-surface',
            active ? 'bg-mt-50 text-mt-accent-strong' : 'text-mt-ink-muted hover:bg-mt-surface-sunken hover:text-mt-ink',
          )}
        >
          {children}
          {badge != null && badge > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-md border-2 border-mt-surface bg-mt-warn px-1 text-[10px] font-semibold text-[#F8F8FF]" aria-hidden>
              {badge > 9 ? '9+' : badge}
            </span>
          )}
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
