import { useState } from 'react';
import { Calendar, Check, Clock, X, ExternalLink } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import type { SchedulePart } from './types';

const ACCENT = '#594CE8';

interface Props {
  part: SchedulePart;
  /** Fires when the user hits Confirm. Should throw on failure. */
  onConfirm: () => Promise<void>;
  /** Fires when the user hits Reject. */
  onReject: () => void | Promise<void>;
  /** Deep-link handler when the created star_id is available. */
  onOpenStar?: (starId: string) => void;
}

// ── cron → friendly explainer ─────────────────────────────────────────────
// Handles the 80% of cron shapes the model will realistically emit:
// - "0 17 * * 5"   → "Every Friday at 17:00 UTC"
// - "0 9 * * *"    → "Every day at 09:00 UTC"
// - "0 9 * * 1-5"  → "Every weekday at 09:00 UTC"
// - "0 9 1 * *"    → "On the 1st of every month at 09:00 UTC"
// - "*/15 * * * *" → "Every 15 minutes"
// Unrecognised shapes fall back to the raw cron string.

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function friendlyCron(cron: string): string {
  const parts = cron.trim().split(/\s+/);
  if (parts.length !== 5) return cron;
  const [min, hour, dom, mon, dow] = parts;

  const pad = (v: string) => (v.length === 1 ? `0${v}` : v);
  const isEvery = (v: string) => v === '*';
  const numericMinute = Number(min);
  const numericHour = Number(hour);
  const timeOfDay =
    Number.isFinite(numericMinute) && Number.isFinite(numericHour) &&
    !min.includes('/') && !min.includes(',') && !hour.includes('/')
      ? `${pad(hour)}:${pad(min)} UTC`
      : null;

  // Every N minutes
  if (min.startsWith('*/') && isEvery(hour) && isEvery(dom) && isEvery(mon) && isEvery(dow)) {
    return `Every ${min.slice(2)} minutes`;
  }

  if (timeOfDay && isEvery(dom) && isEvery(mon)) {
    if (isEvery(dow)) return `Every day at ${timeOfDay}`;
    if (dow === '1-5') return `Every weekday at ${timeOfDay}`;
    const day = DAY_NAMES[Number(dow)];
    if (day) return `Every ${day} at ${timeOfDay}`;
  }

  if (timeOfDay && isEvery(dow) && isEvery(mon)) {
    if (/^\d+$/.test(dom)) {
      const d = Number(dom);
      const suffix = d === 1 ? 'st' : d === 2 ? 'nd' : d === 3 ? 'rd' : 'th';
      return `On the ${d}${suffix} of every month at ${timeOfDay}`;
    }
  }

  return cron;
}

