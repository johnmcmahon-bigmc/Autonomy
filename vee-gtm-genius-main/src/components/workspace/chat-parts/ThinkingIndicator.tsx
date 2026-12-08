import { useEffect, useRef, useState } from 'react';

const ACCENT = '#594CE8';

interface Props {
  /** When true, the timer ticks. When false, the indicator hides. */
  active: boolean;
}

function format(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  if (total < 60) return `0:${total.toString().padStart(2, '0')}`;
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** Compact pulsing "Thinking… (0:0X)" indicator shown while the agent
 *  is composing a response and hasn't yet streamed any tool_call or text
 *  parts. Replaces the static three-dot bubble. */
export function ThinkingIndicator({ active }: Props) {
  const startRef = useRef<number>(Date.now());
  const [now, setNow] = useState<number>(Date.now());

  useEffect(() => {
    if (!active) return;
    startRef.current = Date.now();
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);

  if (!active) return null;

  return (
    <span
      className="inline-flex items-center gap-1.5 text-[12px] font-medium animate-pulse"
      style={{ color: ACCENT }}
    >
      <span
        className="inline-block h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: ACCENT, animation: 'tool-breathe 1.4s ease-in-out infinite' }}
      />
      Thinking… ({format(now - startRef.current)})
    </span>
  );
}
