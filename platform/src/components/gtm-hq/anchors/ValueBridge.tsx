// Right-side hero anchor for the Value Proposition page.
// Two columns of dots — pains on the left, gains on the right — connected by
// a glowing arc representing the value bridge.

interface ValueBridgeProps {
  pains: number;
  gains: number;
}

export function ValueBridge({ pains, gains }: ValueBridgeProps) {
  const painCount = Math.max(2, Math.min(pains, 5));
  const gainCount = Math.max(2, Math.min(gains, 5));
  const painYs = Array.from({ length: painCount }, (_, i) => 60 + (i * 200) / Math.max(painCount - 1, 1));
  const gainYs = Array.from({ length: gainCount }, (_, i) => 60 + (i * 200) / Math.max(gainCount - 1, 1));

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 320 320"
        className="w-[280px] h-[280px] xl:w-[320px] xl:h-[320px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="vb-arc" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#C91E1C" stopOpacity="0.6" />
            <stop offset="50%" stopColor="#594CE8" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#53C59D" stopOpacity="0.85" />
          </linearGradient>
        </defs>

        {/* Bridge arcs */}
        <g fill="none" strokeWidth="1.5" opacity="0.85">
          {painYs.map((py, i) => {
            const gy = gainYs[i % gainCount];
            const cx = 160;
            const cy = (py + gy) / 2 - 30;
            return (
              <path
                key={i}
                d={`M 96 ${py} Q ${cx} ${cy} 224 ${gy}`}
                stroke="url(#vb-arc)"
                style={{ animation: `vb-flow ${5 + i}s ease-in-out infinite`, animationDelay: `${i * 0.2}s` }}
              />
            );
          })}
        </g>

        {/* Pain dots (left) */}
        {painYs.map((y, i) => (
          <g key={`p-${i}`}>
            <circle cx="96" cy={y} r="14" fill="rgba(201,30,28,0.25)" />
            <circle cx="96" cy={y} r="8" fill="#C91E1C" stroke="#F8F8FF" strokeWidth="1.5" />
          </g>
        ))}

        {/* Gain dots (right) */}
        {gainYs.map((y, i) => (
          <g key={`g-${i}`}>
            <circle cx="224" cy={y} r="14" fill="rgba(83,197,157,0.25)" />
            <circle cx="224" cy={y} r="8" fill="#53C59D" stroke="#F8F8FF" strokeWidth="1.5" />
          </g>
        ))}

        {/* Column labels */}
        <text x="96" y="36" textAnchor="middle" fill="rgba(255,255,255,0.65)" fontSize="9" fontWeight="700" letterSpacing="1.4">PAINS</text>
        <text x="224" y="36" textAnchor="middle" fill="rgba(255,255,255,0.65)" fontSize="9" fontWeight="700" letterSpacing="1.4">GAINS</text>
        <text x="96" y="296" textAnchor="middle" fill="#F8F8FF" fontSize="20" fontWeight="800">{pains}</text>
        <text x="224" y="296" textAnchor="middle" fill="#F8F8FF" fontSize="20" fontWeight="800">{gains}</text>
      </svg>

      <style>{`
        @keyframes vb-flow { 0%,100% { opacity: 0.55; } 50% { opacity: 1; } }
      `}</style>
    </div>
  );
}
