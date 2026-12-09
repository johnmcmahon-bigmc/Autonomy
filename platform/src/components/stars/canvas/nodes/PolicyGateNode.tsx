import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ShieldCheck, ShieldAlert } from 'lucide-react';
import { humanisePolicyDecisionKey } from '@/lib/policyDecisionPresentation';

/**
 * Policy check Canvas node. Runtime handle identifiers remain allow / deny for
 * compatibility, while the authoring surface describes their business meaning.
 */
function PolicyGateNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label?: string;
    policyId?: string;
    policyName?: string;
    source?: string;
    severity?: 'advisory' | 'blocking' | 'critical';
    onViolation?: 'halt' | 'human_review' | 'redact_and_continue';
    rules?: string[];
    targetDecisions?: string[];
    decisionLabel?: string;
    decisionQuestion?: string;
    outcomeLabels?: { allow?: string; deny?: string };
  };

  const ACCENT = '#0F766E';
  const isCritical = d.severity === 'critical';
  const targetDecision = d.targetDecisions?.[0];
  const decisionLabel = d.decisionLabel || (targetDecision ? humanisePolicyDecisionKey(targetDecision) : undefined);
  const continueLabel = d.outcomeLabels?.allow || 'Continue';
  const reviewLabel = d.outcomeLabels?.deny || 'Needs review';

  return (
    <div
      className={`vee-glass-node relative p-4 min-w-[220px] max-w-[260px] transition-all
        ${selected ? 'ring-2 ring-[#0F766E] shadow-card shadow-[#0F766E]/20' : ''}`}
      style={{ borderColor: isCritical ? '#B91C1C' : undefined }}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: ACCENT }} />

      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span
            className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em]"
            style={{ color: ACCENT }}
          >
            Policy check
          </span>
          <p className="mt-1.5 text-xs font-semibold text-foreground" title={d.label}>
            {d.label || decisionLabel || 'Choose a policy decision'}
          </p>
        </div>
        <div className="vee-node-icon shrink-0" style={{ color: ACCENT }}>
          {isCritical ? <ShieldAlert className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
        </div>
      </div>

      {d.decisionQuestion ? (
        <p className="mb-2 text-[10px] leading-4 text-muted-foreground" title={d.decisionQuestion}>
          {d.decisionQuestion}
        </p>
      ) : decisionLabel ? (
        <p className="mb-2 text-[10px] leading-4 text-muted-foreground">{decisionLabel}</p>
      ) : (
        <p className="mb-2 text-[10px] italic text-muted-foreground/60">No decision selected</p>
      )}

      {d.policyName && (
        <p className="mb-1 truncate text-[9px] text-muted-foreground/80" title={d.policyName}>
          {d.policyName}
        </p>
      )}

      {d.source && (
        <p className="truncate text-[9px] text-muted-foreground/70" title={d.source}>
          {d.source}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-border/40 pt-2.5">
        <span className="rounded-ds-6 border border-emerald-200 bg-emerald-50 px-2 py-1 text-center text-[9px] font-semibold text-emerald-800">
          {continueLabel}
        </span>
        <span className="rounded-ds-6 border border-amber-200 bg-amber-50 px-2 py-1 text-center text-[9px] font-semibold text-amber-800">
          {reviewLabel}
        </span>
      </div>

      <Handle
        id="allow"
        type="source"
        position={Position.Right}
        style={{ top: '64%', backgroundColor: '#52c49d' }}
        title={continueLabel}
      />
      <Handle
        id="deny"
        type="source"
        position={Position.Right}
        style={{ top: '86%', backgroundColor: '#D97706' }}
        title={reviewLabel}
      />
    </div>
  );
}

export const PolicyGateNode = memo(PolicyGateNodeComponent);
