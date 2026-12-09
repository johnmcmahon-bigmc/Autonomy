import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Brain,
  Database,
  Flag,
  GitBranch,
  Loader2,
  Network,
  Send,
  ShieldCheck,
  UserCheck,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import type { StarDefinition } from '@/types/stars';

type CanvasNode = {
  id: string;
  type?: string;
  position?: { x?: number; y?: number };
  data?: Record<string, unknown>;
};

type CanvasEdge = {
  id?: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  data?: Record<string, unknown>;
};

const NODE_ICON: Record<string, LucideIcon> = {
  triggerNode: Workflow,
  conversationTriggerNode: Workflow,
  dataSourceNode: Database,
  intelligenceNode: Brain,
  thinkNode: Brain,
  policyGateNode: ShieldCheck,
  gatekeeperNode: UserCheck,
  conditionsNode: GitBranch,
  routerNode: GitBranch,
  intentRouterNode: GitBranch,
  systemUpdateNode: Network,
  deliveryNode: Send,
  conversationResponseNode: Send,
  conversationEscalationNode: UserCheck,
  endNode: Flag,
};

export function MobileProcedureOutline({
  star,
  onSave,
  onOpenVisual,
}: {
  star: StarDefinition;
  onSave?: (fields: Partial<StarDefinition>) => Promise<void>;
  onOpenVisual: () => void;
}) {
  const { toast } = useToast();
  const sourceNodes = (star.canvas_data?.nodes ?? []) as CanvasNode[];
  const edges = (star.canvas_data?.edges ?? []) as CanvasEdge[];
  const sortedSource = useMemo(() => sortNodes(sourceNodes), [sourceNodes]);
  const [nodes, setNodes] = useState<CanvasNode[]>(sortedSource);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setNodes(sortNodes((star.canvas_data?.nodes ?? []) as CanvasNode[]));
  }, [star.id, star.canvas_data]);

  async function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= nodes.length || saving) return;
    const next = [...nodes];
    [next[index], next[target]] = [next[target], next[index]];
    const positioned = next.map((node, nodeIndex) => ({
      ...node,
      position: {
        x: Number(node.position?.x ?? 0),
        y: nodeIndex * 180,
      },
    }));
    setNodes(positioned);
    if (!onSave) return;
    setSaving(true);
    try {
      await onSave({
        canvas_data: {
          ...(star.canvas_data ?? {}),
          nodes: positioned as NonNullable<StarDefinition['canvas_data']>['nodes'],
          edges: edges as NonNullable<StarDefinition['canvas_data']>['edges'],
        },
      });
      toast({ title: 'Flow order saved', description: 'The visual Canvas has been updated to match this outline.' });
    } catch (error) {
      setNodes(sortedSource);
      toast({ title: 'Could not reorder flow', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex h-full flex-col bg-mt-surface-sunken">
      <div className="border-b border-mt-border bg-white px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Mobile flow outline</p>
            <h1 className="mt-1 truncate text-lg font-semibold text-mt-ink">{star.name}</h1>
            <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Review the execution order and branches. Open the visual Canvas for detailed node configuration.</p>
          </div>
          <span className="shrink-0 rounded-full border border-mt-border bg-mt-surface-sunken px-2.5 py-1 text-xs text-mt-ink-muted">{nodes.length} nodes</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 pb-28">
        {nodes.length === 0 ? (
          <Card className="border-dashed p-8 text-center">
            <Workflow className="mx-auto h-7 w-7 text-mt-ink-subtle" />
            <p className="mt-3 text-sm font-semibold text-mt-ink">No nodes yet</p>
            <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Open the visual Canvas to add the first trigger, decision or system action.</p>
          </Card>
        ) : (
          <ol className="space-y-3">
            {nodes.map((node, index) => {
              const Icon = NODE_ICON[node.type ?? ''] ?? Workflow;
              const outgoing = edges.filter((edge) => edge.source === node.id);
              const branches = [...new Set(outgoing.map((edge) => edge.sourceHandle).filter(Boolean))] as string[];
              return (
                <li key={node.id}>
                  <Card className="overflow-hidden border-mt-border bg-white">
                    <div className="flex items-start gap-3 p-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mt-50 text-sm font-bold text-mt-accent-strong">{index + 1}</span>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-10 bg-mt-surface-sunken text-mt-ink-muted"><Icon className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-5 text-mt-ink">{nodeLabel(node)}</p>
                        <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-mt-ink-muted">{nodeTypeLabel(node.type)}</p>
                        {branches.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {branches.map((branch) => <span key={branch} className="rounded-full border border-mt-accent/20 bg-mt-accent/[0.05] px-2 py-0.5 text-[10px] font-medium text-mt-accent-strong">Branch: {humanise(branch)}</span>)}
                          </div>
                        )}
                        {outgoing.length > 0 && <p className="mt-2 text-[11px] text-mt-ink-subtle">Continues to {outgoing.length} {outgoing.length === 1 ? 'step' : 'steps'}</p>}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 border-t border-mt-border">
                      <button type="button" disabled={index === 0 || saving} onClick={() => void move(index, -1)} className="flex min-h-11 items-center justify-center gap-1.5 border-r border-mt-border text-xs font-medium text-mt-ink-muted hover:bg-mt-surface-sunken disabled:opacity-35"><ArrowUp className="h-4 w-4" /> Move earlier</button>
                      <button type="button" disabled={index === nodes.length - 1 || saving} onClick={() => void move(index, 1)} className="flex min-h-11 items-center justify-center gap-1.5 text-xs font-medium text-mt-ink-muted hover:bg-mt-surface-sunken disabled:opacity-35"><ArrowDown className="h-4 w-4" /> Move later</button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-mt-border bg-white/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl md:absolute">
        <Button className="w-full" onClick={onOpenVisual} disabled={saving}>{saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Network className="mr-1.5 h-4 w-4" />} Open visual Canvas</Button>
      </div>
    </div>
  );
}

function sortNodes(nodes: CanvasNode[]): CanvasNode[] {
  return [...nodes].sort((left, right) => {
    const y = Number(left.position?.y ?? 0) - Number(right.position?.y ?? 0);
    if (y !== 0) return y;
    return Number(left.position?.x ?? 0) - Number(right.position?.x ?? 0);
  });
}

function nodeLabel(node: CanvasNode): string {
  const data = node.data ?? {};
  const candidates = [data.label, data.name, data.title, data.connectorName, data.systemName, data.provider, data.action];
  const selected = candidates.find((value) => typeof value === 'string' && value.trim());
  return selected ? String(selected) : nodeTypeLabel(node.type);
}

function nodeTypeLabel(type?: string): string {
  if (!type) return 'Procedure step';
  return humanise(type.replace(/Node$/, ''));
}

function humanise(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ').replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
