import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { DeliveryIcon } from '../icons/FlowIcons';
import { getNodeLogo } from '@/lib/integrationIcons';
import { Mail, MessageSquare, FileText } from 'lucide-react';

// GOV.UK Notify sub-channel icons (Public Sector mode).
const GOVUK_NOTIFY_ICONS: Record<string, React.ReactNode> = {
  sms:    <MessageSquare className="h-3 w-3" />,
  email:  <Mail className="h-3 w-3" />,
  letter: <FileText className="h-3 w-3" />,
};

const GOVUK_NOTIFY_LABEL: Record<string, string> = {
  sms: 'SMS', email: 'Email', letter: 'Letter',
};

function DeliveryNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label: string;
    channel: string;
    veeDestinations?: string[];
    /** GOV.UK Notify sub-channels (SMS / Email / Letter). Optional Public Sector-mode field. */
    notifyChannels?: Array<'sms' | 'email' | 'letter'>;
  };
  const logoUrl = getNodeLogo(d.channel);
  const isGovUkNotify = d.channel === 'govuk_notify';
  // When channel is GOV.UK Notify, `veeDestinations` doubles as the sub-channel list
  // in demo templates (sms / email / letter) — mirrors the existing pattern for Vee.
  const notifyChannels = d.notifyChannels ?? (isGovUkNotify ? (d.veeDestinations as any[]) ?? [] : []);

  return (
    <div
      className={`vee-glass-node p-4 min-w-[160px] max-w-[210px] transition-all
        ${selected ? 'ring-2 ring-[#594CE8] shadow-card shadow-[#594CE8]/20' : ''}`}
    >
      <Handle type="target" position={Position.Left} style={{ backgroundColor: '#594CE8' }} />
      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#594CE8' }} />
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#594CE8]">
            {d.label?.startsWith('Update') ? 'Update' : 'Delivery'}
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5">{d.label || 'Deliver'}</p>
        </div>
        <div className="vee-node-icon shrink-0">
          {logoUrl ? (
            <img src={logoUrl} alt={d.channel} className="w-5 h-5 object-contain" />
          ) : (
            <span className="text-[#594CE8]"><DeliveryIcon className="h-4 w-4" /></span>
          )}
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground mt-0.5 capitalize">
        {isGovUkNotify ? 'GOV.UK Notify' : d.channel.replace(/_/g, ' ')}
      </p>
      {isGovUkNotify && notifyChannels.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {notifyChannels.map((c) => (
            <span
              key={c}
              className="vee-node-meta-chip text-[#0F766E] border-[#0F766E]/25 bg-[#0F766E]/8 flex items-center gap-1"
            >
              {GOVUK_NOTIFY_ICONS[c]}
              {GOVUK_NOTIFY_LABEL[c] ?? c}
            </span>
          ))}
        </div>
      )}
      {!isGovUkNotify && d.channel === 'vee' && Array.isArray(d.veeDestinations) && d.veeDestinations.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {(d.veeDestinations as string[]).map((dest) => (
            <span key={dest} className="vee-node-meta-chip text-[#594CE8] border-[#594CE8]/20 capitalize">
              {dest.replace(/_/g, ' ')}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export const DeliveryNode = memo(DeliveryNodeComponent);
