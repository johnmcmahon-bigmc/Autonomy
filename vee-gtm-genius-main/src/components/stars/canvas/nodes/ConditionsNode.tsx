import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ConditionsIcon } from '../icons/FlowIcons';

interface ConditionRule {
  variableLabel?: string;
  operator?: string;
  value?: string;
}

function ConditionsNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    condition?: string;
    label?: string;
    conditionRule?: ConditionRule;
    ifLabel?: string;
    elseLabel?: string;
    agenticMode?: boolean;
  };

  const isAgentic = d.agenticMode === true;

  // Prefer human-readable rule preview; fall back to legacy condition string
  const preview = isAgentic
    ? (d.condition ?? null)
    : d.conditionRule?.variableLabel
      ? `${d.conditionRule.variableLabel} ${d.conditionRule.operator ?? ''} ${d.conditionRule.value ?? ''}`.trim()
      : d.condition ?? null;

  const trueLabel = d.ifLabel || 'TRUE';
  const falseLabel = d.elseLabel || 'FALSE';

  const accentColor = isAgentic ? '#594CE8' : '#c9201d';

  return (
    <div
      className={`vee-glass-node p-4 min-w-[180px] max-w-[220px] transition-all
        ${selected ? `ring-2 shadow-card` : ''}`}
      style={selected ? ({ ['--tw-ring-color']: accentColor, boxShadow: `0 10px 15px -3px ${accentColor}33` } as React.CSSProperties) : {}}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: accentColor }} />

      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em]" style={{ color: accentColor }}>
            {isAgentic ? 'AI · If / Else' : 'If / Else'}
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5 truncate">{d.label || 'Conditions'}</p>
        </div>
        <div className="vee-node-icon shrink-0">
          <span style={{ color: accentColor }}><ConditionsIcon className="h-4 w-4" /></span>
        </div>
      </div>

      {preview ? (
        <span className="vee-node-meta-chip inline-flex truncate max-w-full" style={{ color: accentColor, borderColor: `${accentColor}33` }}>
          {preview}
        </span>
      ) : (
        <p className="text-[10px] text-muted-foreground/50 mb-2 italic">Click to configure…</p>
      )}

      <div className="flex flex-col gap-1 mt-2">
        <div className="flex items-center justify-end gap-1">
          <span className="text-[9px] font-semibold text-[#52c49d]">{trueLabel}</span>
        </div>
        <div className="flex items-center justify-end gap-1">
          <span className="text-[9px] font-semibold text-[#c9201d]">{falseLabel}</span>
        </div>
      </div>

      <Handle id="true" type="source" position={Position.Right} style={{ top: '60%', backgroundColor: '#52c49d' }} />
      <Handle id="false" type="source" position={Position.Right} style={{ top: '78%', backgroundColor: '#c9201d' }} />
    </div>
  );
}

export const ConditionsNode = memo(ConditionsNodeComponent);
