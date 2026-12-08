import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cable, KeyRound, Loader2, Power } from 'lucide-react';
import { Copy } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { getNodeLogo } from '@/lib/integrationIcons';
import { AUTH_META, SENSITIVITY_COLOR, CONNECTOR_CATEGORY_META, type Connector } from '@/data/connectorRegistry';
import { getConnectorCatalogue, CAPABILITY_BADGE_LABEL, type CatalogueEntry } from '@/data/connectorCatalogue';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { MT } from '@/lib/mtColors';
import {
  usePublicSectorIntegration, useConnectGovUkNotify, useConnectGovUkPay,
  useTestGovUkNotify, useSendGovUkNotifyTestEmail,
  useDisconnectPublicSectorIntegration,
  type PublicSectorIntegrationType, type GovUkNotifyTemplate,
} from '@/hooks/usePublicSectorIntegrations';
import {
  usePublicSectorConnectorConnections,
  CONNECTION_TABLE_CONNECTORS,
} from '@/hooks/usePublicSectorConnectorConnections';

/**
 * Shared connector UI — used by both a single service area's own Connectors
 * tab (ServiceAreaSettings.tsx, domain-filtered) and the org-wide Connectors
 * gallery (PublicServicesConnectors.tsx, category-filtered). Kept in one
 * place so the real GOV.UK Notify/Pay connect/disconnect flow and the
 * illustrative-connector detail rendering never drift between the two.
 */

export const STATUS_META: Record<Connector['status'], { label: string; color: string; dot: string }> = {
  connected:     { label: 'Connected',     color: MT.accent, dot: MT.accent },
  // "Configured" isn't a real organisation state — such connectors are simply available.
  configured:    { label: 'Available',     color: MT.inkSubtle, dot: MT.inkSubtle },
  not_connected: { label: 'Not connected', color: MT.inkSubtle, dot: MT.inkSubtle },
};


// Every other connector in the registry is still an illustrative mock — no
// real vendor sandbox access exists for those yet. GOV.UK Notify and GOV.UK
// Pay are different: they're real, working integrations, previously only
// configurable via a single shared Supabase secret. See
// usePublicSectorIntegrations.ts / govuk-notify-connect / govuk-pay-connect.
export const REAL_CREDENTIAL_CONNECTORS = new Set<string>(['govuk_notify', 'govuk_pay']);

export function ConnectorLogo({ iconKey, name, size = 'md' }: { iconKey: string; name: string; size?: 'md' | 'lg' }) {
  const url = getNodeLogo(iconKey);
  const box = size === 'lg' ? 'w-11 h-11' : 'w-8 h-8';
  const img = size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';
  return (
    <span className={cn(box, 'rounded-ds-8 bg-white border border-black/8 shadow-sm flex items-center justify-center shrink-0')}>
      {url ? <img src={url} alt={name} className={cn(img, 'object-contain')} /> : <Cable className="h-4 w-4 text-muted-foreground" />}
    </span>
  );
}

// A real per-org credential connector (GOV.UK Notify/Pay) shows its actual
// connection status here instead of the illustrative mock `status` field —
// otherwise every org would see a misleading "Connected" badge for a
// connector nobody at their organisation has actually configured.
/** DS §8.5 corner badge — tucks flush into the card's top-right radius.
 *  Host must be `relative overflow-hidden`. */
export function ConnectedCornerBadge({ label = 'CONNECTED', color = MT.accent }: { label?: string; color?: string }) {
  return (
    <span
      className="absolute top-0 right-0 z-10 text-[10px] font-[800] uppercase tracking-[0.14em] px-2.5 py-1 rounded-bl-[12px] text-[#F8F8FF]"
      style={{ backgroundColor: color }}
    >
      {label}
    </span>
  );
}

export function RealConnectorStatusDot({ integrationType }: { integrationType: PublicSectorIntegrationType }) {
  const { integration } = usePublicSectorIntegration(integrationType);
  const meta = integration
    ? STATUS_META[integration.status === 'connected' ? 'connected' : 'not_connected']
    : STATUS_META.not_connected;
  return <span className="w-2 h-2 rounded-full shrink-0 mt-1.5" style={{ backgroundColor: meta.dot }} aria-label={meta.label} />;
}

