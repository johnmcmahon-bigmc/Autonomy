import { useState, useEffect } from 'react';
import type { Node } from '@xyflow/react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, Clock } from "@/components/icons/ds";
import { WaitIcon } from './icons/FlowIcons';
import { cn } from '@/lib/utils';

// ── MetaLabel ─────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Types ─────────────────────────────────────────────────────────────────────

interface DelayNodeModalProps {
  node: Node | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

type DelayUnit = 'minutes' | 'hours' | 'days' | 'business_days';

const UNITS: { value: DelayUnit; label: string }[] = [
  { value: 'minutes', label: 'Minutes' },
  { value: 'hours', label: 'Hours' },
  { value: 'days', label: 'Days' },
  { value: 'business_days', label: 'Business Days' },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function toMinutes(amount: number, unit: string): number {
  if (unit === 'hours') return amount * 60;
  if (unit === 'days') return amount * 60 * 24;
  if (unit === 'business_days') return amount * 60 * 24; // treat same as days for execution
  return amount; // minutes
}

function buildSummary(amount: number, unit: string): string {
  const plural = amount !== 1;
  const unitLabel =
    ({
      minutes: plural ? 'minutes' : 'minute',
      hours: plural ? 'hours' : 'hour',
      days: plural ? 'days' : 'day',
      business_days: plural ? 'business days' : 'business day',
    } as Record<string, string>)[unit] ?? 'minutes';
  return `The flow will pause for ${amount} ${unitLabel}.`;
}

// ── Modal ─────────────────────────────────────────────────────────────────────

export function DelayNodeModal({ node, open, onClose, onSave }: DelayNodeModalProps) {
  const [label, setLabel] = useState('Wait');
  const [delayAmount, setDelayAmount] = useState<number>(5);
  const [delayUnit, setDelayUnit] = useState<DelayUnit>('minutes');

  // Hydrate from node data whenever the node changes
  useEffect(() => {
    if (!node) return;
    const d = (node.data ?? {}) as Record<string, unknown>;
    setLabel((d.label as string) ?? 'Wait');
    setDelayUnit(((d.delayUnit as DelayUnit) ?? 'minutes') as DelayUnit);
    setDelayAmount((d.delayAmount as number) ?? (d.delayMinutes as number) ?? 5);
  }, [node?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = () => {
    if (!node) return;
    onSave(node.id, {
      label,
      delayAmount,
      delayUnit,
      delayMinutes: toMinutes(delayAmount, delayUnit),
    });
    onClose();
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val) && val >= 1) setDelayAmount(Math.min(val, 999));
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent
        className="sm:max-w-[480px] p-0 gap-0 overflow-hidden rounded-ds-16 border border-border/60 shadow-card-lg"
        hideCloseButton
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-border/50">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 shrink-0 text-[#676597]">
              <WaitIcon className="w-7 h-7" />
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-base font-semibold leading-none">
                  Delay / Wait
                </DialogTitle>
                <span className="text-[10px] font-semibold tracking-wide bg-[#F5F3FF] text-[#676597] border border-[#E1DBFF] rounded-full px-2 py-0.5 select-none">
                  Flow Pacer
                </span>
              </div>
              <DialogDescription className="text-xs text-muted-foreground leading-snug">
                Pause execution for a set duration.
              </DialogDescription>
            </div>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded-ds-8 p-1 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Body ───────────────────────────────────────────────────────── */}
        <div
          className="flex flex-col gap-4 px-6 py-5 overflow-y-auto"
          style={{ maxHeight: '60vh' }}
        >
          {/* Label */}
          <div className="flex flex-col gap-1.5">
            <MetaLabel>Label</MetaLabel>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Wait for reply"
              className="h-9 text-sm rounded-ds-8"
            />
          </div>

          {/* Wait Duration */}
          <div className="flex flex-col gap-2">
            <MetaLabel>Wait Duration</MetaLabel>

            {/* Amount + Unit row */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Number input */}
              <input
                type="number"
                min={1}
                max={999}
                value={delayAmount}
                onChange={handleAmountChange}
                className="h-9 w-24 rounded-ds-8 border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 transition-shadow"
              />

              {/* Unit pill buttons */}
              <div className="flex items-center gap-1 flex-wrap">
                {UNITS.map((unit) => {
                  const isActive = delayUnit === unit.value;
                  return (
                    <button
                      key={unit.value}
                      type="button"
                      onClick={() => setDelayUnit(unit.value)}
                      className={cn(
                        'h-9 rounded-ds-8 border px-3 text-xs font-medium transition-colors',
                        isActive
                          ? 'bg-[#676597] text-corp-violet-white border-[#676597]'
                          : 'bg-white text-muted-foreground border-border/60 hover:border-[#676597]/50',
                      )}
                    >
                      {unit.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Summary line */}
            <p className="text-[11px] text-muted-foreground italic leading-snug">
              {buildSummary(delayAmount, delayUnit)}
            </p>
          </div>

          {/* Info box */}
          <div className="rounded-ds-12 bg-muted/30 border border-border/50 p-3 flex items-start gap-2.5 mt-0">
            <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
            <p className="text-xs text-muted-foreground leading-snug">
              When placed inside a Loop node, this delay only pauses the current
              iteration — other items continue in parallel.
            </p>
          </div>
        </div>

        {/* ── Footer ─────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border/50">
          <Button variant="ghost" size="sm" onClick={onClose} className="text-sm">
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            className="text-sm bg-primary hover:bg-primary/90 text-primary-foreground rounded-[999px]"
          >
            Save Delay
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DelayNodeModal;
