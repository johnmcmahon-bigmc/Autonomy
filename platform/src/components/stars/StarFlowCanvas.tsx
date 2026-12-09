import { useMemo } from 'react';
import { Database, Cpu, Send, Clock, Globe, Hand, Play, Trash2 } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { StarDefinition, ActionChainStep } from '@/types/stars';
import { cn } from '@/lib/utils';

const triggerIcons: Record<string, React.ReactNode> = {
  webhook: <Globe className="h-4 w-4" />,
  schedule: <Clock className="h-4 w-4" />,
  manual: <Hand className="h-4 w-4" />,
  event: <CustomBoltIcon className="h-4 w-4" color="currentColor" />,
};

const directionLabels: Record<string, string> = {
  product_to_sales: 'Product → Sales',
  sales_to_product: 'Sales → Product',
  marketing_to_product: 'Marketing → Product',
  product_to_marketing: 'Product → Marketing',
  cross_functional: 'Cross-functional',
};

interface FlowNode {
  id: string;
  type: 'trigger' | 'context' | 'action' | 'delivery';
  label: string;
  sublabel?: string;
  icon: React.ReactNode;
  items?: string[];
}

function buildNodes(star: StarDefinition): FlowNode[] {
  const nodes: FlowNode[] = [];

  // Trigger
  const triggerSub = star.trigger_type === 'schedule'
    ? (star.trigger_config as any)?.cron || 'Cron'
    : star.trigger_type === 'webhook' || star.trigger_type === 'event'
      ? (star.trigger_config as any)?.source || star.trigger_type
      : 'Manual trigger';
  nodes.push({
    id: 'trigger',
    type: 'trigger',
    label: 'Trigger',
    sublabel: triggerSub,
    icon: triggerIcons[star.trigger_type] ?? <CustomBoltIcon className="h-4 w-4" color="currentColor" />,
  });

  // Context
  if (star.context_scope.length > 0) {
    nodes.push({
      id: 'context',
      type: 'context',
      label: 'Data Sources',
      icon: <Database className="h-4 w-4" />,
      items: star.context_scope.map(s => s.replace(/_/g, ' ')),
    });
  }

  // Actions
  const chain = star.action_chain as ActionChainStep[];
  if (chain.length > 0) {
    chain.forEach((step, i) => {
      nodes.push({
        id: `action-${i}`,
        type: 'action',
        label: step.label,
        icon: <Cpu className="h-4 w-4" />,
      });
    });
  }

  // Delivery
  if (star.delivery_channels.length > 0) {
    nodes.push({
      id: 'delivery',
      type: 'delivery',
      label: 'Deliver',
      icon: <Send className="h-4 w-4" />,
      items: star.delivery_channels,
    });
  }

  return nodes;
}

const nodeStyles: Record<string, string> = {
  trigger: 'border-primary/40 bg-primary/5',
  context: 'border-[#0D4BA8]/40 bg-[#0D4BA8]/5',
  action: 'border-[#594CE8]/40 bg-[#594CE8]/5',
  delivery: 'border-[#52c49d]/40 bg-[#52c49d]/5',
};

const iconWrapStyles: Record<string, string> = {
  trigger: 'bg-primary/15 text-primary',
  context: 'bg-[#0D4BA8]/15 text-[#0D4BA8]',
  action: 'bg-[#594CE8]/15 text-[#594CE8]',
  delivery: 'bg-[#52c49d]/15 text-[#52c49d]',
};

interface StarFlowCanvasProps {
  star: StarDefinition;
  onExecute?: (id: string) => void;
  onDelete?: (id: string) => void;
  isExecuting?: boolean;
}

export function StarFlowCanvas({ star, onExecute, onDelete, isExecuting }: StarFlowCanvasProps) {
  const nodes = useMemo(() => buildNodes(star), [star]);

  return (
    <div className="flex flex-col h-full">
      {/* Star header bar */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border/50">
        <div>
          <h2 className="text-lg font-semibold text-foreground leading-tight">{star.name}</h2>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline" className="text-[11px]">{directionLabels[star.direction]}</Badge>
            <Badge variant="muted" className="text-[11px] capitalize">{star.autonomy_level}</Badge>
            {star.description && (
              <span className="text-xs text-muted-foreground truncate max-w-[300px]">{star.description}</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onExecute && (
            <Button
              size="sm"
              onClick={() => onExecute(star.id)}
              disabled={isExecuting || !star.enabled}
              className="gap-1.5"
            >
              {isExecuting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Run Now
            </Button>
          )}
          {onDelete && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onDelete(star.id)}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Canvas area */}
      <div className="flex-1 flex items-center justify-center p-8 overflow-auto">
        <div className="relative flex items-center gap-0">
          {nodes.map((node, i) => (
            <div key={node.id} className="flex items-center">
              {/* Connector line */}
              {i > 0 && (
                <svg width="48" height="2" className="shrink-0">
                  <line
                    x1="0" y1="1" x2="48" y2="1"
                    stroke="hsl(var(--primary))"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    opacity="0.4"
                  />
                  {/* Arrow */}
                  <polygon
                    points="42,0 48,1 42,2"
                    fill="hsl(var(--primary))"
                    opacity="0.5"
                  />
                </svg>
              )}

              {/* Node */}
              <div
                className={cn(
                  'relative rounded-ds-12 border-2 p-4 min-w-[160px] max-w-[200px] transition-all duration-200',
                  'hover:shadow-card hover:scale-[1.02]',
                  nodeStyles[node.type]
                )}
              >
                {/* Icon badge */}
                <div className={cn(
                  'w-8 h-8 rounded-ds-8 flex items-center justify-center mb-3',
                  iconWrapStyles[node.type]
                )}>
                  {node.icon}
                </div>

                <p className="text-xs font-semibold text-foreground leading-tight">{node.label}</p>
                {node.sublabel && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">{node.sublabel}</p>
                )}

                {node.items && node.items.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {node.items.map((item, j) => (
                      <span
                        key={j}
                        className="text-[10px] bg-background/60 border border-border/50 rounded-md px-1.5 py-0.5 text-muted-foreground capitalize"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
