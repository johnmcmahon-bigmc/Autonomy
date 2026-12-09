import { Loader2, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useBillingSummary } from '@/hooks/useBillingSummary';
import { estimateAgentRunCredits, formatAgentEstimateLabel } from '@/lib/billing/creditEstimator';
import type { StarDefinition } from '@/types/stars';

interface RunConfirmationDialogProps {
  star: StarDefinition | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isRunning?: boolean;
  subject?: 'agent' | 'procedure';
}

// Pre-run confirmation per PRD §26.3 — shows estimated credits, current
// balance, and projected post-run balance with a warning if the run would
// exceed the plan allowance.
export function RunConfirmationDialog({
  star,
  open,
  onOpenChange,
  onConfirm,
  isRunning = false,
  subject = 'agent',
}: RunConfirmationDialogProps) {
  const { data: summary } = useBillingSummary();

  if (!star) return null;

  const estimate = estimateAgentRunCredits(star);
  const totalAllowance = (summary?.included_credits ?? 0) + (summary?.trial_credits ?? 0);
  const remaining = summary?.credits_remaining ?? totalAllowance;
  const projected = Math.max(0, remaining - estimate.credits);
  const willExceed = remaining < estimate.credits && summary != null;

  const overageRate =
    summary?.overage_rate_per_1000_cents != null
      ? `$${(summary.overage_rate_per_1000_cents / 100).toFixed(0)} per 1,000 credits`
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Run "{star.name}"?</DialogTitle>
          <DialogDescription>
            Confirm credit cost before running this {subject}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <Row label="Estimated cost" value={formatAgentEstimateLabel(estimate)} emphasis />
          {summary ? (
            <>
              <Row label="Credits remaining" value={`${remaining.toLocaleString()}`} />
              <Row
                label="After this run"
                value={`${projected.toLocaleString()}`}
                tone={willExceed ? 'red' : 'neutral'}
              />
            </>
          ) : (
            <Row label="Credits remaining" value="—" />
          )}
        </div>

        {willExceed ? (
          <div className="rounded-[10px] border border-[#F4D9A8] bg-[#FDF4E5] p-3 text-xs text-[#7A4A0F] flex gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              This run would exceed your plan allowance.
              {overageRate ? <> Continued use is recorded as overage at {overageRate}.</> : null}
            </div>
          </div>
        ) : null}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isRunning}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={isRunning}>
            {isRunning ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Running…
              </>
            ) : (
              `Run ${subject}`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  label,
  value,
  emphasis,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  emphasis?: boolean;
  tone?: 'neutral' | 'red';
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-[#676597]">{label}</span>
      <span
        className={
          (emphasis ? 'font-semibold ' : '') +
          (tone === 'red' ? 'text-[#7A1F1F]' : 'text-[#10141A]')
        }
      >
        {value}
      </span>
    </div>
  );
}
