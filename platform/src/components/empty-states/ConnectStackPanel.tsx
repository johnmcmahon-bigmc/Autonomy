import { useNavigate } from 'react-router-dom';
import { Link } from '@/components/icons/ds';
import { Button } from '@/components/ui/button';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { useIntegrations } from '@/hooks/useIntegrations';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { INTEGRATION_REGISTRY } from '@/lib/integrationRegistry';
import { cn } from '@/lib/utils';

const STARTER_APP_KEYS = ['hubspot', 'linear', 'productboard', 'slack', 'notion', 'jira'] as const;

export function ConnectStackPanel({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { product } = useCurrentProduct();
  const { connectedTypes } = useIntegrations(product?.id);

  return (
    <aside
      className={cn(
        'rounded-[24px] border border-[#E1DBFF] bg-white p-5 shadow-[0_2px_12px_rgba(89,76,232,0.05)] flex flex-col',
        className,
      )}
    >
      <div className="flex items-start justify-between mb-1">
        <p className="text-sm font-semibold text-foreground">Connect your stack</p>
        <span className="h-7 w-7 grid place-items-center rounded-full bg-[#F0EBFF] text-[#594CE8]">
          <Link className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="text-[11px] text-muted-foreground mb-4">
        Integrate your tools to unlock the full potential of your agents.
      </p>
      <div className="grid grid-cols-2 gap-2 flex-1">
        {STARTER_APP_KEYS.map((key) => {
          const def = INTEGRATION_REGISTRY[key];
          if (!def) return null;
          const isConnected = connectedTypes.has(def.key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => navigate(`/integrations/${key}`)}
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-[10px] border transition-all text-left',
                isConnected
                  ? 'border-[#52c49d]/40 bg-[#52c49d]/5'
                  : 'border-[#E1DBFF] bg-white hover:border-[#594CE8] hover:bg-[#F8F8FF]',
              )}
            >
              <img
                src={getIntegrationIcon(def.name)}
                alt=""
                className="h-5 w-5 shrink-0 object-contain"
                draggable={false}
              />
              <span className="text-xs font-medium text-foreground truncate">{def.name}</span>
              {isConnected && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#52c49d] shrink-0" aria-label="Connected" />
              )}
            </button>
          );
        })}
      </div>
      <Button
        onClick={() => navigate('/integrations')}
        className="mt-4 w-full rounded-full bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] text-white hover:opacity-95 gap-2"
      >
        <Link className="h-4 w-4" />
        Connect apps
      </Button>
    </aside>
  );
}
