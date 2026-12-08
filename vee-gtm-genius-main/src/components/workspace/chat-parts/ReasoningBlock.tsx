import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { cn } from '@/lib/utils';
import type { MessagePart } from './types';
import { getIntegrationIcon } from '@/lib/integrationIcons';

const ACCENT = '#594CE8';

interface Props {
  parts: MessagePart[];
  renderPart: (part: MessagePart, key: string) => React.ReactNode;
  stillLoading?: boolean;
  defaultExpanded?: boolean;
  /** Unix ms timestamp for when the AI started this response. When provided,
   *  the elapsed time is measured from this point rather than component-mount,
   *  which matters because React often batches streaming updates so the
   *  component mounts after the response is already complete. */
  startTime?: number;
}

function targetIconsFor(parts: MessagePart[]): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const p of parts) {
    if (p.type !== 'tool_call') continue;
    const target = p.target ?? '';
    if (!target || seen.has(target)) continue;
    seen.add(target);
    const normalised = target.charAt(0).toUpperCase() + target.slice(1).toLowerCase();
    urls.push(getIntegrationIcon(normalised));
  }
  return urls.slice(0, 4);
}

function countsFor(parts: MessagePart[]): { tools: number; messages: number } {
  let tools = 0;
  let messages = 0;
  for (const p of parts) {
    if (p.type === 'tool_call') tools += 1;
    if (p.type === 'text' && p.text.trim()) messages += 1;
  }
  return { tools, messages };
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Compact accordion for the agent's reasoning + tool-call trail.
 * Matches the Branch accordion style on the Flow canvas: a slim chevron-led
 * header with a soft tinted background, and indented child column on expand.
 * Sized to align vertically with the 24px Vee avatar to its left.
 */
export function ReasoningBlock({ parts, renderPart, stillLoading = false, defaultExpanded = false, startTime }: Props) {
  const startRef = useRef<number>(startTime ?? Date.now());
  const [now, setNow] = useState<number>(Date.now());
  const [finalDuration, setFinalDuration] = useState<number | null>(null);

  useEffect(() => {
    if (!stillLoading) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [stillLoading]);

  useEffect(() => {
    if (!stillLoading && finalDuration === null) {
      setFinalDuration(Date.now() - startRef.current);
    }
  }, [stillLoading, finalDuration]);

  const [userOverride, setUserOverride] = useState<boolean | null>(defaultExpanded ? true : null);
  // Default behaviour: expanded while thinking AND once complete. Previously
  // we collapsed automatically on completion, which made the user think the
  // run was still in progress (QA: "It's not obvious that the query has
  // finished as it remains collapsed upon completion."). Keeping the trail
  // visible after completion shows what the agent actually did. The user
  // can still click to collapse — userOverride wins.
  const expanded = userOverride !== null ? userOverride : true;

  const icons = targetIconsFor(parts);
  const { tools } = countsFor(parts);

  const elapsedMs = finalDuration ?? (now - startRef.current);
  const elapsedLabel = formatElapsed(elapsedMs);

  // QA-spec format: caps "THOUGHT FOR 14S · 1 TOOL" once complete; while
  // running, "THINKING… 14S" so the caller can't confuse mid-flight chrome
  // with a finished trail. The pill background is unchanged; only the label
  // string + tracking step up to give the header a more confident read,
  // matching the reference design.
  const label = stillLoading
    ? `THINKING… ${elapsedLabel.toUpperCase()}`
    : `THOUGHT FOR ${elapsedLabel.toUpperCase()}${tools > 0 ? ` · ${tools} TOOL${tools === 1 ? '' : 'S'}` : ''}`;

  return (
    <div className="my-1 max-w-full w-full">
      {/* Full-width header — 50px tall, 14px label, 12px corner radius. Chevron
          on the LEFT and tinted to match the inner ToolCallChip chevrons so
          the outer/inner expanders read as the same control language. */}
      <button
        type="button"
        onClick={() => setUserOverride(!expanded)}
        className={cn(
          'group flex items-center gap-2 h-[50px] w-full px-4 rounded-ds-12 transition-colors',
          'bg-[#F5F3FF]/60 hover:bg-[#F5F3FF] border border-[#E1DBFF]/60',
          'text-[14px] font-medium leading-none',
        )}
      >
        {stillLoading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" style={{ color: ACCENT }} />
        ) : expanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        )}
        {icons.length > 0 && (
          <span className="flex -space-x-1.5 shrink-0">
            {icons.map((src, i) => (
              <img
                key={i}
                src={src}
                alt=""
                className="inline-block h-4 w-4 rounded-full bg-white object-contain ring-1 ring-white"
              />
            ))}
          </span>
        )}
        <span
          className={cn(
            'truncate tracking-wide text-left flex-1',
            stillLoading && 'animate-pulse',
          )}
          style={{ color: stillLoading ? ACCENT : '#46446C' }}
        >
          {label}
        </span>
      </button>

      {expanded && (
        <div className="mt-2 ml-2 pl-3 border-l-2 border-dashed border-[#E1DBFF]/80 flex flex-col gap-1.5">
          {parts.map((p, i) => renderPart(p, `rb-${i}`))}
        </div>
      )}
    </div>
  );
}
