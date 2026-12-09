import { useState } from 'react';
import { Cable, CheckCircle2, ClipboardCheck, Database, KeyRound, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import {
  AUTH_META,
  CONNECTOR_CATEGORY_META,
  SENSITIVITY_COLOR,
  type Connector,
} from '@/data/connectorRegistry';
import {
  CAPABILITY_BADGE_LABEL,
  getConnectorCatalogue,
} from '@/data/connectorCatalogue';
import {
  ConnectorLogo,
  GovUkCredentialsPanel,
  REAL_CREDENTIAL_CONNECTORS,
  RealConnectorStatusBadge,
  STATUS_META,
} from './ConnectorShared';
import type { PublicSectorIntegrationType } from '@/hooks/usePublicSectorIntegrations';
import { MriHousingCredentialsPanel } from './MriHousingCredentialsPanel';
import { useMriHousingConnection } from '@/hooks/useMriHousingConnection';

type Section = 'overview' | 'setup' | 'data' | 'governance';

const SECTIONS: Array<{ key: Section; mobile: string; desktop: string }> = [
  { key: 'overview', mobile: 'Overview', desktop: 'Overview' },
  { key: 'setup', mobile: 'Setup', desktop: 'Connection setup' },
  { key: 'data', mobile: 'Data', desktop: 'Data and ontology' },
  { key: 'governance', mobile: 'Governance', desktop: 'Governance and audit' },
];

export function ResponsiveConnectorDetail({ connector }: { connector: Connector }) {
  const [section, setSection] = useState<Section>('overview');
  const entry = getConnectorCatalogue(connector.id);
  const status = STATUS_META[connector.status];
  const realCredentials = REAL_CREDENTIAL_CONNECTORS.has(connector.id);
  const isMriHousing = connector.id === 'mri_housing';
  const { connection: mriConnection } = useMriHousingConnection();
  const categoryLabel = CONNECTOR_CATEGORY_META[connector.categories[0]];

  return (
    <div className="space-y-4 sm:space-y-5">
      <Card className="border-border/60 bg-white/80 p-4 backdrop-blur-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <ConnectorLogo iconKey={connector.iconKey} name={connector.name} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold text-foreground sm:text-2xl">{connector.name}</h1>
                {entry?.qualifier && <span className="rounded-full bg-mt-accent/10 px-2 py-0.5 text-xs font-medium text-mt-accent">{entry.qualifier}</span>}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{connector.vendor}</p>
              {entry?.description && <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{entry.description}</p>}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {categoryLabel && <span className="rounded-full border border-border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">{categoryLabel}</span>}
                {(entry?.badges ?? []).map((badge) => <span key={badge} className="rounded-full border border-mt-accent/25 bg-mt-accent/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-mt-accent">{CAPABILITY_BADGE_LABEL[badge]}</span>)}
                {connector.essential && <span className="rounded-full border border-mt-accent/25 bg-mt-accent/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-mt-accent">Essential</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
            {isMriHousing
              ? <Badge variant="outline" className={mriConnection ? 'border-mt-accent/30 text-mt-accent' : ''}>{mriConnection ? 'Connected' : 'Not connected'}</Badge>
              : realCredentials
                ? <RealConnectorStatusBadge integrationType={connector.id as PublicSectorIntegrationType} />
                : <Badge variant="outline" style={{ color: status.color, borderColor: `${status.color}40` }}>{connector.comingSoon ? 'Coming soon' : status.label}</Badge>}
            <span className="text-[11px] text-muted-foreground">{isMriHousing ? 'Bearer key + service account' : AUTH_META[connector.auth]}</span>
          </div>
        </div>
      </Card>

      <nav className="sticky top-16 z-20 -mx-1 overflow-x-auto border-y border-mt-border bg-white/95 px-1 py-2 backdrop-blur-xl lg:static lg:mx-0 lg:rounded-ds-12 lg:border" aria-label="Connector detail sections">
        <div className="flex min-w-max gap-1 lg:grid lg:min-w-0 lg:grid-cols-4">
          {SECTIONS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setSection(item.key)}
              className={cn(
                'min-h-11 shrink-0 rounded-lg px-4 text-sm font-medium transition-colors lg:px-3',
                section === item.key ? 'bg-mt-50 text-mt-accent-strong' : 'text-mt-ink-muted hover:bg-mt-surface-sunken hover:text-mt-ink',
              )}
            >
              <span className="lg:hidden">{item.mobile}</span><span className="hidden lg:inline">{item.desktop}</span>
            </button>
          ))}
        </div>
      </nav>

      {section === 'overview' && <OverviewSection connector={connector} />}
      {section === 'setup' && <SetupSection connector={connector} />}
      {section === 'data' && <DataSection connector={connector} />}
      {section === 'governance' && <GovernanceSection connector={connector} />}
    </div>
  );
}

