import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { AggregatorNodeData } from '../aggregatorTypes';

const FourSquareIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="1" y="1" width="6" height="6" rx="1.5" stroke="#594CE8" strokeWidth="1.5" />
    <rect x="9" y="1" width="6" height="6" rx="1.5" stroke="#594CE8" strokeWidth="1.5" />
    <rect x="1" y="9" width="6" height="6" rx="1.5" stroke="#594CE8" strokeWidth="1.5" />
    <rect x="9" y="9" width="6" height="6" rx="1.5" stroke="#594CE8" strokeWidth="1.5" />
  </svg>
);

function AggregatorNodeComponent({ data, selected }: NodeProps) {
  const d = data as unknown as AggregatorNodeData;
  const rowCount = d.rows?.length ?? 0;
  const handleCount = d.rows?.length
    ? d.rows.length
    : typeof (d as any).inputCount === 'number'
      ? (d as any).inputCount
      : 3;

  return (
    <div
      className={`vee-glass-node p-4 min-w-[180px] max-w-[220px] transition-all
        ${selected
          ? 'ring-2 ring-[#594CE8] shadow-card shadow-[#594CE8]/20'
          : ''
        }`}
      style={{ minHeight: handleCount > 3 ? `${(handleCount + 1) * 28 + 40}px` : undefined }}
    >
      {/* Dynamic target handles — evenly distributed on left side */}
      {Array.from({ length: handleCount }, (_, i) => (
        <Handle
          key={i}
          type="target"
          id={`target-${i}`}
          position={Position.Left}
          style={{ top: `${((i + 1) / (handleCount + 1)) * 100}%`, backgroundColor: '#594CE8' }}
        />
      ))}

      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#594CE8]">
            Aggregator
          </span>
          {rowCount > 0 ? (
            <p className="text-[10px] text-muted-foreground mt-1.5">
              {rowCount} row{rowCount !== 1 ? 's' : ''}
            </p>
          ) : (
            <p className="text-[10px] text-muted-foreground italic mt-1.5">Click to configure</p>
          )}
        </div>
        <div className="vee-node-icon shrink-0">
          <FourSquareIcon size={16} />
        </div>
      </div>

      {rowCount > 0 && (
        <span className="vee-node-meta-chip inline-flex text-[#594CE8] border-[#594CE8]/20">
          {rowCount} segment{rowCount !== 1 ? 's' : ''}
        </span>
      )}

      {/* Single source handle */}
      <Handle
        type="source"
        position={Position.Right}
        style={{ backgroundColor: '#594CE8' }}
      />
    </div>
  );
}

export const AggregatorNode = memo(AggregatorNodeComponent);
