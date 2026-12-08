// Right-side hero anchor for the Positioning Canvas page.
//
// Composition matching the reference: a centre "Positioning Canvas" 3D map
// surrounded by four floating glass cards — Anchors / Problem / Arguments /
// Differentiation. Pure SVG + CSS keyframes.

interface PositioningRadarProps {
  /** 0–1 strength per axis: category, problem, arguments, differentiation. */
  axes: { category: number; problem: number; argument: number; differentiation: number };
}

export function PositioningRadar({ axes }: PositioningRadarProps) {
  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 380 320"
        className="w-[340px] h-[280px] xl:w-[400px] xl:h-[330px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="pr-glass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.04)" />
          </linearGradient>
          <radialGradient id="pr-canvas" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(165,189,237,0.7)" />
            <stop offset="100%" stopColor="rgba(89,76,232,0.2)" />
          </radialGradient>
          <linearGradient id="pr-line" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="50%" stopColor="rgba(255,255,255,0.6)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>

        {/* Background sparkles */}
        {[[20, 30], [350, 40], [340, 280], [30, 290]].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="1.5"
            fill="rgba(255,255,255,0.6)"
            style={{ animation: `pr-twinkle ${3 + i * 0.5}s ease-in-out infinite`, animationDelay: `${i * 0.3}s` }}
          />
        ))}

        {/* Centre Positioning Canvas card — the "stage" */}
        <g style={{ animation: 'pr-float 6s ease-in-out infinite' }}>
          <rect x="118" y="70" width="160" height="120" rx="14" fill="url(#pr-glass)" stroke="rgba(255,255,255,0.5)" />
          <text x="198" y="88" textAnchor="middle" fill="rgba(255,255,255,0.85)" fontSize="9" fontWeight="700" letterSpacing="1.2">
            POSITIONING CANVAS
          </text>
          {/* 3D map surface — concentric ellipses with markers */}
          <g transform="translate(198 144)">
            <ellipse rx="56" ry="22" fill="url(#pr-canvas)" stroke="rgba(255,255,255,0.5)" />
            <ellipse rx="42" ry="16" fill="none" stroke="rgba(255,255,255,0.4)" strokeDasharray="2 4" />
            <ellipse rx="28" ry="11" fill="none" stroke="rgba(255,255,255,0.3)" strokeDasharray="2 4" />
            {/* Plot points */}
            <circle cx="-22" cy="-3" r="3" fill="#F8F8FF" />
            <circle cx="14" cy="6" r="3" fill="#F8F8FF" />
            <circle cx="34" cy="-8" r="3" fill="#F8F8FF" />
            {/* Centre triangle marker */}
            <polygon points="0,-6 6,4 -6,4" fill="#F8F8FF" />
          </g>
          {/* Pedestal shadow */}
          <ellipse cx="198" cy="178" rx="56" ry="4" fill="rgba(0,0,0,0.18)" />
        </g>

        {/* Anchors card — top-left */}
        <FloatingCard
          x={20}
          y={50}
          width={84}
          height={50}
          label="ANCHORS"
          accent="📍"
          delay="0.2s"
          strength={axes.category}
        />

        {/* Problem card — bottom-left */}
        <FloatingCard
          x={20}
          y={210}
          width={84}
          height={50}
          label="PROBLEM"
          accent="?"
          delay="0.5s"
          strength={axes.problem}
        />

        {/* Arguments card — top-right */}
        <FloatingCard
          x={290}
          y={50}
          width={84}
          height={50}
          label="ARGUMENTS"
          accent="⚖"
          delay="0.3s"
          strength={axes.argument}
        />

        {/* Differentiation card — bottom-right */}
        <FloatingCard
          x={290}
          y={210}
          width={84}
          height={50}
          label="DIFF"
          accent="◆"
          delay="0.6s"
          strength={axes.differentiation}
        />

        {/* Connecting lines from corner cards to centre canvas */}
        <g stroke="url(#pr-line)" strokeWidth="1" strokeDasharray="2 4">
          <line x1="104" y1="75" x2="118" y2="100" />
          <line x1="104" y1="235" x2="118" y2="170" />
          <line x1="278" y1="100" x2="290" y2="75" />
          <line x1="278" y1="170" x2="290" y2="235" />
        </g>

        {/* Floating sphere */}
        <circle cx="358" cy="150" r="10" fill="rgba(89,76,232,0.55)" />
        <circle cx="358" cy="150" r="10" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
      </svg>

      <style>{`
        @keyframes pr-float    { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes pr-twinkle  { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } }
      `}</style>
    </div>
  );
}

interface FloatingCardProps {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  accent: string;
  delay: string;
  strength: number;
}

function FloatingCard({ x, y, width, height, label, accent, delay, strength }: FloatingCardProps) {
  return (
    <g style={{ animation: `pr-float 5s ease-in-out infinite`, animationDelay: delay }}>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="10"
        fill="url(#pr-glass)"
        stroke="rgba(255,255,255,0.4)"
      />
      <text x={x + 14} y={y + 18} fill="#F8F8FF" fontSize="11" fontWeight="700">
        {accent}
      </text>
      <text x={x + 30} y={y + 19} fill="rgba(255,255,255,0.8)" fontSize="8" fontWeight="700" letterSpacing="1.2">
        {label}
      </text>
      {/* Two-line indicator */}
      <line x1={x + 12} y1={y + 30} x2={x + width - 12} y2={y + 30} stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
      <line
        x1={x + 12}
        y1={y + 30}
        x2={x + 12 + (width - 24) * Math.max(0.05, Math.min(strength, 1))}
        y2={y + 30}
        stroke="#F8F8FF"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <line x1={x + 12} y1={y + 38} x2={x + 12 + (width - 24) * 0.55} y2={y + 38} stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
    </g>
  );
}
