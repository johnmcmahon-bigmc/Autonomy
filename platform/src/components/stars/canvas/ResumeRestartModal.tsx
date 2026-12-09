/**
 * ResumeRestartModal — Action Conflict Modal for interrupted loop runs.
 * Presents two clear paths: Resume (skip successful items) or Restart (begin fresh).
 */
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RefreshCw, Play, AlertTriangle } from "@/components/icons/ds";
import { cn } from '@/lib/utils';
import type { BatchRun } from './BatchStatusView';

interface ResumeRestartModalProps {
  open: boolean;
  onClose: () => void;
  previousRun: BatchRun | null;
  onResume: (runId: string) => void;
  onRestart: (runId: string) => void;
}

export function ResumeRestartModal({ open, onClose, previousRun, onResume, onRestart }: ResumeRestartModalProps) {
  if (!previousRun) return null;

  const successCount = previousRun.iterations.filter(i => i.status === 'success').length;
  const failedCount = previousRun.iterations.filter(i => i.status === 'failed').length;
  const pendingCount = previousRun.iterations.filter(i => ['pending', 'processing'].includes(i.status)).length;

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-[500px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0 bg-white shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]">
        <DialogTitle className="sr-only">Resume or Restart Loop</DialogTitle>
        <DialogDescription className="sr-only">Choose how to handle the interrupted loop run.</DialogDescription>

        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-border/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-ds-12 bg-[#F5F3FF] border border-[#E1DBFF] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-[#594CE8]" />
            </div>
            <div>
              <p className="text-[15px] font-black text-foreground tracking-tight">Incomplete Loop Detected</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                "{previousRun.loopLabel}" has an unfinished run from {new Date(previousRun.startedAt).toLocaleDateString()}.
              </p>
            </div>
          </div>
        </div>

        {/* Status summary */}
        <div className="px-6 py-4 bg-muted/20">
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="text-lg font-black text-[#52c49d]">{successCount}</p>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Completed</p>
            </div>
            <div>
              <p className="text-lg font-black text-[#c9201d]">{failedCount}</p>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Failed</p>
            </div>
            <div>
              <p className="text-lg font-black text-[#594CE8]">{pendingCount}</p>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Pending</p>
            </div>
          </div>
        </div>

        {/* Options */}
        <div className="px-6 py-5 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => onResume(previousRun.id)}
            className="w-full rounded-ds-12 border border-[#52c49d]/30 bg-[#52c49d]/[0.03] p-4 text-left hover:bg-[#52c49d]/[0.06] transition-all group"
          >
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-ds-8 bg-[#52c49d]/10 flex items-center justify-center shrink-0 mt-0.5">
                <Play className="w-4 h-4 text-[#52c49d]" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground group-hover:text-[#52c49d] transition-colors">Resume Run</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                  Pick up at the first failed or pending record. Skip all {successCount} previously successful items. 
                  Ideal for recovering from timeouts or temporary API outages.
                </p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onRestart(previousRun.id)}
            className="w-full rounded-ds-12 border border-border/60 bg-white p-4 text-left hover:bg-muted/20 transition-all group"
          >
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-ds-8 bg-muted/40 flex items-center justify-center shrink-0 mt-0.5">
                <RefreshCw className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">Restart Fresh</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                  Clear the previous run state and begin at Iteration #1. Use when the underlying prompt 
                  or logic has changed and you need to redo everything.
                </p>
              </div>
            </div>
          </button>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-border/30 flex justify-end">
          <Button variant="ghost" size="sm" onClick={onClose} className="text-xs">Cancel</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
