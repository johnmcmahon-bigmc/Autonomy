import { Coins, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { estimateAgentRunCredits, formatAgentEstimateLabel } from '@/lib/billing/creditEstimator';
import type { StarDefinition } from '@/types/stars';

interface PostRunReceiptProps {
  star: StarDefinition;
  /** Number of output steps that completed (for the "X integration actions were free" line). */
  completedStepCount?: number;
}

// Post-run receipt per PRD §26.4 + §25 — reinforces "logic, syncing,
// routing and formatting are free; cognition and premium outcomes consume
// credits". Actual per-execution credit ledger lives in
// subscription_credit_ledger and is surfaced on /settings/billing.
export function PostRunReceipt({ star, completedStepCount }: PostRunReceiptProps) {
  const estimate = estimateAgentRunCredits(star);

  return (
    <div className="rounded-[12px] border border-[#E1DBFF] bg-gradient-to-br from-[#F5F3FF] to-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#594CE8]/10 text-[#594CE8]">
            <Coins className="h-3.5 w-3.5" />
          </span>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-[#594CE8]">Run receipt</div>
            <div className="mt-1 text-sm font-semibold text-[#10141A]">
              {formatAgentEstimateLabel(estimate)} estimated for this run
            </div>
            <div className="mt-1 text-xs text-[#676597]">
              {estimate.freeNodeCount > 0 ? (
                <>
                  {estimate.freeNodeCount} {estimate.freeNodeCount === 1 ? 'action' : 'actions'} were
                  free (logic, sync, routing, formatting).{' '}
                </>
              ) : null}
              {estimate.paidNodeCount > 0 ? (
                <>
                  {estimate.paidNodeCount} paid {estimate.paidNodeCount === 1 ? 'node' : 'nodes'}{' '}
                  consumed credits for cognition or premium outcomes.
                </>
              ) : (
                <>This run only used unmetered connective tissue — no credits charged.</>
              )}
            </div>
            {completedStepCount != null && completedStepCount !== (estimate.freeNodeCount + estimate.paidNodeCount) ? (
              <div className="mt-1 text-[11px] text-[#676597] opacity-80">
                {completedStepCount} step{completedStepCount === 1 ? '' : 's'} ran in this execution.
              </div>
            ) : null}
          </div>
        </div>

        <Link
          to="/settings/billing"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#594CE8] hover:text-[#3F35B7]"
        >
          See ledger <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
