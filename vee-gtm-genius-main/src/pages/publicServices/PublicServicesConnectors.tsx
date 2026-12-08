import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  FileText,
  Flag,
  Globe2,
  ListFilter,
  MapPin,
  MessageSquare,
  PoundSterling,
  SlidersHorizontal,
  Star,
  Tags,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Search } from '@/components/icons/ds';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { PublicServicesLayout } from './PublicServicesLayout';
import type { Connector, ConnectorCategory } from '@/data/connectorRegistry';
import {
  PUBLIC_SERVICE_CONNECTORS,
  publicServiceConnectorsForCategory,
  essentialPublicServiceConnectors,
} from '@/data/publicServiceConnectorCatalogue';

/**
 * The directory reads the same canonical catalogue the Autonomy canvas uses,
 * so generic cross-cutting apps (PowerPoint, LinkedIn, X, Notion…) cannot
 * drift out of the connectors screen.
 */
const CONNECTOR_REGISTRY = PUBLIC_SERVICE_CONNECTORS as Connector[];
const connectorsForCategory = (category: ConnectorCategory) =>
  publicServiceConnectorsForCategory(category) as Connector[];
const essentialConnectors = () => essentialPublicServiceConnectors() as Connector[];
import { ConnectorCard, REAL_CREDENTIAL_CONNECTORS } from '@/components/publicServices/ConnectorShared';
import { usePublicSectorIntegrations } from '@/hooks/usePublicSectorIntegrations';
import { usePublicSectorConnectorConnections, CONNECTION_TABLE_CONNECTORS } from '@/hooks/usePublicSectorConnectorConnections';

type Filter = ConnectorCategory | 'all' | 'essentials';
type StatusTab = 'all' | 'connected' | 'available';

const CATEGORIES: Array<{ key: Filter; label: string; icon: LucideIcon }> = [
  { key: 'all', label: 'All categories', icon: ListFilter },
  { key: 'essentials', label: 'Essentials', icon: Star },
  { key: 'social_care', label: "Adult & Children's Social Care", icon: Users },
  { key: 'customer_services', label: 'Customer experience', icon: MessageSquare },
  { key: 'education_send', label: 'Education & SEND', icon: BookOpen },
  { key: 'field_service', label: 'Field Service Management', icon: BriefcaseBusiness },
  { key: 'highways_asset', label: 'Highways & Asset Management', icon: MapPin },
  { key: 'housing', label: 'Housing', icon: Building2 },
  { key: 'notifications_comms', label: 'Notifications & Comms', icon: Bell },
  { key: 'payments', label: 'Payments', icon: PoundSterling },
  { key: 'planning_building', label: 'Planning & Building Control', icon: FileText },
  { key: 'regulatory_protection', label: 'Regulatory Services', icon: Flag },
  { key: 'revenues_benefits', label: 'Revenues & Benefits', icon: Tags },
  { key: 'waste_environmental', label: 'Waste & Environmental Operations', icon: Globe2 },
];

function isStatusTab(value: string | null): value is StatusTab {
  return ['all', 'connected', 'available'].includes(value ?? '');
}

function isCategory(value: string | null): value is Filter {
  return CATEGORIES.some((category) => category.key === value);
}

/**
 * GOV.UK Notify / Pay are real per-organisation credential connectors: their
 * catalogue `status` is illustrative, so the effective status must come from
 * the organisation's actual integration rows. Otherwise an unconfigured
 * GOV.UK Pay shows up under the "Connected" filter.
 */
function effectiveIsConnected(connector: Connector, realConnected: Set<string>): boolean {
  if (REAL_CREDENTIAL_CONNECTORS.has(connector.id) || CONNECTION_TABLE_CONNECTORS.has(connector.id)) {
    return realConnected.has(connector.id);
  }
  return connector.status === 'connected';
}

