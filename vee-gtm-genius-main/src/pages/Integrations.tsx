import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useCurrentProduct } from "@/hooks/useCurrentProduct";
import { useIntegrations } from "@/hooks/useIntegrations";
import { useNavigate } from 'react-router-dom';
import { IntegrationCard } from "@/components/integrations/IntegrationCard";
import { IntegrationSearchModal } from "@/components/integrations/IntegrationSearchModal";
import { getIntegrationIcon } from "@/lib/integrationIcons";
import { INTEGRATION_REGISTRY, CATEGORIES, getCategoryIntegrations, isIntegrationConnected, type IntegrationDef } from "@/lib/integrationRegistry";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Search } from "@/components/icons/ds";
import { AllCategoryIcon } from '@/components/integrations/CategoryIcons';
import { usePageHeader } from '@/components/ui/page-header';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppsHero } from '@/components/empty-states/AppsHero';
import { cn } from '@/lib/utils';

type AppTab = 'connected' | 'available' | 'coming-soon';

function MetricPill({
  label,
  value,
  highlight,
  highlightColor = 'text-[#c9201d]',
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
  highlightColor?: string;
}) {
  return (
    <div className="text-center">
      <div className={cn('text-sm font-bold', highlight ? highlightColor : 'text-foreground')}>
        {value}
      </div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

// ── Component ────────────────────────────────────────────────────────────────

const Integrations = () => {
  usePageHeader("Apps", "Power up your agents with access to read from and update your existing apps.");

  const { product, loading: productLoading, serverResolved } = useCurrentProduct();
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('connected');
  const [searchOpen, setSearchOpen] = useState(false);

  const { connectedTypes, isLoading: integrationsLoading } = useIntegrations(product?.id);
  const isFullyLoaded = serverResolved && !integrationsLoading && !!product;

  // ── ⌘K shortcut ─────────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // ── Derived integration lists ────────────────────────────────────────────
  const { connected, available, comingSoon, categoryIntegrations } = useMemo(() => {
    // All unique integrations across registry, categorised
    const allDefs = Object.values(INTEGRATION_REGISTRY);

    const connected: IntegrationDef[] = [];
    const available: IntegrationDef[] = [];
    const comingSoon: IntegrationDef[] = [];

    for (const def of allDefs) {
      if (isIntegrationConnected(def, connectedTypes)) connected.push(def);
      else if (def.comingSoon) comingSoon.push(def);
      else available.push(def);
    }

    // Integrations for the selected category (preserves order, no dedup needed here)
    const categoryIntegrations = selectedCategory
      ? getCategoryIntegrations(selectedCategory)
      : null;

    return { connected, available, comingSoon, categoryIntegrations };
  }, [connectedTypes, selectedCategory]);

  const ConnectedIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 24 24" className="h-4 w-4 text-primary">
      <circle cx="12" cy="12" r="10" />
    </svg>
  );

  const AvailableIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" className="h-4 w-4 text-primary" strokeWidth="1">
      <g id="trip-origin-fill">
        <path id="Union" fill="currentColor" d="M12 2c5.5228 0 10 4.47715 10 10 0 5.5228 -4.4772 10 -10 10 -5.52285 0 -10 -4.4772 -10 -10C2 6.47715 6.47715 2 12 2m0 4c-3.31371 0 -6 2.68629 -6 6 0 3.3137 2.68629 6 6 6 3.3137 0 6 -2.6863 6 -6 0 -3.31371 -2.6863 -6 -6 -6" />
      </g>
    </svg>
  );

  const ComingSoonIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" className="h-4 w-4 text-muted-foreground" strokeWidth="1">
      <g id="motion-mode-fill">
        <path id="Subtract" fill="currentColor" d="M12 2c0.6849 0 1.3538 0.06902 2 0.2002v19.5986C13.3537 21.93 12.685 22 12 22c-0.3375 0 -0.671 -0.0181 -1 -0.0508V2.0498C11.3289 2.01715 11.6625 2 12 2M9 21.541c-0.70385 -0.2211 -1.37277 -0.5198 -2 -0.8828V3.34082c0.62719 -0.36293 1.29621 -0.66176 2 -0.88281zm7 -18.70702C19.5314 4.37726 22 7.89963 22 12c0 4.1002 -2.4688 7.6217 -6 9.165zM5 19.1387c-0.57148 -0.5605 -1.07563 -1.1886 -1.5 -1.8721V6.73242c0.4244 -0.68338 0.92852 -1.31169 1.5 -1.87207z" />
      </g>
    </svg>
  );

  const overviewItems = [
    { label: 'Connected',   count: connected.length,   icon: ConnectedIcon     },
    { label: 'Available',   count: available.length,   icon: AvailableIcon     },
    { label: 'Coming Soon', count: comingSoon.length,  icon: ComingSoonIcon    },
  ];

  const handleCardClick = useCallback((key: string, isComingSoon?: boolean) => {
    if (isComingSoon) return;
    navigate(`/integrations/${key}`);
  }, [navigate]);

  // Filter active tab list by selected category — must be declared before any early returns
  const visibleDefs = useMemo(() => {
    const base = activeTab === 'connected' ? connected
      : activeTab === 'available' ? available
      : comingSoon;
    if (!selectedCategory) return base;
    const catKeys = new Set((categoryIntegrations ?? []).map(d => d.key));
    return base.filter(d => catKeys.has(d.key));
  }, [activeTab, connected, available, comingSoon, selectedCategory, categoryIntegrations]);

  // ── Loading state ─────────────────────────────────────────────────────────
  if (!isFullyLoaded) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <p className="text-muted-foreground">Loading apps…</p>
        </div>
      </DashboardLayout>
    );
  }

  // ── Render helpers ────────────────────────────────────────────────────────
  const renderGrid = (defs: IntegrationDef[]) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {defs.map(def => (
        <IntegrationCard
          key={def.key}
          name={def.name}
          description={def.description}
          logo={getIntegrationIcon(def.name)}
          isConnected={isIntegrationConnected(def, connectedTypes)}
          isComingSoon={def.comingSoon}
          onClick={() => handleCardClick(def.key, def.comingSoon)}
        />
      ))}
    </div>
  );

  // Suggested metrics for glass bar
  const totalConnected = connected.length;
  const activeSyncs = connected.length; // placeholder: assume connected = syncing
  const needsAttention = 0; // placeholder until expired-auth signal exists

  // ── Layout ────────────────────────────────────────────────────────────────
  return (
    <DashboardLayout>
      {/* ⌘K Search Modal */}
      <IntegrationSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
      />

      <div className="gatekeeper-scope flex flex-col">
        {/* ── Page header — matches My Agents header on mobile (icon + title
            row, leaves space for the burger menu) and Gatekeeper on
            desktop. ─────────────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 px-4 sm:px-6 pt-12 sm:pt-2 pb-4">
          <div>
            <h1 className="text-[40px] font-extrabold leading-tight tracking-tight text-foreground">
              Apps
            </h1>
            <p className="text-sm text-muted-foreground mt-1.5">
              Power up your agents with access to read from and update your existing apps.
            </p>
          </div>

          {/* Top-right tabs — sized to fit the mobile viewport without
              horizontal scroll. Counts dropped on mobile to free up space. */}
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as AppTab)} className="w-full sm:w-auto">
            <TabsList className="w-full sm:w-auto grid grid-cols-3 sm:flex">
              <TabsTrigger value="connected" className="gap-1.5 text-[11px] sm:text-xs px-2 sm:px-3">
                Connected
                {connected.length > 0 && (
                  <span className="hidden sm:inline-flex bg-[#594CE8] text-corp-violet-white text-[9px] rounded-full px-1.5 py-0.5 leading-none ml-0.5">{connected.length}</span>
                )}
              </TabsTrigger>
              <TabsTrigger value="available" className="gap-1.5 text-[11px] sm:text-xs px-2 sm:px-3">
                Available
                <span className="hidden sm:inline-flex bg-muted text-muted-foreground text-[9px] rounded-full px-1.5 py-0.5 leading-none ml-0.5">{available.length}</span>
              </TabsTrigger>
              <TabsTrigger value="coming-soon" className="gap-1.5 text-[11px] sm:text-xs px-2 sm:px-3 whitespace-nowrap">
                Coming Soon
                <span className="hidden sm:inline-flex bg-muted text-muted-foreground text-[9px] rounded-full px-1.5 py-0.5 leading-none ml-0.5">{comingSoon.length}</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Mobile-only search trigger — desktop has it inside the left
              sidebar, but the sidebar is hidden < md so we surface a search
              pill in the header on small screens. */}
          <button
            onClick={() => setSearchOpen(true)}
            className="md:hidden inline-flex items-center gap-2 h-10 px-3 rounded-full bg-card/45 text-muted-foreground hover:text-foreground hover:bg-card/60 transition-all border border-border w-full"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="text-sm flex-1 text-left">Search apps…</span>
          </button>
        </div>

        {/* ── "Power your stack" hero — visual anchor above the grid. The
            "recommended" count is derived from the Essentials category which
            is the curated starter setup for new orgs. */}
        <div className="px-4 sm:px-6 pb-2">
          <AppsHero
            connected={connected.length}
            recommended={(getCategoryIntegrations('essentials') ?? []).length}
            ready={available.length}
          />
        </div>

        {/* ── Body: left sidebar (search + categories) + grid ─────────── */}
        <div className="flex gap-6 px-4 sm:px-6 pt-4 pb-4">
          {/* Left sidebar */}
          <aside className="hidden md:flex flex-col w-60 shrink-0 gap-4">
            <button
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-3 rounded-full bg-card/45 text-muted-foreground hover:text-foreground hover:bg-card/60 transition-all border border-border w-full"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="text-sm flex-1 text-left">Search apps…</span>
              <kbd className="inline-flex h-4 items-center gap-0.5 rounded border border-border/50 bg-muted/50 px-1 text-[10px] font-medium text-muted-foreground">⌘K</kbd>
            </button>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-3 mb-2">
                Categories
              </p>
              <nav className="flex flex-col gap-0.5">
                {/* QA round 7 (revised) — unified sidebar submenu treatment
                    across Apps / Discover / Settings. Active + hover use
                    #E1DBFF bg with #594CE8 ink; idle ink is #676597 so the
                    accent only lights up once the user engages with the
                    item. */}
                <button
                  onClick={() => setSelectedCategory(null)}
                  className={cn(
                    "group inline-flex items-center gap-2.5 h-9 px-3 rounded-ds-8 text-sm font-medium text-left",
                    "transition-colors duration-ds-md ease-ds-standard",
                    "hover:bg-[#E1DBFF] hover:text-[#594CE8]",
                    !selectedCategory ? "bg-[#E1DBFF] text-[#594CE8]" : "text-[#676597]"
                  )}
                >
                  <AllCategoryIcon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors duration-ds-md ease-ds-standard",
                      "group-hover:text-[#594CE8]",
                      !selectedCategory ? "text-[#594CE8]" : "text-[#676597]"
                    )}
                  />
                  All
                </button>
                {Object.entries(CATEGORIES).map(([key, cat]) => {
                  const CatIcon = cat.icon;
                  const isActive = selectedCategory === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setSelectedCategory(prev => prev === key ? null : key)}
                      className={cn(
                        "group inline-flex items-center gap-2.5 h-9 px-3 rounded-ds-8 text-sm font-medium text-left",
                        "transition-colors duration-ds-md ease-ds-standard",
                        "hover:bg-[#E1DBFF] hover:text-[#594CE8]",
                        isActive ? "bg-[#E1DBFF] text-[#594CE8]" : "text-[#676597]"
                      )}
                    >
                      <CatIcon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors duration-ds-md ease-ds-standard",
                          "group-hover:text-[#594CE8]",
                          isActive ? "text-[#594CE8]" : "text-[#676597]"
                        )}
                      />
                      {cat.title}
                    </button>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* App grid */}
          <div className="flex-1 min-w-0">
            {visibleDefs.length === 0 ? (
              <div className="flex items-center justify-center py-16">
                <p className="text-sm text-muted-foreground">No apps in this view.</p>
              </div>
            ) : (
              renderGrid(visibleDefs)
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Integrations;
