import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { BarChart3 } from "@/components/icons/ds";
import type { ReporterNodeData } from '@/types/reporterNode';
import { AUDIENCE_LABEL } from '@/types/reporterNode';
import { ReporterBrandIcon } from '../ReporterIcons';

const REPORTER_HEX = '#594CE8';

function ReporterNodeComponent({ data, selected }: NodeProps) {
  const d = data as unknown as Partial<ReporterNodeData>;
  const audience = d.audience ?? 'executive';
  const objective = (d.objective ?? '').trim();
  const visualsOn = d.visualsEnabled !== false;

  return (
    <div
      className="vee-glass-node p-4 min-w-[200px] max-w-[240px] transition-all"
      style={selected ? { boxShadow: `0 0 0 2px ${REPORTER_HEX}, 0 8px 24px ${REPORTER_HEX}33` } : undefined}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: REPORTER_HEX }} />
      <Handle type="source" position={Position.Right} style={{ backgroundColor: REPORTER_HEX }} />

      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <span
            className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em]"
            style={{ color: REPORTER_HEX }}
          >
            Reporter
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5 truncate">
            {d.label || 'Report'}
          </p>
        </div>
        <div className="vee-node-icon shrink-0">
          <ReporterBrandIcon className="h-4 w-4" color={REPORTER_HEX} />
        </div>
      </div>

      {objective ? (
        <p className="text-[10px] text-muted-foreground line-clamp-2">{objective}</p>
      ) : (
        <p className="text-[10px] text-muted-foreground italic">Click to configure</p>
      )}

      <div className="flex flex-wrap items-center gap-1 mt-2">
        <span
          className="vee-node-meta-chip"
          style={{ color: REPORTER_HEX, borderColor: `${REPORTER_HEX}33` }}
        >
          {AUDIENCE_LABEL[audience]}
        </span>
        {visualsOn && (
          <span
            className="vee-node-meta-chip inline-flex items-center gap-1"
            style={{ color: REPORTER_HEX, borderColor: `${REPORTER_HEX}33` }}
          >
            <BarChart3 className="h-2.5 w-2.5" />
            Visuals
          </span>
        )}
      </div>
    </div>
  );
}

export const ReporterNode = memo(ReporterNodeComponent);
