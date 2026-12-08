import { useState, useEffect } from 'react';
import type { Node } from '@xyflow/react';
import { ClipboardList, ArrowUp, ArrowDown } from 'lucide-react';
import { Plus, Trash2 } from '@/components/icons/ds';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  ConversationModalShell, MetaLabel, ModalCard, SidebarNote, TokenRow,
} from './conversationModalKit';
import {
  PROCEDURE_REGISTRY, ONTOLOGY_FIELDS, SENSITIVITY_META, getProcedure,
} from '@/data/publicServicesRegistry';

const ACCENT = '#0E7490';

interface Props {
  node: Node | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

interface CaptureField {
  canonical: string;
  label: string;
  required: boolean;
  skipIfKnown: boolean;
}

interface CaptureCfg {
  label: string;
  procedureId: string;
  storeTranscript: boolean;
  explainDataUse: boolean;
  fields: CaptureField[];
}

function fieldsFromProcedure(procId: string): CaptureField[] {
  const proc = getProcedure(procId);
  if (!proc) return [];
  return proc.inputs.map((i) => ({ canonical: i.canonical, label: i.label, required: i.required, skipIfKnown: true }));
}

function toCfg(raw: Record<string, unknown>): CaptureCfg {
  const procedureId = (raw.procedureId as string) ?? 'proc-damp-mould';
  return {
    label: (raw.label as string) ?? 'Collect damp and mould report details',
    procedureId,
    storeTranscript: (raw.storeTranscript as boolean) ?? true,
    explainDataUse: (raw.explainDataUse as boolean) ?? true,
    fields: (raw.fields as CaptureField[]) ?? fieldsFromProcedure(procedureId),
  };
}

export function CaptureClarifyNodeModal({ node, open, onClose, onSave }: Props) {
  const [cfg, setCfg] = useState<CaptureCfg>(() => toCfg(node?.data as Record<string, unknown> ?? {}));
  useEffect(() => { if (node) setCfg(toCfg(node.data as Record<string, unknown>)); }, [node?.id]);
  const patch = <K extends keyof CaptureCfg>(k: K, v: CaptureCfg[K]) => setCfg((p) => ({ ...p, [k]: v }));

  const proc = getProcedure(cfg.procedureId);

  const onProcedureChange = (id: string) => {
    setCfg((p) => ({ ...p, procedureId: id, fields: fieldsFromProcedure(id) }));
  };

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...cfg.fields];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    patch('fields', next);
  };
  const removeField = (idx: number) => patch('fields', cfg.fields.filter((_, i) => i !== idx));
  const toggleSkip = (idx: number) =>
    patch('fields', cfg.fields.map((f, i) => (i === idx ? { ...f, skipIfKnown: !f.skipIfKnown } : f)));
  const addOntologyField = (canonical: string) => {
    if (cfg.fields.some((f) => f.canonical === canonical)) return;
    const o = ONTOLOGY_FIELDS.find((f) => f.canonical === canonical);
    if (!o) return;
    patch('fields', [...cfg.fields, { canonical: o.canonical, label: o.label, required: false, skipIfKnown: true }]);
  };

  function handleSave() {
    if (!node) return;
    onSave(node.id, { ...node.data, ...cfg, procedureName: proc?.name, procedureVersion: proc?.version });
  }

  const unusedOntology = ONTOLOGY_FIELDS.filter((o) => !cfg.fields.some((f) => f.canonical === o.canonical));

  return (
    <ConversationModalShell
      open={open}
      onClose={onClose}
      onSave={handleSave}
      accent={ACCENT}
      icon={<ClipboardList className="w-5 h-5" />}
      title="Capture / Clarify"
      badge="Conversation"
      subtitle="Collect required information, consent and evidence"
      sidebar={
        <>
          <div>
            <MetaLabel>Map to procedure inputs</MetaLabel>
            <div className="mt-2">
              {cfg.fields.map((f) => (
                <TokenRow
                  key={f.canonical}
                  label={f.label}
                  hint={`→ ${f.canonical}`}
                  color={f.required ? ACCENT : '#918EB1'}
                />
              ))}
            </div>
          </div>
          <SidebarNote accent={ACCENT} title="Question order">
            Auto-generated from the procedure input contract, the Housing ontology, policy requirements,
            known data from connected systems and the tenant tone profile.
          </SidebarNote>
        </>
      }
    >
      <ModalCard>
        <MetaLabel>Task label</MetaLabel>
        <Input value={cfg.label} onChange={(e) => patch('label', e.target.value)} className="h-9 text-sm" />
      </ModalCard>

      <div>
        <MetaLabel>Procedure</MetaLabel>
        <select
          value={cfg.procedureId}
          onChange={(e) => onProcedureChange(e.target.value)}
          className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {PROCEDURE_REGISTRY.map((p) => <option key={p.id} value={p.id}>{p.name} {p.version}</option>)}
        </select>
        <p className="text-[11px] text-muted-foreground mt-1">Required fields are generated from the selected procedure's input contract.</p>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <MetaLabel>Fields to collect</MetaLabel>
          <span className="text-[10px] text-muted-foreground">{cfg.fields.length} fields · drag order with arrows</span>
        </div>
        <div className="flex flex-col gap-1.5">
          {cfg.fields.map((f, idx) => {
            const o = ONTOLOGY_FIELDS.find((x) => x.canonical === f.canonical);
            const sens = o ? SENSITIVITY_META[o.sensitivity] : null;
            return (
              <div key={f.canonical} className="flex items-center gap-2 rounded-ds-8 border border-border/60 bg-white px-2.5 py-2">
                <span className="text-[11px] font-bold text-muted-foreground w-4 text-center tabular-nums">{idx + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">
                    {f.label}
                    {f.required && <span className="text-[#B91C1C] ml-1">*</span>}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">{f.canonical}</p>
                </div>
                {sens && (
                  <span className="text-[9px] font-medium rounded px-1.5 py-0.5 shrink-0" style={{ color: sens.color, backgroundColor: `${sens.color}14` }}>
                    {sens.label}
                  </span>
                )}
                <button type="button" onClick={() => toggleSkip(idx)} title="Skip if already known" className={cn('text-[9px] font-medium rounded px-1.5 py-0.5 shrink-0 border', f.skipIfKnown ? 'text-[#0E7490] bg-[#0E7490]/10 border-[#0E7490]/30' : 'text-muted-foreground border-border/60')}>
                  skip if known
                </button>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button type="button" onClick={() => move(idx, -1)} className="p-1 text-muted-foreground hover:text-foreground"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => move(idx, 1)} className="p-1 text-muted-foreground hover:text-foreground"><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => removeField(idx)} className="p-1 text-muted-foreground hover:text-[#B91C1C]"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {unusedOntology.length > 0 && (
        <div>
          <MetaLabel>Add from ontology</MetaLabel>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {unusedOntology.map((o) => (
              <button
                key={o.canonical}
                type="button"
                onClick={() => addOntologyField(o.canonical)}
                className="flex items-center gap-1 text-xs font-medium rounded-full px-2.5 py-1 border border-border/60 text-muted-foreground hover:text-foreground hover:border-[#0E7490]/40 transition-colors"
              >
                <Plus className="w-3 h-3" /> {o.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <ModalCard>
        <MetaLabel>Consent &amp; disclosure</MetaLabel>
        <label className="flex items-center gap-2 cursor-pointer mt-1">
          <input type="checkbox" checked={cfg.explainDataUse} onChange={(e) => patch('explainDataUse', e.target.checked)} className="h-3.5 w-3.5 accent-[#0E7490]" />
          <span className="text-xs text-muted-foreground">Explain how the resident's data will be used</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={cfg.storeTranscript} onChange={(e) => patch('storeTranscript', e.target.checked)} className="h-3.5 w-3.5 accent-[#0E7490]" />
          <span className="text-xs text-muted-foreground">Store the conversation transcript against the case</span>
        </label>
      </ModalCard>
    </ConversationModalShell>
  );
}
