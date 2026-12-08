import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Database, ArrowRight, AlertCircle } from '@/components/icons/ds';
import { Card, CardContent } from '@/components/ui/card';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { useIntegrations } from '@/hooks/useIntegrations';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';

// PRD 0 — one CRM card that auto-discovers the workspace's default CRM
// (organizations.preferences.default_crm). Replaces the two redundant
// HubSpot Closed-Won + Salesforce Closed-Lost cards.

type SupportedCrm = 'hubspot' | 'pipedrive' | 'salesforce';

const CRM_BRANDS: Record<SupportedCrm, { label: string; iconName: string }> = {
  hubspot: { label: 'HubSpot', iconName: 'HubSpot' },
  pipedrive: { label: 'Pipedrive', iconName: 'Pipedrive' },
  salesforce: { label: 'Salesforce', iconName: 'Salesforce' },
};

function isSupportedCrm(value: string | undefined): value is SupportedCrm {
  return value === 'hubspot' || value === 'pipedrive' || value === 'salesforce';
}

export function CRMSourceCard() {
  const { workspacePreferences } = useAppBootstrap();
  const { productId } = useCurrentProduct();
  const { connectedTypes } = useIntegrations(productId ?? undefined);

  const rawDefault = workspacePreferences?.default_crm;
  const defaultCrm = isSupportedCrm(rawDefault) ? rawDefault : null;
  const brand = defaultCrm ? CRM_BRANDS[defaultCrm] : null;
  const isConnected = defaultCrm ? connectedTypes.has(defaultCrm) : false;

  const active = isConnected;

  return (
    <Card
      className={cn(
        'bg-card/60 backdrop-blur-sm border transition-colors',
        active ? 'border-corp-accent/60' : 'border-border/50',
      )}
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] bg-corp-violet-light/40 shrink-0 overflow-hidden">
              {brand ? (
                <img
                  src={getIntegrationIcon(brand.iconName)}
                  alt={brand.label}
                  className="w-4 h-4 object-contain"
                />
              ) : (
                <Database className="w-4 h-4 text-corp-accent" />
              )}
            </span>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-foreground truncate">CRM Analysis</h4>
              <p className="text-xs text-corp-violet-dark3 truncate">
                {brand
                  ? `Analyse won and lost deals from your ${brand.label} pipeline.`
                  : 'Set a default CRM to analyse won and lost deals.'}
              </p>
            </div>
          </div>
          {isConnected && (
            <Badge className="bg-[#53C59D] text-[#F8F8FF] uppercase tracking-widest text-[10px] font-bold shrink-0">
              Connected
            </Badge>
          )}
        </div>

        {!defaultCrm && (
          <div className="space-y-2">
            <div className="flex items-start gap-2 text-xs text-corp-violet-dark3 bg-corp-violet-white2/40 rounded-[8px] p-2">
              <AlertCircle className="w-3.5 h-3.5 text-corp-accent shrink-0 mt-0.5" />
              <span>No default CRM set for this workspace.</span>
            </div>
            <Button asChild variant="outline" size="sm" className="w-full justify-between">
              <Link to="/settings/workspace">
                Set default CRM
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        )}

        {defaultCrm && !isConnected && (
          <Button asChild size="sm" className="w-full">
            <Link to={`/integrations/${defaultCrm}`}>Connect {brand?.label}</Link>
          </Button>
        )}

        {defaultCrm && isConnected && (
          <Button asChild variant="outline" size="sm" className="w-full justify-between">
            <Link to={`/integrations/${defaultCrm}`}>
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// Derived state hook for the parent wizard to know whether CRM contributes
// to evidence weighting. Centralised so the page doesn't duplicate the
// default + integrations lookup.
export function useCRMSourceState(): {
  defaultCrm: SupportedCrm | null;
  isConnected: boolean;
} {
  const { workspacePreferences } = useAppBootstrap();
  const { productId } = useCurrentProduct();
  const { connectedTypes } = useIntegrations(productId ?? undefined);
  const rawDefault = workspacePreferences?.default_crm;
  const defaultCrm = isSupportedCrm(rawDefault) ? rawDefault : null;
  return {
    defaultCrm,
    isConnected: defaultCrm ? connectedTypes.has(defaultCrm) : false,
  };
}
