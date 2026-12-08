import { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Package, Users, Wand2 } from "@/components/icons/ds";
import { UserCog, ShieldCheck, Code2, CreditCard, Presentation, SlidersHorizontal, ListChecks, Palette } from "lucide-react";

interface SettingsNavItem {
  label: string;
  to: string;
  icon: typeof Package;
}

const NAV: SettingsNavItem[] = [
  { label: 'Products & Services', to: '/settings/products',           icon: Package },
  { label: 'Workspace defaults', to: '/settings/workspace-defaults',  icon: SlidersHorizontal },
  { label: 'Intelligence',        to: '/settings/intelligence',       icon: Wand2 },
  { label: 'PowerPoint templates', to: '/settings/templates/powerpoint', icon: Presentation },
  { label: 'Teams',               to: '/settings/teams',              icon: Users },
  { label: 'Members',             to: '/settings/members',            icon: UserCog },
  { label: 'Roles & Permissions', to: '/settings/roles-permissions',  icon: ShieldCheck },
  { label: 'Magic Import',        to: '/settings/magic-import',       icon: Wand2 },
  { label: 'API',                 to: '/settings/api',                icon: Code2 },
  { label: 'Billing',             to: '/settings/billing',            icon: CreditCard },
  { label: 'Waitlist',            to: '/settings/waitlist',           icon: ListChecks },
  { label: 'Design System',       to: '/settings/design-system',      icon: Palette },
];

export function SettingsLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      {/* Settings sidebar */}
      <aside className="w-60 shrink-0 border-r border-border/60 px-3 py-4">
        <button
          onClick={() => navigate('/workspace')}
          className="mb-4 flex w-full items-center gap-2 rounded-ds-8 px-2 py-1.5 text-sm text-corp-violet-dark3 transition-colors duration-ds-sm ease-ds-standard hover:bg-corp-violet-white2/60 hover:text-corp-violet-black"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to app
        </button>

        {/* QA round 7 (revised) — unified sidebar submenu treatment across
            Apps / Discover / Settings. Active + hover = #E1DBFF bg +
            #594CE8 ink; idle ink is #676597 so the accent only lights up
            on engagement. */}
        <nav className="space-y-0.5">
          {NAV.map((item) => {
            // QA round 8 — `/settings` (no suffix) renders Products & Services,
            // so that item should read as active on landing too. Without this
            // the whole left nav ships in idle grey until the user clicks.
            const active =
              pathname === item.to ||
              pathname.startsWith(item.to + '/') ||
              (pathname === '/settings' && item.to === '/settings/products');
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                data-active={active}
                className={`group flex items-center gap-2.5 rounded-ds-8 px-2.5 py-1.5 text-sm font-medium transition-colors duration-ds-md ease-ds-standard hover:bg-[#E1DBFF] hover:text-[#594CE8] ${
                  active ? 'bg-[#E1DBFF] text-[#594CE8]' : 'text-[#676597]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors duration-ds-md ease-ds-standard group-hover:text-[#594CE8] ${
                    active ? 'text-[#594CE8]' : 'text-[#676597]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Settings content. Per Settings UI Standardisation PRD §3 the
          page wrapper carries the ambient lavender gradient so every
          settings page's liquid-glass cards have something to blur over.
          Without this gradient the glass cards render flat — pure white
          can't show through a translucent surface. The gradient is also
          the single source of truth for the page background; individual
          pages used to redeclare it and drift apart. */}
      <main
        className="flex-1 px-8 py-6"
        style={{
          background:
            'radial-gradient(at 0% 0%, rgba(89, 76, 232, 0.08), transparent 55%), ' +
            'radial-gradient(at 100% 100%, rgba(225, 219, 255, 0.5), transparent 55%), ' +
            'linear-gradient(180deg, rgb(247, 246, 254) 0%, rgb(242, 239, 254) 100%)',
        }}
      >
        <div className="mx-auto max-w-4xl">{children}</div>
      </main>
    </div>
  );
}
