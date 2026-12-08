// Right-side hero anchor for the Battlecards page.
// Concentric radar with rotating sweep + plotted competitor markers tinted by threat score.

interface CompetitorRadarProps {
  /** Plot up to 6 competitors. Threat 0–10. */
  competitors: Array<{ name: string; threat: number }>;
}

function threatTint(threat: number): string {
  if (threat >= 7) return '#C91E1C';
  if (threat >= 4) return '#F09C4B';
  return '#53C59D';
}

// Stable angles + radii so the layout is deterministic and not spinny.
const SLOTS = [
  { a: -Math.PI / 2,        rFactor: 0.9 },
  { a: -Math.PI / 2 + 1,    rFactor: 0.62 },
  { a: -Math.PI / 2 + 2.1,  rFactor: 0.78 },
  { a: -Math.PI / 2 + 3.2,  rFactor: 0.5  },
  { a: -Math.PI / 2 + 4.0,  rFactor: 0.85 },
  { a: -Math.PI / 2 + 5.0,  rFactor: 0.7  },
];

export function CompetitorRadar({ competitors }: CompetitorRadarProps) {
  const cx = 160;
  const cy = 160;
  const radius = 122;
  const visible = competitors.slice(0, 6);

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 320 320"
        className="w-[280px] h-[280px] xl:w-[320px] xl:h-[320px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="cr-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(89,76,232,0.25)" />
            <stop offset="100%" stopColor="rgba(89,76,232,0)" />
          </radialGradient>
          <linearGradient id="cr-sweep" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(83,197,157,0)" />
            <stop offset="100%" stopColor="rgba(83,197,157,0.55)" />
          </linearGradient>
        </defs>

        <circle cx={cx} cy={cy} r={radius + 10} fill="url(#cr-glow)" />

        {/* Concentric rings */}
        <g fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1">
          {[0.33, 0.66, 1].map((r) => (
            <circle key={r} cx={cx} cy={cy} r={radius * r} strokeDasharray={r === 1 ? '0' : '2 5'} />
          ))}
        </g>

        {/* Crosshair */}
        <g stroke="rgba(255,255,255,0.15)" strokeWidth="1">
          <line x1={cx - radius} y1={cy} x2={cx + radius} y2={cy} />
          <line x1={cx} y1={cy - radius} x2={cx} y2={cy + radius} />
        </g>

        {/* Sweep beam */}
        <g style={{ transformOrigin: `${cx}px ${cy}px`, animation: 'cr-spin 8s linear infinite' }}>
          <path d={`M ${cx} ${cy} L ${cx + radius} ${cy} A ${radius} ${radius} 0 0 0 ${cx + Math.cos(-0.6) * radius} ${cy + Math.sin(-0.6) * radius} Z`}
                fill="url(#cr-sweep)" />
        </g>

        {/* Plot markers */}
        {visible.map((c, i) => {
          const slot = SLOTS[i];
          const r = radius * slot.rFactor;
          const x = cx + Math.cos(slot.a) * r;
          const y = cy + Math.sin(slot.a) * r;
          const tint = threatTint(c.threat);
          return (
            <g key={c.name + i} style={{ transformOrigin: `${x}px ${y}px`, animation: `cr-blip ${3 + i * 0.4}s ease-in-out infinite`, animationDelay: `${i * 0.2}s` }}>
              <circle cx={x} cy={y} r="14" fill={tint} fillOpacity="0.25" />
              <circle cx={x} cy={y} r="6" fill={tint} stroke="#F8F8FF" strokeWidth="1.5" />
            </g>
          );
        })}

        {/* Centre — your product */}
        <circle cx={cx} cy={cy} r="9" fill="#594CE8" stroke="#F8F8FF" strokeWidth="2" />
        <text x={cx} y={cy + 28} textAnchor="middle" fill="rgba(255,255,255,0.8)" fontSize="9" fontWeight="700" letterSpacing="1.4">YOU</text>
      </svg>

      <style>{`
        @keyframes cr-spin { to { transform: rotate(360deg); } }
        @keyframes cr-blip { 0%,100% { transform: scale(1); } 50% { transform: scale(1.12); } }
      `}</style>
    </div>
  );
}