/** Corner badge for real credential connectors, rendered only when the
 *  organisation's integration is genuinely connected. */
export function RealConnectorCornerBadge({ integrationType }: { integrationType: PublicSectorIntegrationType }) {
  const { integration } = usePublicSectorIntegration(integrationType);
  if (integration?.status !== 'connected') return null;
  return <ConnectedCornerBadge />;
}

export function RealConnectorStatusBadge({ integrationType }: { integrationType: PublicSectorIntegrationType }) {
  const { integration } = usePublicSectorIntegration(integrationType);
  const meta = integration
    ? STATUS_META[integration.status === 'connected' ? 'connected' : 'not_connected']
    : STATUS_META.not_connected;
  return (
    <Badge variant="outline" style={{ color: meta.color, borderColor: `${meta.color}40` }} className="text-[10px]">
      {meta.label}
    </Badge>
  );
}


/** Grid card for a connector gallery — `to` lets callers point at either a
 *  service-area-scoped detail route or the org-wide one. */
/** The soft-filled status pill shown on each card (Connected / Essential / Available). */
function connectorPill(connector: Connector): { label: string; color: string } {
  if (connector.comingSoon) return { label: 'Coming soon', color: MT.inkSubtle };
  if (connector.status === 'connected') return { label: 'Connected', color: MT.accent };
  if (connector.essential) return { label: 'Essential', color: MT.inkSubtle };
  return { label: 'Available', color: MT.inkSubtle };
}

export function ConnectorCard({ connector, to }: { connector: Connector; to: string }) {
  const isReal = REAL_CREDENTIAL_CONNECTORS.has(connector.id);
  const usesConnectionTable = CONNECTION_TABLE_CONNECTORS.has(connector.id);
  const pill = connectorPill(connector);
  const { integration } = usePublicSectorIntegration(connector.id as PublicSectorIntegrationType);
  const { connectedConnectorIds } = usePublicSectorConnectorConnections();
  const realConnected = isReal && integration?.status === 'connected';
  const connectionRowConnected = usesConnectionTable && connectedConnectorIds.has(connector.id);
  const mockConnected = !isReal && !usesConnectionTable && !connector.comingSoon && connector.status === 'connected';
  // Exactly one "connected" affordance per card: the top-right corner badge.
  const showCornerBadge = realConnected || connectionRowConnected || mockConnected;
  return (
    <Link to={to} className="group block h-full">
      <Card className="relative overflow-hidden p-4 h-full flex flex-col bg-white border-0 shadow-card hover:shadow-card-lg transition-shadow rounded-ds-12">
        {showCornerBadge && <ConnectedCornerBadge />}

        {/* No status dot for disconnected cards — unnecessary visual clutter. */}




        <div className="flex items-start gap-3 pr-5">
          <ConnectorLogo iconKey={connector.iconKey} name={connector.name} size="lg" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{connector.name}</p>
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
              {getConnectorCatalogue(connector.id)?.description ?? connector.vendor}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between mt-auto pt-3">
          {showCornerBadge
            ? <span />
            : isReal
              ? <RealConnectorStatusBadge integrationType={connector.id as PublicSectorIntegrationType} />
              : (
                <span
                  className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium"
                  style={{ color: pill.color, backgroundColor: `${pill.color}14` }}
                >
                  {pill.label}
                </span>
              )}

          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground group-hover:text-mt-accent transition-colors">
            Detail
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </span>
        </div>
      </Card>
    </Link>
  );
}

