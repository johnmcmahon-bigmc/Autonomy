import type { ComponentType } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface AltStartCardProps {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  ctaLabel: string;
  active: boolean;
  onClick: () => void;
}

// PRD 0 — compact card for "Or start without evidence" entry points
// (Sample Template, Manual Setup). Same border pattern as
// EvidenceSourceCard so the active state reads consistently across
// the wizard, but visually lighter so it doesn't compete with the
// evidence sources.
export function AltStartCard({
  icon: Icon,
  title,
  description,
  ctaLabel,
  active,
  onClick,
}: AltStartCardProps) {
  return (
    <Card
      className={cn(
        'bg-card/60 backdrop-blur-sm border transition-colors',
        active ? 'border-corp-accent/60' : 'border-border/50',
      )}
    >
      <CardContent className="p-3">
        <button
          type="button"
          onClick={onClick}
          className="w-full flex items-center gap-3 text-left"
        >
          <Icon className="w-4 h-4 text-corp-accent shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-foreground truncate">{title}</p>
            <p className="text-xs text-corp-violet-dark3 truncate">{description}</p>
          </div>
          <span className="text-xs font-semibold text-corp-accent shrink-0">{ctaLabel} →</span>
        </button>
      </CardContent>
    </Card>
  );
}
