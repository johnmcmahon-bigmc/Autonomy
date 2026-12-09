import { useState, useEffect } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { Mail } from '@/components/icons/ds';
import { getNodeLogo } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';
import {
  ConversationModalShell, MetaLabel, ModalCard,
} from './conversationModalKit';
import { AncestorDataSidebar } from './AncestorDataSidebar';

const ACCENT = '#065F46'; // GOV.UK Notify green

type Destination = 'sms' | 'email' | 'letter';
const ALL_DESTINATIONS: Destination[] = ['sms', 'email', 'letter'];

interface NotifyCfg {
  label: string;
  message: string;
  veeDestinations: Destination[];
  govukNotifySmsTemplateId: string;
  govukNotifySmsRecipient: string;
  govukNotifyEmailTemplateId: string;
  govukNotifyEmailRecipient: string;
  govukNotifyLetterTemplateId: string;
  govukNotifyLetterAddress: string;
}

function toCfg(raw: Record<string, unknown>): NotifyCfg {
  const rawDestinations = (raw.veeDestinations as string[] | undefined) ?? [];
  return {
    label: (raw.label as string) ?? 'Send via GOV.UK Notify',
    message: (raw.message as string) ?? '',
    veeDestinations: rawDestinations.filter((d): d is Destination => ALL_DESTINATIONS.includes(d as Destination)),
    govukNotifySmsTemplateId: (raw.govukNotifySmsTemplateId as string) ?? '',
    govukNotifySmsRecipient: (raw.govukNotifySmsRecipient as string) ?? '{{trigger.citizen_identifier}}',
    govukNotifyEmailTemplateId: (raw.govukNotifyEmailTemplateId as string) ?? '',
    govukNotifyEmailRecipient: (raw.govukNotifyEmailRecipient as string) ?? '{{trigger.citizen_identifier}}',
    govukNotifyLetterTemplateId: (raw.govukNotifyLetterTemplateId as string) ?? '',
    govukNotifyLetterAddress: (raw.govukNotifyLetterAddress as string) ?? '',
  };
}

