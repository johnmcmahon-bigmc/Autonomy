import { memo, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Globe, Clock, Hand } from "@/components/icons/ds";
import { Phone, Inbox, FileScan, Building2, UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getNodeLogo } from '@/lib/integrationIcons';

// Custom branded trigger icon (hexagon with asterisk)
function TriggerHexIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M10.5331 2.89224C11.4407 2.36925 12.5591 2.36925 13.4667 2.89224L19.1532 6.1753C20.061 6.69959 20.6204 7.66839 20.6204 8.71775V15.2825C20.6204 16.331 20.061 17.2997 19.1533 17.8239L13.4672 21.1068C12.5593 21.6311 11.4405 21.6311 10.5326 21.1068L4.84659 17.824C3.93887 17.2997 3.37939 16.331 3.37939 15.2825V8.71775C3.37939 7.66839 3.93872 6.69962 4.84654 6.17534L10.5331 2.89224ZM12.7496 8.95288C12.7496 8.53867 12.4138 8.20288 11.9996 8.20288C11.5854 8.20288 11.2496 8.53867 11.2496 8.95288V10.6672L9.78463 9.7771C9.43063 9.56201 8.96931 9.67463 8.75422 10.0286C8.53914 10.3826 8.65175 10.8439 9.00575 11.059L10.555 12.0003L9.0048 12.9422C8.6508 13.1573 8.53819 13.6186 8.75327 13.9726C8.96836 14.3266 9.42968 14.4392 9.78368 14.2242L11.2496 13.3335V15.0477C11.2496 15.4619 11.5854 15.7977 11.9996 15.7977C12.4138 15.7977 12.7496 15.4619 12.7496 15.0477V13.3337L14.2151 14.2242C14.5691 14.4392 15.0304 14.3266 15.2455 13.9726C15.4606 13.6186 15.348 13.1573 14.994 12.9422L13.4438 12.0003L14.993 11.059C15.347 10.8439 15.4596 10.3826 15.2445 10.0286C15.0295 9.67463 14.5681 9.56201 14.2141 9.7771L12.7496 10.6669V8.95288Z" fill="#594CE8"/>
    </svg>
  );
}

// Known system names that have logos (cron strings etc. should NOT be treated as logos)
const KNOWN_SYSTEMS = new Set([
  'linear', 'hubspot', 'productboard', 'jira', 'github',
  'notion', 'salesforce', 'confluence', 'trello', 'openai', 'heygen',
  'claude', 'anthropic', 'slack', 'teams', 'vee', 'gamma', 'prodpad',
  'twilio',
]);

// Public Sector sub-triggers — surface a matching lucide icon inline so a
// viewer immediately sees "this starts from a citizen form / phone call / letter".
const CITIZEN_TRIGGER_ICONS: Record<string, React.ReactNode> = {
  citizen_form:     <UserRound className="h-4 w-4" />,
  ivr_call:         <Phone className="h-4 w-4" />,
  letter_scan:      <FileScan className="h-4 w-4" />,
  caseworker_inbox: <Inbox className="h-4 w-4" />,
  partner_webhook:  <Building2 className="h-4 w-4" />,
};

const CITIZEN_TRIGGER_LABELS: Record<string, string> = {
  citizen_form:     'Citizen form',
  ivr_call:         'Phone / IVR',
  letter_scan:      'Letter scan',
  caseworker_inbox: 'Caseworker inbox',
  partner_webhook:  'Partner agency',
};

function isKnownSystem(sublabel: string | undefined): boolean {
  if (!sublabel) return false;
  return KNOWN_SYSTEMS.has(sublabel.toLowerCase());
}

function isCitizenSublabel(sublabel: string | undefined): sublabel is keyof typeof CITIZEN_TRIGGER_ICONS {
  return !!sublabel && sublabel in CITIZEN_TRIGGER_ICONS;
}

const triggerIcons: Record<string, React.ReactNode> = {
  webhook: <Globe className="h-4 w-4" />,
  schedule: <Clock className="h-4 w-4" />,
  manual: <Hand className="h-4 w-4" />,
  event: <TriggerHexIcon size={16} />,
};

function TriggerNodeComponent({ data, selected }: NodeProps) {
  const d = data as { triggerType: string; label: string; sublabel?: string };
  const [logoError, setLogoError] = useState(false);

  // Only attempt logo lookup for known systems — not cron strings or other values
  const logoUrl = isKnownSystem(d.sublabel) ? getNodeLogo(d.sublabel!) : null;
  const showLogo = logoUrl && !logoError;

  return (
    <div
      className={`vee-glass-node p-4 min-w-[180px] max-w-[220px] transition-all
        ${selected ? 'ring-2 ring-[#594CE8] shadow-card shadow-[#594CE8]/20' : ''}`}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#594CE8]">
            Trigger
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5">{d.label || 'Trigger'}</p>
        </div>
        <div className="vee-node-icon shrink-0">
          {showLogo ? (
            <img
              src={logoUrl}
              alt={d.sublabel}
              className="w-5 h-5 object-contain"
              onError={() => setLogoError(true)}
            />
          ) : (
            <span className="text-[#594CE8]">
              {isCitizenSublabel(d.sublabel)
                ? CITIZEN_TRIGGER_ICONS[d.sublabel]
                : (triggerIcons[d.triggerType] ?? <TriggerHexIcon size={16} />)}
            </span>
          )}
        </div>
      </div>
      {d.sublabel && isKnownSystem(d.sublabel) && (
        <p className="text-[11px] text-muted-foreground mt-0.5 capitalize">{d.sublabel}</p>
      )}
      {isCitizenSublabel(d.sublabel) && (
        <p className="text-[11px] text-[#0F766E] mt-0.5">{CITIZEN_TRIGGER_LABELS[d.sublabel]}</p>
      )}
      <div className="flex items-center gap-1.5 mt-2">
        <Badge className="vee-node-meta-chip text-[10px] h-auto px-2 text-[#594CE8] border-[#594CE8]/20 bg-transparent hover:bg-transparent" variant="outline">
          {isCitizenSublabel(d.sublabel) ? 'citizen event' : d.triggerType}
        </Badge>
        <span className="vee-node-meta-chip text-[9px] font-bold text-[#52c49d] border-[#52c49d]/20 bg-transparent shrink-0">▶ START</span>
      </div>
      <Handle type="source" position={Position.Right} style={{ backgroundColor: '#594CE8' }} />
    </div>
  );
}

export const TriggerNode = memo(TriggerNodeComponent);
