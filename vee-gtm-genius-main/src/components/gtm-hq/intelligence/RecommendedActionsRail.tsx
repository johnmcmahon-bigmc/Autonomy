import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowRight, Wand2, Lightbulb } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export interface RecommendedAction {
  id: string;
  title: string;
  description?: string;
  impact?: 'high' | 'medium' | 'low';
  icon?: React.ComponentType<{ className?: string }>;
  onRun?: () => void;
  cta?: string;
}

const IMPACT_TONES = {
  high: 'bg-[#594CE8] text-[#F8F8FF]',
  medium: 'bg-[#0D4BA8] text-[#F8F8FF]',
  low: 'bg-corp-violet-light text-corp-violet-dark3',
} as const;

export interface RecommendedActionsRailProps {
  title?: string;
  subtitle?: string;
  actions: RecommendedAction[];
  insight?: { title: string; body: string };
  className?: string;
}

export function RecommendedActionsRail({
  title = 'Recommended Next Actions',
  subtitle = 'Prioritised by Vee from the evidence in your workspace.',
  actions,
  insight,
  className,
}: RecommendedActionsRailProps) {
  return (
    <div className={cn('space-y-4', className)}>
      <header className="space-y-1">
        <h3 className="text-base font-[700] tracking-tight text-foreground">{title}</h3>
        {subtitle && <p className="text-xs text-corp-violet-dark3">{subtitle}</p>}
      </header>

      <div className="space-y-2.5">
        {actions.map((action, idx) => {
          const Icon = action.icon ?? Wand2;
          const impact = action.impact ?? 'medium';
          return (
            <Card
              key={action.id}
              className="group p-3.5 hover:shadow-card-lg transition-shadow cursor-pointer border-border"
              onClick={action.onRun}
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-8 bg-[#594CE8]/10 text-[#594CE8]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-[600] text-foreground truncate">{action.title}</h4>
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[9px] font-[700] uppercase tracking-[0.1em]',
                        IMPACT_TONES[impact],
                      )}
                    >
                      {impact}
                    </span>
                  </div>
                  {action.description && (
                    <p className="text-xs text-corp-violet-dark3 mt-1 leading-relaxed line-clamp-2">
                      {action.description}
                    </p>
                  )}
                </div>
                <ArrowRight className="h-4 w-4 text-corp-violet-dark3 group-hover:text-[#594CE8] group-hover:translate-x-0.5 transition-all shrink-0" />
              </div>
            </Card>
          );
        })}
      </div>

      {insight && (
        <Card className="p-4 bg-gradient-to-br from-[#594CE8]/10 via-[#0D4BA8]/5 to-transparent border-[#594CE8]/30">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#594CE8] text-[#F8F8FF]">
              <Lightbulb className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-[#594CE8] mb-1">
                AI Insight
              </p>
              <h4 className="text-sm font-[600] text-foreground mb-1">{insight.title}</h4>
              <p className="text-xs text-corp-violet-dark3 leading-relaxed">{insight.body}</p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
