import { useState, useMemo } from 'react';
import { Quote, Cable, ShieldCheck, LifeBuoy, ListChecks } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { proceduresForServiceArea, type ProcedureDefinition } from '@/data/publicServicesRegistry';
import { MT } from '@/lib/mtColors';

const STATUS_META: Record<ProcedureDefinition['status'], { label: string; color: string }> = {
  draft: { label: 'Draft', color: MT.inkSubtle },
  in_test: { label: 'In test', color: MT.warn },
  published: { label: 'Published', color: MT.accent },
};

/**
 * Procedure Registry (PRD 4). A searchable, versioned view of the procedures
 * the Intent Router can invoke — and a place to edit procedure metadata
 * (when to use / not) without opening the DAG canvas.
 */
export function ProcedureRegistryPanel({ domain, accent }: { domain: string; accent: string }) {
  const procedures = useMemo(() => proceduresForServiceArea(domain), [domain]);
  const [selectedId, setSelectedId] = useState(procedures[0]?.id ?? '');
  // Local, per-procedure metadata edits (mock — not persisted in Phase 0).
  const [edits, setEdits] = useState<Record<string, { whenToUse: string; whenNotToUse: string }>>({});

  const proc = procedures.find((p) => p.id === selectedId);

  if (procedures.length === 0) {
    return (
      <Card className="p-8 bg-white/70 backdrop-blur-sm border-dashed border-border/70 text-center">
        <ListChecks className="h-7 w-7 mx-auto text-muted-foreground/50" />
        <p className="text-sm font-medium text-foreground mt-2">No procedures registered yet</p>
        <p className="text-xs text-muted-foreground mt-1">Housing has the built-out procedure registry in this demo.</p>
      </Card>
    );
  }

  const current = proc
    ? { whenToUse: edits[proc.id]?.whenToUse ?? proc.whenToUse, whenNotToUse: edits[proc.id]?.whenNotToUse ?? proc.whenNotToUse }
    : { whenToUse: '', whenNotToUse: '' };

  const patchEdit = (id: string, key: 'whenToUse' | 'whenNotToUse', value: string) =>
    setEdits((prev) => ({
      ...prev,
      [id]: {
        whenToUse: key === 'whenToUse' ? value : prev[id]?.whenToUse ?? proc?.whenToUse ?? '',
        whenNotToUse: key === 'whenNotToUse' ? value : prev[id]?.whenNotToUse ?? proc?.whenNotToUse ?? '',
      },
    }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
      <div className="space-y-1">
        {procedures.map((p) => {
          const status = STATUS_META[p.status];
          return (
            <button
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className={cn(
                'w-full flex items-center justify-between gap-2 rounded-ds-8 px-3 py-2 text-left transition-colors border',
                selectedId === p.id ? 'bg-white shadow-sm border-border/60' : 'border-transparent hover:bg-white/60',
              )}
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{p.name}</p>
                <p className="text-[10px] text-muted-foreground">{p.version} · {p.inputs.length} inputs</p>
              </div>
              <span className="text-[9px] font-medium rounded px-1.5 py-0.5 shrink-0" style={{ color: status.color, backgroundColor: `${status.color}14` }}>
                {status.label}
              </span>
            </button>
          );
        })}
      </div>

      {proc && (
        <Card className="p-5 bg-white/70 backdrop-blur-sm border-border/60">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-foreground">{proc.name} <span className="text-muted-foreground font-normal">{proc.version}</span></h3>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {proc.intentFamilies.map((f) => <Badge key={f} variant="outline" className="text-[10px] border-border capitalize">{f.replace('_', ' ')}</Badge>)}
              </div>
            </div>
            <Badge variant="outline" style={{ color: STATUS_META[proc.status].color, borderColor: `${STATUS_META[proc.status].color}40` }}>
              {STATUS_META[proc.status].label}
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wide text-mt-accent">When to use</label>
              <textarea
                value={current.whenToUse}
                onChange={(e) => patchEdit(proc.id, 'whenToUse', e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-ds-8 border border-border/60 bg-mt-accent-fg/60 px-3 py-2 text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-mt-accent/30"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wide text-mt-critical">When not to use</label>
              <textarea
                value={current.whenNotToUse}
                onChange={(e) => patchEdit(proc.id, 'whenNotToUse', e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-ds-8 border border-border/60 bg-mt-accent-fg/60 px-3 py-2 text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-mt-critical/30"
              />
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-1.5 mb-1.5"><Quote className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Example utterances</span></div>
            <ul className="space-y-1">
              {proc.exampleUtterances.map((u) => <li key={u} className="text-sm text-foreground italic">“{u}”</li>)}
            </ul>
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-1.5 mb-1.5"><ListChecks className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Input contract</span></div>
            <div className="flex flex-wrap gap-1.5">
              {proc.inputs.map((i) => (
                <span key={i.canonical} className="text-xs rounded-full px-2 py-0.5 border" style={i.required ? { color: accent, backgroundColor: `${accent}12`, borderColor: `${accent}33` } : { color: MT.inkMuted, borderColor: MT.border }}>
                  {i.label}{i.required && ' *'}
                </span>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
            <div>
              <div className="flex items-center gap-1.5 mb-1.5"><ShieldCheck className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Policies</span></div>
              {proc.policyBindings.length ? proc.policyBindings.map((p) => <p key={p} className="text-xs text-foreground">{p}</p>) : <p className="text-xs text-muted-foreground/70 italic">None</p>}
            </div>
            <div>
              <div className="flex items-center gap-1.5 mb-1.5"><Cable className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Connectors</span></div>
              {proc.connectorRequirements.map((c) => <p key={c} className="text-xs text-foreground">{c}</p>)}
            </div>
            <div>
              <div className="flex items-center gap-1.5 mb-1.5"><LifeBuoy className="h-3.5 w-3.5 text-muted-foreground" /><span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Escalation</span></div>
              {proc.escalationRoutes.map((e) => <p key={e} className="text-xs text-foreground">{e}</p>)}
            </div>
          </div>

          {edits[proc.id] && (
            <p className="text-[11px] text-mt-warn mt-4">Unsaved metadata edits (demo — not persisted).</p>
          )}
        </Card>
      )}
    </div>
  );
}
