import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface IntelligenceInsightCardProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  metric?: { label: string; value: string };
  tone?: 'accent' | 'success' | 'warning' | 'danger' | 'info';
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
  onClick?: () => void;
  trailing?: React.ReactNode;
}

const TONES = {
  accent: {
    surface: 'bg-[#594CE8]/8 border-[#594CE8]/20',
    icon: 'bg-[#594CE8] text-[#F8F8FF]',
    eyebrow: 'text-[#594CE8]',
  },
  success: {
    surface: 'bg-[#53C59D]/10 border-[#53C59D]/30',
    icon: 'bg-[#53C59D] text-[#F8F8FF]',
    eyebrow: 'text-[#2E8B72]',
  },
  warning: {
    surface: 'bg-[#F09C4B]/10 border-[#F09C4B]/30',
    icon: 'bg-[#F09C4B] text-[#F8F8FF]',
    eyebrow: 'text-[#A06A2E]',
  },
  danger: {
    surface: 'bg-[#C91E1C]/8 border-[#C91E1C]/25',
    icon: 'bg-[#C91E1C] text-[#F8F8FF]',
    eyebrow: 'text-[#C91E1C]',
  },
  info: {
    surface: 'bg-[#0D4BA8]/8 border-[#0D4BA8]/25',
    icon: 'bg-[#0D4BA8] text-[#F8F8FF]',
    eyebrow: 'text-[#0D4BA8]',
  },
} as const;

export function IntelligenceInsightCard({
  eyebrow,
  title,
  subtitle,
  metric,
  tone = 'accent',
  icon: Icon,
  className,
  onClick,
  trailing,
}: IntelligenceInsightCardProps) {
  const palette = TONES[tone];
  return (
    <Card
      onClick={onClick}
      className={cn(
        'p-4 border space-y-3 transition-all',
        palette.surface,
        onClick && 'cursor-pointer hover:shadow-card-lg hover:-translate-y-0.5',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          {Icon && (
            <span className={cn('flex h-7 w-7 items-center justify-center rounded-ds-8', palette.icon)}>
              <Icon className="h-3.5 w-3.5" />
            </span>
          )}
          <p className={cn('text-[10px] uppercase tracking-[0.12em] font-[700]', palette.eyebrow)}>
            {eyebrow}
          </p>
        </div>
        {trailing}
      </div>

      <div className="space-y-1">
        <h4 className="text-base font-[700] tracking-tight text-foreground leading-tight">{title}</h4>
        {subtitle && <p className="text-xs text-corp-violet-dark3 leading-relaxed">{subtitle}</p>}
      </div>

      {metric && (
        <div className="pt-2 border-t border-border/60">
          <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">{metric.label}</p>
          <p className="text-xl font-[800] text-foreground mt-0.5">{metric.value}</p>
        </div>
      )}
    </Card>
  );
}
