import { useState, useEffect } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { CreditCard, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AncestorDataSidebar } from './AncestorDataSidebar';
import {
  ConversationModalShell, MetaLabel, ModalCard, SidebarNote,
} from './conversationModalKit';

const ACCENT = '#0F766E'; // teal — Public Sector palette, matches PaymentNode.tsx

// Kept in sync with PaymentNode.tsx's PROVIDER_LABEL. Only GOV.UK Pay has a
// real star-executor handler today — the rest are Payment-category palette
// entries ahead of their own connector, same as many dataSourceNode entries.
const PROVIDER_LABEL: Record<string, string> = {
  govuk_pay: 'GOV.UK Pay',
  adelante: 'Adelante',
  civica_pay: 'Civica Pay',
  pay360: 'Pay360',
};

interface MetaPair { key: string; value: string }

interface PaymentCfg {
  label: string;
  provider: string;
  // Amount — a fixed value, or a {{token}} resolved at runtime (in pounds).
  amountMode: 'fixed' | 'variable';
  amountPounds: string;       // edited as pounds in the UI; stored as amountPence
  amountExpression: string;   // e.g. {{decision.recharge_amount}} — pounds
  description: string;
  referencePrefix: string;
  // Payment type — a standard one-off web payment, or a recurring payment taken
  // against an existing GOV.UK Pay agreement.
  paymentType: 'web' | 'agreement';
  agreementId: string;                 // recurring: agreement to charge
  setUpAgreement: boolean;             // one-off: also set up a recurring agreement
  setUpAgreementId: string;
  // Options
  language: 'en' | 'cy';
  delayedCapture: boolean;
  moto: boolean;
  emailPrefill: string;
  cardholderName: string;
  billingLine1: string;
  billingLine2: string;
  billingCity: string;
  billingPostcode: string;
  billingCountry: string;
  metadata: MetaPair[];
  // Delivery of the pay link (web payments only)
  notifyChannel: 'sms' | 'email';
  notifyTemplateId: string;
  notifyRecipient: string;
}

function toCfg(raw: Record<string, unknown>): PaymentCfg {
  const pence = typeof raw.amountPence === 'number' ? raw.amountPence : 0;
  const meta = Array.isArray(raw.metadata)
    ? (raw.metadata as MetaPair[]).filter((m) => m && typeof m.key === 'string')
    : [];
  return {
    label: (raw.label as string) ?? 'Take payment',
    provider: (raw.provider as string) ?? 'govuk_pay',
    amountMode: (raw.amountMode as string) === 'variable' ? 'variable' : 'fixed',
    amountPounds: pence > 0 ? (pence / 100).toFixed(2) : '',
    amountExpression: (raw.amountExpression as string) ?? '',
    description: (raw.description as string) ?? '',
    referencePrefix: (raw.referencePrefix as string) ?? 'payment',
    paymentType: (raw.paymentType as string) === 'agreement' ? 'agreement' : 'web',
    agreementId: (raw.agreementId as string) ?? '',
    setUpAgreement: raw.setUpAgreement === true,
    setUpAgreementId: (raw.setUpAgreementId as string) ?? '',
    language: (raw.language as string) === 'cy' ? 'cy' : 'en',
    delayedCapture: raw.delayedCapture === true,
    moto: raw.moto === true,
    emailPrefill: (raw.emailPrefill as string) ?? '',
    cardholderName: (raw.cardholderName as string) ?? '',
    billingLine1: (raw.billingLine1 as string) ?? '',
    billingLine2: (raw.billingLine2 as string) ?? '',
    billingCity: (raw.billingCity as string) ?? '',
    billingPostcode: (raw.billingPostcode as string) ?? '',
    billingCountry: (raw.billingCountry as string) ?? '',
    metadata: meta.length ? meta : [],
    notifyChannel: (raw.notifyChannel as string) === 'email' ? 'email' : 'sms',
    notifyTemplateId: (raw.notifyTemplateId as string) ?? '',
    notifyRecipient: (raw.notifyRecipient as string) ?? '{{trigger.citizen_identifier}}',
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

const inputCls =
  'mt-1.5 w-full h-9 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring';

/** Small labelled on/off switch. */
function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex items-start gap-2.5 text-left w-full">
      <span
        className="mt-0.5 shrink-0 inline-flex h-5 w-9 items-center rounded-full transition-colors"
        style={{ backgroundColor: on ? ACCENT : '#CBD5E1' }}
      >
        <span className={cn('h-4 w-4 rounded-full bg-white transition-transform', on ? 'translate-x-4' : 'translate-x-0.5')} />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-medium text-foreground">{label}</span>
        {hint && <span className="block text-[10px] text-muted-foreground leading-snug">{hint}</span>}
      </span>
    </button>
  );
}

