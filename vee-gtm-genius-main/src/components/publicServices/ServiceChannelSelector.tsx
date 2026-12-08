import { Check, Globe2, Mail, MessageCircle, MessageSquare, Phone } from 'lucide-react';
import { cn } from '@/lib/utils';

export const SERVICE_CHANNELS = ['Web', 'WhatsApp', 'SMS', 'Email', 'Voice'] as const;
export type ServiceChannel = typeof SERVICE_CHANNELS[number];

const AVAILABLE_CHANNELS = new Set<ServiceChannel>(['Web']);

interface Props {
  value: string[];
  onChange: (channels: string[]) => void;
  disabled?: boolean;
  className?: string;
}

const channelIcons: Record<ServiceChannel, typeof Globe2> = {
  Web: Globe2,
  WhatsApp: MessageCircle,
  SMS: MessageSquare,
  Email: Mail,
  Voice: Phone,
};

function ChannelIcon({ channel }: { channel: ServiceChannel }) {
  const Icon = channelIcons[channel];
  return <Icon className="h-7 w-7" strokeWidth={1.9} aria-hidden="true" />;
}

export function ServiceChannelSelector({ value, onChange, disabled = false, className }: Props) {
  return (
    <div className={cn('service-channel-grid', className)} role="group" aria-label="Service channels">
      {SERVICE_CHANNELS.map((channel) => {
        const selected = value.includes(channel);
        const available = AVAILABLE_CHANNELS.has(channel);
        const optionDisabled = disabled || !available;

        return (
          <button
            key={channel}
            type="button"
            aria-pressed={selected}
            aria-disabled={optionDisabled}
            disabled={optionDisabled}
            onClick={() => onChange(selected ? value.filter((item) => item !== channel) : [...value, channel])}
            className={cn(
              'service-channel-option',
              selected && 'is-selected',
              !available && 'cursor-not-allowed opacity-45 grayscale',
            )}
          >
            {selected && available && (
              <span className="service-channel-check" aria-hidden="true">
                <Check className="h-4 w-4" strokeWidth={2.5} />
              </span>
            )}
            <span className="service-channel-icon"><ChannelIcon channel={channel} /></span>
            <span className="service-channel-label">{channel}</span>
            <span className="sr-only">
              {!available ? 'Not currently available' : selected ? 'Selected' : 'Not selected'}
            </span>
          </button>
        );
      })}
    </div>
  );
}
