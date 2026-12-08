import { Link } from 'react-router-dom';
import { useIntegrations } from '@/hooks/useIntegrations';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { INTEGRATION_REGISTRY } from '@/lib/integrationRegistry';
import { getIntegrationIcon } from '@/lib/integrationIcons';

// Renders a "Powered by <logos>" pill row beneath an artefact hero. Each pill
// shows the integration logo + name and links to the integration detail (or
// "Connect" CTA when not connected). Connected status is derived from the
// live useIntegrations cache so the row reflects reality.

interface SourcePillRowProps {
  /** Integration registry keys (e.g. ['hubspot', 'productboard']). */
  sourceKeys: string[];
}

export function SourcePillRow({ sourceKeys }: SourcePillRowProps) {
  const { productId } = useCurrentProduct();
  const { connectedTypes } = useIntegrations(productId ?? undefined);

  if (sourceKeys.length === 0) return null;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground/70 font-semibold">
        Powered by
      </span>
      {sourceKeys.map((key) => {
        const def = INTEGRATION_REGISTRY[key];
        const name = def?.name ?? key;
        const isConnected = connectedTypes.has(key);
        const href = def ? `/integrations/${def.key}` : '/integrations';
        return (
          <Link
            key={key}
            to={href}
            className="group flex items-center gap-1.5 rounded-full border border-border/50 bg-background/60 px-2.5 py-1 transition-colors hover:bg-background"
          >
            <img
              src={getIntegrationIcon(name)}
              alt=""
              className="h-3.5 w-3.5 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <span className="text-[11px] font-medium text-foreground">{name}</span>
            <span
              className={
                isConnected
                  ? 'h-1.5 w-1.5 rounded-full bg-[#53C59D]'
                  : 'h-1.5 w-1.5 rounded-full bg-muted-foreground/40'
              }
              aria-label={isConnected ? 'Connected' : 'Not connected'}
            />
          </Link>
        );
      })}
    </div>
  );
}
