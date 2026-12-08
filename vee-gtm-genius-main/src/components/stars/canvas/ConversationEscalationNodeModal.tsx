import { useState, useEffect } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { LifeBuoy } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AncestorDataSidebar } from './AncestorDataSidebar';
import {
  ConversationModalShell, MetaLabel, ModalCard, SidebarNote,
} from './conversationModalKit';

const ACCENT = '#B45309'; // amber-700 — transfer of responsibility

interface Props {
  node: Node | null;
  nodes?: Node[];
  edges?: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

const TRIGGERS = ['High risk', 'Low confidence', 'Vulnerable resident', 'Complaint risk', 'No-access exhausted', 'Human requested', 'Safeguarding concern'];
const DESTINATIONS = ['Damp & mould specialist queue', 'Duty manager', 'Safeguarding', 'Complaints', 'Repairs call centre'];
const NOTIFY = ['Teams', 'Email', 'Case queue', 'Callback'];
const HANDOVER = ['Transcript', 'Case summary', 'Risk flags', 'Evidence', 'Recommended next step'];
const SLAS = ['2 hours', 'Same day', 'Next working day'];

interface EscCfg {
  triggers: string[];
  destination: string;
  notifyChannels: string[];
  residentMessage: string;
  handoverIncludes: string[];
  slaTarget: string;
  fallback: string;
}

function toCfg(raw: Record<string, unknown>): EscCfg {
  return {
    triggers: (raw.triggers as string[]) ?? ['Vulnerable resident', 'Safeguarding concern'],
    destination: (raw.destination as string) ?? DESTINATIONS[0],
    notifyChannels: (raw.notifyChannels as string[]) ?? ['Teams', 'Case queue'],
    residentMessage: (raw.residentMessage as string) ??
      'We’re passing your case to our damp and mould specialist team, who will be in touch. Your reference stays the same.',
    handoverIncludes: (raw.handoverIncludes as string[]) ?? HANDOVER,
    slaTarget: (raw.slaTarget as string) ?? '2 hours',
    fallback: (raw.fallback as string) ?? 'Duty manager',
  };
}

export function ConversationEscalationNodeModal({ node, nodes = [], edges = [], open, onClose, onSave }: Props) {
  const [cfg, setCfg] = useState<EscCfg>(() => toCfg(node?.data as Record<string, unknown> ?? {}));
  useEffect(() => { if (node) setCfg(toCfg(node.data as Record<string, unknown>)); }, [node?.id]);
  const patch = <K extends keyof EscCfg>(k: K, v: EscCfg[K]) => setCfg((p) => ({ ...p, [k]: v }));

  const toggle = (key: 'triggers' | 'notifyChannels' | 'handoverIncludes', v: string) =>
    patch(key, cfg[key].includes(v) ? cfg[key].filter((x) => x !== v) : [...cfg[key], v]);

  function handleSave() {
    if (!node) return;
    onSave(node.id, { ...node.data, ...cfg, label: `Escalate → ${cfg.destination}` });
  }

  const Chips = ({ options, selected, onToggle }: { options: string[]; selected: string[]; onToggle: (v: string) => void }) => (
    <div className="flex flex-wrap gap-2 mt-2">
      {options.map((o) => {
        const on = selected.includes(o);
        return (
          <button
            key={o}
            type="button"
            onClick={() => onToggle(o)}
            className="text-xs font-medium rounded-full px-3 py-1 border transition-colors"
            style={on
              ? { color: '#fff', backgroundColor: ACCENT, borderColor: ACCENT }
              : { color: ACCENT, backgroundColor: `${ACCENT}12`, borderColor: `${ACCENT}40` }}
          >
            {o}
          </button>
        );
      })}
    </div>
  );

  return (
    <ConversationModalShell
      open={open}
      onClose={onClose}
      onSave={handleSave}
      accent={ACCENT}
      icon={<LifeBuoy className="w-5 h-5" />}
      title="Conversation Escalation"
      badge="Handover"
      subtitle="Transfer responsibility for a live case to a human or specialist team"
      sidebar={
        <>
          <AncestorDataSidebar node={node} nodes={nodes} edges={edges} />
          <SidebarNote accent={ACCENT} title="Not human approval">
            Human-in-the-loop <em>approves an action</em>. Conversation Escalation <em>transfers
            responsibility</em> for a live interaction or case — a different product concept.
          </SidebarNote>
          <SidebarNote accent="#0E7490" title="Tracked in Analyze">
            Escalation outcome, SLA performance and the reason are recorded and surfaced in the Analyze area.
          </SidebarNote>
        </>
      }
    >
      <div>
        <MetaLabel>Escalation triggers</MetaLabel>
        <Chips options={TRIGGERS} selected={cfg.triggers} onToggle={(v) => toggle('triggers', v)} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <MetaLabel>Destination</MetaLabel>
          <select
            value={cfg.destination}
            onChange={(e) => patch('destination', e.target.value)}
            className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {DESTINATIONS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <MetaLabel>SLA target</MetaLabel>
          <select
            value={cfg.slaTarget}
            onChange={(e) => patch('slaTarget', e.target.value)}
            className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {SLAS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div>
        <MetaLabel>Notify channels</MetaLabel>
        <Chips options={NOTIFY} selected={cfg.notifyChannels} onToggle={(v) => toggle('notifyChannels', v)} />
      </div>

      <ModalCard>
        <MetaLabel>Resident message template</MetaLabel>
        <textarea
          value={cfg.residentMessage}
          onChange={(e) => patch('residentMessage', e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          rows={2}
          className="w-full rounded-ds-8 border border-border/60 bg-[#F8F8FF]/60 px-3 py-2 text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#B45309]/30 focus:border-[#B45309]"
        />
        <p className="text-[10px] text-muted-foreground">Wording is governed by the service-area guidance profile.</p>
      </ModalCard>

      <div>
        <MetaLabel>Internal handover summary includes</MetaLabel>
        <div className="grid grid-cols-2 gap-2 mt-2">
          {HANDOVER.map((h) => {
            const on = cfg.handoverIncludes.includes(h);
            return (
              <label key={h} className={cn('flex items-center gap-2 rounded-ds-8 border px-3 py-2 cursor-pointer transition-colors', on ? 'border-[#B45309] bg-[#B45309]/5' : 'border-border/60 bg-white')}>
                <input type="checkbox" checked={on} onChange={() => toggle('handoverIncludes', h)} className="h-3.5 w-3.5 accent-[#B45309]" />
                <span className="text-xs font-medium text-foreground">{h}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div>
        <MetaLabel>Fallback</MetaLabel>
        <select
          value={cfg.fallback}
          onChange={(e) => patch('fallback', e.target.value)}
          className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {DESTINATIONS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </div>
    </ConversationModalShell>
  );
}
