// ─────────────────────────────────────────────────────────────────────────────
// CanvasHealthBanner — alert strip rendered above the canvas editor when
// the static analyser detects phantom tokens or orphan node references.
// ─────────────────────────────────────────────────────────────────────────────
import { useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { scanCanvasHealth, type CanvasIssue } from '@/lib/canvasHealth';
import { cn } from '@/lib/utils';

interface CanvasHealthBannerProps {
  canvasData: { nodes?: unknown; edges?: unknown } | null | undefined;
  className?: string;
}

export function CanvasHealthBanner({ canvasData, className }: CanvasHealthBannerProps) {
  const issues = useMemo<CanvasIssue[]>(
    () => scanCanvasHealth(canvasData as Parameters<typeof scanCanvasHealth>[0]),
    [canvasData],
  );
  const [open, setOpen] = useState(false);

  if (issues.length === 0) return null;

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  return (
    <div
      className={cn(
        'rounded-ds-12 border px-3 py-2',
        errors.length > 0
          ? 'border-rose-200 bg-rose-50/60 text-rose-700'
          : 'border-amber-200 bg-amber-50/60 text-amber-800',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between w-full"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          <AlertCircle className="w-4 h-4" />
          {errors.length > 0 && `${errors.length} canvas error${errors.length === 1 ? '' : 's'}`}
          {errors.length > 0 && warnings.length > 0 && ', '}
          {warnings.length > 0 && `${warnings.length} warning${warnings.length === 1 ? '' : 's'}`}
        </span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      {open && (
        <ul className="mt-2 space-y-1.5 text-[12px]">
          {issues.map((i, idx) => (
            <li key={idx} className="leading-snug">
              <span className="font-semibold">{i.nodeId}</span>
              {i.nodeType && <span className="opacity-60"> · {i.nodeType}</span>}
              <span className="opacity-60"> · {i.field}: </span>
              {i.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
