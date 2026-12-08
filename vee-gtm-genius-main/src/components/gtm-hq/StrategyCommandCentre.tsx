import type { ArtefactHealth } from '@/hooks/useGTMStrategyHealth';

// Right-side hero anchor for the GTM Strategy Health hero.
//
// Composes four floating glass panels matching the GTM HQ design reference:
//   1. Strategic Alignment   — large completeness ring
//   2. Market Focus          — sparkline area chart
//   3. Execution Readiness   — vertical bar chart (one per artefact)
//   4. Competitive Edge      — radar polygon
//
// Pure SVG + CSS keyframes for ambient motion. Receives `artefacts` so each
// panel can reflect real per-artefact health.

interface StrategyCommandCentreProps {
  artefacts: ArtefactHealth[];
  /** 0–100 overall completeness; rendered in the centre disc. */
  score: number;
}

export function StrategyCommandCentre({ artefacts, score }: StrategyCommandCentreProps) {
  const safeArtefacts = artefacts.length > 0
    ? artefacts
    : Array.from({ length: 7 }, (_, i) => ({ key: `_${i}`, completeness: 0 } as unknown as Pick<ArtefactHealth, 'key' | 'completeness'>));

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 360 320"
        className="w-[320px] h-[280px] xl:w-[380px] xl:h-[330px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="scc-glass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.04)" />
          </linearGradient>
          <radialGradient id="scc-ring-fill" cx="50%" cy="50%" r="50%">
            <stop offset="60%" stopColor="rgba(165,189,237,0.0)" />
            <stop offset="100%" stopColor="rgba(165,189,237,0.18)" />
          </radialGradient>
          <linearGradient id="scc-bar" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#A5BDED" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#F8F8FF" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="scc-spark" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(89,76,232,0.0)" />
            <stop offset="50%" stopColor="rgba(165,189,237,0.65)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.95)" />
          </linearGradient>
        </defs>

        {/* Background sparkles + connecting lines for depth */}
        <g aria-hidden="true">
          {[
            [50, 60], [310, 50], [340, 220], [40, 250], [200, 30], [200, 290],
          ].map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="1.5"
              fill="rgba(255,255,255,0.6)"
              style={{ animation: `scc-twinkle ${3 + i * 0.5}s ease-in-out infinite`, animationDelay: `${i * 0.3}s` }}
            />
          ))}
        </g>

        {/* Panel 1 — Strategic Alignment ring (top-centre, slightly left) */}
        <g style={{ animation: 'scc-float 5s ease-in-out infinite' }}>
          <rect x="86" y="18" width="120" height="92" rx="14" fill="url(#scc-glass)" stroke="rgba(255,255,255,0.4)" />
          <text x="146" y="38" textAnchor="middle" fill="rgba(255,255,255,0.78)" fontSize="8" fontWeight="700" letterSpacing="1.4">
            STRATEGIC ALIGNMENT
          </text>
          {/* Big ring */}
          <g transform="translate(146 76)">
            <circle r="28" fill="url(#scc-ring-fill)" />
            <circle r="28" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="6" />
            {/* Progress arc — start at -90° */}
            <circle
              r="28"
              fill="none"
              stroke="#F8F8FF"
              strokeWidth="6"
              strokeDasharray={`${(score / 100) * 175.929} 175.929`}
              strokeLinecap="round"
              transform="rotate(-90)"
              style={{ animation: 'scc-grow 1.2s ease-out forwards' }}
            />
            <text textAnchor="middle" fill="#F8F8FF" fontSize="16" fontWeight="800" dominantBaseline="middle" dy="2">
              {score}
            </text>
          </g>
          <text x="146" y="103" textAnchor="middle" fill="rgba(255,255,255,0.55)" fontSize="8" fontWeight="600">
            {score}% Complete
          </text>
        </g>

        {/* Panel 2 — Market Focus sparkline (top-right) */}
        <g style={{ animation: 'scc-float 6s ease-in-out infinite', animationDelay: '0.4s' }}>
          <rect x="216" y="60" width="124" height="78" rx="14" fill="url(#scc-glass)" stroke="rgba(255,255,255,0.35)" />
          <text x="278" y="80" textAnchor="middle" fill="rgba(255,255,255,0.78)" fontSize="8" fontWeight="700" letterSpacing="1.4">
            MARKET FOCUS
          </text>
          {/* Sparkline area */}
          <path
            d="M 230 122 L 246 116 L 260 120 L 274 108 L 288 112 L 302 100 L 316 104 L 326 95 L 326 130 L 230 130 Z"
            fill="url(#scc-spark)"
            opacity="0.6"
          />
          <path
            d="M 230 122 L 246 116 L 260 120 L 274 108 L 288 112 L 302 100 L 316 104 L 326 95"
            fill="none"
            stroke="#F8F8FF"
            strokeWidth="1.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle cx="326" cy="95" r="3" fill="#F8F8FF" />
        </g>

        {/* Panel 3 — Execution Readiness bars (bottom-left) */}
        <g style={{ animation: 'scc-float 5.5s ease-in-out infinite', animationDelay: '0.8s' }}>
          <rect x="20" y="170" width="160" height="90" rx="14" fill="url(#scc-glass)" stroke="rgba(255,255,255,0.35)" />
          <text x="100" y="190" textAnchor="middle" fill="rgba(255,255,255,0.78)" fontSize="8" fontWeight="700" letterSpacing="1.4">
            EXECUTION READINESS
          </text>
          {/* 7 bars */}
          {safeArtefacts.slice(0, 7).map((a, i) => {
            const baseX = 30 + i * 21;
            const maxH = 38;
            const h = Math.max(4, (a.completeness / 100) * maxH);
            return (
              <g key={a.key}>
                <rect x={baseX} y={250 - h} width="14" height={h} rx="2" fill="url(#scc-bar)" />
                <rect x={baseX} y="246" width="14" height="2" fill="rgba(255,255,255,0.35)" />
              </g>
            );
          })}
        </g>

        {/* Panel 4 — Competitive Edge radar (bottom-right) */}
        <g style={{ animation: 'scc-float 6.2s ease-in-out infinite', animationDelay: '1.2s' }}>
          <rect x="200" y="170" width="140" height="120" rx="14" fill="url(#scc-glass)" stroke="rgba(255,255,255,0.35)" />
          <text x="270" y="190" textAnchor="middle" fill="rgba(255,255,255,0.78)" fontSize="8" fontWeight="700" letterSpacing="1.4">
            COMPETITIVE EDGE
          </text>
          {/* Hex grid + filled polygon */}
          <g transform="translate(270 240)">
            {/* outer hex */}
            <polygon
              points="0,-32 28,-16 28,16 0,32 -28,16 -28,-16"
              fill="none"
              stroke="rgba(255,255,255,0.2)"
              strokeWidth="1"
            />
            <polygon
              points="0,-22 19,-11 19,11 0,22 -19,11 -19,-11"
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1"
            />
            {/* dynamic polygon — six points reflecting first six artefacts */}
            <polygon
              points={(() => {
                const points: Array<[number, number]> = [];
                for (let i = 0; i < 6; i++) {
                  const angle = (Math.PI / 3) * i - Math.PI / 2;
                  const mag = ((safeArtefacts[i]?.completeness ?? 30) / 100) * 30;
                  points.push([Math.cos(angle) * mag, Math.sin(angle) * mag]);
                }
                return points.map((p) => p.join(',')).join(' ');
              })()}
              fill="rgba(89,76,232,0.45)"
              stroke="#F8F8FF"
              strokeWidth="1.2"
            />
          </g>
        </g>

        {/* Floating sphere for depth */}
        <circle cx="332" cy="280" r="14" fill="rgba(89,76,232,0.55)" />
        <circle cx="332" cy="280" r="14" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
        <circle cx="328" cy="276" r="4" fill="rgba(255,255,255,0.45)" />
      </svg>

      <style>{`
        @keyframes scc-float    { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes scc-twinkle  { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } }
        @keyframes scc-grow     { from { stroke-dasharray: 0 175.929; } }
      `}</style>
    </div>
  );
}