// Very rough preview: the node types used + count, so the user knows what
// they're saving without having to open the canvas.
function flowSummary(nodes: unknown[]): { labels: string[] } {
  const counts = new Map<string, number>();
  for (const n of nodes as Array<{ type?: string; data?: { label?: string; source?: string; channel?: string } }>) {
    if (!n || typeof n !== 'object') continue;
    const t = n.type ?? 'node';
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const labels: string[] = [];
  if (counts.get('triggerNode')) labels.push('Trigger');
  if (counts.get('dataSourceNode')) labels.push(`${counts.get('dataSourceNode')} data source${counts.get('dataSourceNode')! > 1 ? 's' : ''}`);
  if (counts.get('thinkNode')) labels.push(`${counts.get('thinkNode')} AI step`);
  if (counts.get('systemUpdateNode')) labels.push(`${counts.get('systemUpdateNode')} system update`);
  if (counts.get('deliveryNode')) labels.push(`${counts.get('deliveryNode')} delivery`);
  return { labels };
}

export function ScheduleCard({ part, onConfirm, onReject, onOpenStar }: Props) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onReject();
    } finally {
      setBusy(false);
    }
  };

  const { labels } = flowSummary(part.nodes);
  const schedule = friendlyCron(part.cron);
  const disabled = part.status !== 'pending' || busy;

  return (
    <div
      className={cn(
        'my-2 rounded-ds-12 border p-4',
        part.status === 'confirmed' && 'border-[#52c49d] bg-[#F5F3FF]/40',
        part.status === 'rejected' && 'border-border/60 bg-muted/30',
        part.status === 'error' && 'border-[#594CE8] bg-[#F5F3FF]/40',
        part.status === 'pending' && 'bg-white/60',
      )}
      style={
        part.status === 'pending'
          ? { borderColor: `${ACCENT}4D`, boxShadow: `0 0 0 1px ${ACCENT}1A inset` }
          : undefined
      }
    >
      <div className="flex items-start gap-3">
        <div
          className="w-9 h-9 rounded-ds-8 flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${ACCENT}14` }}
        >
          <Calendar className="h-4 w-4" style={{ color: ACCENT }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="text-[10px] font-bold tracking-[0.12em] uppercase rounded-full px-2 py-0.5"
              style={{ color: ACCENT, backgroundColor: `${ACCENT}14`, border: `1px solid ${ACCENT}33` }}
            >
              Scheduled Agent
            </span>
          </div>
          <p className="text-sm font-semibold text-foreground mt-1">{part.agentName}</p>
          {part.agentDescription && (
            <p className="text-[11px] text-muted-foreground mt-0.5">{part.agentDescription}</p>
          )}
          <div className="flex items-center gap-1.5 text-[11px] text-foreground mt-2">
            <Clock className="h-3 w-3 text-muted-foreground" />
            <span className="font-medium">{schedule}</span>
            {schedule !== part.cron && (
              <code className="text-[10px] text-muted-foreground ml-1.5 bg-muted px-1 rounded">
                {part.cron}
              </code>
            )}
          </div>
        </div>
      </div>

      {labels.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mt-3 border-t border-border/50 pt-3">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground mr-1">
            Flow
          </span>
          {labels.map((l) => (
            <span
              key={l}
              className="text-[11px] px-2 py-0.5 rounded-full bg-muted/60 text-foreground"
            >
              {l}
            </span>
          ))}
        </div>
      )}

      {part.deliveryChannels && part.deliveryChannels.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground mr-1">
            Sends to
          </span>
          {part.deliveryChannels.map((ch) => (
            <span
              key={ch}
              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-muted/60"
            >
              <img
                src={getIntegrationIcon(ch.charAt(0).toUpperCase() + ch.slice(1).toLowerCase())}
                alt=""
                className="h-3 w-3"
              />
              <span className="capitalize text-foreground">{ch}</span>
            </span>
          ))}
        </div>
      )}

      {part.error && (
        <p className="mt-2 text-[11px] text-[#594CE8]">Error: {part.error}</p>
      )}

      <div className="flex justify-end gap-2 mt-4">
        {part.status === 'pending' && (
          <>
            <Button variant="ghost" size="sm" onClick={handleReject} className="h-7 text-[11px]" disabled={disabled}>
              Reject
            </Button>
            <Button
              size="sm"
              onClick={handleConfirm}
              className="h-7 text-[11px] text-corp-violet-white"
              style={{ backgroundColor: ACCENT }}
              disabled={disabled}
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Schedule it'}
            </Button>
          </>
        )}
        {part.status === 'confirmed' && (
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-[11px] text-[#52c49d] inline-flex items-center gap-1">
              <Check className="h-3 w-3" /> Scheduled
            </span>
            {part.starId && onOpenStar && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onOpenStar(part.starId!)}
                className="h-6 text-[11px] px-2"
              >
                Open agent
                <ExternalLink className="h-3 w-3 ml-1" />
              </Button>
            )}
          </div>
        )}
        {part.status === 'rejected' && (
          <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
            <X className="h-3 w-3" /> Rejected
          </span>
        )}
      </div>
    </div>
  );
}
