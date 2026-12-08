import { useEffect, useState } from 'react';

/**
 * GlitchingWord
 * -------------
 * A rotating headline word that violently shatters into cyan / magenta /
 * violet RGB-split fragments before snapping into the next word in the
 * sequence. Tuned to match the aggressive POC: permanent RGB channel offset,
 * looping skew/blur bursts on the core text, and infinite ::before/::after
 * dispersion animations during the 300ms glitch window.
 *
 * - Loop interval: 3000ms between changes
 * - Glitch duration: 300ms (matches POC)
 * - Core text goes transparent during the burst so the coloured shadow
 *   layers can pop without being anchored by the static fill
 * - Layout stability: a hidden ghost span containing the longest word
 *   reserves space so the surrounding layout never jumps (zero CLS)
 * - Pure CSS keyframes on ::before / ::after (no JS animation libs, 60fps)
 */

const WORDS = ['GTM', 'Alignment', 'Work'] as const;

// Longest word — used by the hidden ghost spacer to reserve horizontal space.
// Measured visually: 'Alignment' is the widest of the set.
const WIDEST_WORD = 'Alignment';

export function GlitchingWord() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isGlitching, setIsGlitching] = useState(false);

  useEffect(() => {
    const loop = setInterval(() => {
      setIsGlitching(true);
      const swap = setTimeout(() => {
        setCurrentIndex(prev => (prev + 1) % WORDS.length);
        setIsGlitching(false);
      }, 300); // Glitch duration (POC-matched)
      return () => clearTimeout(swap);
    }, 3000); // Time between word changes

    return () => clearInterval(loop);
  }, []);

  return (
    <>
      <style>{GLITCH_STYLES}</style>
      <span className={`vee-glitch-wrapper${isGlitching ? ' is-glitching' : ''}`}>
        {/* Hidden spacer — reserves space for the longest word so layout never shifts */}
        <span className="vee-glitch-ghost" aria-hidden="true">{WIDEST_WORD}</span>
        {/* Visible glitching word */}
        <span
          className="vee-glitch-text"
          data-text={WORDS[currentIndex]}
        >
          {WORDS[currentIndex]}
        </span>
      </span>
      {/* No trailing full stop */}
    </>
  );
}

const GLITCH_STYLES = `
  .vee-glitch-wrapper {
    position: relative;
    display: inline-block;
    vertical-align: baseline;
    text-align: left;
    line-height: inherit;
  }

  .vee-glitch-ghost {
    display: inline-block;
    visibility: hidden;
    white-space: nowrap;
    pointer-events: none;
  }

  .vee-glitch-text {
    position: absolute;
    top: 0;
    left: 0;
    display: inline-block;
    white-space: nowrap;
    color: #ffffff;
    line-height: inherit;
  }

  /* Permanent RGB-split pseudo-element layers. Invisible until glitching. */
  .vee-glitch-text::before,
  .vee-glitch-text::after {
    content: attr(data-text);
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    color: #ffffff;
    opacity: 0;
    pointer-events: none;
    white-space: nowrap;
    background: transparent;
  }

  /* ── Glitch burst (300ms) ──────────────────────────────────────────────── */
  /* Core text goes transparent so RGB-split shadow layers can dominate,
     and violently skews with blur pulses. */
  .is-glitching .vee-glitch-text {
    color: transparent;
    animation: vee-glitch-skew 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94) both infinite;
  }

  /* Cyan / magenta channel — permanently offset +4px, infinite dispersion loop */
  .is-glitching .vee-glitch-text::before {
    left: 4px;
    opacity: 1;
    text-shadow:
      -2px 0   #594CE8,
      -15px 0  #594CE8,
       35px 5px #52c49d,
      -50px -10px #594CE8,
       80px 15px #ffffff;
    animation: vee-glitch-anim-1 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) both infinite reverse;
  }

  /* Magenta / violet channel — permanently offset -4px, infinite dispersion loop */
  .is-glitching .vee-glitch-text::after {
    left: -4px;
    opacity: 1;
    text-shadow:
       2px 0   #52c49d,
       15px 0  #52c49d,
      -35px -5px #594CE8,
       50px 10px #ffffff,
      -80px -15px #594CE8;
    animation: vee-glitch-anim-2 0.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) both infinite;
  }

  /* Violent skew + blur pulses on the core text */
  @keyframes vee-glitch-skew {
    0%   { transform: skew(0deg);    filter: blur(0); }
    10%  { transform: skew(-15deg);  filter: blur(1px); }
    20%  { transform: skew(12deg);   filter: blur(0); }
    30%  { transform: skew(-8deg);   filter: blur(2px); }
    40%  { transform: skew(15deg);   filter: blur(0); }
    50%  { transform: skew(-4deg);   filter: blur(1px); }
    60%  { transform: skew(10deg);   filter: blur(0); }
    70%  { transform: skew(-12deg);  filter: blur(2px); }
    80%  { transform: skew(6deg);    filter: blur(0); }
    90%  { transform: skew(-2deg);   filter: blur(1px); }
    100% { transform: skew(0deg);    filter: blur(0); }
  }

  /* Cyan/magenta channel dispersion — clip-path bands scatter horizontally */
  @keyframes vee-glitch-anim-1 {
    0%   { clip-path: inset(20% 0 80% 0); transform: translate(-10px,  2px); filter: blur(0); }
    20%  { clip-path: inset(60% 0 10% 0); transform: translate( 40px, -4px); filter: blur(2px); }
    40%  { clip-path: inset(40% 0 50% 0); transform: translate(-55px,  6px); filter: blur(1px); }
    60%  { clip-path: inset(80% 0  5% 0); transform: translate( 65px, -8px); filter: blur(2px); }
    80%  { clip-path: inset(10% 0 70% 0); transform: translate(-70px, 10px); filter: blur(1px); }
    100% { clip-path: inset(30% 0 50% 0); transform: translate(  0px,  0px); filter: blur(0); }
  }

  /* Magenta/violet channel dispersion — opposing clip-path bands */
  @keyframes vee-glitch-anim-2 {
    0%   { clip-path: inset(10% 0 60% 0); transform: translate( 10px,  2px); filter: blur(0); }
    20%  { clip-path: inset(80% 0  5% 0); transform: translate(-40px, -6px); filter: blur(1px); }
    40%  { clip-path: inset(30% 0 20% 0); transform: translate( 55px,  8px); filter: blur(2px); }
    60%  { clip-path: inset(70% 0 15% 0); transform: translate(-65px,  4px); filter: blur(1px); }
    80%  { clip-path: inset(20% 0 50% 0); transform: translate( 70px,-10px); filter: blur(2px); }
    100% { clip-path: inset(50% 0 30% 0); transform: translate(  0px,  0px); filter: blur(0); }
  }

  /* Respect reduced-motion preferences */
  @media (prefers-reduced-motion: reduce) {
    .is-glitching .vee-glitch-text {
      color: #ffffff;
      animation: none;
      filter: none;
    }
    .is-glitching .vee-glitch-text::before,
    .is-glitching .vee-glitch-text::after {
      animation: none;
      opacity: 0;
    }
  }
`;
