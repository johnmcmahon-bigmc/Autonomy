import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { WaitIcon } from '../icons/FlowIcons';

function buildDelayLabel(amount: number, unit: string): string {
  const plural = amount !== 1;
  const labels: Record<string, string> = {
    minutes: plural ? 'mins' : 'min',
    hours: plural ? 'hrs' : 'hr',
    days: plural ? 'days' : 'day',
    business_days: plural ? 'biz days' : 'biz day',
  };
  return `${amount} ${labels[unit] ?? 'min'}`;
}

function DelayNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label?: string;
    delayAmount?: number;
    delayUnit?: string;
    delayMinutes?: number;
  };

  // Prefer new structured fields; fall back to legacy delayMinutes
  let displayDelay: string;
  if (d.delayAmount != null && d.delayUnit) {
    displayDelay = buildDelayLabel(d.delayAmount, d.delayUnit);
  } else {
    const mins = d.delayMinutes ?? 5;
    displayDelay = mins >= 60 ? `${Math.round(mins / 60)}h` : `${mins}m`;
  }

  return (
    <div
      className={`vee-glass-node p-4 min-w-[140px] max-w-[180px] transition-all
        ${selected ? 'ring-2 ring-[#676597] shadow-card shadow-[#676597]/20' : ''}`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: '#676597' }} />

      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#676597]">
            Delay
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5 truncate">{d.label || 'Wait'}</p>
        </div>
        <div className="vee-node-icon shrink-0">
          <span className="text-[#676597]"><WaitIcon className="h-4 w-4" /></span>
        </div>
      </div>

      <span className="vee-node-meta-chip inline-flex text-[#676597] border-[#676597]/20 w-fit">
        ⏱ {displayDelay}
      </span>

      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#676597' }} />
    </div>
  );
}

export const DelayNode = memo(DelayNodeComponent);
