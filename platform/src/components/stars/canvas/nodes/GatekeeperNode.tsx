import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Bell, Hand } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

type AutonomyLevel = 'auto' | 'notify' | 'approve';

const LEVEL_CONFIG: Record<AutonomyLevel, { label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  auto:    { label: 'Auto',    Icon: ({ className }) => <CustomBoltIcon className={className} color="currentColor" /> },
  notify:  { label: 'Notify',  Icon: ({ className }) => <Bell className={className} /> },
  approve: { label: 'Approve', Icon: ({ className }) => <Hand className={className} /> },
};

// Person + checkmark (Gatekeeper icon)
function GatekeeperIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="10" cy="6" r="3.5" stroke="#594CE8" strokeWidth="1.5" />
      <path d="M3 16.5C3 13.462 6.134 11 10 11s7 2.462 7 5.5" stroke="#594CE8" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="15.5" cy="5.5" r="3" fill="#594CE8" />
      <path d="M14 5.5l1 1.2L17 4" stroke="white" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function GatekeeperNodeComponent({ data, selected }: NodeProps) {
  const d = data as { autonomyLevel?: AutonomyLevel; rejectionFeedback?: boolean };
  const level: AutonomyLevel = (d.autonomyLevel as AutonomyLevel) ?? 'approve';
  const cfg = LEVEL_CONFIG[level] ?? LEVEL_CONFIG.approve;
  const { Icon } = cfg;

  return (
    <div
      className={`vee-glass-node p-4 min-w-[180px] max-w-[220px] transition-all
        ${selected
          ? 'ring-2 ring-[#594CE8] shadow-card shadow-[#594CE8]/20'
          : ''
        }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ backgroundColor: '#594CE8' }}
      />

      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#594CE8]">Governance</span>
          <p className="text-xs font-semibold text-foreground mt-1.5">Gatekeeper</p>
        </div>
        <div className="vee-node-icon shrink-0">
          <GatekeeperIcon size={18} />
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <div className="vee-node-meta-chip text-[#594CE8] border-[#594CE8]/20">
          <Icon className="w-2.5 h-2.5 text-[#594CE8]" />
          <span className="text-[10px] font-semibold text-[#594CE8] capitalize">{cfg.label}</span>
        </div>
      </div>

      {d.rejectionFeedback && (
        <p className="text-[10px] text-muted-foreground mt-1.5">↺ Feedback loop on</p>
      )}

      {/* Approved path */}
      <Handle
        id="approved"
        type="source"
        position={Position.Right}
        style={{ top: d.rejectionFeedback ? '38%' : '50%', backgroundColor: '#594CE8' }}
      />

      {/* Rejected path (dashed orange — feedback loop) */}
      {d.rejectionFeedback && (
        <Handle
          id="rejected"
          type="source"
          position={Position.Right}
          style={{ top: '68%', backgroundColor: '#c9201d' }}
        />
      )}
    </div>
  );
}

export const GatekeeperNode = memo(GatekeeperNodeComponent);
