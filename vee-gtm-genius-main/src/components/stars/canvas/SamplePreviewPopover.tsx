/**
 * SamplePreviewPopover — Verification Phase for Loop Node.
 * Shows structured data from the first record before committing to a full loop run.
 */
import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Eye, AlertCircle } from "@/components/icons/ds";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { cn } from '@/lib/utils';

interface SamplePreviewProps {
  open: boolean;
  onClose: () => void;
  itemLabel: string;
  sampleData: Record<string, unknown> | null;
  sampleAssetUrl?: string;
  isLoading?: boolean;
  error?: string;
  onVerified?: () => void;
}

export function SamplePreviewPopover({
  open,
  onClose,
  itemLabel,
  sampleData,
  sampleAssetUrl,
  isLoading,
  error,
  onVerified,
}: SamplePreviewProps) {
  const [verified, setVerified] = useState(false);

  const handleVerify = () => {
    setVerified(true);
    onVerified?.();
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-[520px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0 bg-white shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]">
        <DialogTitle className="sr-only">Sample Preview</DialogTitle>
        <DialogDescription className="sr-only">Preview the first record before running the full loop.</DialogDescription>

        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-border/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-ds-12 bg-[#52c49d]/10 border border-[#52c49d]/20 flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5 text-[#52c49d]" />
            </div>
            <div>
              <p className="text-[15px] font-black text-foreground tracking-tight">Verify First Item</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Preview the first record to confirm your mapping before running {itemLabel ? `all ${itemLabel}s` : 'the full loop'}.
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-5 max-h-[50vh] overflow-y-auto">
          {/* Pill label */}
          {itemLabel && (
            <div className="mb-4">
              <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase">Item Pill</span>
              <div className="mt-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#594CE8]/10 border border-[#594CE8]/25 px-2.5 py-1 text-[11px] font-semibold text-[#594CE8]">
                  {itemLabel}
                </span>
              </div>
            </div>
          )}

          {isLoading && (
            <div className="flex items-center justify-center py-8">
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <div className="w-4 h-4 border-2 border-[#52c49d] border-t-transparent rounded-full animate-spin" />
                Fetching first record…
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-ds-12 border border-[#E1DBFF] bg-[#F5F3FF] p-4 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#c9201d] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-[#c9201d]">Failed to fetch sample</p>
                <p className="text-[11px] text-[#c9201d] mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {sampleData && !isLoading && !error && (
            <div>
              <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase">Record Data</span>
              <div className="mt-2 rounded-ds-12 border border-border/40 bg-muted/20 overflow-hidden">
                <table className="w-full text-xs">
                  <tbody>
                    {Object.entries(sampleData).map(([key, value]) => (
                      <tr key={key} className="border-b border-border/20 last:border-0">
                        <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground bg-muted/30 w-[140px] align-top">
                          {key}
                        </td>
                        <td className="px-3 py-2 font-mono text-[10px] text-foreground break-all">
                          {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value ?? '—')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {sampleAssetUrl && (
            <div className="mt-4">
              <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase">Sample Asset</span>
              <a
                href={sampleAssetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 block text-xs text-primary hover:underline truncate"
              >
                {sampleAssetUrl}
              </a>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border/30 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={onClose} className="text-xs">
            Close
          </Button>
          {sampleData && !verified && (
            <Button
              size="sm"
              onClick={handleVerify}
              className="bg-[#52c49d] hover:bg-[#52c49d] text-corp-violet-white font-semibold h-9 rounded-ds-12 text-xs gap-1.5"
            >
              <VeeCircleCheck className="w-3.5 h-3.5" /> Looks Good
            </Button>
          )}
          {verified && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#52c49d]">
              <VeeCircleCheck className="w-3.5 h-3.5" /> Verified
            </span>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