function OverviewSection({ connector }: { connector: Connector }) {
  const entry = getConnectorCatalogue(connector.id);
  const provides = entry?.provides;
  const agentSteps = Array.isArray(entry?.agentPattern) ? entry.agentPattern : undefined;
  const agentProse = typeof entry?.agentPattern === 'string' ? entry.agentPattern : undefined;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] lg:gap-5">
      <Card className="border-border/60 bg-white/80 p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2"><Cable className="h-4 w-4 text-mt-accent" /><h2 className="text-sm font-semibold text-foreground">What this integration provides</h2></div>
        {provides?.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {provides.map((block) => <div key={block.title} className="rounded-ds-12 border border-border/60 p-3.5"><p className="text-sm font-semibold text-foreground">{block.title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{block.body}</p></div>)}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2"><ObjectList title="Reads" values={connector.readObjects} /><ObjectList title="Writes" values={connector.writeObjects} /></div>
        )}
      </Card>

      <Card className="border-border/60 bg-white/80 p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-mt-accent" /><h2 className="text-sm font-semibold text-foreground">How agents use it</h2></div>
        {agentSteps ? (
          <ol className="space-y-3">{agentSteps.map((step, index) => <li key={`${step}-${index}`} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mt-accent text-[11px] font-bold text-white">{index + 1}</span><span className="text-sm leading-6 text-muted-foreground">{step}</span></li>)}</ol>
        ) : (
          <p className="text-sm leading-6 text-muted-foreground">{agentProse ?? 'Procedures can use this connector for approved reads and writes defined by its capabilities.'}</p>
        )}
      </Card>
    </div>
  );
}

function SetupSection({ connector }: { connector: Connector }) {
  const realCredentials = REAL_CREDENTIAL_CONNECTORS.has(connector.id);
  const isMriHousing = connector.id === 'mri_housing';
  const { connection: mriConnection } = useMriHousingConnection();
  const status = STATUS_META[connector.status];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] lg:gap-5">
      {isMriHousing ? (
        <MriHousingCredentialsPanel />
      ) : realCredentials ? (
        <GovUkCredentialsPanel connector={connector} />
      ) : (
        <Card className="border-border/60 bg-white/80 p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2"><KeyRound className="h-4 w-4 text-mt-accent" /><h2 className="text-sm font-semibold text-foreground">Connection setup</h2></div>
          {connector.comingSoon ? <p className="text-sm leading-6 text-muted-foreground">This connector is not yet available to configure.</p> : <div className="space-y-3"><SetupStep number="1" title="Choose environment" value="Production" /><SetupStep number="2" title="Provide credentials" value={AUTH_META[connector.auth]} /><SetupStep number="3" title="Confirm scopes" value={scopeText(connector)} /><SetupStep number="4" title="Validate connection" value="Test access before enabling procedure actions" /></div>}
        </Card>
      )}

      <Card className="border-border/60 bg-white/80 p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2"><ClipboardCheck className="h-4 w-4 text-mt-accent" /><h2 className="text-sm font-semibold text-foreground">Connection status</h2></div>
        <Definition label="Status" value={isMriHousing ? (mriConnection ? 'Connected' : 'Not connected') : (connector.comingSoon ? 'Coming soon' : status.label)} />
        <Definition label="Authentication" value={isMriHousing ? 'Bearer key + service account' : AUTH_META[connector.auth]} />
        <Definition label="Rate limit" value={connector.rateLimit} />
        <Definition label="Dry-run" value={connector.dryRunSupported ? 'Supported' : 'Not supported'} />
        <Definition label="Data sensitivity" value={connector.dataSensitivity.replace('_', ' ')} valueStyle={{ color: SENSITIVITY_COLOR[connector.dataSensitivity] }} />
      </Card>
    </div>
  );
}

