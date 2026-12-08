import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Users, Wand2 } from '@/components/icons/ds';
import { Layers, UserCog, ShieldCheck, SlidersHorizontal, Palette, KeyRound } from 'lucide-react';
import { PublicServicesLayout } from './PublicServicesLayout';

/**
 * Public Sector Settings — org-wide admin, separate from any one service
 * area's own Settings (Connectors/Roles/etc under ServiceAreaShell).
 * Mirrors src/components/layout/SettingsLayout.tsx's nav shape but
 * Autonomy-styled and scoped to the items that make sense at the
 * organisation level for Public Sector.
 *
 * "Services" and "Identity & SSO" are dedicated Public Sector pages —
 * Services replaces GTM Settings' "Products & Services" slot and is the
 * actual fix for there being no way to create a Service Area beyond the
 * one-time demo seed; Identity & SSO moved here from every individual
 * service area's own nav, since sign-in/MFA/resident-authentication policy
 * is an organisation-wide concern, not something that should vary (or be
 * configured redundantly) area by area. Workspace defaults / Intelligence /
 * Teams / Members / Roles & Permissions reuse the exact same GTM pages
 * as-is (see routes in App.tsx) — they're already org-level concepts with
 * nothing GTM-specific about their data.
 */
interface SettingsNavItem {
  label: string;
  to: string;
  icon: typeof Layers;
}

const NAV: SettingsNavItem[] = [
  { label: 'Services',            to: '/public-services/settings/services',            icon: Layers },
  { label: 'Workspace defaults',   to: '/public-services/settings/workspace-defaults',  icon: SlidersHorizontal },
  { label: 'Intelligence',         to: '/public-services/settings/intelligence',        icon: Wand2 },
  { label: 'Appearance',           to: '/public-services/settings/appearance',          icon: Palette },
  { label: 'Identity & SSO',       to: '/public-services/settings/identity',            icon: KeyRound },
  { label: 'Teams',                to: '/public-services/settings/teams',               icon: Users },
  { label: 'Members',              to: '/public-services/settings/members',             icon: UserCog },
  { label: 'Roles & Permissions',  to: '/public-services/settings/roles-permissions',   icon: ShieldCheck },
];

export function PublicServicesSettingsLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();

  return (
    <PublicServicesLayout>
      <div className="flex min-h-[calc(100vh-4rem)] -mx-6 -my-6 sm:-mx-8 sm:-my-8">
        <aside className="w-60 shrink-0 border-r border-mt-border px-3 py-6">
          <p className="px-2.5 mb-3 text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Settings</p>
          <nav className="space-y-0.5">
            {NAV.map((item) => {
              const active = pathname === item.to || pathname.startsWith(`${item.to}/`) ||
                (pathname === '/public-services/settings' && item.to === '/public-services/settings/services');
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  data-active={active}
                  className={`group flex items-center gap-2.5 rounded-ds-8 px-2.5 py-1.5 text-sm font-medium transition-colors duration-ds-md ease-ds-standard hover:bg-mt-accent/10 hover:text-mt-accent ${
                    active ? 'bg-mt-accent/10 text-mt-accent' : 'text-mt-ink-muted'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 px-8 py-6">
          <div className="mx-auto max-w-4xl">{children}</div>
        </main>
      </div>
    </PublicServicesLayout>
  );
}
