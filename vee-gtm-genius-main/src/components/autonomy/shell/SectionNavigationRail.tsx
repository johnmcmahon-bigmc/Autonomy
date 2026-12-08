import { Link, useLocation } from 'react-router-dom';
import { Activity, ChevronRight, GitBranch, Inbox, ShieldCheck, Workflow } from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEMS = [
  { segment: 'cases', label: 'Cases', description: 'Caseworker queue', icon: Inbox },
  { segment: 'procedures', label: 'Procedures', description: 'Design and manage', icon: Workflow },
  { segment: 'assurance', label: 'Assurance', description: 'Scenarios · policy gates', icon: ShieldCheck },
  { segment: 'releases', label: 'Releases', description: 'Manage releases', icon: GitBranch },
  { segment: 'outcomes', label: 'Outcomes', description: 'Service trends', icon: Activity },
] as const;

export function SectionNavigationRail({ base }: { base: string }) {
  const location = useLocation();

  return (
    <nav aria-label="Service operations" className="mb-8 overflow-x-auto">
      <div className="min-w-[820px] grid grid-cols-5 overflow-hidden rounded-ds-16 border border-mt-border bg-white/90 backdrop-blur-sm shadow-[0_10px_32px_rgba(23,59,50,0.06)]">
        {ITEMS.map((item, index) => {
          const to = `${base}/${item.segment}`;
          const active = location.pathname.startsWith(to);
          const Icon = item.icon;
          return (
            <Link
              key={item.segment}
              to={to}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group flex min-h-[76px] items-center gap-3 px-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mt-accent',
                index > 0 && 'border-l border-mt-border',
                active ? 'bg-mt-50 text-mt-accent' : 'text-mt-ink hover:bg-mt-surface-sunken',
              )}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{item.label}</span>
                <span className="mt-0.5 block truncate text-xs font-normal text-mt-ink-muted">{item.description}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
