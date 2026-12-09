import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useIntegrations } from '@/hooks/useIntegrations';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { INTEGRATION_REGISTRY } from '@/lib/integrationRegistry';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { deriveIntegrationStatus, formatLastSync, type IntegrationStatus } from '@/lib/integrationStatus';
import { SectionHeading } from '@/components/gtm-hq/SectionHeading';
import { cn } from '@/lib/utils';

type IntegrationRow = {
  integration_type: string;
  last_synced_at?: string | null;
  token_expires_at?: string | null;
  expires_at?: string | null;
  updated_at?: string | null;
};

const FEATURED_SOURCE_KEYS = ['hubspot', 'productboard', 'perplexity', 'linear', 'notion'];

const STATUS_LABEL: Record<IntegrationStatus, string> = {
  connected: 'Connected',
  not_connected: 'Not connected',
  needs_attention: 'Auth expired',
  syncing: 'Syncing',
  stale: 'Stale data',
};

const STATUS_DOT: Record<IntegrationStatus, string> = {
  connected: 'bg-[#53C59D]',
  not_connected: 'bg-muted-foreground/40',
  needs_attention: 'bg-[#C91E1C]',
  syncing: 'bg-[#0D4BA8]',
  stale: 'bg-[#F09C4B]',
};

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function DataSourcesPanel() {
  const { productId } = useCurrentProduct();
  const { integrations } = useIntegrations(productId ?? undefined);

  const cards = useMemo(() => {
    return FEATURED_SOURCE_KEYS.map((sourceKey) => {
      const def = INTEGRATION_REGISTRY[sourceKey];
      const name = def?.name ?? capitalise(sourceKey);
      const row = (integrations as IntegrationRow[] | undefined)?.find(
        (i) => i.integration_type === sourceKey,
      ) ?? null;
      const { status, lastSyncAt } = deriveIntegrationStatus(row);
      return {
        key: sourceKey,
        name,
        logo: getIntegrationIcon(name),
        status,
        lastSyncAt,
        href: def ? `/integrations/${def.key}` : '/integrations',
      };
    });
  }, [integrations]);

  return (
    <Card className="bg-card/60 backdrop-blur-sm border-border/50">
      <CardContent className="p-4 sm:p-5">
        <SectionHeading index={5} title="Data Sources & Freshness" />
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {cards.map((card) => (
            <div
              key={card.key}
              className="flex flex-col items-center gap-2 rounded-ds-12 border border-border/40 bg-background/40 p-3 text-center"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-ds-8 bg-white/60 border border-border/40">
                <img
                  src={card.logo}
                  alt={card.name}
                  className="h-5 w-5 object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
              <p className="text-xs font-semibold text-foreground truncate w-full">{card.name}</p>
              <div className="flex items-center gap-1">
                <span className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOT[card.status])} />
                <span className="text-[10px] text-muted-foreground">{STATUS_LABEL[card.status]}</span>
              </div>
              {card.status === 'not_connected' ? (
                <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                  <Link to={card.href}>Connect</Link>
                </Button>
              ) : (
                <Badge variant="outline" className="text-[10px] border-border/60 bg-background/60 font-normal">
                  {card.lastSyncAt ? formatLastSync(card.lastSyncAt) : 'Now'}
                </Badge>
              )}
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground flex items-center gap-1">
          <span aria-hidden="true">·</span>
          Connect your data sources to power smarter GTM insights.
        </p>
      </CardContent>
    </Card>
  );
}
