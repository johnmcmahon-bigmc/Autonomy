import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { LoopIcon } from '../icons/FlowIcons';

function LoopNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label?: string;
    iterateOver?: string;
    sourceName?: string;
    itemLabel?: string;
    maxIterations?: number;
  };

  const isConfigured = !!(d.sourceName || d.iterateOver);

  return (
    <div
      className={`vee-glass-node p-4 min-w-[160px] max-w-[200px] transition-all
        ${selected ? 'ring-2 ring-[#52c49d] shadow-card shadow-[#52c49d]/20' : ''}`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: '#52c49d' }} />

      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#52c49d]">
            Loop
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5 truncate">{d.label || 'Loop'}</p>
        </div>
        <div className="vee-node-icon shrink-0">
          <span className="text-[#52c49d]"><LoopIcon className="h-4 w-4" /></span>
        </div>
      </div>

      {isConfigured && (
        <div className="mt-1.5 flex flex-col gap-1">
          {(d.sourceName || d.iterateOver) && (
            <span className="vee-node-meta-chip inline-flex text-[#52c49d] border-[#52c49d]/20 truncate max-w-full">
              {d.sourceName || d.iterateOver}
            </span>
          )}
          {d.itemLabel && (
            <span className="vee-node-meta-chip inline-flex text-[#594CE8] border-[#594CE8]/25 w-fit">
              {d.itemLabel}
            </span>
          )}
          {d.maxIterations && (
            <span className="text-[9px] text-muted-foreground">
              Max {d.maxIterations} runs
            </span>
          )}
        </div>
      )}

      <Handle id="body" type="source" position={Position.Right} style={{ top: '40%', backgroundColor: '#52c49d' }} />
      <Handle id="done" type="source" position={Position.Right} style={{ top: '70%', backgroundColor: 'rgba(20, 184, 166, 0.6)' }} />
    </div>
  );
}

export const LoopNode = memo(LoopNodeComponent);