function inStatusTab(connector: Connector, tab: StatusTab, realConnected: Set<string>): boolean {
  if (tab === 'all') return true;
  const connected = effectiveIsConnected(connector, realConnected);
  if (tab === 'connected') return connected && !connector.comingSoon;
  return !connected && !connector.comingSoon;
}

export default function PublicServicesConnectors() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const status = isStatusTab(searchParams.get('status')) ? searchParams.get('status') as StatusTab : 'all';
  const category = isCategory(searchParams.get('category')) ? searchParams.get('category') as Filter : 'all';
  const search = searchParams.get('q') ?? '';
  const { data: realIntegrations } = usePublicSectorIntegrations();
  const { connectedConnectorIds } = usePublicSectorConnectorConnections();
  const realConnected = useMemo(
    () => new Set([
      ...(realIntegrations ?? []).filter((i) => i.status === 'connected').map((i) => i.integration_type as string),
      ...connectedConnectorIds,
    ]),
    [realIntegrations, connectedConnectorIds],
  );

  const counts = useMemo(() => ({
    all: CONNECTOR_REGISTRY.length,
    connected: CONNECTOR_REGISTRY.filter((connector) => inStatusTab(connector, 'connected', realConnected)).length,
    available: CONNECTOR_REGISTRY.filter((connector) => inStatusTab(connector, 'available', realConnected)).length,
    essentials: essentialConnectors().length,
    automation: CONNECTOR_REGISTRY.filter((connector) => effectiveIsConnected(connector, realConnected) ).length,
  }), [realConnected]);

  const connectors = useMemo(() => {
    const base = category === 'all'
      ? CONNECTOR_REGISTRY
      : category === 'essentials'
        ? essentialConnectors()
        : connectorsForCategory(category);
    const query = search.trim().toLowerCase();
    return base.filter((connector) => inStatusTab(connector, status, realConnected) && (!query || `${connector.name} ${connector.vendor} ${connector.categories.join(' ')}`.toLowerCase().includes(query)));
  }, [category, status, search, realConnected]);

  function setFilter(patch: { status?: StatusTab; category?: Filter; search?: string }) {
    const params = new URLSearchParams(searchParams);
    if (patch.status) {
      if (patch.status === 'all') params.delete('status');
      else params.set('status', patch.status);
    }
    if (patch.category) {
      if (patch.category === 'all') params.delete('category');
      else params.set('category', patch.category);
    }
    if (patch.search !== undefined) {
      const value = patch.search.trimStart();
      if (value) params.set('q', value);
      else params.delete('q');
    }
    setSearchParams(params, { replace: true });
  }

  function clearFilters() {
    setSearchParams({}, { replace: true });
    setFiltersOpen(false);
  }

  const statusTabs: Array<{ key: StatusTab; label: string; count: number }> = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'connected', label: 'Connected', count: counts.connected },
    { key: 'available', label: 'Available', count: counts.available },
  ];
  const categoryLabel = CATEGORIES.find((item) => item.key === category)?.label ?? 'All categories';
  const activeFilterCount = Number(category !== 'all') + Number(status !== 'all');

  return (
    <PublicServicesLayout>
      <div className="space-y-5 sm:space-y-6">
        <div>
          <h1 className="app-page-title text-foreground">Connectors</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-[15px]">
            Connect the systems that procedures read from and write back to across public services.
          </p>
        </div>

        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div className="inline-flex min-w-max items-center rounded-full border border-border/60 bg-white/75 p-1">
            {statusTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter({ status: tab.key })}
                className={cn(
                  'inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors',
                  status === tab.key ? 'bg-mt-accent text-mt-accent-fg' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {tab.label}
                <span className={cn('inline-flex h-[18px] min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums', status === tab.key ? 'bg-white/25 text-white' : 'bg-mt-accent/10 text-mt-accent')}>{tab.count}</span>
              </button>
            ))}
          </div>
        </div>



        <div className="sticky top-16 z-20 -mx-1 flex gap-2 border-y border-mt-border bg-white/95 px-1 py-3 backdrop-blur-xl lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
          <div className="relative flex-1 lg:hidden">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setFilter({ search: event.target.value })} placeholder="Search connectors…" className="h-11 pl-9" />
          </div>
          <Button type="button" variant="outline" className="h-11 shrink-0 gap-2 lg:hidden" onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal className="h-4 w-4" /> Filters{activeFilterCount > 0 ? ` ${activeFilterCount}` : ''}
          </Button>
        </div>

        <div className="flex gap-6">
          <aside className="hidden w-64 shrink-0 lg:block">
            <div className="relative mb-4"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setFilter({ search: event.target.value })} placeholder="Search connectors…" className="pl-9" /></div>
            <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Categories</p>
            <CategoryList category={category} onSelect={(key) => setFilter({ category: key })} />
          </aside>

          <div className="min-w-0 flex-1">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-mt-ink-muted">
                <span>{connectors.length} {connectors.length === 1 ? 'connector' : 'connectors'}</span>
                {category !== 'all' && <span className="rounded-full border border-mt-border bg-white px-2.5 py-1 text-mt-ink">{categoryLabel}</span>}
                {status !== 'all' && <span className="rounded-full border border-mt-border bg-white px-2.5 py-1 capitalize text-mt-ink">{status.replace('_', ' ')}</span>}
              </div>
              {(activeFilterCount > 0 || search) && <button type="button" onClick={clearFilters} className="min-h-10 text-xs font-medium text-mt-accent-strong hover:underline">Clear filters</button>}
            </div>

            {connectors.length === 0 ? (
              <div className="rounded-ds-12 border border-dashed border-mt-border py-14 text-center"><p className="text-sm text-muted-foreground">No connectors match these filters.</p><Button variant="outline" size="sm" className="mt-4" onClick={clearFilters}>Reset filters</Button></div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {connectors.map((connector) => <ConnectorCard key={connector.id} connector={connector} to={`/public-services/connectors/${connector.id}`} />)}
              </div>
            )}
          </div>
        </div>
      </div>

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="bottom" className="max-h-[86vh] overflow-y-auto rounded-t-3xl px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6">
          <SheetHeader className="text-left"><SheetTitle>Filter connectors</SheetTitle></SheetHeader>
          <div className="mt-5 space-y-5">
            <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Status</p><div className="grid grid-cols-2 gap-2">{statusTabs.map((tab) => <button key={tab.key} type="button" onClick={() => setFilter({ status: tab.key })} className={cn('min-h-11 rounded-xl border px-3 text-left text-sm font-medium', status === tab.key ? 'border-mt-accent bg-mt-50 text-mt-accent-strong' : 'border-mt-border text-mt-ink')}><span>{tab.label}</span><span className="ml-2 text-xs text-mt-ink-muted">{tab.count}</span></button>)}</div></div>
            <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Category</p><CategoryList category={category} onSelect={(key) => setFilter({ category: key })} /></div>
            <div className="sticky bottom-0 grid grid-cols-2 gap-2 border-t border-mt-border bg-white pt-4"><Button variant="outline" onClick={clearFilters}>Clear</Button><Button onClick={() => setFiltersOpen(false)}>Show {connectors.length}</Button></div>
          </div>
        </SheetContent>
      </Sheet>
    </PublicServicesLayout>
  );
}

function CategoryList({ category, onSelect }: { category: Filter; onSelect: (category: Filter) => void }) {
  return (
    <nav className="space-y-1">
      {CATEGORIES.map((item) => {
        const active = category === item.key;
        return (
          <button key={item.key} type="button" onClick={() => onSelect(item.key)} className={cn('flex min-h-11 w-full items-center gap-2.5 rounded-ds-8 px-3 text-left text-sm font-medium transition-colors', active ? 'bg-mt-accent/10 text-mt-accent-strong' : 'text-mt-ink-muted hover:bg-mt-accent/[0.06] hover:text-foreground')}>
            <item.icon className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
