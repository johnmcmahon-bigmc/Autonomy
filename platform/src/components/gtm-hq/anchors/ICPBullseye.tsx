// Right-side hero anchor for the ICP page.
//
// Concentric target with arrow + side glass chips matching the GTM HQ ICP
// reference design: Market Fit + ICP Score + matching-account avatars.

interface ICPBullseyeProps {
  score: number;
  matchingAccounts?: number | null;
}

export function ICPBullseye({ score, matchingAccounts }: ICPBullseyeProps) {
  const fitLabel = score >= 75 ? 'Strong' : score >= 50 ? 'Building' : 'Weak';
  const scoreLabel = score >= 75 ? 'Excellent' : score >= 50 ? 'Good' : 'Needs work';

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 360 320"
        className="w-[320px] h-[280px] xl:w-[380px] xl:h-[330px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="icp-glass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.04)" />
          </linearGradient>
          <linearGradient id="icp-arrow" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A5BDED" />
            <stop offset="100%" stopColor="#F8F8FF" />
          </linearGradient>
          <radialGradient id="icp-target" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F8F8FF" />
            <stop offset="60%" stopColor="#A5BDED" />
            <stop offset="100%" stopColor="#594CE8" />
          </radialGradient>
        </defs>

        {/* Background sparkles */}
        {[[20, 30], [340, 40], [330, 250], [40, 280]].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="1.5"
            fill="rgba(255,255,255,0.6)"
            style={{ animation: `icp-twinkle ${3 + i * 0.4}s ease-in-out infinite`, animationDelay: `${i * 0.3}s` }}
          />
        ))}

        {/* Target rings — centred at (220, 170) */}
        <g style={{ transformOrigin: '220px 170px', animation: 'icp-pulse 6s ease-in-out infinite' }}>
          <circle cx="220" cy="170" r="98" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
          <circle cx="220" cy="170" r="78" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
          <circle cx="220" cy="170" r="58" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.26)" strokeWidth="1.5" />
          <circle cx="220" cy="170" r="38" fill="rgba(165,189,237,0.45)" stroke="#F8F8FF" strokeWidth="1.5" />
          <circle cx="220" cy="170" r="20" fill="url(#icp-target)" stroke="#F8F8FF" strokeWidth="1.5" />
          <circle cx="220" cy="170" r="6" fill="#594CE8" />
        </g>

        {/* Arrow stuck in bullseye */}
        <g style={{ animation: 'icp-arrow-bob 4s ease-in-out infinite' }}>
          {/* Shaft */}
          <line x1="220" y1="170" x2="282" y2="108" stroke="url(#icp-arrow)" strokeWidth="3" strokeLinecap="round" />
          {/* Fletching */}
          <polygon points="276,102 296,82 300,108 280,128" fill="#A5BDED" stroke="#F8F8FF" strokeWidth="1" />
          <polygon points="284,110 304,90 308,116 288,136" fill="#594CE8" stroke="#F8F8FF" strokeWidth="1" opacity="0.8" />
          {/* Arrowhead at target — small glow */}
          <circle cx="220" cy="170" r="4" fill="#F8F8FF" />
        </g>

        {/* Floating sphere */}
        <circle cx="124" cy="280" r="14" fill="rgba(89,76,232,0.55)" />
        <circle cx="124" cy="280" r="14" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
        <circle cx="120" cy="276" r="4" fill="rgba(255,255,255,0.45)" />

        {/* Side panel: Market Fit — top right */}
        <g style={{ animation: 'icp-float 5s ease-in-out infinite' }}>
          <rect x="280" y="26" width="78" height="48" rx="10" fill="url(#icp-glass)" stroke="rgba(255,255,255,0.4)" />
          <text x="319" y="42" textAnchor="middle" fill="rgba(255,255,255,0.78)" fontSize="7" fontWeight="700" letterSpacing="1.4">
            MARKET FIT
          </text>
          <text x="319" y="58" textAnchor="middle" fill="#F8F8FF" fontSize="13" fontWeight="800">
            {fitLabel}
          </text>
          {/* Mini sparkline */}
          <path d="M 290 68 L 298 64 L 306 66 L 314 62 L 322 63 L 332 58 L 348 56" fill="none" stroke="#F8F8FF" strokeWidth="1.2" strokeLinecap="round" />
        </g>

        {/* Side panel: ICP Score — middle right */}
        <g style={{ animation: 'icp-float 6s ease-in-out infinite', animationDelay: '0.3s' }}>
          <rect x="280" y="86" width="78" height="62" rx="10" fill="url(#icp-glass)" stroke="rgba(255,255,255,0.4)" />
          <text x="319" y="103" textAnchor="middle" fill="rgba(255,255,255,0.78)" fontSize="7" fontWeight="700" letterSpacing="1.4">
            ICP SCORE
          </text>
          <text x="319" y="124" textAnchor="middle" fill="#F8F8FF" fontSize="20" fontWeight="800">
            {score}
          </text>
          <text x="319" y="138" textAnchor="middle" fill="rgba(255,255,255,0.55)" fontSize="8" fontWeight="600">
            {scoreLabel}
          </text>
          {/* Tiny progress ring */}
          <g transform="translate(345 100)">
            <circle r="6" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
            <circle
              r="6"
              fill="none"
              stroke="#F8F8FF"
              strokeWidth="1.5"
              strokeDasharray={`${(score / 100) * 37.7} 37.7`}
              strokeLinecap="round"
              transform="rotate(-90)"
            />
          </g>
        </g>

        {/* Side panel: Matching accounts — bottom right */}
        {matchingAccounts != null && matchingAccounts > 0 && (
          <g style={{ animation: 'icp-float 5.5s ease-in-out infinite', animationDelay: '0.6s' }}>
            <rect x="280" y="160" width="78" height="48" rx="10" fill="url(#icp-glass)" stroke="rgba(255,255,255,0.4)" />
            {/* Stacked avatars */}
            <g transform="translate(294 180)">
              <circle r="8" fill="#A5BDED" stroke="#F8F8FF" strokeWidth="1.5" />
              <circle cx="10" r="8" fill="#594CE8" stroke="#F8F8FF" strokeWidth="1.5" />
              <circle cx="20" r="8" fill="#0D4BA8" stroke="#F8F8FF" strokeWidth="1.5" />
            </g>
            <text x="350" y="184" textAnchor="end" fill="#F8F8FF" fontSize="11" fontWeight="800">
              +{matchingAccounts}
            </text>
            <text x="319" y="200" textAnchor="middle" fill="rgba(255,255,255,0.6)" fontSize="7" fontWeight="600">
              matching accounts
            </text>
          </g>
        )}
      </svg>

      <style>{`
        @keyframes icp-pulse      { 0%,100% { transform: scale(1); } 50% { transform: scale(1.02); } }
        @keyframes icp-float      { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes icp-arrow-bob  { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-1.5px); } }
        @keyframes icp-twinkle    { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } }
      `}</style>
    </div>
  );
}
