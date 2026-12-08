import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { DataFormatterIcon } from '../icons/FlowIcons';

const MODE_LABELS: Record<string, string> = {
  message: 'Message',
  list: 'List',
  value_cleaner: 'Value',
  schema_mapper: 'Extract',
  array_filter: 'Filter',
};

function DataFormatterNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label?: string;
    template?: string;
    formatMode?: string;
  };

  const modeLabel = d.formatMode ? MODE_LABELS[d.formatMode] ?? d.formatMode : null;
  const selectedFieldsArr = (d as Record<string, unknown>).selectedFields as string[] | undefined;
  const preview = d.formatMode === 'schema_mapper' && selectedFieldsArr?.length
    ? `${selectedFieldsArr.length} field${selectedFieldsArr.length !== 1 ? 's' : ''} selected`
    : d.template?.trim().slice(0, 48) ?? null;

  return (
    <div
      className={`vee-glass-node p-4 min-w-[160px] max-w-[200px] transition-all
        ${selected ? 'ring-2 ring-[#52c49d] shadow-card shadow-[#52c49d]/20' : ''}`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: '#52c49d' }} />

      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#52c49d]">
            {modeLabel ? `Formatter · ${modeLabel}` : 'Formatter'}
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5 truncate">{d.label || 'Format Data'}</p>
        </div>
        <div className="vee-node-icon shrink-0">
          <span className="text-[#52c49d]"><DataFormatterIcon className="h-4 w-4" /></span>
        </div>
      </div>

      {preview ? (
        <span className="vee-node-meta-chip inline-flex text-[#52c49d] border-[#52c49d]/20 truncate max-w-full">
          {preview}{(d.template?.trim().length ?? 0) > 48 ? '…' : ''}
        </span>
      ) : (
        <p className="text-[10px] text-muted-foreground/50 italic">Click to configure…</p>
      )}

      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#52c49d' }} />
    </div>
  );
}

export const DataFormatterNode = memo(DataFormatterNodeComponent);
