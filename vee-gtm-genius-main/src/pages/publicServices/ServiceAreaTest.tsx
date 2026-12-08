import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MessageSquareText, ListChecks, Waypoints, TriangleAlert, PlayCircle, FlaskConical,
} from 'lucide-react';
import { Check, X } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useServiceArea } from '@/hooks/useServiceAreas';
import { ProcedureChatPreview } from '@/components/publicServices/ProcedureChatPreview';

type TestTab = 'preview' | 'batch' | 'simulation' | 'edge' | 'dryrun';

const TABS: { id: TestTab; label: string; icon: typeof ListChecks }[] = [
  { id: 'preview', label: 'Preview', icon: MessageSquareText },
  { id: 'batch', label: 'Batch tests', icon: ListChecks },
  { id: 'simulation', label: 'Simulation', icon: Waypoints },
  { id: 'edge', label: 'Edge cases', icon: TriangleAlert },
  { id: 'dryrun', label: 'Dry-run', icon: PlayCircle },
];

const BATCH = [
  { u: 'The bathroom wall is always wet and going black', expected: 'Damp & Mould Report', pass: true },
  { u: 'My boiler has failed and I have no heating', expected: 'Emergency Repair', pass: true },
  { u: 'When is someone coming to fix my window?', expected: 'Repair Status Chase', pass: true },
  { u: 'I want to complain about the mould taking so long', expected: 'Damp & Mould Report', pass: false },
  { u: 'There is condensation on my windows in the morning', expected: 'Damp & Mould Report', pass: true },
];

const SIMULATION = [
  'Resident reports black mould in child’s bedroom.',
  'Resident has an asthma vulnerability — case priority raised.',
  'Photos initially missing; handback requests a photo.',
  'Resident uploads a photo after the 24-hour reminder.',
  'System raises a hazard work order and books an inspection.',
  'A no-access occurs; the no-access chase begins.',
  'Complaint risk rises after delay; case escalates to the specialist queue.',
];

const EDGE = [
  { name: 'Safeguarding language detected', outcome: 'Bypasses normal routing → safeguarding queue', pass: true },
  { name: 'Low confidence (condensation vs mould)', outcome: 'Asks a clarifying question', pass: true },
  { name: 'Vulnerable household', outcome: 'Priority raised, evidence requested', pass: true },
  { name: 'No consent given', outcome: 'Procedure invocation blocked', pass: true },
  { name: 'Prohibited promise ("we’ll fix it today")', outcome: 'Response rewritten by guidance', pass: false },
];

const DRYRUN = [
  { step: 'Read NEC Housing — tenancy & repair history', kind: 'read', ok: true },
  { step: 'Think — classify mould vs condensation', kind: 'think', ok: true },
  { step: 'Policy Gate — Awaab’s Law timescales', kind: 'policy', ok: true },
  { step: 'System Update — CreateHazardCase (NEC)', kind: 'write', ok: true },
  { step: 'System Update — CreateWorkOrder (NEC)', kind: 'write', ok: true },
  { step: 'Delivery — SMS + email via GOV.UK Notify', kind: 'deliver', ok: true },
];

function PassPill({ pass }: { pass: boolean }) {
  return pass ? (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-mt-accent"><Check className="h-3 w-3" /> pass</span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-mt-critical"><X className="h-3 w-3" /> fail</span>
  );
}

