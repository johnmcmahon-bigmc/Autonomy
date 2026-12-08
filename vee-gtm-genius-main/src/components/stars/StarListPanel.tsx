import { useState } from 'react';
import { Plus, Search, Clock, XCircle } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useStarExecutions } from '@/hooks/useStarExecutions';
import { formatDistanceToNow } from 'date-fns';
import type { StarDefinition, StarExecution } from '@/types/stars';
import { cn } from '@/lib/utils';
import { directionColors } from './starUtils';
import { RunningDots } from './RunningDots';

const directionLabels: Record<string, string> = {
  product_to_sales: 'P→S',
  sales_to_product: 'S→P',
  marketing_to_product: 'M→P',
  product_to_marketing: 'P→M',
  cross_functional: 'X-fn',
};

const execStatusIcons: Record<string, React.ReactNode> = {
  completed: <VeeCircleCheck className="h-3 w-3 text-[#52c49d]" />,
  failed: <XCircle className="h-3 w-3 text-[#c9201d]" />,
  running: <RunningDots />,
  awaiting_async: <RunningDots />,
  queued: <Clock className="h-3 w-3 text-muted-foreground" />,
  awaiting_approval: <Clock className="h-3 w-3 text-[#594CE8]" />,
};

interface StarListPanelProps {
  stars: StarDefinition[];
  isLoading: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onCreate: () => void;
}

export function StarListPanel({ stars, isLoading, selectedId, onSelect, onToggle, onCreate }: StarListPanelProps) {
  const [search, setSearch] = useState('');
  const { executions } = useStarExecutions();

  const filtered = stars.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  const recentExecs = (executions ?? []).slice(0, 5);

  return (
    <div className="flex flex-col h-full border-r border-border/50 bg-card/30 backdrop-blur-sm">
      {/* Header */}
      <div className="p-4 space-y-3 border-b border-border/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CustomBoltIcon className="h-4 w-4 text-primary" color="currentColor" />
            <span className="font-semibold text-foreground text-sm">STARs</span>
            <Badge variant="muted" className="text-[10px] h-5 px-1.5">{stars.length}</Badge>
          </div>
          <Button size="sm" onClick={onCreate} className="h-7 px-2 gap-1">
            <Plus className="h-3 w-3" /> New
          </Button>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search STARs…"
            className="h-8 pl-8 text-xs bg-background/50"
          />
        </div>
      </div>

      {/* STAR List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-0.5">
          {isLoading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-xs text-muted-foreground">
                {stars.length === 0 ? 'No STARs yet' : 'No matches'}
              </p>
            </div>
          ) : (
            filtered.map(star => (
              <button
                key={star.id}
                onClick={() => onSelect(star.id)}
                className={cn(
                  'w-full text-left rounded-ds-8 px-3 py-2.5 transition-all duration-150',
                  'hover:bg-accent/50',
                  selectedId === star.id
                    ? 'bg-primary/10 border border-primary/20'
                    : 'border border-transparent'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground truncate">{star.name}</span>
                  <Switch
                    checked={star.enabled}
                    onCheckedChange={checked => {
                      // Prevent selection toggle
                      onToggle(star.id, checked);
                    }}
                    onClick={e => e.stopPropagation()}
                    className="shrink-0 scale-75"
                  />
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  <Badge variant="outline" className={cn('text-[10px] h-4 px-1.5 py-0', directionColors[star.direction])}>
                    {directionLabels[star.direction]}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground capitalize">{star.trigger_type}</span>
                </div>
              </button>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Recent Executions */}
      {recentExecs.length > 0 && (
        <div className="border-t border-border/50 p-3">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Recent Runs</p>
          <div className="space-y-1.5">
            {recentExecs.map((exec: StarExecution) => (
              <div key={exec.id} className="flex items-center gap-2 text-xs">
                {execStatusIcons[exec.status] ?? execStatusIcons.queued}
                <span className="text-foreground truncate flex-1">
                  {(exec.star_definitions as any)?.name ?? 'Unknown'}
                </span>
                <span className="text-muted-foreground text-[10px] shrink-0">
                  {formatDistanceToNow(new Date(exec.created_at), { addSuffix: true })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
