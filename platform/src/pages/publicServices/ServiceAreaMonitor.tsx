import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Sparkles, Bot, Radar } from 'lucide-react';
import { Check, X, ArrowRight, AlertTriangle, Lightbulb } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getServiceArea } from '@/data/serviceAreaRegistry';
import { MT } from '@/lib/mtColors';

const LIFECYCLE = ['Proposed', 'Diffed', 'Reviewed', 'Approved', 'Published', 'Monitored'];

const FINDINGS = [
  '18% increase in cases missing photo evidence over the last 7 days.',
  'Capture / Clarify asks for photos after the vulnerability question — residents drop off before uploading.',
  '7 cases escalated due to low confidence distinguishing condensation from mould.',
];

interface Proposal {
  id: string;
  kind: string;
  title: string;
  before: string;
  after: string;
}

const PROPOSALS: Proposal[] = [
  {
    id: 'p1', kind: 'Procedure', title: 'Reorder Capture / Clarify — ask for a photo earlier',
    before: '1. Property  2. Room  3. Vulnerability  4. Photos', after: '1. Property  2. Room  3. Photos  4. Vulnerability',
  },
  {
    id: 'p2', kind: 'Guidance', title: 'Add a plain-English example for “black mould around window”',
    before: '(no example for window condensation)', after: '“If it’s black mould around a window, we treat it as damp & mould, not just condensation.”',
  },
  {
    id: 'p3', kind: 'Test', title: 'Add a simulation: recurrent condensation, vulnerable household',
    before: '5 simulation scenarios', after: '6 simulation scenarios (adds recurrent condensation + asthma)',
  },
];

const INCIDENTS = [
  { name: 'Low-confidence spike: condensation vs mould', when: 'detected 2 days ago', severity: 'warning' as const },
  { name: 'Evidence completeness down 4 points', when: 'detected today', severity: 'critical' as const },
];

const SEV_COLOR = { warning: MT.warn, critical: MT.critical } as const;

