import { memo, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { SystemUpdatesIcon } from '../icons/FlowIcons';
import { getCanvasNodeLogo } from '@/lib/canvasNodeLogo';
import { SYSTEM_CONFIGS } from '@/types/systemUpdateNode';
import type { Segment } from '@/types/thinkNode';

function serializePreview(segments: Segment[]): string {
  if (!segments?.length) return '';
  return segments.map((segment) => segment.type === 'text' ? segment.value : `[${(segment as any).label}]`).join('').trim().slice(0, 55);
}

function SystemUpdateNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label?: string;
    channel?: string;
    nodeSubType?: 'update' | 'strategy';
    primaryObject?: string;
    logicalAction?: string;
    actionBriefSegments?: Segment[];
    autonomyCaseConfig?: { caseTypeName?: string; caseTypeVersion?: number };
  };
  const [logoFailed, setLogoFailed] = useState(false);
  const channel = d.channel ?? (d as any).tool ?? '';
  const isStrategy = d.nodeSubType === 'strategy';
  const logoUrl = getCanvasNodeLogo(channel) ?? getCanvasNodeLogo(SYSTEM_CONFIGS[channel]?.displayName ?? '');
  const sysConfig = SYSTEM_CONFIGS[channel];
  const objectLabel = sysConfig?.objects.find((object) => object.id === d.primaryObject)?.label;
  const actionLabel = sysConfig?.actions.find((action) => action.id === d.logicalAction)?.label;
  const briefPreview = serializePreview(d.actionBriefSegments ?? []);
  const autonomyCaseLabel = channel === 'autonomy_cases' && d.autonomyCaseConfig?.caseTypeName
    ? `${d.autonomyCaseConfig.caseTypeName} · v${d.autonomyCaseConfig.caseTypeVersion ?? '?'}`
    : '';
  const accent = '#594CE8';

  return (
    <div className={`vee-glass-node p-4 min-w-[160px] max-w-[210px] transition-all ${selected ? 'ring-2 ring-[#594CE8] shadow-card shadow-[#594CE8]/20' : ''}`}>
      <Handle type="target" position={Position.Left} style={{ backgroundColor: accent }} />
      <Handle type="source" position={Position.Right} style={{ backgroundColor: accent }} />
      <div className="flex items-center justify-between mb-3">
        <div className="w-7 h-7 rounded-ds-12 bg-white flex items-center justify-center p-1 shrink-0">
          {logoUrl && !logoFailed ? (
            <img src={logoUrl} alt={channel} className="w-full h-full object-contain" onError={() => setLogoFailed(true)} />
          ) : (
            <span style={{ color: accent }}><SystemUpdatesIcon className="h-4 w-4" /></span>
          )}
        </div>
        {isStrategy ? (
          <span className="text-[9px] font-semibold uppercase tracking-wider text-corp-violet-white rounded-full px-2 py-0.5" style={{ background: 'linear-gradient(to right, #594CE8, #0D4BA8)' }}>Strategy</span>
        ) : (
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-wider rounded-full px-2 py-0.5" style={{ color: accent }}>Update</span>
        )}
      </div>
      <p className="text-xs font-semibold text-foreground leading-snug">{d.label || (sysConfig ? `Update ${sysConfig.displayName}` : 'System Update')}</p>
      {(objectLabel || actionLabel) && (
        <div className="flex items-center gap-1 mt-1 flex-wrap">
          {objectLabel && <span className="text-[9px] font-medium rounded px-1.5 py-0.5" style={{ color: accent, backgroundColor: `${accent}0F` }}>{objectLabel}</span>}
          {objectLabel && actionLabel && <span className="text-[9px] text-muted-foreground">·</span>}
          {actionLabel && <span className="text-[9px] text-muted-foreground truncate max-w-[100px]">{actionLabel}</span>}
        </div>
      )}
      {autonomyCaseLabel ? (
        <p className="text-[10px] text-muted-foreground mt-1 leading-snug line-clamp-2">{autonomyCaseLabel}</p>
      ) : briefPreview ? (
        <p className="text-[10px] text-muted-foreground mt-1 leading-snug line-clamp-2 italic">{briefPreview}{(d.actionBriefSegments?.length ?? 0) > 0 && briefPreview.length >= 55 ? '…' : ''}</p>
      ) : (
        <p className="text-[10px] text-muted-foreground italic mt-1">Click to configure</p>
      )}
    </div>
  );
}

export const SystemUpdateNode = memo(SystemUpdateNodeComponent);
