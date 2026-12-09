import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import mountainsAsset from '@/assets/made-tech-mountains.jpg.asset.json';
import { outcomeAgentNodeSublabel, type OutcomeAgentNodeData } from '@/types/outcomeAgentNode';

const STATUS_LABELS: Record<OutcomeAgentNodeData['contractStatus'], string> = {
  not_configured: 'Not configured',
  draft: 'Draft',
  valid: 'Ready to test',
  testing: 'Testing',
  published: 'Published',
  blocked: 'Needs attention',
};

function OutcomeAgentNodeComponent({ data, selected }: NodeProps) {
  const d = data as unknown as OutcomeAgentNodeData;
  const blocked = d.contractStatus === 'blocked' || (d.validationIssueCount ?? 0) > 0;
  const activeCapabilities = d.capabilitySummaries?.filter((item) => item.authority !== 'prohibited').length ?? 0;
  const performCount = d.capabilitySummaries?.filter((item) => item.authority === 'perform').length ?? 0;

  return (
    <div
      className={`vee-glass-node min-w-[230px] max-w-[280px] p-4 transition-all ${
        selected ? 'ring-2 ring-[#0F766E] shadow-card shadow-[#0F766E]/20' : ''
      }`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: '#0F766E' }} />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#0F766E]">
              Outcome Agent
            </span>
            <span className={`text-[9px] font-semibold ${blocked ? 'text-amber-700' : 'text-muted-foreground'}`}>
              {STATUS_LABELS[d.contractStatus ?? 'not_configured']}
            </span>
          </div>
          <p className="mt-2 truncate text-xs font-semibold text-foreground">{d.label || 'Outcome Agent'}</p>
        </div>
        <div className="vee-node-icon shrink-0 overflow-hidden rounded-[8px] bg-white">
          <img src={mountainsAsset.url} alt="" className="h-5 w-5 object-contain" />
        </div>
      </div>

      {d.objective?.trim() ? (
        <p className="mt-2 line-clamp-3 text-[10px] leading-snug text-muted-foreground">{d.objective}</p>
      ) : (
        <p className="mt-2 text-[10px] italic text-muted-foreground">Click to describe the outcome</p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/50 pt-2">
        <span className="text-[9px] text-muted-foreground">{outcomeAgentNodeSublabel(d)}</span>
        <span className="flex shrink-0 items-center gap-1 text-[9px] text-muted-foreground">
          {blocked ? <AlertTriangle className="h-3 w-3 text-amber-600" /> : <ShieldCheck className="h-3 w-3 text-[#0F766E]" />}
          {performCount > 0 ? `${performCount} may act` : `${activeCapabilities} available`}
        </span>
      </div>

      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#0F766E' }} />
    </div>
  );
}

export const OutcomeAgentNode = memo(OutcomeAgentNodeComponent);