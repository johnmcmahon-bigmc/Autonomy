import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { Check, Plus } from '@/components/icons/ds';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// Footer strip on the Insights tab: shows which data sources are wired up
// for this launch's product, plus a Data Last Updated chip and an "All
// systems operational" status. The launch_metrics rows can name a
// data_source ("hubspot", "ga4", etc) so we don't need a separate config —
// connections come from the integrations table.

interface ConnectedDataSourcesStripProps {
  productId: string | null;
}

interface IntegrationRow {
  id: string;
  integration_type: string;
  last_synced_at: string | null;
}

const SOURCE_DEFS: { key: string; label: string; matches: string[]; icon: string; powers: string }[] = [
  {
    key: 'hubspot',
    label: 'HubSpot',
    matches: ['hubspot'],
    icon: '🟧',
    powers: 'Influenced pipeline, deal attribution',
  },
  {
    key: 'analytics',
    label: 'Product Analytics',
    matches: ['ga4', 'amplitude', 'mixpanel', 'analytics'],
    icon: '📊',
    powers: 'Adoption trend, engagement',
  },
  {
    key: 'events',
    label: 'Event Tracking',
    matches: ['zoom', 'webinar', 'event'],
    icon: '🎟️',
    powers: 'Registrations, attendance',
  },
  {
    key: 'enablement',
    label: 'Enablement Platform',
    matches: ['highspot', 'showpad', 'seismic', 'enablement', 'notion'],
    icon: '🎓',
    powers: 'Rep readiness, training completion',
  },
];

function timeAgo(iso: string | null): string {
  if (!iso) return 'Never';
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.round(ms / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.round(hr / 24);
  return `${d}d ago`;
}

export function ConnectedDataSourcesStrip({ productId }: ConnectedDataSourcesStripProps) {
  const { user } = useUser();
  const { data: integrations = [] } = useQuery<IntegrationRow[]>({
    queryKey: ['launch-integrations', productId, user?.id],
    enabled: !!productId && !!user?.id,
    staleTime: 60_000,
    queryFn: async () => {
      await ensureRLSContext(user!.id);
      const { data, error } = await supabase
        .from('integrations')
        .select('id, integration_type, last_synced_at')
        .eq('product_id', productId!);
      if (error) throw error;
      return (data ?? []) as IntegrationRow[];
    },
  });

  const findIntegration = (matches: string[]): IntegrationRow | null => {
    const hit = integrations.find((it) =>
      matches.some((m) => it.integration_type?.toLowerCase().includes(m)),
    );
    return hit ?? null;
  };

  const lastUpdated = integrations
    .map((i) => (i.last_synced_at ? new Date(i.last_synced_at).getTime() : 0))
    .reduce((a, b) => Math.max(a, b), 0);
  const lastUpdatedLabel = lastUpdated > 0 ? timeAgo(new Date(lastUpdated).toISOString()) : '—';

  const allOperational = SOURCE_DEFS.every((s) => findIntegration(s.matches));

  return (
    <section className="rounded-ds-16 border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Connected Data Sources
          </h4>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 text-[11px] font-medium',
              allOperational ? 'text-emerald-600' : 'text-amber-600',
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', allOperational ? 'bg-emerald-500' : 'bg-amber-500')} />
            {allOperational ? 'All systems operational' : 'Some sources missing'}
          </span>
          <span className="text-[11px] text-muted-foreground">
            Data last updated <span className="text-foreground font-medium">{lastUpdatedLabel}</span>
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {SOURCE_DEFS.map((s) => {
          const it = findIntegration(s.matches);
          const connected = !!it;
          return (
            <div
              key={s.key}
              className={cn(
                'rounded-ds-12 border p-3 flex items-center gap-3',
                connected ? 'border-border bg-background' : 'border-dashed border-border bg-muted/30',
              )}
            >
              <span className="h-9 w-9 rounded-ds-8 bg-card border border-border flex items-center justify-center text-base">
                {s.icon}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">{s.label}</p>
                <p
                  className={cn(
                    'text-[10px] mt-0.5 inline-flex items-center gap-1',
                    connected ? 'text-emerald-600' : 'text-muted-foreground',
                  )}
                >
                  {connected && <Check className="h-2.5 w-2.5" />}
                  {connected ? 'Connected' : 'Not connected'}
                </p>
              </div>
            </div>
          );
        })}

        {/* Add data source CTA cell */}
        <Button
          variant="outline"
          className="rounded-ds-12 border-dashed h-auto py-3 px-3 flex items-center gap-3 justify-start"
        >
          <span className="h-9 w-9 rounded-ds-8 bg-muted border border-border flex items-center justify-center">
            <Plus className="h-3.5 w-3.5 text-muted-foreground" />
          </span>
          <span className="text-xs font-semibold text-foreground">Add data source</span>
        </Button>
      </div>
    </section>
  );
}