export default function ServiceAreaMonitor() {
  const { areaId } = useParams<{ areaId: string }>();
  const area = getServiceArea(areaId);
  // Local, mock review decisions — Operator proposes; a human decides.
  const [decisions, setDecisions] = useState<Record<string, 'approved' | 'rejected'>>({});
  if (!area) return null;

  // The worked diagnosis below is the Housing damp & mould demo. Other areas
  // show a neutral state rather than borrowing Housing's findings.
  if (!area.ready) {
    return (
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-ds-12 flex items-center justify-center shrink-0" style={{ backgroundColor: `${area.accent}14`, color: area.accent }}>
            <Bot className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Monitor</h1>
            <p className="text-muted-foreground mt-1 max-w-2xl">
              A governed improvement agent for {area.name}. It proposes and diffs changes — but never publishes without human approval.
            </p>
          </div>
        </div>
        <Card className="p-10 bg-white/70 backdrop-blur-sm border-dashed border-border/70 text-center">
          <Radar className="h-7 w-7 mx-auto text-muted-foreground/50" />
          <p className="text-sm font-medium text-foreground mt-2">Nothing to review yet for {area.name}</p>
          <p className="text-xs text-muted-foreground mt-1">Once routines are live, Monitor surfaces findings, proposed changes and incidents here.</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <span className="w-11 h-11 rounded-ds-12 flex items-center justify-center shrink-0" style={{ backgroundColor: `${area.accent}14`, color: area.accent }}>
          <Bot className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Monitor</h1>
          <p className="text-muted-foreground mt-1 max-w-2xl">
            A governed improvement agent for {area.name}. It diagnoses, proposes and diffs changes —
            but never publishes without human approval.
          </p>
        </div>
      </div>

      {/* Safety model */}
      <Card className="p-4 bg-mt-accent/5 border-mt-accent/15">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="font-semibold text-foreground">Every change is governed:</span>
          {LIFECYCLE.map((s, i) => (
            <span key={s} className="inline-flex items-center gap-2 text-muted-foreground">
              <span className="font-medium text-foreground">{s}</span>
              {i < LIFECYCLE.length - 1 && <ArrowRight className="h-3 w-3 text-muted-foreground/50" />}
            </span>
          ))}
        </div>
      </Card>

      {/* Diagnosis */}
      <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
        <div className="flex items-center gap-2 rounded-ds-8 bg-muted/50 px-3 py-2">
          <Sparkles className="h-4 w-4 shrink-0" style={{ color: area.accent }} />
          <span className="text-sm text-foreground">“Why did damp &amp; mould resolution drop last week?”</span>
        </div>
        <div className="mt-4">
          <div className="flex items-center gap-1.5 mb-2">
            <Lightbulb className="h-4 w-4" style={{ color: area.accent }} />
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Findings</span>
          </div>
          <ul className="space-y-1.5">
            {FINDINGS.map((f) => (
              <li key={f} className="flex gap-2 text-sm text-foreground">
                <span className="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5" style={{ backgroundColor: area.accent }} />
                {f}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground mt-2">Each finding links back to source conversations, monitor results and test failures.</p>
        </div>
      </Card>

      {/* Proposed changes */}
      <section>
        <h2 className="text-lg font-semibold text-foreground mb-3">Proposed changes</h2>
        <div className="space-y-3">
          {PROPOSALS.map((p) => {
            const decision = decisions[p.id];
            return (
              <Card key={p.id} className="p-4 bg-white/70 backdrop-blur-sm border-border/60">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] border-border">{p.kind}</Badge>
                      <Badge variant="outline" className="text-[10px] border-mt-ink-muted/30 text-mt-ink-muted">
                        {decision === 'approved' ? 'Approved' : decision === 'rejected' ? 'Rejected' : 'Proposed'}
                      </Badge>
                    </div>
                    <h3 className="text-sm font-semibold text-foreground mt-1.5">{p.title}</h3>
                  </div>
                </div>

                {/* Diff */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3">
                  <div className="rounded-ds-8 border border-mt-critical/20 bg-mt-critical/5 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-mt-critical mb-0.5">Before</p>
                    <p className="text-xs text-foreground">{p.before}</p>
                  </div>
                  <div className="rounded-ds-8 border border-mt-accent/20 bg-mt-accent/5 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-mt-accent mb-0.5">After</p>
                    <p className="text-xs text-foreground">{p.after}</p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 mt-3">
                  <button
                    onClick={() => setDecisions((d) => ({ ...d, [p.id]: 'rejected' }))}
                    className={cn('inline-flex items-center gap-1.5 text-xs font-medium rounded-ds-8 px-2.5 py-1 border transition-colors',
                      decision === 'rejected' ? 'border-mt-critical bg-mt-critical/5 text-mt-critical' : 'border-border text-muted-foreground hover:text-foreground')}
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                  <button
                    onClick={() => setDecisions((d) => ({ ...d, [p.id]: 'approved' }))}
                    className={cn('inline-flex items-center gap-1.5 text-xs font-semibold rounded-ds-8 px-2.5 py-1 text-mt-accent-fg transition-colors',
                      decision === 'approved' ? 'opacity-100' : 'opacity-90 hover:opacity-100')}
                    style={{ backgroundColor: area.accent }}
                  >
                    <Check className="h-3.5 w-3.5" /> Approve for review
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Incident detection */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <Radar className="h-4 w-4" style={{ color: area.accent }} />
          <h2 className="text-lg font-semibold text-foreground">Incident detection</h2>
        </div>
        <div className="space-y-2">
          {INCIDENTS.map((inc) => (
            <Card key={inc.name} className="p-3 bg-white/70 backdrop-blur-sm border-border/60 flex items-center gap-3">
              <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: SEV_COLOR[inc.severity] }} />
              <span className="text-sm text-foreground flex-1 min-w-0 truncate">{inc.name}</span>
              <span className="text-[11px] text-muted-foreground shrink-0">{inc.when}</span>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
