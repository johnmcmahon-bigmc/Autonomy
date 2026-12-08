import { useParams, Navigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, ScrollText } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { MT } from '@/lib/mtColors';
import CaseTypeDesigner from './CaseTypeDesigner';

function SettingsHeader({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      <p className="text-muted-foreground mt-1 max-w-2xl">{description}</p>
    </div>
  );
}

export function ServiceAreaConnectorsRedirect() {
  const { connectorId } = useParams<{ connectorId: string }>();
  return <Navigate to={connectorId ? `/public-services/connectors/${connectorId}` : '/public-services/connectors'} replace />;
}

const DATA_CLASSES = [
  { label: 'Public', retention: 'No limit', redaction: 'None', color: MT.inkMuted },
  { label: 'Operational', retention: 'Life of the case', redaction: 'None', color: MT.info },
  { label: 'Personal', retention: '6 years after closure', redaction: 'Identifiers in shared logs', color: MT.warn },
  { label: 'Special category', retention: 'Minimise; review & purge', redaction: 'Redacted from all external delivery', color: MT.critical },
];

export function ServiceAreaData() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  if (!area) return null;
  return (
    <div className="space-y-6">
      <SettingsHeader title="Data Governance" description="Classification, retention and redaction rules inherited from the ontology." />
      <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="h-4 w-4" style={{ color: area.accent }} />
          <h2 className="text-sm font-semibold text-foreground">Classification, retention & redaction</h2>
        </div>
        <div className="space-y-2">
          {DATA_CLASSES.map((d) => (
            <div key={d.label} className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-ds-8 border border-border/60 bg-white px-3 py-2.5">
              <span className="text-sm font-medium" style={{ color: d.color }}>{d.label}</span>
              <span className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Retention:</span> {d.retention}</span>
              <span className="text-xs text-muted-foreground"><span className="font-medium text-foreground">Redaction:</span> {d.redaction}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">Classification is inherited from the ontology object each field maps to.</p>
      </Card>
    </div>
  );
}

const AUDIT: { who: string; action: string; when: string }[] = [
  { who: 'Head of Repairs', action: 'Published Damp & Mould Report v1.4 to web chat (50% rollout)', when: '2 hours ago' },
  { who: 'Assurance Lead', action: 'Bound policy “Awaab’s Law” to Housing', when: 'yesterday' },
  { who: 'Digital Services', action: 'Re-indexed knowledge source “Damp & Mould Repairs Policy 2025”', when: '2 days ago' },
  { who: 'Service admin', action: 'Connected GOV.UK Notify', when: '3 days ago' },
  { who: 'Quality Officer', action: 'Approved Operator proposal “ask for a photo earlier”', when: '4 days ago' },
];

export function ServiceAreaAudit() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  if (!area) return null;
  return (
    <div className="space-y-6">
      <SettingsHeader title="Audit log" description={`Every significant configuration change made in ${area.name}.`} />
      <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
        <div className="flex items-center gap-2 mb-3">
          <ScrollText className="h-4 w-4 text-mt-accent" />
          <h2 className="text-sm font-semibold text-foreground">Configuration changes — {area.name}</h2>
        </div>
        <div className="divide-y divide-border/40">
          {AUDIT.map((a, i) => (
            <div key={i} className="flex items-start justify-between gap-4 py-2.5">
              <div className="min-w-0"><p className="text-sm text-foreground">{a.action}</p><p className="text-[11px] text-muted-foreground">{a.who}</p></div>
              <span className="text-[11px] text-muted-foreground shrink-0">{a.when}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">Every significant config change is recorded and reconstructable.</p>
      </Card>
    </div>
  );
}

/** Service-scoped settings currently hosts the configurable case-type designer. */
export default function ServiceAreaSettings() {
  const { areaId } = useParams<{ areaId: string }>();
  const [searchParams] = useSearchParams();
  if (!areaId) return null;
  if (searchParams.get('tab') === 'case-types') return <CaseTypeDesigner />;
  return <Navigate to={`/public-services/${areaId}`} replace />;
}
