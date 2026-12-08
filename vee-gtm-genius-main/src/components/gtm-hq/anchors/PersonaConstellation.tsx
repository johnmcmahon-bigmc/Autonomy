// Right-side hero anchor for the Personas page.
// Floating buyer-profile circles connected by faint lines like a mind map.

interface PersonaConstellationProps {
  count: number;
}

const NODES = [
  { x: 160, y: 60,  r: 28, label: 'CMO' },
  { x: 70,  y: 130, r: 24, label: 'VP' },
  { x: 250, y: 130, r: 24, label: 'PMM' },
  { x: 110, y: 230, r: 22, label: 'AE' },
  { x: 220, y: 230, r: 22, label: 'CS' },
];

export function PersonaConstellation({ count }: PersonaConstellationProps) {
  const visible = NODES.slice(0, Math.max(2, Math.min(count, NODES.length)));
  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 320 320"
        className="w-[280px] h-[280px] xl:w-[320px] xl:h-[320px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="pc-node" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F8F8FF" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#A5BDED" stopOpacity="0.6" />
          </radialGradient>
        </defs>

        {/* Constellation lines */}
        <g stroke="rgba(255,255,255,0.18)" strokeWidth="1" strokeDasharray="3 5">
          {visible.flatMap((n, i) =>
            visible.slice(i + 1).map((m, j) => (
              <line key={`${i}-${j}`} x1={n.x} y1={n.y} x2={m.x} y2={m.y} />
            ))
          )}
        </g>

        {/* Persona nodes */}
        {visible.map((n, i) => (
          <g
            key={n.label}
            style={{
              transformOrigin: `${n.x}px ${n.y}px`,
              animation: `pc-float ${4 + i * 0.4}s ease-in-out infinite`,
              animationDelay: `${i * 0.18}s`,
            }}
          >
            <circle cx={n.x} cy={n.y} r={n.r + 6} fill="rgba(89,76,232,0.28)" />
            <circle cx={n.x} cy={n.y} r={n.r} fill="url(#pc-node)" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" />
            <text x={n.x} y={n.y + 1} textAnchor="middle" dominantBaseline="middle" fill="rgba(40,33,90,1)" fontSize="11" fontWeight="800">
              {n.label}
            </text>
          </g>
        ))}

        {/* Centre count chip */}
        <g style={{ animation: 'pc-float 5s ease-in-out infinite', animationDelay: '0.4s' }}>
          <circle cx="160" cy="160" r="34" fill="rgba(16,20,26,0.78)" stroke="rgba(255,255,255,0.25)" />
          <text x="160" y="148" textAnchor="middle" fill="rgba(255,255,255,0.6)" fontSize="9" fontWeight="700" letterSpacing="1.4">PERSONAS</text>
          <text x="160" y="172" textAnchor="middle" fill="#F8F8FF" fontSize="22" fontWeight="800">{count}</text>
        </g>
      </svg>

      <style>{`
        @keyframes pc-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
      `}</style>
    </div>
  );
}
