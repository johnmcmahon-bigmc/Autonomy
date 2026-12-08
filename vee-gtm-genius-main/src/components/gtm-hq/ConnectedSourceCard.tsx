import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, RefreshCw, AlertTriangle } from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import type { IntegrationStatus } from '@/lib/integrationStatus';
import { formatLastSync } from '@/lib/integrationStatus';

interface ConnectedSourceCardProps {
  name: string;
  logo: string;
  status: IntegrationStatus;
  lastSyncAt: string | null;
  artefactsPowered: string[];
  agentsUsingSource?: string[];
  href: string;
  className?: string;
}

const STATUS_LABEL: Record<IntegrationStatus, string> = {
  connected: 'Connected',
  not_connected: 'Not connected',
  needs_attention: 'Auth expired',
  syncing: 'Syncing now',
  stale: 'Stale data',
};

const STATUS_DOT: Record<IntegrationStatus, string> = {
  connected: 'bg-[#53C59D]',
  not_connected: 'bg-muted-foreground/40',
  needs_attention: 'bg-[#C91E1C]',
  syncing: 'bg-[#0D4BA8]',
  stale: 'bg-[#F09C4B]',
};

const STATUS_BADGE: Record<IntegrationStatus, string> = {
  connected: 'border-[#53C59D]/40 bg-[#53C59D]/15 text-[#0d7c5a]',
  not_connected: 'border-muted bg-muted/40 text-muted-foreground',
  needs_attention: 'border-[#C91E1C]/40 bg-[#C91E1C]/12 text-[#9a1c1a]',
  syncing: 'border-[#0D4BA8]/40 bg-[#0D4BA8]/12 text-[#0D4BA8]',
  stale: 'border-[#F09C4B]/40 bg-[#F09C4B]/15 text-[#a05c1a]',
};

function ActionButton({ status, href }: { status: IntegrationStatus; href: string }) {
  if (status === 'not_connected') {
    return (
      <Button asChild variant="outline" size="sm" className="shrink-0">
        <Link to={href}>
          Connect
          <ArrowRight className="w-4 h-4 ml-1" />
        </Link>
      </Button>
    );
  }
  if (status === 'needs_attention') {
    return (
      <Button
        asChild
        variant="outline"
        size="sm"
        className="shrink-0 border-[#C91E1C]/40 text-[#9a1c1a] hover:bg-[#C91E1C]/8"
      >
        <Link to={href}>
          <AlertTriangle className="w-4 h-4 mr-1" />
          Reconnect
        </Link>
      </Button>
    );
  }
  if (status === 'stale') {
    return (
      <Button asChild variant="outline" size="sm" className="shrink-0">
        <Link to={href}>
          <RefreshCw className="w-4 h-4 mr-1" />
          Sync now
        </Link>
      </Button>
    );
  }
  return (
    <Button asChild variant="ghost" size="sm" className="shrink-0">
      <Link to={href}>
        View
        <ArrowRight className="w-4 h-4 ml-1" />
      </Link>
    </Button>
  );
}

export function ConnectedSourceCard({
  name,
  logo,
  status,
  lastSyncAt,
  artefactsPowered,
  agentsUsingSource,
  href,
  className,
}: ConnectedSourceCardProps) {
  const isConnected = status === 'connected' || status === 'stale' || status === 'syncing';
  return (
    <div
      className={cn(
        'group flex flex-col gap-3 rounded-ds-12 border border-border/40 bg-background/40 p-4 transition-shadow hover:shadow-card',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 shrink-0 rounded-ds-8 flex items-center justify-center bg-white/60 backdrop-blur-sm border border-border/40">
            <img
              src={logo}
              alt={name}
              className="h-5 w-5 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{name}</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOT[status])}>
                {status === 'syncing' && (
                  <Loader2 className="h-2 w-2 animate-spin text-[#0D4BA8]" />
                )}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {STATUS_LABEL[status]}
                {isConnected && lastSyncAt && ` · Synced ${formatLastSync(lastSyncAt)}`}
              </span>
            </div>
          </div>
        </div>
        <Badge variant="outline" className={cn('text-[10px] border shrink-0', STATUS_BADGE[status])}>
          {STATUS_LABEL[status]}
        </Badge>
      </div>

      {artefactsPowered.length > 0 && (
        <div className="text-[11px] text-muted-foreground">
          <span className="text-foreground/70 font-medium">Powers:</span>{' '}
          {artefactsPowered.join(', ')}
        </div>
      )}

      {agentsUsingSource && agentsUsingSource.length > 0 && (
        <div className="text-[11px] text-muted-foreground">
          <span className="text-foreground/70 font-medium">Used by:</span>{' '}
          {agentsUsingSource.join(', ')}
        </div>
      )}

      <div className="flex justify-end">
        <ActionButton status={status} href={href} />
      </div>
    </div>
  );
}
