import { useState, useEffect } from 'react';
import type { Node } from '@xyflow/react';
import { Compass } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Check } from '@/components/icons/ds';
import { cn } from '@/lib/utils';
import {
  ConversationModalShell, MetaLabel, ModalCard, SidebarNote, TokenRow,
} from './conversationModalKit';
import {
  PROCEDURE_REGISTRY, INTENT_FAMILY_META, type IntentFamily,
} from '@/data/publicServicesRegistry';

const ACCENT = '#0E7490';

const SERVICE_AREAS = ['Housing', 'Revenues & Benefits', 'Planning', 'Waste', 'Adult Social Care'];
const LOW_CONF: { id: string; label: string }[] = [
  { id: 'clarify', label: 'Ask a clarifying question' },
  { id: 'options', label: 'Offer a short list of options' },
  { id: 'escalate', label: 'Escalate to a human' },
];

interface Props {
  node: Node | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

interface RouterCfg {
  label: string;
  serviceArea: string;
  intentFamilies: IntentFamily[];
  candidateProcedures: string[];
  confidenceThreshold: number;
  lowConfidenceBehaviour: string;
  emergencyDetection: boolean;
}

function toCfg(raw: Record<string, unknown>): RouterCfg {
  return {
    label: (raw.label as string) ?? 'Route housing conversations',
    serviceArea: (raw.serviceArea as string) ?? 'Housing',
    intentFamilies: (raw.intentFamilies as IntentFamily[]) ?? ['report', 'emergency', 'question'],
    candidateProcedures: (raw.candidateProcedures as string[]) ?? [],
    confidenceThreshold: (raw.confidenceThreshold as number) ?? 0.82,
    lowConfidenceBehaviour: (raw.lowConfidenceBehaviour as string) ?? 'clarify',
    emergencyDetection: (raw.emergencyDetection as boolean) ?? true,
  };
}

export function IntentRouterNodeModal({ node, open, onClose, onSave }: Props) {
  const [cfg, setCfg] = useState<RouterCfg>(() => toCfg(node?.data as Record<string, unknown> ?? {}));
  useEffect(() => { if (node) setCfg(toCfg(node.data as Record<string, unknown>)); }, [node?.id]);
  const patch = <K extends keyof RouterCfg>(k: K, v: RouterCfg[K]) => setCfg((p) => ({ ...p, [k]: v }));

  const areaProcedures = PROCEDURE_REGISTRY.filter(
    (p) => p.serviceArea === cfg.serviceArea.toLowerCase().replace(/\s*&.*/, '').trim() ||
           (cfg.serviceArea.startsWith('Revenues') && p.serviceArea === 'benefits'),
  );

  const toggleFamily = (f: IntentFamily) =>
    patch('intentFamilies', cfg.intentFamilies.includes(f)
      ? cfg.intentFamilies.filter((x) => x !== f)
      : [...cfg.intentFamilies, f]);

  const toggleProcedure = (id: string) =>
    patch('candidateProcedures', cfg.candidateProcedures.includes(id)
      ? cfg.candidateProcedures.filter((x) => x !== id)
      : [...cfg.candidateProcedures, id]);

  function handleSave() {
    if (!node) return;
    onSave(node.id, { ...node.data, ...cfg });
  }

  return (
    <ConversationModalShell
      open={open}
      onClose={onClose}
      onSave={handleSave}
      accent={ACCENT}
      icon={<Compass className="w-5 h-5" />}
      title="Intent Router"
      badge="Conversation"
      subtitle="Classify service area, intent and candidate procedure"
      sidebar={
        <>
          <div>
            <MetaLabel>Outputs</MetaLabel>
            <div className="mt-2">
              <TokenRow label="service_area" color={ACCENT} />
              <TokenRow label="intent_family" color={ACCENT} />
              <TokenRow label="candidate_procedure_id" color={ACCENT} />
              <TokenRow label="confidence" color={ACCENT} />
              <TokenRow label="risk_flags" color="#B91C1C" />
              <TokenRow label="required_input_contract" color={ACCENT} />
            </div>
          </div>
          <SidebarNote accent={ACCENT} title="Training & context">
            Uses {cfg.serviceArea} guidance, the {cfg.serviceArea} knowledge pack and the ontology glossary
            to retrieve candidate procedures — not a flat intent list.
          </SidebarNote>
        </>
      }
    >
      <ModalCard>
        <MetaLabel>Task label</MetaLabel>
        <Input value={cfg.label} onChange={(e) => patch('label', e.target.value)} className="h-9 text-sm" />
      </ModalCard>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <MetaLabel>Service area</MetaLabel>
          <select
            value={cfg.serviceArea}
            onChange={(e) => patch('serviceArea', e.target.value)}
            className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {SERVICE_AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <MetaLabel>Confidence threshold</MetaLabel>
          <div className="mt-1.5 flex items-center gap-3">
            <input
              type="range" min={0.5} max={0.99} step={0.01}
              value={cfg.confidenceThreshold}
              onChange={(e) => patch('confidenceThreshold', parseFloat(e.target.value))}
              className="flex-1 accent-[#0E7490]"
            />
            <span className="text-sm font-bold tabular-nums text-foreground w-10 text-right">{cfg.confidenceThreshold.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <div>
        <MetaLabel>Intent families</MetaLabel>
        <div className="grid grid-cols-3 gap-2 mt-2">
          {(Object.keys(INTENT_FAMILY_META) as IntentFamily[]).map((f) => {
            const m = INTENT_FAMILY_META[f];
            const on = cfg.intentFamilies.includes(f);
            return (
              <button
                key={f}
                type="button"
                onClick={() => toggleFamily(f)}
                className={cn(
                  'relative rounded-ds-8 border px-3 py-2.5 text-left transition-colors',
                  on ? 'border-[#0E7490] bg-[#0E7490]/8' : 'border-border/60 bg-white hover:bg-muted/20',
                )}
              >
                <p className={cn('text-xs font-semibold', on ? 'text-[#0E7490]' : 'text-foreground')}>{m.label}</p>
                {on && (
                  <span className="absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-[#0E7490] flex items-center justify-center">
                    <Check className="w-2 h-2 text-[#F8F8FF]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <MetaLabel>Candidate procedures</MetaLabel>
        <p className="text-[11px] text-muted-foreground leading-snug mt-1 mb-2">
          The router retrieves the best-matching procedures from the {cfg.serviceArea} procedure registry.
        </p>
        <div className="flex flex-col gap-1.5">
          {areaProcedures.length === 0 && (
            <p className="text-xs text-muted-foreground/70 italic">No procedures registered for this service area yet.</p>
          )}
          {areaProcedures.map((p) => {
            const on = cfg.candidateProcedures.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleProcedure(p.id)}
                className={cn(
                  'flex items-center justify-between rounded-ds-8 border px-3 py-2 text-left transition-colors',
                  on ? 'border-[#0E7490] bg-[#0E7490]/5' : 'border-border/60 bg-white hover:bg-muted/20',
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{p.name} <span className="text-muted-foreground font-normal">{p.version}</span></p>
                  <p className="text-[11px] text-muted-foreground truncate">{p.whenToUse}</p>
                </div>
                <span className={cn('ml-3 w-4 h-4 rounded-full border shrink-0 flex items-center justify-center', on ? 'bg-[#0E7490] border-[#0E7490]' : 'border-border')}>
                  {on && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <MetaLabel>Low-confidence behaviour</MetaLabel>
          <select
            value={cfg.lowConfidenceBehaviour}
            onChange={(e) => patch('lowConfidenceBehaviour', e.target.value)}
            className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {LOW_CONF.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <MetaLabel>Emergency / safeguarding</MetaLabel>
          <label className="mt-1.5 flex items-center gap-2 h-9 rounded-ds-8 border border-border/60 bg-white px-3 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.emergencyDetection}
              onChange={(e) => patch('emergencyDetection', e.target.checked)}
              className="h-3.5 w-3.5 accent-[#B91C1C]"
            />
            <span className="text-xs text-muted-foreground">Detect emergency terms &amp; bypass normal routing</span>
          </label>
        </div>
      </div>
    </ConversationModalShell>
  );
}
