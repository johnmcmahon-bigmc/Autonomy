import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { IntelligenceIcon } from '../icons/FlowIcons';
import { getNodeLogo } from '@/lib/integrationIcons';
import type { Segment } from '@/types/thinkNode';

const PROVIDER_ICON_KEY: Record<string, string> = {
  anthropic: 'Claude',
  openai:    'OpenAI',
  google:    'Gemini',
};

function ThinkNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label?: string;
    provider?: string;
    model?: string;
    tool?: string;
    instructionSegments?: Segment[];
    creativity?: number;
  };

  // Support legacy 'tool' field
  const providerKey = d.provider ?? d.tool ?? 'anthropic';
  const iconKey = PROVIDER_ICON_KEY[providerKey] ?? providerKey;
  const logoUrl = getNodeLogo(iconKey);

  // Build a brief instruction preview
  const instructionPreview = d.instructionSegments
    ? d.instructionSegments
        .map(s => s.type === 'text' ? s.value : `[${s.label}]`)
        .join('')
        .trim()
        .slice(0, 55)
    : null;

  return (
    <div
      className={`vee-glass-node p-4 min-w-[180px] max-w-[220px] transition-all
        ${selected ? 'ring-2 ring-[#594CE8] shadow-card shadow-[#594CE8]/20' : ''}`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: '#594CE8' }} />

      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#594CE8]">
            Think
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5">{d.label || 'Think Node'}</p>
        </div>
        <div className="vee-node-icon shrink-0">
          {logoUrl ? (
            <img src={logoUrl} alt={iconKey} className="w-5 h-5 object-contain" />
          ) : (
            <span className="text-[#594CE8]"><IntelligenceIcon className="h-4 w-4" /></span>
          )}
        </div>
      </div>

      {instructionPreview ? (
        <p className="text-[10px] text-muted-foreground mt-1 leading-snug line-clamp-2 italic">
          {instructionPreview}{instructionPreview.length >= 55 ? '…' : ''}
        </p>
      ) : (
        <p className="text-[10px] text-muted-foreground italic mt-1">Click to configure</p>
      )}

      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#594CE8' }} />
    </div>
  );
}

export const ThinkNode = memo(ThinkNodeComponent);