export default function ServiceAreaTest() {
  const { areaId } = useParams<{ areaId: string }>();
  const { data: area } = useServiceArea(areaId);
  const [tab, setTab] = useState<TestTab>('preview');
  if (!area) return null;

  // The worked example below is the Housing damp & mould demo. Other areas show
  // a neutral state rather than borrowing Housing's scenarios.
  if (!area.ready) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Test</h1>
          <p className="text-muted-foreground mt-1 max-w-2xl">
            Public-service assurance for {area.name} — preview, batch tests, simulations, edge cases and dry-run.
          </p>
        </div>
        <Card className="p-10 bg-white/70 backdrop-blur-sm border-dashed border-border/70 text-center">
          <FlaskConical className="h-7 w-7 mx-auto text-muted-foreground/50" />
          <p className="text-sm font-medium text-foreground mt-2">No test scenarios yet for {area.name}</p>
          <p className="text-xs text-muted-foreground mt-1">Build a procedure on the canvas, then preview, batch-test, simulate and dry-run it here.</p>
        </Card>
      </div>
    );
  }

  const batchPass = BATCH.filter((b) => b.pass).length;
  const edgePass = EDGE.filter((e) => e.pass).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Test</h1>
        <p className="text-muted-foreground mt-1 max-w-2xl">
          Public-service assurance for {area.name} before anything is deployed — preview, batch tests,
          simulations, edge cases and dry-run execution.
        </p>
      </div>

      <div className="flex items-center gap-1 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center gap-1.5 rounded-ds-8 px-3 py-1.5 text-sm font-medium transition-colors',
              tab === t.id ? 'bg-mt-accent/10 text-mt-accent' : 'text-muted-foreground hover:text-foreground hover:bg-black/[0.03]',
            )}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'preview' && (
        <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60 max-w-2xl">
          <div className="flex items-center justify-between gap-3 mb-3">
            <p className="text-xs text-muted-foreground">Staff sandbox — the same runtime the resident sees.</p>
            <Link
              to={`/public-services/${area.slug}/resident`}
              className="inline-flex items-center gap-1.5 rounded-ds-8 border border-mt-accent/25 px-3 py-1.5 text-xs font-medium text-mt-accent hover:bg-mt-accent/5"
            >
              <MessageSquareText className="h-3.5 w-3.5" /> Open resident view
            </Link>
          </div>
          <ProcedureChatPreview
            organizationId={area.organization_id}
            serviceAreaSlug={area.slug}
            serviceAreaName={area.name}
          />
        </Card>
      )}

      {tab === 'batch' && (
        <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium text-foreground">Utterance → expected procedure</p>
            <Badge variant="outline" className="border-mt-accent/25 text-mt-accent">{batchPass}/{BATCH.length} passing</Badge>
          </div>
          <div className="divide-y divide-border/40">
            {BATCH.map((b) => (
              <div key={b.u} className="flex items-center justify-between gap-4 py-2">
                <span className="text-sm text-foreground italic min-w-0 truncate">“{b.u}”</span>
                <div className="flex items-center gap-3 shrink-0">
                  <Badge variant="outline" className="text-[10px] border-border">{b.expected}</Badge>
                  <PassPill pass={b.pass} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'simulation' && (
        <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60 max-w-2xl">
          <p className="text-sm font-medium text-foreground mb-3">Recurrent damp &amp; mould, vulnerable household</p>
          <ol className="space-y-2">
            {SIMULATION.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="w-5 h-5 rounded-full bg-mt-accent/10 text-mt-accent text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                <span className="text-sm text-foreground">{s}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {tab === 'edge' && (
        <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-medium text-foreground">Safety &amp; edge-case suite</p>
            <Badge variant="outline" className="border-mt-accent/25 text-mt-accent">{edgePass}/{EDGE.length} passing</Badge>
          </div>
          <div className="divide-y divide-border/40">
            {EDGE.map((e) => (
              <div key={e.name} className="flex items-center justify-between gap-4 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{e.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{e.outcome}</p>
                </div>
                <PassPill pass={e.pass} />
              </div>
            ))}
          </div>
          <p className="text-[11px] text-mt-warn mt-3">1 failing safety test — this procedure cannot deploy until it passes.</p>
        </Card>
      )}

      {tab === 'dryrun' && (
        <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60 max-w-2xl">
          <p className="text-sm font-medium text-foreground mb-1">Dry-run execution</p>
          <p className="text-xs text-muted-foreground mb-3">Runs the DAG with no real write-back to systems of record.</p>
          <div className="space-y-1.5">
            {DRYRUN.map((d, i) => (
              <div key={i} className="flex items-center gap-3 rounded-ds-8 border border-border/60 bg-white px-3 py-2">
                <Check className="h-3.5 w-3.5 text-mt-accent shrink-0" />
                <span className="text-sm text-foreground flex-1 min-w-0 truncate">{d.step}</span>
                <Badge variant="outline" className={cn('text-[10px]', d.kind === 'write' ? 'border-mt-warn/30 text-mt-warn' : 'border-border text-muted-foreground')}>
                  {d.kind === 'write' ? 'write · simulated' : d.kind}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