/** Segmented two/three-way control. */
function Segmented<T extends string>({ value, options, onChange }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="mt-2 inline-flex rounded-full border p-0.5" style={{ borderColor: `${ACCENT}30` }}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className="text-xs font-medium rounded-full px-3 py-1 transition-colors"
            style={on ? { color: '#fff', backgroundColor: ACCENT } : { color: ACCENT }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Real config UI for paymentNode (Autonomy platform Phase 10, GOV.UK Pay).
 * Every field maps to what star-executor's paymentNode handler reads and the
 * govuk-pay-create-payment edge function forwards to GOV.UK Pay's
 * Create-a-payment API.
 */
export function PaymentNodeModal({ node, nodes = [], edges = [], open, onClose, onSave }: Props) {
  const [cfg, setCfg] = useState<PaymentCfg>(() => toCfg(node?.data as Record<string, unknown> ?? {}));
  useEffect(() => { if (node) setCfg(toCfg(node.data as Record<string, unknown>)); }, [node?.id]);
  const patch = <K extends keyof PaymentCfg>(k: K, v: PaymentCfg[K]) => setCfg((p) => ({ ...p, [k]: v }));

  const providerLabel = PROVIDER_LABEL[cfg.provider] ?? 'GOV.UK Pay';
  const isGovUkPay = cfg.provider === 'govuk_pay';
  const isRecurring = cfg.paymentType === 'agreement';

  const setMeta = (i: number, key: 'key' | 'value', v: string) =>
    setCfg((p) => ({ ...p, metadata: p.metadata.map((m, idx) => idx === i ? { ...m, [key]: v } : m) }));
  const addMeta = () => setCfg((p) => ({ ...p, metadata: [...p.metadata, { key: '', value: '' }] }));
  const removeMeta = (i: number) => setCfg((p) => ({ ...p, metadata: p.metadata.filter((_, idx) => idx !== i) }));

  function handleSave() {
    if (!node) return;
    const parsedPounds = parseFloat(cfg.amountPounds);
    const amountPence = Number.isFinite(parsedPounds) && parsedPounds > 0 ? Math.round(parsedPounds * 100) : 0;
    onSave(node.id, {
      ...node.data,
      label: cfg.label,
      provider: cfg.provider,
      amountMode: cfg.amountMode,
      amountPence,
      amountExpression: cfg.amountExpression,
      description: cfg.description,
      referencePrefix: cfg.referencePrefix,
      paymentType: cfg.paymentType,
      agreementId: cfg.agreementId,
      setUpAgreement: cfg.setUpAgreement,
      setUpAgreementId: cfg.setUpAgreementId,
      language: cfg.language,
      delayedCapture: cfg.delayedCapture,
      moto: cfg.moto,
      emailPrefill: cfg.emailPrefill,
      cardholderName: cfg.cardholderName,
      billingLine1: cfg.billingLine1,
      billingLine2: cfg.billingLine2,
      billingCity: cfg.billingCity,
      billingPostcode: cfg.billingPostcode,
      billingCountry: cfg.billingCountry,
      metadata: cfg.metadata.filter((m) => m.key.trim()),
      notifyChannel: cfg.notifyChannel,
      notifyTemplateId: cfg.notifyTemplateId,
      notifyRecipient: cfg.notifyRecipient,
    });
  }

  return (
    <ConversationModalShell
      open={open}
      onClose={onClose}
      onSave={handleSave}
      accent={ACCENT}
      icon={<CreditCard className="w-5 h-5" />}
      title="Take Payment"
      badge={providerLabel}
      subtitle="Create a real payment and wait for the citizen to pay it"
      sidebar={
        <>
          <AncestorDataSidebar node={node} nodes={nodes} edges={edges} />
          {isGovUkPay ? (
            <SidebarNote accent={ACCENT} title="Genuinely async">
              This node creates a real GOV.UK Pay payment, sends the citizen a link via GOV.UK Notify,
              then <em>pauses the whole procedure</em> until the payment succeeds or fails — the same
              way a human-approval gate does. Nothing downstream runs until then.
            </SidebarNote>
          ) : (
            <SidebarNote accent="#B45309" title={`${providerLabel} isn't wired up yet`}>
              GOV.UK Pay is the only provider with a real payment-creation handler today. This node
              will save, but a procedure using it won't actually take a {providerLabel} payment until
              that connector is built — ask your Made Tech contact if you need it prioritised.
            </SidebarNote>
          )}
          {isRecurring ? (
            <SidebarNote accent={ACCENT} title="Recurring — no citizen link">
              A recurring payment charges the card already held under the agreement, so no pay link is
              sent and no return URL is used. The agreement must already be active.
            </SidebarNote>
          ) : (
            <SidebarNote accent="#B45309" title="Needs a real Notify template">
              The pay link is only sent if a GOV.UK Notify template id is configured below. Without
              one, the payment is still created and trackable, but nothing is sent to the citizen.
            </SidebarNote>
          )}
          <SidebarNote accent={ACCENT} title="Apple Pay & Google Pay">
            Digital wallets appear automatically on the GOV.UK Pay page when you turn them on for your
            service in the GOV.UK Pay admin tool — there's no per-payment setting. Nothing to configure here.
          </SidebarNote>
        </>
      }
    >
      <div>
        <MetaLabel>Label</MetaLabel>
        <input value={cfg.label} onChange={(e) => patch('label', e.target.value)} onKeyDown={(e) => e.stopPropagation()} className={inputCls} />
      </div>

      {/* ── Amount ─────────────────────────────────────────────────────── */}
      <div>
        <MetaLabel>Amount</MetaLabel>
        <Segmented
          value={cfg.amountMode}
          onChange={(v) => patch('amountMode', v)}
          options={[{ value: 'fixed', label: 'Fixed' }, { value: 'variable', label: 'Variable' }]}
        />
        {cfg.amountMode === 'fixed' ? (
          <input
            type="number" min="0" step="0.01"
            value={cfg.amountPounds}
            onChange={(e) => patch('amountPounds', e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="145.00"
            className={inputCls}
          />
        ) : (
          <>
            <input
              value={cfg.amountExpression}
              onChange={(e) => patch('amountExpression', e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="{{decision.recharge_amount}}"
              className={inputCls}
            />
            <p className="text-[10px] text-muted-foreground mt-1">Resolved at runtime, in pounds. Supports {'{{'}token{'}}'} syntax.</p>
          </>
        )}
      </div>

      <div>
        <MetaLabel>Reference prefix</MetaLabel>
        <input value={cfg.referencePrefix} onChange={(e) => patch('referencePrefix', e.target.value)} onKeyDown={(e) => e.stopPropagation()} className={inputCls} />
        <p className="text-[10px] text-muted-foreground mt-1">Combined with the execution/node id for a unique reference.</p>
      </div>

      <ModalCard>
        <MetaLabel>Description</MetaLabel>
        <textarea
          value={cfg.description}
          onChange={(e) => patch('description', e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          rows={2}
          placeholder="Repair recharge — {{trigger.address}}"
          className="w-full rounded-ds-8 border border-input bg-background px-3 py-2 text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <p className="text-[10px] text-muted-foreground">Shown to the citizen on the GOV.UK Pay page. Supports {'{{'}token{'}}'} syntax.</p>
      </ModalCard>

      {/* ── Payment type / recurring ───────────────────────────────────── */}
      <div>
        <MetaLabel>Payment type</MetaLabel>
        <Segmented
          value={cfg.paymentType}
          onChange={(v) => patch('paymentType', v)}
          options={[{ value: 'web', label: 'One-off' }, { value: 'agreement', label: 'Recurring' }]}
        />
        {isRecurring ? (
          <div className="mt-2">
            <input
              value={cfg.agreementId}
              onChange={(e) => patch('agreementId', e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="agreement id (or {{token}})"
              className={inputCls}
            />
            <p className="text-[10px] text-muted-foreground mt-1">Charges the card held under this active agreement (authorisation mode <code>agreement</code>).</p>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <Toggle
              on={cfg.setUpAgreement}
              onChange={(v) => patch('setUpAgreement', v)}
              label="Also set up a recurring agreement"
              hint="Establish consent for future recurring payments during this one-off payment."
            />
            {cfg.setUpAgreement && (
              <input
                value={cfg.setUpAgreementId}
                onChange={(e) => patch('setUpAgreementId', e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="agreement id to set up (or {{token}})"
                className={inputCls}
              />
            )}
          </div>
        )}
      </div>

      {/* ── Delivery (web only) ────────────────────────────────────────── */}
      {!isRecurring && (
        <>
          <div>
            <MetaLabel>Deliver the pay link via</MetaLabel>
            <div className="flex gap-2 mt-2">
              {(['sms', 'email'] as const).map((ch) => {
                const on = cfg.notifyChannel === ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => patch('notifyChannel', ch)}
                    className="text-xs font-medium rounded-full px-3 py-1 border transition-colors uppercase tracking-wide"
                    style={on
                      ? { color: '#fff', backgroundColor: ACCENT, borderColor: ACCENT }
                      : { color: ACCENT, backgroundColor: `${ACCENT}12`, borderColor: `${ACCENT}40` }}
                  >
                    {ch}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <MetaLabel>GOV.UK Notify template ID</MetaLabel>
              <input value={cfg.notifyTemplateId} onChange={(e) => patch('notifyTemplateId', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="a real template id from your Notify service" className={inputCls} />
            </div>
            <div>
              <MetaLabel>Recipient</MetaLabel>
              <input value={cfg.notifyRecipient} onChange={(e) => patch('notifyRecipient', e.target.value)} onKeyDown={(e) => e.stopPropagation()} className={inputCls} />
              <p className="text-[10px] text-muted-foreground mt-1">Phone number or email — supports tokens.</p>
            </div>
          </div>
        </>
      )}

      {/* ── Options ────────────────────────────────────────────────────── */}
      <ModalCard>
        <MetaLabel>Options</MetaLabel>
        <div className="grid grid-cols-2 gap-4 mt-1.5">
          <div>
            <label className="block text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Language</label>
            <select
              value={cfg.language}
              onChange={(e) => patch('language', e.target.value as 'en' | 'cy')}
              className={inputCls}
            >
              <option value="en">English</option>
              <option value="cy">Welsh (Cymraeg)</option>
            </select>
          </div>
          <div className="flex flex-col justify-end gap-2 pb-1">
            <Toggle on={cfg.delayedCapture} onChange={(v) => patch('delayedCapture', v)} label="Delayed capture" hint="Authorise now, capture later." />
            <Toggle on={cfg.moto} onChange={(v) => patch('moto', v)} label="MOTO payment" hint="Mail order / telephone order. Must be enabled on your account." />
          </div>
        </div>

        {!isRecurring && (
          <div className="mt-4 space-y-3">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Prefill the citizen's payment page (optional)</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] text-muted-foreground">Email</label>
                <input value={cfg.emailPrefill} onChange={(e) => patch('emailPrefill', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="{{trigger.email}}" className={inputCls} />
              </div>
              <div>
                <label className="block text-[10px] text-muted-foreground">Cardholder name</label>
                <input value={cfg.cardholderName} onChange={(e) => patch('cardholderName', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="{{resident.full_name}}" className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input value={cfg.billingLine1} onChange={(e) => patch('billingLine1', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="Address line 1" className={inputCls} />
              <input value={cfg.billingLine2} onChange={(e) => patch('billingLine2', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="Address line 2" className={inputCls} />
              <input value={cfg.billingCity} onChange={(e) => patch('billingCity', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="City" className={inputCls} />
              <input value={cfg.billingPostcode} onChange={(e) => patch('billingPostcode', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="Postcode" className={inputCls} />
              <input value={cfg.billingCountry} onChange={(e) => patch('billingCountry', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="Country (ISO-2, e.g. GB)" maxLength={2} className={inputCls} />
            </div>
          </div>
        )}

        {/* Metadata */}
        <div className="mt-4">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Metadata (up to 15)</p>
            <button type="button" onClick={addMeta} className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: ACCENT }}>
              <Plus className="h-3 w-3" /> Add
            </button>
          </div>
          {cfg.metadata.length === 0 && <p className="text-[10px] text-muted-foreground/70 mt-1">Custom key/value pairs stored on the payment (e.g. case_id).</p>}
          <div className="space-y-2 mt-2">
            {cfg.metadata.map((m, i) => (
              <div key={i} className="flex items-center gap-2">
                <input value={m.key} onChange={(e) => setMeta(i, 'key', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="key" maxLength={30} className="w-1/3 h-8 rounded-ds-8 border border-input bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring" />
                <input value={m.value} onChange={(e) => setMeta(i, 'value', e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder="value (supports {{token}})" maxLength={100} className="flex-1 h-8 rounded-ds-8 border border-input bg-background px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring" />
                <button type="button" onClick={() => removeMeta(i)} aria-label="Remove" className="shrink-0 p-1 text-muted-foreground hover:text-foreground">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </ModalCard>
    </ConversationModalShell>
  );
}
