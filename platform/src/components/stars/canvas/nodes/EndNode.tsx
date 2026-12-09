import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';

function EndNodeComponent({ selected }: NodeProps) {
  return (
    <div
      className={`rounded-ds-12 border-2 px-4 py-3 min-w-[110px] transition-all bg-white
        ${selected
          ? 'border-[#c9201d] shadow-[0_0_0_3px_rgba(244,63,94,0.15)]'
          : 'border-[#c9201d] shadow-[0_20px_50px_rgba(0,0,0,0.05)]'
        }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ backgroundColor: '#c9201d' }}
      />
      <div className="flex items-center gap-2">
        {/* Stop icon */}
        <div className="w-5 h-5 rounded bg-[#c9201d] flex items-center justify-center shrink-0">
          <div className="w-2.5 h-2.5 rounded-ds-4 bg-white" />
        </div>
        <span className="text-xs font-bold text-[#c9201d] tracking-wide">End</span>
      </div>
    </div>
  );
}

export const EndNode = memo(EndNodeComponent);
