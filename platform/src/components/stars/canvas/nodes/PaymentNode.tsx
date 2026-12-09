import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { CreditCard } from 'lucide-react';
import { getNodeLogo } from '@/lib/integrationIcons';

// Payment providers surfaced in the Payment node category. Only GOV.UK Pay
// has a real star-executor handler today (govuk-pay-create-payment /
// govuk-pay-webhook) — the rest are in the palette ahead of their own
// connectors, same precedent as many dataSourceNode entries that exist
// before a real backend branch is wired for them.
const PROVIDER_LABEL: Record<string, string> = {
  govuk_pay: 'GOV.UK Pay',
  adelante: 'Adelante',
  civica_pay: 'Civica Pay',
  pay360: 'Pay360',
};

/**
 * PaymentNode — Public Sector primitive for taking a real citizen payment.
 * GOV.UK Pay (Autonomy platform Phase 10) is genuinely async: star-executor's
 * paymentNode handler creates a real payment, sends the pay link to the
 * citizen via GOV.UK Notify, then suspends the execution until
 * govuk-pay-webhook reports a terminal status — the same awaiting_async
 * pause/resume shape as GatekeeperNode.
 *
 * Handles:
 *   input   (left, target)
 *   allow   (right-top, source, green — payment succeeded)
 *   deny    (right-bottom, source, red — payment failed/cancelled/errored)
 */
function PaymentNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label?: string;
    provider?: string;
    amountMode?: 'fixed' | 'variable';
    amountPence?: number | string;
    amountExpression?: string;
    paymentType?: 'web' | 'agreement';
    description?: string;
    notifyChannel?: 'sms' | 'email';
    notifyTemplateId?: string;
  };

  const ACCENT = '#0F766E'; // teal — Public Sector palette, matches PolicyGateNode
  const provider = d.provider ?? 'govuk_pay';
  const providerLabel = PROVIDER_LABEL[provider] ?? 'GOV.UK Pay';
  const logoUrl = getNodeLogo(provider);
  const isRecurring = d.paymentType === 'agreement';

  const displayAmount = (() => {
    if (d.amountMode === 'variable') {
      return d.amountExpression?.trim() ? d.amountExpression.trim() : 'Variable amount';
    }
    const raw = d.amountPence;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      return `£${(raw / 100).toFixed(2)}`;
    }
    return typeof raw === 'string' && raw.trim() ? raw : null;
  })();

  return (
    <div
      className={`vee-glass-node p-4 min-w-[200px] max-w-[240px] transition-all
        ${selected ? 'ring-2 ring-[#0F766E] shadow-card shadow-[#0F766E]/20' : ''}`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: ACCENT }} />

      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <span
            className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em]"
            style={{ color: ACCENT }}
          >
            {providerLabel}
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5 truncate" title={d.label}>
            {d.label || 'Take payment'}
          </p>
        </div>
        <div className="vee-node-icon shrink-0" style={{ color: ACCENT }}>
          {logoUrl ? (
            <img src={logoUrl} alt={providerLabel} className="w-5 h-5 object-contain" />
          ) : (
            <CreditCard className="h-4 w-4" />
          )}
        </div>
      </div>

      {displayAmount ? (
        <p className="text-sm font-semibold text-foreground">{displayAmount}</p>
      ) : (
        <p className="text-[10px] text-muted-foreground/60 italic mb-1">No amount configured</p>
      )}

      {d.description && (
        <p className="text-[10px] text-muted-foreground leading-snug italic mt-1 truncate" title={d.description}>
          {d.description}
        </p>
      )}

      <div className="flex items-center gap-1.5 mt-2">
        {isRecurring ? (
          <span className="text-[9px] font-medium truncate" style={{ color: ACCENT }}>
            recurring · charges agreement
          </span>
        ) : d.notifyTemplateId ? (
          <span className="text-[9px] text-muted-foreground truncate">
            pay link via {d.notifyChannel === 'email' ? 'email' : 'SMS'}
          </span>
        ) : (
          <span className="text-[9px] text-muted-foreground/60 italic">no delivery template configured</span>
        )}
      </div>

      {/* Allow — green, upper (payment succeeded) */}
      <Handle
        id="allow"
        type="source"
        position={Position.Right}
        style={{ top: '35%', backgroundColor: '#52c49d' }}
        title="Paid"
      />
      {/* Deny — red, lower (failed / cancelled / error) */}
      <Handle
        id="deny"
        type="source"
        position={Position.Right}
        style={{ top: '75%', backgroundColor: '#B91C1C' }}
        title="Not paid"
      />
    </div>
  );
}

export const PaymentNode = memo(PaymentNodeComponent);