// ── Real per-organisation credentials panel (GOV.UK Notify / GOV.UK Pay) ────
// Mirrors the GTM-side SendGrid/Twilio /integrations connect flow (see
// src/components/integrations/SendGridIntegration.tsx).
export function GovUkCredentialsPanel({ connector }: { connector: Connector }) {
  const integrationType = connector.id as PublicSectorIntegrationType;
  const { integration, isLoading } = usePublicSectorIntegration(integrationType);
  const connectNotify = useConnectGovUkNotify();
  const connectPay = useConnectGovUkPay();
  const testNotify = useTestGovUkNotify();
  const sendTestEmail = useSendGovUkNotifyTestEmail();
  const disconnect = useDisconnectPublicSectorIntegration();
  const { toast } = useToast();

  const [apiKey, setApiKey] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [webhookUrl, setWebhookUrl] = useState<string | null>(null);
  const [diagnostic, setDiagnostic] = useState<string | null>(null);
  const [templates, setTemplates] = useState<GovUkNotifyTemplate[]>([]);
  const [testEmail, setTestEmail] = useState('');
  const [testTemplateId, setTestTemplateId] = useState('');

  const isPay = integrationType === 'govuk_pay';
  const connecting = isPay ? connectPay.isPending : connectNotify.isPending;

  const handleTest = async () => {
    if (!apiKey.trim()) return;
    setDiagnostic(null);
    try {
      const result = await testNotify.mutateAsync(apiKey.trim());
      setTemplates(result.templates ?? []);
      setDiagnostic(`Credential accepted by GOV.UK Notify · service ${result.service_id ?? 'unknown'} · ${result.templates?.length ?? 0} template(s) available. Nothing was stored or sent.`);
    } catch (err) {
      setDiagnostic(err instanceof Error ? err.message : 'Could not validate the credential.');
    }
  };

  const handleConnect = async () => {
    if (!apiKey.trim()) return;
    setDiagnostic(null);
    try {
      if (isPay) {
        const result = await connectPay.mutateAsync({ apiKey: apiKey.trim(), webhookSecret: webhookSecret.trim() || undefined });
        setWebhookUrl(result.webhook_url);
      } else {
        const result = await connectNotify.mutateAsync(apiKey.trim());
        setTemplates(result.templates ?? []);
        if (result.templates?.length) setTestTemplateId(result.templates.find((t) => t.type === 'email')?.id ?? '');
      }
      toast({ title: 'Connected', description: `${connector.name} is now connected for your organisation.` });
      setApiKey('');
      setWebhookSecret('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not connect. Check the credential and try again.';
      setDiagnostic(message);
      toast({ title: 'Connection failed', description: message, variant: 'destructive' });
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmail.trim() || !testTemplateId.trim()) return;
    setDiagnostic(null);
    try {
      const result = await sendTestEmail.mutateAsync({ templateId: testTemplateId.trim(), emailAddress: testEmail.trim() });
      setDiagnostic(`Test email accepted by GOV.UK Notify (notification ${result.id}). Delivery status is visible in your Notify dashboard.`);
      toast({ title: 'Test email sent', description: `Notify accepted the message for ${testEmail.trim()}.` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Notify rejected the test send.';
      setDiagnostic(message);
      toast({ title: 'Test send failed', description: message, variant: 'destructive' });
    }
  };

  const handleDisconnect = async () => {
    if (!integration) return;
    try {
      await disconnect.mutateAsync(integration.id);
      setWebhookUrl(null);
      setTemplates([]);
      setDiagnostic(null);
      toast({ title: 'Disconnected', description: `${connector.name} credential removed.` });
    } catch (err) {
      toast({
        title: 'Disconnect failed',
        description: err instanceof Error ? err.message : 'Failed to remove the credential.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
      <div className="flex items-center gap-2 mb-3">
        <KeyRound className="h-4 w-4 text-mt-accent" />
        <h2 className="text-sm font-semibold text-foreground">Credentials</h2>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking connection…
        </div>
      ) : integration ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: integration.status === 'connected' ? MT.accent : MT.critical }} />
              <span className="text-sm font-medium text-foreground">
                {integration.status === 'connected' ? 'Connected and validated' : 'Connection requires attention'}
              </span>
              {integration.last_validated_at && (
                <span className="text-xs text-muted-foreground">
                  · validated {new Date(integration.last_validated_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDisconnect}
              disabled={disconnect.isPending}
              className="gap-1.5 h-7 px-3 text-xs text-muted-foreground hover:text-mt-critical hover:border-mt-critical/30"
            >
              {disconnect.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Power className="h-3.5 w-3.5" />}
              Disconnect
            </Button>
          </div>
          {integration.account_name && (
            <p className="text-[11px] text-muted-foreground">Connected service key: <span className="font-mono">{integration.account_name}</span></p>
          )}
          <p className="text-[11px] text-muted-foreground">
            This organisation's own {connector.name} API key is stored encrypted and used for every {connector.name} action across Public Services.
          </p>

          {!isPay && (
            <div className="pt-3 border-t border-border/40 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Send test email</p>
              <Input
                value={testTemplateId}
                onChange={(e) => setTestTemplateId(e.target.value)}
                placeholder="Notify template ID"
                className="font-mono text-xs"
              />
              {templates.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {templates.filter((t) => t.type === 'email').map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTestTemplateId(t.id)}
                      className="text-[11px] rounded-full border border-border/60 px-2 py-0.5 hover:border-mt-accent/50"
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              )}
              <Input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Recipient email address"
                className="text-sm"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={handleSendTestEmail}
                disabled={sendTestEmail.isPending || !testEmail.trim() || !testTemplateId.trim()}
                className="gap-1.5"
              >
                {sendTestEmail.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Send test email
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            No {connector.name} credential connected for this organisation yet.
            Enter your own {isPay ? 'GOV.UK Pay' : 'GOV.UK Notify'} API key to connect it for real.
          </p>
          <Input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={isPay ? 'GOV.UK Pay API key' : 'GOV.UK Notify API key (name-service_id-secret)'}
            className="font-mono text-sm"
          />
          {isPay && (
            <Input
              type="password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder="Webhook signing secret (optional — add after creating the webhook below)"
              className="font-mono text-sm"
            />
          )}
          <div className="flex items-center gap-2">
            <Button onClick={handleConnect} disabled={connecting || !apiKey.trim()} size="sm" className="gap-1.5">
              {connecting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {connecting ? 'Validating…' : `Connect ${connector.name}`}
            </Button>
            {!isPay && (
              <Button
                onClick={handleTest}
                disabled={testNotify.isPending || !apiKey.trim()}
                size="sm"
                variant="outline"
                className="gap-1.5"
              >
                {testNotify.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Test connection
              </Button>
            )}
          </div>
        </div>
      )}

      {diagnostic && (
        <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground border-t border-border/40 pt-3">{diagnostic}</p>
      )}

      {webhookUrl && (
        <div className="mt-4 pt-4 border-t border-border/40">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Webhook URL</p>
          <p className="text-xs text-muted-foreground mb-2">
            Paste this into your GOV.UK Pay account's webhook subscription settings so payment status updates reach your organisation.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-[11px] rounded-ds-8 border border-border/60 bg-mt-surface px-2 py-1.5 truncate">{webhookUrl}</code>
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 shrink-0"
              onClick={() => { navigator.clipboard.writeText(webhookUrl); toast({ title: 'Copied', description: 'Webhook URL copied to clipboard.' }); }}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

/** Full detail card body — logo/name/vendor/status, read/write objects,
 *  ontology mappings, allowed actions, rate limit, error handling, audit
 *  behaviour, data sensitivity. Shared by the service-area-scoped detail
 *  page and the org-wide one; callers own the "back" link above it. */
// A small accent glyph cycled across the "what this provides" blocks so the
// grid reads like the design without depending on the brand-coloured ds icons.
const BLOCK_GLYPHS = [
  'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  'M3 21h18M5 21V7l7-4 7 4v14M9 9h1M9 13h1M14 9h1M14 13h1',
  'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10ZM9 12l2 2 4-4',
  'M22 12h-4l-3 9L9 3l-3 9H2',
];
function BlockGlyph({ i }: { i: number }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={BLOCK_GLYPHS[i % BLOCK_GLYPHS.length]} />
    </svg>
  );
}

function CapabilityBadges({ entry, essential }: { entry?: CatalogueEntry; essential: boolean }) {
  const badges = entry?.badges ?? [];
  return (
    <div className="flex flex-wrap gap-1.5">
      {badges.map((b) => (
        <span key={b} className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border border-mt-accent/25 text-mt-accent bg-mt-accent/[0.06]">
          {CAPABILITY_BADGE_LABEL[b]}
        </span>
      ))}
      {essential && (
        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border border-mt-accent/25 text-mt-accent bg-mt-accent/[0.06]">
          Essential
        </span>
      )}
    </div>
  );
}

function fieldRow(label: string, value: React.ReactNode) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="text-foreground text-right truncate">{value}</span>
    </div>
  );
}

export function ConnectorDetailBody({ connector }: { connector: Connector }) {
  const hasRealCredentials = REAL_CREDENTIAL_CONNECTORS.has(connector.id);
  // Real credential connectors (GOV.UK Notify/Pay) never fall back to the
  // illustrative catalogue status — the header, badge and status card all
  // reflect the organisation's actual integration record.
  const { integration: realIntegration, isLoading: realLoading } =
    usePublicSectorIntegration(connector.id as PublicSectorIntegrationType);
  const realStatus = realLoading
    ? { label: 'Checking connection…', color: MT.inkSubtle, dot: MT.inkSubtle }
    : realIntegration
      ? realIntegration.status === 'connected'
        ? { label: 'Connected and validated', color: MT.accent, dot: MT.accent }
        : { label: 'Connection requires attention', color: MT.critical, dot: MT.critical }
      : STATUS_META.not_connected;
  const status = hasRealCredentials ? realStatus : STATUS_META[connector.status];
  const entry = getConnectorCatalogue(connector.id);
  const categoryLabel = CONNECTOR_CATEGORY_META[connector.categories[0]];
  const displayName = connector.name;

  const provides = entry?.provides;
  const agentSteps = Array.isArray(entry?.agentPattern) ? entry?.agentPattern : undefined;
  const agentProse = typeof entry?.agentPattern === 'string' ? entry?.agentPattern : undefined;

  return (
    <div className="space-y-5">
      {/* Header */}
      <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <ConnectorLogo iconKey={connector.iconKey} name={connector.name} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-semibold text-foreground">{displayName}</h1>
                {entry?.qualifier && (
                  <span className="text-xs font-medium rounded-full px-2 py-0.5 bg-mt-accent/10 text-mt-accent">{entry.qualifier}</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{connector.vendor}</p>
              {entry?.description && (
                <p className="text-sm text-muted-foreground mt-2 max-w-2xl">{entry.description}</p>
              )}
              <div className="mt-3 flex items-center gap-2 flex-wrap">
                {categoryLabel && (
                  <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium border border-border text-muted-foreground">{categoryLabel}</span>
                )}
                <CapabilityBadges entry={entry} essential={connector.essential} />
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <Badge variant="outline" style={{ color: status.color, borderColor: `${status.color}40` }}>{status.label}</Badge>
            <span className="text-[11px] text-muted-foreground">{AUTH_META[connector.auth]}</span>
          </div>
        </div>
      </Card>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="ontology">Ontology</TabsTrigger>
          <TabsTrigger value="audit">Audit</TabsTrigger>
        </TabsList>

        {/* ── Overview ─────────────────────────────────────────────────────── */}
        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Left 2/3 */}
            <div className="lg:col-span-2 space-y-5">
              <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
                <h2 className="text-sm font-semibold text-foreground mb-4">What this integration provides</h2>
                {provides ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {provides.map((b, i) => (
                      <div key={b.title} className="rounded-ds-12 border border-border/60 p-3.5">
                        <div className="flex items-center gap-2 mb-1.5 text-mt-accent">
                          <BlockGlyph i={i} />
                          <p className="text-sm font-semibold text-foreground">{b.title}</p>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{b.body}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Reads</p>
                      <div className="flex flex-wrap gap-1.5">{connector.readObjects.map((o) => <span key={o} className="text-xs rounded-full px-2 py-0.5 bg-mt-info/8 text-mt-info border border-mt-info/20">{o}</span>)}</div>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Writes</p>
                      <div className="flex flex-wrap gap-1.5">{connector.writeObjects.map((o) => <span key={o} className="text-xs rounded-full px-2 py-0.5 bg-mt-warn/8 text-mt-warn border border-mt-warn/20">{o}</span>)}</div>
                    </div>
                  </div>
                )}
              </Card>

              {(agentSteps || agentProse) && (
                <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
                  <h2 className="text-sm font-semibold text-foreground mb-3">How autonomous agents use {displayName}</h2>
                  {agentSteps ? (
                    <ol className="space-y-2.5">
                      {agentSteps.map((s, i) => (
                        <li key={i} className="flex gap-3">
                          <span className="shrink-0 inline-flex items-center justify-center rounded-full text-[11px] font-bold text-[#F8F8FF] bg-mt-accent" style={{ width: 20, height: 20 }}>{i + 1}</span>
                          <span className="text-sm text-muted-foreground">{s}</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-muted-foreground leading-relaxed">{agentProse}</p>
                  )}
                  {entry?.constraint && (
                    <p className="mt-3 text-xs text-muted-foreground border-t border-border/50 pt-3">
                      <span className="font-medium text-foreground">Governance:</span> {entry.constraint}
                    </p>
                  )}
                </Card>
              )}
            </div>

            {/* Right 1/3 */}
            <div className="space-y-5">
              {hasRealCredentials ? (
                <GovUkCredentialsPanel connector={connector} />
              ) : (
                <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
                  <h2 className="text-sm font-semibold text-foreground mb-3">Connection setup</h2>
                  <div className="divide-y divide-border/40">
                    {fieldRow('Auth', AUTH_META[connector.auth])}
                    {fieldRow('Environment', 'Production')}
                    {fieldRow('Scopes', <span className="font-mono text-xs">{[...connector.readObjects.slice(0, 2).map((o) => `${o}.read`), ...connector.writeObjects.slice(0, 1).map((o) => `${o}.write`)].join(', ') || '—'}</span>)}
                    {fieldRow('Webhook / callback', <span className="font-mono text-xs">/webhooks/{connector.id}</span>)}
                  </div>
                </Card>
              )}

              <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
                <h2 className="text-sm font-semibold text-foreground mb-3">Connection status</h2>
                <div className="divide-y divide-border/40">
                  {fieldRow('Status', status.label)}
                  {hasRealCredentials && fieldRow(
                    'Last validated',
                    realIntegration?.last_validated_at
                      ? new Date(realIntegration.last_validated_at).toLocaleString('en-GB')
                      : 'Never',
                  )}
                  {fieldRow('Rate limit', connector.rateLimit)}
                  {fieldRow('Dry-run', connector.dryRunSupported ? 'Supported' : 'Not supported')}
                  {fieldRow('Data sensitivity', (
                    <span className="text-xs font-medium rounded px-1.5 py-0.5 capitalize" style={{ color: SENSITIVITY_COLOR[connector.dataSensitivity], backgroundColor: `${SENSITIVITY_COLOR[connector.dataSensitivity]}14` }}>
                      {connector.dataSensitivity.replace('_', ' ')}
                    </span>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ── Ontology ─────────────────────────────────────────────────────── */}
        <TabsContent value="ontology" className="mt-4">
          <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Read objects</p>
                <div className="flex flex-wrap gap-1.5">{connector.readObjects.map((o) => <span key={o} className="text-xs rounded-full px-2 py-0.5 bg-mt-info/8 text-mt-info border border-mt-info/20">{o}</span>)}</div>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Write objects</p>
                <div className="flex flex-wrap gap-1.5">{connector.writeObjects.map((o) => <span key={o} className="text-xs rounded-full px-2 py-0.5 bg-mt-warn/8 text-mt-warn border border-mt-warn/20">{o}</span>)}</div>
              </div>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Ontology mappings</p>
              <div className="space-y-1">
                {connector.mappings.map((m) => (
                  <div key={m.system} className="flex items-center gap-2 text-sm">
                    <span className="font-mono text-xs text-muted-foreground">{m.system}</span>
                    <span className="text-muted-foreground">→</span>
                    <span className="font-medium text-foreground">{m.canonical}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* ── Audit ────────────────────────────────────────────────────────── */}
        <TabsContent value="audit" className="mt-4">
          <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60 space-y-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Audit behaviour</p>
              <p className="text-sm text-foreground">{connector.auditBehaviour}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">Error handling</p>
              <p className="text-sm text-foreground">{connector.errorHandling}</p>
            </div>
            <div className="rounded-ds-8 border border-dashed border-border/60 p-4 text-center">
              <p className="text-xs text-muted-foreground">Agent actions recorded against this connector will appear here — procedure, reason, evidence and outcome.</p>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