function DataSection({ connector }: { connector: Connector }) {
  return (
    <div className="space-y-4">
      <Card className="border-border/60 bg-white/80 p-4 sm:p-5"><div className="mb-4 flex items-center gap-2"><Database className="h-4 w-4 text-mt-accent" /><h2 className="text-sm font-semibold text-foreground">Objects available to procedures</h2></div><div className="grid gap-5 sm:grid-cols-2"><ObjectList title="Read objects" values={connector.readObjects} /><ObjectList title="Write objects" values={connector.writeObjects} /></div></Card>
      <Card className="border-border/60 bg-white/80 p-4 sm:p-5"><h2 className="mb-3 text-sm font-semibold text-foreground">Ontology mappings</h2><div className="space-y-2">{connector.mappings.length === 0 ? <p className="text-sm text-muted-foreground">No ontology mappings are recorded.</p> : connector.mappings.map((mapping) => <div key={`${mapping.system}-${mapping.canonical}`} className="grid gap-1 rounded-lg border border-border/60 p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center"><span className="break-all font-mono text-xs text-muted-foreground">{mapping.system}</span><span className="hidden text-muted-foreground sm:inline">→</span><span className="text-sm font-medium text-foreground">{mapping.canonical}</span></div>)}</div></Card>
    </div>
  );
}

function GovernanceSection({ connector }: { connector: Connector }) {
  const entry = getConnectorCatalogue(connector.id);
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
      <Card className="border-border/60 bg-white/80 p-4 sm:p-5"><div className="mb-3 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-mt-accent" /><h2 className="text-sm font-semibold text-foreground">Governance</h2></div><p className="text-sm leading-6 text-foreground">{entry?.constraint ?? 'Procedure controls, service permissions and the published connector capabilities govern every action.'}</p></Card>
      <Card className="border-border/60 bg-white/80 p-4 sm:p-5"><h2 className="text-sm font-semibold text-foreground">Audit and recovery</h2><div className="mt-4 space-y-4"><div><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Audit behaviour</p><p className="mt-1 text-sm leading-6 text-foreground">{connector.auditBehaviour}</p></div><div><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Error handling</p><p className="mt-1 text-sm leading-6 text-foreground">{connector.errorHandling}</p></div></div></Card>
    </div>
  );
}

function ObjectList({ title, values }: { title: string; values: string[] }) {
  return <div><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</p><div className="flex flex-wrap gap-1.5">{values.length === 0 ? <span className="text-sm text-muted-foreground">None</span> : values.map((value) => <span key={value} className="rounded-full border border-mt-accent/20 bg-mt-accent/[0.05] px-2.5 py-1 text-xs text-mt-accent-strong">{value}</span>)}</div></div>;
}

function SetupStep({ number, title, value }: { number: string; title: string; value: string }) {
  return <div className="flex gap-3 rounded-ds-12 border border-border/60 p-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mt-50 text-xs font-bold text-mt-accent-strong">{number}</span><div className="min-w-0"><p className="text-sm font-semibold text-foreground">{title}</p><p className="mt-0.5 break-words text-xs leading-5 text-muted-foreground">{value}</p></div></div>;
}

function Definition({ label, value, valueStyle }: { label: string; value: string; valueStyle?: React.CSSProperties }) {
  return <div className="flex flex-col gap-1 border-b border-border/40 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3"><span className="text-xs text-muted-foreground">{label}</span><span className="break-words text-sm font-medium capitalize text-foreground sm:text-right" style={valueStyle}>{value}</span></div>;
}

function scopeText(connector: Connector): string {
  const scopes = [
    ...connector.readObjects.slice(0, 3).map((object) => `${object}.read`),
    ...connector.writeObjects.slice(0, 2).map((object) => `${object}.write`),
  ];
  return scopes.join(', ') || 'No scopes recorded';
}
