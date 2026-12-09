import { useMemo } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Coins } from 'lucide-react';
import {
  estimateNodeCost,
  formatAgentEstimateLabel,
  type AgentRunEstimate,
} from '@/lib/billing/creditEstimator';

interface CostSummaryPanelProps {
  /** Live React Flow nodes — the panel always reflects the canvas as-edited. */
  nodes: Array<{ id?: string; type?: string; data?: Record<string, unknown> }>;
  /** Optional schedule-aware label, e.g. "Runs weekly". When set, monthly impact is shown. */
  scheduleLabel?: string;
  /** Approximate runs per month if scheduleLabel is set. */
  estimatedRunsPerMonth?: number;
}

// Persistent canvas-level cost summary (PRD §26.2). Recomputes on every
// node edit. Tooltip carries the per-category breakdown.
export function CostSummaryPanel({ nodes, scheduleLabel, estimatedRunsPerMonth }: CostSummaryPanelProps) {
  const estimate = useMemo<AgentRunEstimate>(() => {
    const breakdown = { connective: 0, reasoning: 0, premium_data: 0, premium_delivery: 0, generative_assets: 0 };
    const list: AgentRunEstimate['nodes'] = [];
    for (const n of nodes) {
      const e = estimateNodeCost(n);
      breakdown[e.category] += e.credits;
      list.push({ nodeId: n.id ?? '', nodeType: n.type ?? '', label: undefined, estimate: e });
    }
    const total = breakdown.connective + breakdown.reasoning + breakdown.premium_data + breakdown.premium_delivery + breakdown.generative_assets;
    const hasEstimate = list.some((n) => n.estimate.mode === 'estimate');
    const free = list.filter((n) => n.estimate.mode === 'free' || n.estimate.credits === 0).length;
    return {
      credits: total,
      mode: total === 0 ? 'free' : hasEstimate ? 'estimate' : 'fixed',
      breakdown,
      nodes: list,
      freeNodeCount: free,
      paidNodeCount: list.length - free,
    };
  }, [nodes]);

  const monthlyCredits = scheduleLabel && estimatedRunsPerMonth
    ? estimate.credits * estimatedRunsPerMonth
    : null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FF] px-2.5 py-1 text-xs font-medium text-[#594CE8]"
            aria-label={`Estimated cost per run: ${formatAgentEstimateLabel(estimate)}`}
          >
            <Coins className="h-3 w-3" aria-hidden />
            <span>{formatAgentEstimateLabel(estimate)} / run</span>
          </span>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="text-xs leading-relaxed">
          <div className="space-y-1">
            <div className="font-semibold">{formatAgentEstimateLabel(estimate)} per run</div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
              <span className="opacity-80">Connective</span>
              <span className="text-right">{estimate.breakdown.connective}</span>
              <span className="opacity-80">Reasoning</span>
              <span className="text-right">{estimate.breakdown.reasoning}</span>
              <span className="opacity-80">Premium data</span>
              <span className="text-right">{estimate.breakdown.premium_data}</span>
              <span className="opacity-80">Premium delivery</span>
              <span className="text-right">{estimate.breakdown.premium_delivery}</span>
              <span className="opacity-80">Generative assets</span>
              <span className="text-right">{estimate.breakdown.generative_assets}</span>
            </div>
            <div className="pt-1 opacity-70">
              {estimate.freeNodeCount} free • {estimate.paidNodeCount} paid {estimate.paidNodeCount === 1 ? 'node' : 'nodes'}
            </div>
            {monthlyCredits != null ? (
              <div className="pt-1 border-t border-white/20">
                <span className="opacity-80">{scheduleLabel}</span>{' '}
                <span className="font-semibold">~{monthlyCredits.toLocaleString()} credits/month</span>
              </div>
            ) : null}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
