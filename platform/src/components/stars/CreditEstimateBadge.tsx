import { Coins } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  formatAgentEstimateLabel,
  formatNodeCostLabel,
  type AgentRunEstimate,
  type NodeCostEstimate,
} from '@/lib/billing/creditEstimator';

interface AgentBadgeProps {
  estimate: AgentRunEstimate;
  variant?: 'compact' | 'detailed';
  className?: string;
}

// Compact + detailed credit estimate chips per PRD §23.6.
//   compact:  "40 credits" / "~40 credits" / "From 40 credits" / "0 credits"
//   detailed: same with a tooltip-style breakdown (connective / reasoning / …)
export function AgentCreditEstimateBadge({ estimate, variant = 'compact', className }: AgentBadgeProps) {
  const label = formatAgentEstimateLabel(estimate);
  const isFree = estimate.credits === 0;
  const tone = isFree ? 'text-[#52c49d]' : 'text-[#594CE8]';
  const bg = isFree ? 'bg-[#E6F7EF]' : 'bg-[#F5F3FF]';

  const chip = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${bg} ${tone} ${className ?? ''}`}
      aria-label={`Estimated cost: ${label}`}
    >
      <Coins className="h-3 w-3" aria-hidden />
      <span>{label}</span>
    </span>
  );

  if (variant === 'compact') return chip;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{chip}</TooltipTrigger>
        <TooltipContent side="top" className="text-xs leading-relaxed">
          <Breakdown estimate={estimate} />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function Breakdown({ estimate }: { estimate: AgentRunEstimate }) {
  const rows: Array<[string, number]> = [
    ['Connective tissue', estimate.breakdown.connective],
    ['Reasoning (AI)', estimate.breakdown.reasoning],
    ['Premium data', estimate.breakdown.premium_data],
    ['Premium delivery', estimate.breakdown.premium_delivery],
    ['Generative assets', estimate.breakdown.generative_assets],
  ];
  return (
    <div className="space-y-1">
      <div className="font-semibold">{formatAgentEstimateLabel(estimate)} per run</div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <span className="opacity-80">{label}</span>
            <span className="text-right">{value} credits</span>
          </div>
        ))}
      </div>
      <div className="pt-1 opacity-70">
        {estimate.freeNodeCount} free • {estimate.paidNodeCount} paid {estimate.paidNodeCount === 1 ? 'node' : 'nodes'}
      </div>
    </div>
  );
}

// ── Per-node badge (used in canvas + run modal step list) ────────────────
interface NodeBadgeProps {
  estimate: NodeCostEstimate;
  className?: string;
}

export function NodeCreditEstimateBadge({ estimate, className }: NodeBadgeProps) {
  const label = formatNodeCostLabel(estimate);
  const isFree = estimate.credits === 0;
  const tone = isFree ? 'text-[#52c49d]' : 'text-[#594CE8]';
  const bg = isFree ? 'bg-[#E6F7EF]' : 'bg-[#F5F3FF]';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${bg} ${tone} ${className ?? ''}`}
      aria-label={`Node cost: ${label}`}
    >
      <Coins className="h-2.5 w-2.5" aria-hidden />
      <span>{label}</span>
    </span>
  );
}
