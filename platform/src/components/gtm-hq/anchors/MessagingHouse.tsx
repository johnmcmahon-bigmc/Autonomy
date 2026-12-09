// Right-side hero anchor for the Messaging page.
//
// Replaces the old "house" illustration with a stack of speech-bubble cards
// — one per value pillar — flanked by a propositions chip on top. Cleaner
// metaphor for "messaging across channels" than the literal house silhouette.

interface MessagingHouseProps {
  pillars: number;
}

export function MessagingHouse({ pillars }: MessagingHouseProps) {
  const visible = Math.max(2, Math.min(pillars || 3, 4));

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 360 320"
        className="w-[320px] h-[280px] xl:w-[380px] xl:h-[330px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mh-glass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.04)" />
          </linearGradient>
          <linearGradient id="mh-bubble" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.95)" />
            <stop offset="100%" stopColor="rgba(165,189,237,0.7)" />
          </linearGradient>
        </defs>

        {/* Background sparkles */}
        {[[24, 36], [336, 50], [340, 250], [22, 280]].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="1.5"
            fill="rgba(255,255,255,0.6)"
            style={{ animation: `mh-twinkle ${3 + i * 0.5}s ease-in-out infinite`, animationDelay: `${i * 0.3}s` }}
          />
        ))}

        {/* Top-left propositions chip */}
        <g style={{ animation: 'mh-float 5s ease-in-out infinite' }}>
          <rect x="40" y="36" width="118" height="60" rx="14" fill="url(#mh-glass)" stroke="rgba(255,255,255,0.4)" />
          <text x="99" y="58" textAnchor="middle" fill="rgba(255,255,255,0.78)" fontSize="9" fontWeight="700" letterSpacing="1.4">
            PROPOSITIONS
          </text>
          <line x1="58" y1="72" x2="140" y2="72" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="58" y1="80" x2="120" y2="80" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" strokeLinecap="round" />
        </g>

        {/* Connecting beam to centre stack */}
        <line x1="158" y1="66" x2="200" y2="100" stroke="rgba(255,255,255,0.18)" strokeDasharray="2 4" strokeWidth="1" />

        {/* Centre stack of speech-bubble cards (one per pillar) */}
        {Array.from({ length: visible }).map((_, i) => {
          const baseX = 200;
          const baseY = 80 + i * 38;
          const offsetX = i % 2 === 0 ? 0 : 16;
          return (
            <g
              key={i}
              style={{
                transformOrigin: `${baseX + offsetX}px ${baseY}px`,
                animation: `mh-float ${4 + i * 0.4}s ease-in-out infinite`,
                animationDelay: `${i * 0.18}s`,
              }}
            >
              <rect
                x={baseX + offsetX}
                y={baseY}
                width="130"
                height="32"
                rx="10"
                fill="url(#mh-bubble)"
                stroke="rgba(255,255,255,0.55)"
              />
              <line x1={baseX + offsetX + 14} y1={baseY + 13} x2={baseX + offsetX + 100} y2={baseY + 13} stroke="rgba(40,33,90,0.6)" strokeWidth="1.5" strokeLinecap="round" />
              <line x1={baseX + offsetX + 14} y1={baseY + 21} x2={baseX + offsetX + 80} y2={baseY + 21} stroke="rgba(40,33,90,0.35)" strokeWidth="1.5" strokeLinecap="round" />
              {/* Pillar dot */}
              <circle cx={baseX + offsetX + 122} cy={baseY + 16} r="3" fill="#594CE8" />
            </g>
          );
        })}

        {/* Bottom channel chip */}
        <g style={{ animation: 'mh-float 6s ease-in-out infinite', animationDelay: '0.6s' }}>
          <rect x="60" y="244" width="220" height="38" rx="12" fill="url(#mh-glass)" stroke="rgba(255,255,255,0.35)" />
          <text x="170" y="262" textAnchor="middle" fill="rgba(255,255,255,0.78)" fontSize="9" fontWeight="700" letterSpacing="1.4">
            PROOF · CHANNELS
          </text>
          {/* Pillar count badge */}
          <rect x="200" y="270" width="68" height="6" rx="3" fill="rgba(255,255,255,0.18)" />
          <rect x="200" y="270" width={Math.min(68, visible * 17)} height="6" rx="3" fill="#F8F8FF" />
        </g>

        {/* Floating sphere */}
        <circle cx="332" cy="280" r="14" fill="rgba(89,76,232,0.55)" />
        <circle cx="332" cy="280" r="14" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
        <circle cx="328" cy="276" r="4" fill="rgba(255,255,255,0.45)" />
      </svg>

      <style>{`
        @keyframes mh-float    { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes mh-twinkle  { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } }
      `}</style>
    </div>
  );
}
