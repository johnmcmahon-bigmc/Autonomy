import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Link2 } from 'lucide-react';
import { IntelligenceIcon } from '../icons/FlowIcons';
import { getNodeLogo } from '@/lib/integrationIcons';

function IntelligenceNodeComponent({ data, selected }: NodeProps) {
  const d = data as { label: string; tool?: string; promptTemplate?: string };
  const logoUrl = d.tool ? getNodeLogo(d.tool) : null;
  const isChained = !!d.promptTemplate?.trim();

  return (
    <div
      className={`rounded-ds-12 border p-4 min-w-[180px] max-w-[220px] transition-all bg-white
        ${selected ? 'border-[#594CE8] shadow-card shadow-[#594CE8]/20' : 'border-white/60 shadow-[0_20px_50px_rgba(0,0,0,0.05)]'}`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: '#594CE8' }} />
      {/* Logo / icon row with type badge */}
      <div className="flex items-center justify-between mb-3">
        <div className="w-7 h-7 rounded-ds-12 bg-white flex items-center justify-center p-1">
          {logoUrl ? (
            <img src={logoUrl} alt={d.tool} className="w-full h-full object-contain" />
          ) : (
            <span className="text-[#594CE8]"><IntelligenceIcon className="h-4 w-4" /></span>
          )}
        </div>
        <span className="text-[9px] font-semibold uppercase tracking-wider text-[#594CE8] bg-[#594CE8]/10 border border-[#594CE8]/20 rounded-full px-2 py-0.5">
          AI Tool
        </span>
      </div>
      <p className="text-xs font-semibold text-foreground">{d.label || 'AI Processing'}</p>
      {d.tool && <p className="text-[11px] text-muted-foreground mt-0.5 capitalize">{d.tool}</p>}
      {isChained && (
        <div className="flex items-center gap-1 mt-1.5">
          <Link2 className="h-3 w-3 text-[#594CE8]" />
          <span className="text-[10px] text-[#594CE8]">Chained input</span>
        </div>
      )}
      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#594CE8' }} />
    </div>
  );
}

export const IntelligenceNode = memo(IntelligenceNodeComponent);
