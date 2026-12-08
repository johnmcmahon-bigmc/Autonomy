import { useState, useEffect } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { Reply } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { AncestorDataSidebar } from './AncestorDataSidebar';
import {
  ConversationModalShell, MetaLabel, ModalCard, SidebarNote, TokenRow,
} from './conversationModalKit';

const ACCENT = '#0E7490';

interface Props {
  node: Node | null;
  nodes?: Node[];
  edges?: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

const HANDBACK_TYPES = ['Evidence request', 'Availability request', 'Consent request', 'Clarifying question', 'Resolution confirmation'];
const RECIPIENTS = ['Resident', 'Staff member', 'Contractor', 'Caseworker'];
const RESUME_CONDITIONS = ['Response received', 'Photo uploaded', 'Resident declines', 'Timeout reached'];

interface HandbackCfg {
  handbackType: string;
  recipient: string;
  question: string;
  waitHours: number;
  reminderHours: number;
  escalateOnTimeout: boolean;
  resumeConditions: string[];
}

function toCfg(raw: Record<string, unknown>): HandbackCfg {
  return {
    handbackType: (raw.handbackType as string) ?? 'Evidence request',
    recipient: (raw.recipient as string) ?? 'Resident',
    question: (raw.question as string) ?? 'Can you upload a photo of the mould?',
    waitHours: (raw.waitHours as number) ?? 48,
    reminderHours: (raw.reminderHours as number) ?? 24,
    escalateOnTimeout: (raw.escalateOnTimeout as boolean) ?? true,
    resumeConditions: (raw.resumeConditions as string[]) ?? ['Photo uploaded', 'Resident declines', 'Timeout reached'],
  };
}

export function ConversationHandbackNodeModal({ node, nodes = [], edges = [], open, onClose, onSave }: Props) {
  const [cfg, setCfg] = useState<HandbackCfg>(() => toCfg(node?.data as Record<string, unknown> ?? {}));
  useEffect(() => { if (node) setCfg(toCfg(node.data as Record<string, unknown>)); }, [node?.id]);
  const patch = <K extends keyof HandbackCfg>(k: K, v: HandbackCfg[K]) => setCfg((p) => ({ ...p, [k]: v }));

  const toggleResume = (v: string) =>
    patch('resumeConditions', cfg.resumeConditions.includes(v)
      ? cfg.resumeConditions.filter((x) => x !== v)
      : [...cfg.resumeConditions, v]);

  function handleSave() {
    if (!node) return;
    onSave(node.id, { ...node.data, ...cfg, label: `${cfg.handbackType} · ${cfg.recipient}` });
  }

  return (
    <ConversationModalShell
      open={open}
      onClose={onClose}
      onSave={handleSave}
      accent={ACCENT}
      icon={<Reply className="w-5 h-5" />}
      title="Conversation Handback"
      badge="Async → resident"
      subtitle="Pause the governed DAG and ask the resident or staff for information"
      sidebar={
        <>
          <AncestorDataSidebar node={node} nodes={nodes} edges={edges} />
          <div>
            <MetaLabel>Outputs</MetaLabel>
            <div className="mt-2">
              <TokenRow label="handback_id" color={ACCENT} />
              <TokenRow label="response" color={ACCENT} />
              <TokenRow label="resumed_at" color={ACCENT} />
              <TokenRow label="timed_out" color="#B45309" />
            </div>
          </div>
          <SidebarNote accent={ACCENT} title="Pause &amp; resume">
            The DAG pauses at this node and resumes when a resume condition is met. Every handback and
            its outcome is logged to the audit spine.
          </SidebarNote>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div>
          <MetaLabel>Handback type</MetaLabel>
          <select
            value={cfg.handbackType}
            onChange={(e) => patch('handbackType', e.target.value)}
            className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {HANDBACK_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <MetaLabel>Recipient</MetaLabel>
          <select
            value={cfg.recipient}
            onChange={(e) => patch('recipient', e.target.value)}
            className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            {RECIPIENTS.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
      </div>

      <ModalCard>
        <MetaLabel>Question</MetaLabel>
        <textarea
          value={cfg.question}
          onChange={(e) => patch('question', e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          rows={2}
          className="w-full rounded-ds-8 border border-border/60 bg-[#F8F8FF]/60 px-3 py-2 text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#0E7490]/30 focus:border-[#0E7490]"
        />
        <p className="text-[10px] text-muted-foreground">Wording inherits the service-area tone profile.</p>
      </ModalCard>

      <div>
        <MetaLabel>Wait behaviour</MetaLabel>
        <div className="grid grid-cols-2 gap-4 mt-2">
          <div>
            <label className="text-xs text-muted-foreground">Wait up to (hours)</label>
            <Input type="number" min={1} value={cfg.waitHours} onChange={(e) => patch('waitHours', Math.max(1, parseInt(e.target.value) || 1))} className="mt-1 h-9 text-sm" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Reminder after (hours)</label>
            <Input type="number" min={1} value={cfg.reminderHours} onChange={(e) => patch('reminderHours', Math.max(1, parseInt(e.target.value) || 1))} className="mt-1 h-9 text-sm" />
          </div>
        </div>
        <label className="flex items-center gap-2 cursor-pointer mt-3">
          <input type="checkbox" checked={cfg.escalateOnTimeout} onChange={(e) => patch('escalateOnTimeout', e.target.checked)} className="h-3.5 w-3.5 accent-[#B45309]" />
          <span className="text-xs text-muted-foreground">Escalate if no response before the deadline</span>
        </label>
      </div>

      <div>
        <MetaLabel>Resume when</MetaLabel>
        <div className="flex flex-wrap gap-2 mt-2">
          {RESUME_CONDITIONS.map((c) => {
            const on = cfg.resumeConditions.includes(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => toggleResume(c)}
                className={cn('text-xs font-medium rounded-full px-3 py-1 border transition-colors')}
                style={on
                  ? { color: '#F8F8FF', backgroundColor: ACCENT, borderColor: ACCENT }
                  : { color: ACCENT, backgroundColor: `${ACCENT}12`, borderColor: `${ACCENT}40` }}
              >
                {c}
              </button>
            );
          })}
        </div>
      </div>
    </ConversationModalShell>
  );
}
