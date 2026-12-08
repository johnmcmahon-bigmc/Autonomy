import { useState } from 'react';
import { Check, X, Users } from '@/components/icons/ds';
import { toast } from 'sonner';

/**
 * DecisionPanel — canonical Approve / Reject / Escalate control (PRD-02/04).
 * Client-only for the golden slice: shows a toast and disables buttons so
 * the demo has a satisfying moment without a backend write.
 */
export function DecisionPanel({
  title = 'Human decision required',
  hint,
  approveLabel = 'Approve',
  rejectLabel = 'Reject',
  escalateLabel = 'Escalate',
}: {
  title?: string;
  hint?: string;
  approveLabel?: string;
  rejectLabel?: string;
  escalateLabel?: string;
}) {
  const [taken, setTaken] = useState<null | 'approve' | 'reject' | 'escalate'>(null);
  const [reason, setReason] = useState('');

  const decide = (kind: 'approve' | 'reject' | 'escalate') => {
    setTaken(kind);
    const label = kind === 'approve' ? approveLabel : kind === 'reject' ? rejectLabel : escalateLabel;
    toast.success(`${label} recorded`, { description: reason || 'No reason supplied' });
  };

  if (taken) {
    return (
      <div className="rounded-ds-12 border border-mt-accent/30 bg-mt-accent/5 p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-mt-accent-strong">
          <Check className="h-4 w-4" /> Decision recorded — {taken}
        </div>
        <p className="text-xs text-mt-ink-muted mt-1">{reason || 'No reason supplied.'}</p>
      </div>
    );
  }

  return (
    <div className="rounded-ds-12 border border-mt-border bg-mt-surface p-4">
      <p className="text-sm font-semibold text-mt-ink">{title}</p>
      {hint && <p className="text-xs text-mt-ink-muted mt-1">{hint}</p>}

      <label className="block mt-3">
        <span className="text-[11px] uppercase tracking-wide text-mt-ink-muted">Reason (optional)</span>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={2}
          className="mt-1 w-full text-sm border border-mt-border rounded-ds-8 bg-mt-surface-sunken px-2.5 py-1.5 text-mt-ink placeholder:text-mt-ink-subtle focus:outline-none focus:ring-2 focus:ring-mt-accent"
          placeholder="Add a short rationale — this is written to the audit trail."
        />
      </label>

      <div className="flex flex-wrap gap-2 mt-3">
        <button
          onClick={() => decide('approve')}
          className="inline-flex items-center gap-1.5 rounded-ds-10 bg-mt-accent px-3 py-2 text-sm font-medium text-mt-accent-fg hover:bg-mt-accent-strong"
        >
          <Check className="h-4 w-4" /> {approveLabel}
        </button>
        <button
          onClick={() => decide('reject')}
          className="inline-flex items-center gap-1.5 rounded-ds-10 border border-mt-border px-3 py-2 text-sm font-medium text-mt-ink hover:bg-mt-surface-sunken"
        >
          <X className="h-4 w-4" /> {rejectLabel}
        </button>
        <button
          onClick={() => decide('escalate')}
          className="inline-flex items-center gap-1.5 rounded-ds-10 border border-mt-warn/40 px-3 py-2 text-sm font-medium text-mt-warn hover:bg-mt-warn/5"
        >
          <Users className="h-4 w-4" /> {escalateLabel}
        </button>
      </div>
    </div>
  );
}
