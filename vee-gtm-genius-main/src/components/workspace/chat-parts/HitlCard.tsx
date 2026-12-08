import { useState } from 'react';
import { Check, X, MoreHorizontal } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { cn } from '@/lib/utils';

const ACCENT = '#594CE8';

export type HitlSystem = 'hubspot' | 'productboard' | 'linear' | 'jira' | 'canny';
export type HitlStatus = 'pending' | 'confirming' | 'confirmed' | 'rejected' | 'error';

export interface HitlDiffEntry {
  field: string;
  before?: unknown;
  after: unknown;
}

interface Props {
  system: HitlSystem;
  action: string;
  summary: string;
  diff: HitlDiffEntry[];
  initialStatus?: HitlStatus;
  /** Called when the user confirms. Should throw on failure. */
  onConfirm: () => Promise<void>;
  /** Called when the user rejects, optionally with a reason. */
  onReject: (reason?: string) => Promise<void> | void;
}

const SYSTEM_LABEL: Record<HitlSystem, string> = {
  hubspot: 'HubSpot',
  productboard: 'Productboard',
  linear: 'Linear',
  jira: 'Jira',
  canny: 'Canny',
};

function renderValue(v: unknown): string {
  if (v == null) return '—';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

/**
 * Inline confirm/reject card driven by a propose_update tool call.
 *
 * The single-diff path renders as a two-column card matching the design
 * inspiration: brand on the left (system + action + context), the proposed
 * change on the right (field label, large value, prominent Confirm pill).
 * Multi-diff falls back to a stacked field/before/after list under the
 * brand summary because trying to feature one row when there are five is
 * worse than just listing them all clearly.
 */
export function HitlCard({
  system,
  action,
  summary,
  diff,
  initialStatus = 'pending',
  onConfirm,
  onReject,
}: Props) {
  const [status, setStatus] = useState<HitlStatus>(initialStatus);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setStatus('confirming');
    setError(null);
    try {
      await onConfirm();
      setStatus('confirmed');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      setStatus('error');
    }
  };

  const handleReject = async () => {
    setStatus('confirming');
    try {
      await onReject(rejectReason.trim() || undefined);
      setStatus('rejected');
    } catch {
      setStatus('rejected');
    }
  };

  const disabled = status !== 'pending';
  const logo = getIntegrationIcon(SYSTEM_LABEL[system]);
  const isSingleDiff = diff.length === 1;
  const primary = isSingleDiff ? diff[0] : null;

  return (
    <div
      className={cn(
        'my-2 rounded-ds-16 border p-5 transition-colors',
        status === 'confirmed' && 'border-[#52c49d]/60 bg-[#F5FBF8]',
        status === 'rejected' && 'border-border/60 bg-muted/30',
        status === 'error' && 'border-[#594CE8]/40 bg-[#F5F3FF]/40',
        (status === 'pending' || status === 'confirming') && 'border-border/60 bg-white',
      )}
      style={{
        boxShadow: status === 'pending' || status === 'confirming'
          ? '0 1px 0 rgba(50,48,82,0.04), 0 8px 24px -16px rgba(50,48,82,0.18)'
          : undefined,
      }}
    >
      {isSingleDiff ? (
        // ── Single-diff layout: two-column, brand left, proposed value right ──
        <div className="flex items-stretch gap-5">
          {/* Left column — brand + action context */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-md bg-muted/30 flex items-center justify-center shrink-0">
                <img src={logo} alt={SYSTEM_LABEL[system]} className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-base font-semibold text-foreground leading-tight truncate">
                  {SYSTEM_LABEL[system]}
                </p>
                <p className="text-xs text-muted-foreground leading-tight truncate">
                  {action}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                {summary ? 'Subject' : 'Action'}
              </p>
              <p className="text-sm text-foreground mt-0.5 break-words">
                {summary || `${action} in ${SYSTEM_LABEL[system]}`}
              </p>
            </div>
            {(status === 'pending' || status === 'error') && !rejectOpen && (
              <div className="mt-auto pt-4 flex">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="More actions"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-44">
                    <DropdownMenuItem
                      onClick={() => setRejectOpen(true)}
                      className="gap-2 text-sm"
                    >
                      <X className="h-3.5 w-3.5" /> Reject change
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>

          {/* Right column — proposed value + Confirm */}
          <div
            className="w-[55%] shrink-0 rounded-ds-12 bg-muted/30 p-4 flex flex-col"
            style={{ minHeight: 132 }}
          >
            <p
              className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground pb-1"
              style={{
                borderBottom: '1px dashed rgba(50,48,82,0.18)',
              }}
            >
              {primary!.field}
            </p>
            <p className="mt-3 text-2xl font-semibold text-foreground break-words leading-tight">
              {renderValue(primary!.after)}
            </p>
            {primary!.before !== undefined && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                <span className="line-through break-all">{renderValue(primary!.before)}</span>
                <span className="mx-1.5">→</span>
                <span className="font-medium text-foreground">applies on confirm</span>
              </p>
            )}
            <div className="flex-1" />
            <div className="flex justify-end items-center mt-3 min-h-[28px]">
              {status === 'pending' && !rejectOpen && (
                <Button
                  size="sm"
                  onClick={handleConfirm}
                  className="h-8 gap-1.5 rounded-full bg-foreground text-background hover:bg-foreground/90 px-3.5 text-xs font-medium"
                  disabled={disabled}
                >
                  <img src={logo} alt="" className="h-3.5 w-3.5 rounded-ds-4" />
                  Confirm
                </Button>
              )}
              {status === 'confirming' && (
                <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" /> Applying…
                </span>
              )}
              {status === 'confirmed' && (
                <span className="text-[11px] text-[#52c49d] inline-flex items-center gap-1">
                  <Check className="h-3 w-3" /> Applied
                </span>
              )}
              {status === 'rejected' && (
                <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                  <X className="h-3 w-3" /> Rejected
                </span>
              )}
              {status === 'error' && (
                <span className="text-[11px] text-[#594CE8] inline-flex items-center gap-1">
                  <X className="h-3 w-3" /> Failed
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        // ── Multi-diff layout: brand summary + stacked field rows ──
        <>
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-md bg-muted/30 flex items-center justify-center shrink-0">
              <img src={logo} alt={SYSTEM_LABEL[system]} className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-base font-semibold text-foreground leading-tight">
                {SYSTEM_LABEL[system]}
              </p>
              <p className="text-xs text-muted-foreground leading-tight mt-0.5">
                {action}
              </p>
              <p className="text-sm text-foreground mt-2 break-words">
                {summary || `${action} in ${SYSTEM_LABEL[system]}`}
              </p>
            </div>
          </div>

          {diff.length > 0 && (
            <div className="mt-4 text-[11px] space-y-1.5 border-t border-border/50 pt-3">
              {diff.map((d, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="text-muted-foreground w-32 shrink-0 truncate">{d.field}</span>
                  {d.before !== undefined && (
                    <>
                      <span className="line-through text-muted-foreground break-all">
                        {renderValue(d.before)}
                      </span>
                      <span className="text-muted-foreground">→</span>
                    </>
                  )}
                  <span className="font-medium text-foreground break-all">{renderValue(d.after)}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {rejectOpen && status === 'pending' && (
        <div className="mt-4">
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason (optional) — the agent will use this to retry."
            className="text-[11px] min-h-[56px]"
          />
          <div className="flex justify-end gap-2 mt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRejectOpen(false)}
              className="h-7 text-[11px]"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleReject}
              variant="outline"
              className="h-7 text-[11px]"
            >
              Confirm reject
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-3 text-[11px] text-[#594CE8]">Error: {error}</p>
      )}

      {/* Multi-diff fallback action row (single-diff renders its actions in
          the right column above). */}
      {!isSingleDiff && (
        <div className="flex justify-end gap-2 mt-4">
          {status === 'pending' && !rejectOpen && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setRejectOpen(true)}
                className="h-8 text-[11px]"
                disabled={disabled}
              >
                Reject
              </Button>
              <Button
                size="sm"
                onClick={handleConfirm}
                className="h-8 gap-1.5 rounded-full bg-foreground text-background hover:bg-foreground/90 px-3.5 text-xs font-medium"
                disabled={disabled}
              >
                <img src={logo} alt="" className="h-3.5 w-3.5 rounded-ds-4" />
                Confirm
              </Button>
            </>
          )}
          {status === 'confirming' && (
            <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
              <Loader2 className="h-3 w-3 animate-spin" /> Applying…
            </span>
          )}
          {status === 'confirmed' && (
            <span className="text-[11px] text-[#52c49d] inline-flex items-center gap-1">
              <Check className="h-3 w-3" /> Applied
            </span>
          )}
          {status === 'rejected' && (
            <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
              <X className="h-3 w-3" /> Rejected
            </span>
          )}
        </div>
      )}
    </div>
  );
}
