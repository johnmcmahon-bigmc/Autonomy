import type { ComponentType, ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface EvidenceSourceCardProps {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  /** Active when the card has contributed evidence (URL filled,
   *  docs uploaded, CRM connected, template/manual chosen). */
  active: boolean;
  /** Optional badge in the top-right (e.g. "HubSpot", "Connected"). */
  badge?: ReactNode;
  children: ReactNode;
}

// The single source-card primitive for the wizard. Every evidence-source
// card in Step 1 goes through this — same wrapper className, same active
// border, same icon-tile placement, same badge slot. Per PRD 0.
export function EvidenceSourceCard({
  icon: Icon,
  title,
  description,
  active,
  badge,
  children,
}: EvidenceSourceCardProps) {
  return (
    <Card
      className={cn(
        'bg-card/60 backdrop-blur-sm border transition-colors',
        active ? 'border-corp-accent/60' : 'border-border/50',
      )}
    >
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] bg-corp-violet-light/40 shrink-0">
              <Icon className="w-4 h-4 text-corp-accent" />
            </span>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-foreground truncate">{title}</h4>
              <p className="text-xs text-corp-violet-dark3">{description}</p>
            </div>
          </div>
          {badge}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}
