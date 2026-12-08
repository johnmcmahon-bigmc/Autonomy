import { Card } from '@/components/ui/card';
import { ArrowRight, Wand2, Bell } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export type ActivationStatus = 'active' | 'unlocked' | 'partial' | 'blocked' | 'stale' | 'not-configured';

const STATUS_DOT: Record<ActivationStatus, string> = {
  active: 'bg-[#53C59D]',
  unlocked: 'bg-[#594CE8]',
  partial: 'bg-[#F09C4B]',
  stale: 'bg-corp-violet-gray2',
  blocked: 'bg-[#C91E1C]',
  'not-configured': 'bg-corp-violet-gray',
};

const STATUS_LABEL: Record<ActivationStatus, string> = {
  active: 'Active',
  unlocked: 'Unlocked',
  partial: 'Partial',
  stale: 'Stale',
  blocked: 'Blocked',
  'not-configured': 'Not configured',
};

export interface ActivationNode {
  id: string;
  label: string;
  status: ActivationStatus;
  icon?: React.ComponentType<{ className?: string }>;
}

export interface ActivationMapProps {
  /** The current artefact (leftmost node). */
  source: ActivationNode;
  /** Downstream artefacts in the middle column. */
  downstream: ActivationNode[];
  /** Agents/outputs in the rightmost column. */
  agents: ActivationNode[];
  className?: string;
}

function NodePill({ node }: { node: ActivationNode }) {
  const Icon = node.icon;
  return (
    <div className="flex items-center gap-2 rounded-ds-12 border border-border bg-card px-3 py-2 shadow-card">
      <span className={cn('h-2 w-2 rounded-full shrink-0', STATUS_DOT[node.status])} />
      {Icon && <Icon className="h-3.5 w-3.5 text-corp-violet-dark3" />}
      <span className="text-xs font-[600] text-foreground truncate">{node.label}</span>
    </div>
  );
}

export function ActivationMap({ source, downstream, agents, className }: ActivationMapProps) {
  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-base font-[700] tracking-tight text-foreground">What this powers</h3>
          <p className="text-xs text-corp-violet-dark3 mt-0.5">
            Downstream artefacts and agents that depend on this intelligence.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.08em] font-[600] text-corp-violet-dark3">
          {(['active', 'partial', 'stale', 'blocked'] as ActivationStatus[]).map((s) => (
            <span key={s} className="flex items-center gap-1">
              <span className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOT[s])} /> {STATUS_LABEL[s]}
            </span>
          ))}
        </div>
      </header>

      <div className="grid grid-cols-[180px_24px_minmax(0,1fr)_24px_minmax(0,1fr)] gap-3 items-center">
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">Source</p>
          <NodePill node={source} />
        </div>

        <ArrowRight className="h-4 w-4 text-corp-violet-dark3 mx-auto" />

        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">Downstream artefacts</p>
          <div className="grid grid-cols-2 gap-2">
            {downstream.map((node) => (
              <NodePill key={node.id} node={node} />
            ))}
          </div>
        </div>

        <ArrowRight className="h-4 w-4 text-corp-violet-dark3 mx-auto" />

        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">Agents & outputs</p>
          <div className="grid grid-cols-2 gap-2">
            {agents.map((node) => (
              <NodePill key={node.id} node={node} />
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

export interface CompactActivationListProps {
  title?: string;
  items: ActivationNode[];
  className?: string;
}

export function CompactActivationList({ title = 'Activated in', items, className }: CompactActivationListProps) {
  return (
    <div className={cn('space-y-2', className)}>
      <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">{title}</p>
      <div className="flex items-center gap-1.5 flex-wrap">
        {items.map((item) => {
          const Icon = item.icon ?? Bell;
          return (
            <span
              key={item.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-corp-violet-white2 dark:bg-corp-violet-black px-2 py-0.5"
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOT[item.status])} />
              <Icon className="h-3 w-3 text-corp-violet-dark3" />
              <span className="text-[11px] font-[600] text-foreground">{item.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
