import { cn } from '@/lib/utils';
import { ArrowDown, Zap, ClipboardList, ShieldCheck, Plug, CheckCircle2 } from 'lucide-react';
import { GitBranch, Send } from '@/components/icons/ds';
import type { LucideIcon } from 'lucide-react';
import type { Procedure, ProcedureNode } from '@/data/autonomy';

const KIND_ICON: Record<ProcedureNode['kind'], LucideIcon> = {
  trigger: Zap,
  capture: ClipboardList,
  policy: ShieldCheck,
  decision: GitBranch,
  connector: Plug,
  notify: Send,
  outcome: CheckCircle2,
};

const KIND_TONE: Record<ProcedureNode['kind'], string> = {
  trigger: 'bg-mt-accent/10 text-mt-accent-strong border-mt-accent/25',
  capture: 'bg-mt-ink/5 text-mt-ink border-mt-border',
  policy: 'bg-mt-warn/10 text-mt-warn border-mt-warn/25',
  decision: 'bg-[hsl(var(--corp-blu))]/10 text-[hsl(var(--corp-blu))] border-[hsl(var(--corp-blu))]/25',
  connector: 'bg-mt-ink/5 text-mt-ink border-mt-border',
  notify: 'bg-mt-ink/5 text-mt-ink border-mt-border',
  outcome: 'bg-mt-accent/10 text-mt-accent-strong border-mt-accent/25',
};

/**
 * ProcedureGraph — vertical DAG rendering (canonical, PRD-06). Deliberately
 * simple: shows the shape of a procedure without a full canvas library.
 */
export function ProcedureGraph({ procedure }: { procedure: Procedure }) {
  return (
    <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-4">
      <ol className="flex flex-col items-stretch gap-2">
        {procedure.nodes.map((n, i) => {
          const Icon = KIND_ICON[n.kind];
          return (
            <li key={n.id} className="flex flex-col items-center">
              <div className={cn(
                'w-full max-w-md rounded-ds-10 border px-3 py-2.5 flex items-center gap-3',
                KIND_TONE[n.kind],
              )}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-tight truncate">{n.label}</p>
                  <p className="text-[11px] opacity-70 truncate">{n.detail}</p>
                </div>
                <span className="text-[10px] uppercase tracking-wide opacity-70">{n.kind}</span>
              </div>
              {i < procedure.nodes.length - 1 && (
                <ArrowDown className="h-4 w-4 text-mt-ink-subtle my-1" aria-hidden />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
