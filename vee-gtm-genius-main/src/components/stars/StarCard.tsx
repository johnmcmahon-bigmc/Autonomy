import { Clock, Globe, Hand, ArrowRight, Trash2, Play } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { StarDefinition } from '@/types/stars';

const directionLabels: Record<string, string> = {
  product_to_sales: 'Product → Sales',
  sales_to_product: 'Sales → Product',
  marketing_to_product: 'Marketing → Product',
  product_to_marketing: 'Product → Marketing',
  cross_functional: 'Cross-functional',
};

const directionColors: Record<string, string> = {
  product_to_sales: 'bg-[#0D4BA8]/20 text-[#0D4BA8] border-[#0D4BA8]/30',
  sales_to_product: 'bg-[#52c49d]/20 text-[#52c49d] border-[#52c49d]/30',
  marketing_to_product: 'bg-[#594CE8]/20 text-[#594CE8] border-[#594CE8]/30',
  product_to_marketing: 'bg-[#594CE8]/20 text-[#594CE8] border-[#594CE8]/30',
  cross_functional: 'bg-muted text-muted-foreground border-border',
};

const triggerIcons: Record<string, React.ReactNode> = {
  webhook: <Globe className="h-3.5 w-3.5" />,
  schedule: <Clock className="h-3.5 w-3.5" />,
  manual: <Hand className="h-3.5 w-3.5" />,
  event: <CustomBoltIcon className="h-3.5 w-3.5" color="currentColor" />,
};

const autonomyColors: Record<string, string> = {
  auto: 'bg-[#52c49d]/20 text-[#52c49d]',
  notify: 'bg-[#594CE8]/20 text-[#594CE8]',
  approve: 'bg-[#c9201d]/20 text-[#c9201d]',
};

interface StarCardProps {
  star: StarDefinition;
  onToggle: (id: string, enabled: boolean) => void;
  onDelete: (id: string) => void;
  onExecute?: (id: string) => void;
  isExecuting?: boolean;
}

export function StarCard({ star, onToggle, onDelete, onExecute, isExecuting }: StarCardProps) {
  return (
    <div className="group relative rounded-ds-16 border border-border/50 bg-card/50 backdrop-blur-sm p-5 hover:border-primary/30 transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <h3 className="text-base font-semibold text-foreground truncate">{star.name}</h3>
            <Switch
              checked={star.enabled}
              onCheckedChange={(checked) => onToggle(star.id, checked)}
              className="shrink-0"
            />
          </div>
          {star.description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{star.description}</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={directionColors[star.direction]}>
              {directionLabels[star.direction]}
            </Badge>
            <Badge variant="outline" className="gap-1 border-border/50">
              {triggerIcons[star.trigger_type]}
              <span className="capitalize">{star.trigger_type}</span>
            </Badge>
            <Badge variant="secondary" className={autonomyColors[star.autonomy_level]}>
              {star.autonomy_level}
            </Badge>
          </div>

          {star.action_chain && (star.action_chain as any[]).length > 0 && (
            <div className="flex items-center gap-1.5 mt-3 text-xs text-muted-foreground">
              {(star.action_chain as any[]).map((step: any, i: number) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ArrowRight className="h-3 w-3" />}
                  <span className="bg-muted/50 px-2 py-0.5 rounded-md">{step.label}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onExecute && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-primary"
                  onClick={() => onExecute(star.id)}
                  disabled={isExecuting || !star.enabled}
                >
                  {isExecuting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Run Now</TooltipContent>
            </Tooltip>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
            onClick={() => onDelete(star.id)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