interface Props {
  node: Node | null;
  nodes?: Node[];
  edges?: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

/**
 * Real config UI for deliveryNode when channel === "govuk_notify"
 * (Autonomy platform Phase 9b). Deliberately a standalone modal rather than
 * a 7th Surface woven into DeliveryNodeModal.tsx: that component's data
 * model assumes one destination per node (`channel: Surface`), but GOV.UK
 * Notify's real design — matching star-executor's actual handler — sends
 * to *multiple* destinations from one node via `veeDestinations`. Forcing
 * that into DeliveryNodeModal's architecture would need deep changes to a
 * 1,500-line file shared by six other, unrelated GTM channels; a dedicated
 * modal is both safer and a better fit for the actual data shape.
 *
 * Every field here maps directly to what star-executor's
 * `channel === "govuk_notify"` branch reads.
 */
export function GovUkNotifyDeliveryModal({ node, nodes = [], edges = [], open, onClose, onSave }: Props) {
  const [cfg, setCfg] = useState<NotifyCfg>(() => toCfg(node?.data as Record<string, unknown> ?? {}));
  useEffect(() => { if (node) setCfg(toCfg(node.data as Record<string, unknown>)); }, [node?.id]);
  const patch = <K extends keyof NotifyCfg>(k: K, v: NotifyCfg[K]) => setCfg((p) => ({ ...p, [k]: v }));

  const toggleDestination = (d: Destination) => {
    patch('veeDestinations', cfg.veeDestinations.includes(d)
      ? cfg.veeDestinations.filter((x) => x !== d)
      : [...cfg.veeDestinations, d]);
  };

  function handleSave() {
    if (!node) return;
    onSave(node.id, { ...node.data, ...cfg, channel: 'govuk_notify' });
  }

  const Chip = ({ d, label }: { d: Destination; label: string }) => {
    const on = cfg.veeDestinations.includes(d);
    return (
      <button
        type="button"
        onClick={() => toggleDestination(d)}
        className="text-xs font-medium rounded-full px-3 py-1 border transition-colors uppercase tracking-wide"
        style={on
          ? { color: '#fff', backgroundColor: ACCENT, borderColor: ACCENT }
          : { color: ACCENT, backgroundColor: `${ACCENT}12`, borderColor: `${ACCENT}40` }}
      >
        {label}
      </button>
    );
  };

  return (
    <ConversationModalShell
      open={open}
      onClose={onClose}
      onSave={handleSave}
      accent={ACCENT}
      icon={
        getNodeLogo('GOV.UK Notify')
          ? <img src={getNodeLogo('GOV.UK Notify')!} alt="GOV.UK Notify" className="w-5 h-5 object-contain" />
          : <Mail className="w-5 h-5" />
      }
      title="GOV.UK Notify"
      badge="Delivery"
      subtitle="Send a real SMS, email or letter to the citizen"
      sidebar={
        <AncestorDataSidebar
          node={node}
          nodes={nodes}
          edges={edges}
          onInsertToken={(token) => patch('message', `${cfg.message}${cfg.message && !cfg.message.endsWith(' ') ? ' ' : ''}${token}`)}
        />
      }
    >
      <div>
        <MetaLabel>Label</MetaLabel>
        <input
          value={cfg.label}
          onChange={(e) => patch('label', e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <ModalCard>
        <MetaLabel>Message</MetaLabel>
        <textarea
          value={cfg.message}
          onChange={(e) => patch('message', e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          rows={3}
          placeholder="Your damp & mould report has been logged. A caseworker will contact you within 24 hours."
          className="w-full rounded-ds-8 border border-border/60 bg-[#F8F8FF]/60 px-3 py-2 text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#065F46]/30 focus:border-[#065F46]"
        />
        <p className="text-[10px] text-muted-foreground">
          Passed to Notify as the <code>message</code> personalisation field. Supports {'{{'}token{'}}'} syntax.
        </p>
      </ModalCard>

      <div>
        <MetaLabel>Send via</MetaLabel>
        <div className="flex gap-2 mt-2">
          <Chip d="sms" label="SMS" />
          <Chip d="email" label="Email" />
          <Chip d="letter" label="Letter" />
        </div>
      </div>

      {cfg.veeDestinations.includes('sms') && (
        <div className={cn('grid grid-cols-2 gap-4')}>
          <div>
            <MetaLabel>SMS template ID</MetaLabel>
            <input
              value={cfg.govukNotifySmsTemplateId}
              onChange={(e) => patch('govukNotifySmsTemplateId', e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div>
            <MetaLabel>SMS recipient</MetaLabel>
            <input
              value={cfg.govukNotifySmsRecipient}
              onChange={(e) => patch('govukNotifySmsRecipient', e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>
      )}

      {cfg.veeDestinations.includes('email') && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <MetaLabel>Email template ID</MetaLabel>
            <input
              value={cfg.govukNotifyEmailTemplateId}
              onChange={(e) => patch('govukNotifyEmailTemplateId', e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div>
            <MetaLabel>Email recipient</MetaLabel>
            <input
              value={cfg.govukNotifyEmailRecipient}
              onChange={(e) => patch('govukNotifyEmailRecipient', e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>
      )}

      {cfg.veeDestinations.includes('letter') && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <MetaLabel>Letter template ID</MetaLabel>
            <input
              value={cfg.govukNotifyLetterTemplateId}
              onChange={(e) => patch('govukNotifyLetterTemplateId', e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              className="mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div>
            <MetaLabel>Postal address</MetaLabel>
            <textarea
              value={cfg.govukNotifyLetterAddress}
              onChange={(e) => patch('govukNotifyLetterAddress', e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              rows={3}
              placeholder={'{{trigger.address_line_1}}\n{{trigger.address_line_2}}\n{{trigger.postcode}}'}
              className="mt-1.5 w-full rounded-ds-8 border border-input bg-background px-3 py-2 text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <p className="text-[10px] text-muted-foreground mt-1">One address line per line — the first becomes address_line_1, etc.</p>
          </div>
        </div>
      )}

      {cfg.veeDestinations.length === 0 && (
        <p className="text-xs text-muted-foreground/70 italic">Tick at least one destination above to configure it.</p>
      )}
    </ConversationModalShell>
  );
}
