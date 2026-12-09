import { useState } from 'react';
import { XCircle, Clock, AlertTriangle, ChevronDown, ChevronRight } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useStarExecutions } from '@/hooks/useStarExecutions';
import { formatDistanceToNow } from 'date-fns';
import type { StarExecution } from '@/types/stars';

const statusConfig: Record<string, { icon: React.ReactNode; color: string }> = {
  queued: { icon: <Clock className="h-3.5 w-3.5" />, color: 'bg-muted text-muted-foreground' },
  running: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, color: 'bg-[#0D4BA8]/20 text-[#0D4BA8]' },
  awaiting_approval: { icon: <AlertTriangle className="h-3.5 w-3.5" />, color: 'bg-[#594CE8]/20 text-[#594CE8]' },
  approved: { icon: <VeeCircleCheck className="h-3.5 w-3.5" />, color: 'bg-[#52c49d]/20 text-[#52c49d]' },
  completed: { icon: <VeeCircleCheck className="h-3.5 w-3.5" />, color: 'bg-[#52c49d]/20 text-[#52c49d]' },
  failed: { icon: <XCircle className="h-3.5 w-3.5" />, color: 'bg-[#c9201d]/20 text-[#c9201d]' },
};

export function StarExecutionLog() {
  const { executions, isLoading, approveExecution } = useStarExecutions();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center py-8 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading executions…</div>;
  }

  if (executions.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Clock className="h-8 w-8 mx-auto mb-3 opacity-40" />
        <p className="text-sm">No executions yet. STARs will appear here once triggered.</p>
      </div>
    );
  }

  return (
    <div className="rounded-ds-12 border border-border/50 overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-8"></TableHead>
            <TableHead>STAR</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Time</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {executions.map((exec: StarExecution) => {
            const cfg = statusConfig[exec.status] ?? statusConfig.queued;
            const starName = (exec.star_definitions as any)?.name ?? 'Unknown';
            const isExpanded = expandedIds.has(exec.id);
            const hasOutputs = exec.outputs && Object.keys(exec.outputs).length > 0;
            const nodeFailureCount = exec.status === 'completed' && exec.outputs
              ? Object.values(exec.outputs as Record<string, any>).filter(v => v?.status === 'error').length
              : 0;

            return (
              <>
                <TableRow key={exec.id} className={hasOutputs ? 'cursor-pointer' : ''} onClick={() => hasOutputs && toggleExpand(exec.id)}>
                  <TableCell className="w-8 pr-0">
                    {hasOutputs && (
                      isExpanded
                        ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        : <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                  </TableCell>
                  <TableCell className="font-medium text-foreground">{starName}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary" className={`gap-1 ${cfg.color}`}>
                        {cfg.icon}
                        <span className="capitalize">{exec.status.replace('_', ' ')}</span>
                      </Badge>
                      {nodeFailureCount > 0 && (
                        <Badge variant="secondary" className="gap-1 bg-[#594CE8]/20 text-[#594CE8]">
                          <AlertTriangle className="h-3 w-3" />
                          {nodeFailureCount} node{nodeFailureCount > 1 ? 's' : ''} failed
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatDistanceToNow(new Date(exec.created_at), { addSuffix: true })}
                  </TableCell>
                  <TableCell className="text-right">
                    {exec.status === 'awaiting_approval' && (
                      <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button size="sm" variant="outline" onClick={() => approveExecution.mutate({ id: exec.id, decision: 'rejected' })}>
                          Reject
                        </Button>
                        <Button size="sm" onClick={() => approveExecution.mutate({ id: exec.id, decision: 'approved' })}>
                          Approve
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
                {isExpanded && hasOutputs && (
                  <TableRow key={`${exec.id}-outputs`}>
                    <TableCell colSpan={5} className="bg-muted/30 p-4">
                      <div className="space-y-3">
                        {Object.entries(exec.outputs as Record<string, any>).map(([key, value]) => (
                          <div key={key} className="rounded-ds-8 border border-border/50 bg-card/50 p-3">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-xs font-medium text-foreground">{(value as any)?.label || key}</span>
                              <Badge variant="outline" className="text-[10px] h-5">
                                {(value as any)?.status || 'unknown'}
                              </Badge>
                            </div>
                            {(value as any)?.content && (
                              <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono max-h-64 overflow-y-auto">
                                {(value as any).content}
                              </pre>
                            )}
                            {(value as any)?.message && (
                              <p className="text-xs text-muted-foreground">{(value as any).message}</p>
                            )}
                            {(value as any)?.error && (
                              <p className="text-xs text-destructive">{(value as any).error}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
