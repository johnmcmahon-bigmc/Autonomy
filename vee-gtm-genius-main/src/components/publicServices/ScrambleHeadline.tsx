import { useEffect, useMemo, useRef, useState } from 'react';

// Uniform-weight block/shade pool — reads as texture, not flicker.
const CHARS = '░▒▓█▚▞▙▟▛▜';

// How often a still-scrambling slot picks a new glyph. Lower = busier.
const TICK_MS = 70;
// How much of the total duration is used to stagger per-char reveal times.
// Lower packs reveals to the end (crisper resolve), higher spreads earlier.
const REVEAL_SPREAD = 0.85;

function randomCharExcept(prev: string) {
  // Bias picks so a slot doesn't repeat the same glyph twice — kills "stuck" look.
  let c = CHARS[Math.floor(Math.random() * CHARS.length)];
  if (c === prev) c = CHARS[(CHARS.indexOf(c) + 1) % CHARS.length];
  return c;
}

function initialScramble(text: string) {
  let s = '';
  for (let i = 0; i < text.length; i++) s += text[i] === ' ' ? ' ' : randomCharExcept('');
  return s;
}

/** Ease-out quadratic: starts fast, settles gently. */
function easeOutQuad(t: number) {
  return t * (2 - t);
}

/**
 * Scramble a single target string over `duration` ms after `startDelay`.
 * - Each character has its own random reveal time (soft settle, no wipe front).
 * - Glyph churn is throttled to TICK_MS (~14Hz) so it reads instead of strobes.
 */
function useScramble(text: string, startDelay = 0, duration = 2400) {
  const [out, setOut] = useState(() => initialScramble(text));
  const rafRef = useRef<number | null>(null);

  // Per-character reveal offsets in ms, regenerated whenever text changes.
  const revealAt = useMemo(() => {
    const spread = duration * REVEAL_SPREAD;
    return Array.from({ length: text.length }, () => Math.random() * spread);
  }, [text, duration]);

  useEffect(() => {
    let start: number | null = null;
    let lastTick = 0;
    const current = initialScramble(text).split('');
    setOut(current.join(''));

    const timeout = window.setTimeout(() => {
      const step = (ts: number) => {
        if (start === null) start = ts;
        const elapsed = ts - start;
        const progress = Math.min(1, elapsed / duration);

        // Throttle glyph churn: only refresh scrambled slots every TICK_MS.
        const shouldTick = ts - lastTick >= TICK_MS;
        if (shouldTick) lastTick = ts;

        let changed = false;
        // Reveal window: chars lock in between their revealAt offset and end of duration.
        const lockPad = duration - duration * REVEAL_SPREAD;
        for (let i = 0; i < text.length; i++) {
          const ch = text[i];
          if (ch === ' ') {
            if (current[i] !== ' ') { current[i] = ' '; changed = true; }
            continue;
          }
          if (elapsed >= revealAt[i] + lockPad) {
            if (current[i] !== ch) { current[i] = ch; changed = true; }
          } else if (shouldTick) {
            const next = randomCharExcept(current[i]);
            if (next !== current[i]) { current[i] = next; changed = true; }
          }
        }

        if (changed) setOut(current.join(''));

        if (progress < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          setOut(text);
        }
      };
      rafRef.current = requestAnimationFrame(step);
    }, startDelay);

    return () => {
      window.clearTimeout(timeout);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [text, startDelay, duration, revealAt]);

  return out;
}

/**
 * Two-line hero headline. Line 1 in slate-900 scrambles once on mount.
 * Line 2 cycles through `line2Phrases` in the teal accent, scrambling
 * each phrase in, holding, then scrambling to the next.
 */
export function ScrambleHeadline({
  line1,
  line2Phrases,
  holdMs = 2200,
  scrambleMs = 1860,
}: {
  line1: string;
  line2Phrases: string[];
  holdMs?: number;
  scrambleMs?: number;
}) {
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    if (line2Phrases.length <= 1) return;
    const t = window.setTimeout(() => {
      setPhraseIdx((i) => (i + 1) % line2Phrases.length);
    }, scrambleMs + holdMs);
    return () => window.clearTimeout(t);
  }, [phraseIdx, line2Phrases.length, scrambleMs, holdMs]);

  const b = useScramble(line2Phrases[phraseIdx], phraseIdx === 0 ? 500 : 0, scrambleMs);

  return (
    <h1
      className="mt-3 font-bold tracking-tight leading-[1.1]"
      style={{ fontSize: 'clamp(2rem, 5vw, 52px)' }}
    >
      <span className="block text-slate-900">{line1}</span>
      <span className="block text-[#0F766E]">{b}</span>
    </h1>
  );
}
