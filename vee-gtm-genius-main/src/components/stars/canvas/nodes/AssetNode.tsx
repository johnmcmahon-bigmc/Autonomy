import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { AssetsIcon } from '../icons/FlowIcons';
import { getNodeLogo } from '@/lib/integrationIcons';

const assetTypeLabels: Record<string, string> = {
  video: 'Video',
  slides: 'Slides',
  document: 'Document',
  report: 'Report',
  image: 'Image',
};

function AssetNodeComponent({ data, selected }: NodeProps) {
  const d = data as { label: string; assetType: string; tool?: string; provider?: string };
  // Prefer the explicit tool / provider field; fall back to parsing the label
  // pattern "<Type> (<Provider>)" (e.g. "Video (HeyGen)") so AI-generated
  // asset nodes still render the product logo.
  const labelMatch = d.label?.match(/\(([^)]+)\)\s*$/);
  const toolKey = d.tool || d.provider || labelMatch?.[1] || '';
  const logoUrl = toolKey ? getNodeLogo(toolKey) : null;
  const typeLabel = assetTypeLabels[d.assetType] ?? d.assetType;

  return (
    <div
      className={`vee-glass-node p-4 min-w-[160px] max-w-[200px] transition-all
        ${selected ? 'ring-2 ring-[#0D4BA8] shadow-card shadow-[#0D4BA8]/20' : ''}`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: '#0D4BA8' }} />
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#0D4BA8]">
            Asset
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5">{d.label || typeLabel}</p>
        </div>
        <div className="vee-node-icon shrink-0">
          {logoUrl ? (
            <img src={logoUrl} alt={toolKey} className="w-5 h-5 object-contain" />
          ) : (
            <span className="text-[#0D4BA8]"><AssetsIcon className="h-4 w-4" /></span>
          )}
        </div>
      </div>
      {d.assetType && (
        <span className="vee-node-meta-chip text-[#0D4BA8] border-[#0D4BA8]/20 mt-1.5 inline-flex capitalize">
          {typeLabel}
        </span>
      )}
      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#0D4BA8' }} />
    </div>
  );
}

export const AssetNode = memo(AssetNodeComponent);
