import { Cable, ShieldCheck, Activity } from 'lucide-react';
import { PublicServicesLayout } from './PublicServicesLayout';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { StatusBadge, type StatusTone } from '@/components/autonomy/StatusBadge';
import { SignalMetric, type SignalTone } from '@/components/autonomy/SignalMetric';
import { MetricCard } from '@/components/autonomy/MetricCard';
import { NavigationTile } from '@/components/autonomy/NavigationTile';
import { DataTable, type DataTableColumn } from '@/components/autonomy/DataTable';
import { AttentionBanner } from '@/components/autonomy/AttentionBanner';
import { EvidenceStrip } from '@/components/autonomy/EvidenceChip';
import { TrendSpark } from '@/components/autonomy/TrendSpark';
import type { EvidenceRef } from '@/data/autonomy/executions';

/**
 * Autonomy design kit — the living reference for the shared component
 * library (PRD §6.5 / Design PRD V12). Every primitive that appears more
 * than once in the product is shown here; if a screen doesn't match this
 * page, the screen is wrong, not the kit.
 *
 * Scope: this gallery covers the generic, reusable primitives. A handful of
 * components are intentionally domain-shaped (ProcedureGraph, ReleaseGate,
 * TraceTimeline, PolicyGateMatrix, ServiceTopology, AttentionQueue,
 * DecisionPanel) and take typed domain data rather than generic props —
 * those are best reviewed live where they're used (linked at the bottom)
 * rather than reconstructed here with fabricated data.
 */

const SAMPLE_ROWS = [
  { id: '1', name: 'Damp & Mould Report', version: 'v1.4', status: 'Live' },
  { id: '2', name: 'Emergency Repair', version: 'v1.1', status: 'Live' },
  { id: '3', name: 'Repair Status Chase', version: 'v1.0', status: 'In test' },
];

const SAMPLE_COLUMNS: DataTableColumn<(typeof SAMPLE_ROWS)[number]>[] = [
  { key: 'name', header: 'Procedure', render: (r) => r.name },
  { key: 'version', header: 'Version', render: (r) => r.version },
  { key: 'status', header: 'Status', align: 'right', render: (r) => r.status },
];

const SAMPLE_EVIDENCE: EvidenceRef[] = [
  { id: 'e1', label: 'Damp & Mould Policy 2025', kind: 'policy', summary: '§4 timescales' },
  { id: 'e2', label: 'NEC Housing', kind: 'connector_call', summary: 'CreateWorkOrder' },
  { id: 'e3', label: 'Resident photo', kind: 'source', summary: 'uploaded 09:14' },
];

const STATUS_TONES: StatusTone[] = ['success', 'warning', 'danger', 'info', 'neutral'];
const SIGNAL_TONES: SignalTone[] = ['neutral', 'success', 'warning', 'critical', 'info'];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-sm font-semibold text-mt-ink mb-3">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignKit() {
  return (
    <PublicServicesLayout breadcrumb={<span className="font-medium text-mt-ink">Design kit</span>}>
      <PageHeader
        eyebrow={<span>Autonomy</span>}
        title="Design kit"
        description="The shared component library every Autonomy screen is assembled from — Made Tech green tokens only, no local styling decisions."
      />

      <Section title="StatusBadge — colour + text, never colour alone">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TONES.map((t) => <StatusBadge key={t} tone={t}>{t}</StatusBadge>)}
        </div>
      </Section>

      <Section title="SignalMetric — the Overview / Command Centre row">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {SIGNAL_TONES.map((t) => (
            <SignalMetric key={t} label={t} value={t === 'critical' ? '3' : '94%'} tone={t} icon={Activity} hint="12w trend" />
          ))}
        </div>
      </Section>

      <Section title="MetricCard">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricCard label="Live procedures" value={3} tone="positive" context="+1 this month" />
          <MetricCard label="Open executions" value={128} />
          <MetricCard label="Escalation rate" value="11%" tone="warning" context="+2pt week on week" />
          <MetricCard label="Failed writes" value={2} tone="danger" context="Connector issue" />
        </div>
      </Section>

      <Section title="NavigationTile — internal (chevron) vs. external (arrow)">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <NavigationTile
            icon={Cable}
            title="Connectors"
            state="5 connected · 4 write-enabled"
            to="/design/kit"
            status="success"
            statusLabel="Healthy"
          />
          <NavigationTile
            icon={ShieldCheck}
            title="GOV.UK Notify documentation"
            state="Opens in a new tab"
            to="https://www.notifications.service.gov.uk/"
            external
          />
        </div>
      </Section>

      <Section title="AttentionBanner — surfaces only when issues exist">
        <div className="space-y-3">
          <AttentionBanner
            items={[
              { issue: 'Safety test failing', impact: 'Damp & Mould v1.4 cannot be published', actionLabel: 'Review in Test', to: '/design/kit', severity: 'danger' },
              { issue: 'MRI authentication expires in 6 days', impact: 'Connector may lose write access', actionLabel: 'Renew connection', to: '/design/kit', severity: 'warning' },
            ]}
          />
          <AttentionBanner items={[]} />
        </div>
      </Section>

      <Section title="DataTable">
        <DataTable columns={SAMPLE_COLUMNS} rows={SAMPLE_ROWS} rowHref={() => '/design/kit'} />
      </Section>

      <Section title="EvidenceStrip">
        <EvidenceStrip items={SAMPLE_EVIDENCE} />
      </Section>

      <Section title="TrendSpark">
        <div className="flex flex-wrap items-center gap-6">
          <TrendSpark points={[62, 68, 71, 69, 75, 80, 83]} tone="accent" />
          <TrendSpark points={[12, 15, 11, 18, 22, 19, 24]} tone="warn" />
          <TrendSpark points={[4, 6, 5, 9, 7, 11, 8]} tone="critical" />
        </div>
      </Section>

      <Section title="Domain-shaped components — reviewed live, not mocked here">
        <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-5">
          <p className="text-sm text-mt-ink-muted max-w-2xl">
            These take typed domain data (a <code>Procedure</code>, a set of <code>ReleaseGateStatus</code>,
            an execution trace…) rather than generic props, so they're shown correctly on the real page
            that uses them instead of reconstructed here with fabricated data.
          </p>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li><span className="font-medium text-mt-ink">ProcedureGraph</span> — <span className="text-mt-ink-muted">Procedure Studio</span></li>
            <li><span className="font-medium text-mt-ink">ReleaseGate</span> — <span className="text-mt-ink-muted">Release Manager</span></li>
            <li><span className="font-medium text-mt-ink">TraceTimeline</span> — <span className="text-mt-ink-muted">Execution detail</span></li>
            <li><span className="font-medium text-mt-ink">PolicyGateMatrix</span> — <span className="text-mt-ink-muted">Assurance Lab</span></li>
            <li><span className="font-medium text-mt-ink">ServiceTopology</span> — <span className="text-mt-ink-muted">Command Centre</span></li>
            <li><span className="font-medium text-mt-ink">AttentionQueue</span> — <span className="text-mt-ink-muted">Service Control Room</span></li>
            <li><span className="font-medium text-mt-ink">DecisionPanel</span> — <span className="text-mt-ink-muted">Execution detail</span></li>
          </ul>
        </div>
      </Section>
    </PublicServicesLayout>
  );
}
