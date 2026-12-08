import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Database } from '@/components/icons/ds';
import { getCanvasNodeLogo } from '@/lib/canvasNodeLogo';
import { getDataSourceNodeMeta } from '@/lib/dataSourceNodeMeta';

function DataSourceNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label?: string;
    source?: string;
    objects?: string[];
    queryConfig?: unknown;
    naturalLanguageQueryConfig?: unknown;
    nlBrief?: string;
    parsedQuery?: unknown;
  };
  const source = d.source ?? '';
  const logoUrl = getCanvasNodeLogo(source);
  const queryMeta = getDataSourceNodeMeta(d);

  return (
    <div
      className={`vee-glass-node p-4 min-w-[180px] max-w-[220px] transition-all
        ${selected ? 'ring-2 ring-[#0D4BA8] shadow-card shadow-[#0D4BA8]/20' : ''}`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: '#0D4BA8' }} />
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#0D4BA8]">Data Source</span>
          <p className="text-xs font-semibold text-foreground mt-1.5">{d.label || source}</p>
        </div>
        <div className="vee-node-icon shrink-0">
          {logoUrl ? <img src={logoUrl} alt={source} className="w-5 h-5 object-contain" /> : <span className="text-[#0D4BA8]"><Database className="h-4 w-4" /></span>}
        </div>
      </div>
      {queryMeta ? (
        <div className="flex flex-wrap gap-1 mt-2">
          {queryMeta.objectLabel && (
            <span className="vee-node-meta-chip text-[#0D4BA8] border-[#0D4BA8]/20 capitalize">
              {queryMeta.objectLabel.replace(/_/g, ' ')}
            </span>
          )}
          {queryMeta.conditionCount > 0 && (
            <span className="vee-node-meta-chip text-[#52c49d] border-[#52c49d]/20">
              {queryMeta.conditionCount} condition{queryMeta.conditionCount !== 1 ? 's' : ''}
            </span>
          )}
          {queryMeta.lookback && (
            <span className="vee-node-meta-chip text-muted-foreground border-border/50">{queryMeta.lookback}</span>
          )}
        </div>
      ) : d.nlBrief ? (
        <p className="text-[10px] text-muted-foreground mt-1 leading-snug line-clamp-2 italic">{d.nlBrief.length > 60 ? `${d.nlBrief.slice(0, 60)}…` : d.nlBrief}</p>
      ) : d.objects && d.objects.length > 0 ? (
        <div className="flex flex-wrap gap-1 mt-2">{d.objects.map((obj, index) => <span key={index} className="vee-node-meta-chip text-[#0D4BA8] border-[#0D4BA8]/20 capitalize">{obj.replace(/_/g, ' ')}</span>)}</div>
      ) : (
        <p className="text-[10px] text-muted-foreground italic mt-1">Click to configure</p>
      )}
      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#0D4BA8' }} />
    </div>
  );
}

export const DataSourceNode = memo(DataSourceNodeComponent);
