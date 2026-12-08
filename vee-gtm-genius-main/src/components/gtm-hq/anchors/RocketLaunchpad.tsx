// Right-side hero anchor for the Launch Plan page.
// Stylised rocket on a launchpad with an orbit ring + readiness checklist.

interface RocketLaunchpadProps {
  readinessPercent: number;
  taskCount: number;
}

export function RocketLaunchpad({ readinessPercent, taskCount }: RocketLaunchpadProps) {
  const cx = 200;
  const cy = 168;

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 320 320"
        className="w-[280px] h-[280px] xl:w-[320px] xl:h-[320px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="rl-body" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F8F8FF" />
            <stop offset="100%" stopColor="#A5BDED" />
          </linearGradient>
          <linearGradient id="rl-flame" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#F09C4B" />
            <stop offset="100%" stopColor="#C91E1C" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="rl-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(89,76,232,0.35)" />
            <stop offset="100%" stopColor="rgba(89,76,232,0)" />
          </radialGradient>
        </defs>

        {/* Glow */}
        <circle cx={cx} cy={cy} r="120" fill="url(#rl-glow)" />

        {/* Orbit ring */}
        <ellipse cx={cx} cy={cy + 4} rx="120" ry="36" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" strokeDasharray="3 6" style={{ transformOrigin: `${cx}px ${cy}px`, animation: 'rl-orbit 28s linear infinite' }} />
        <ellipse cx={cx} cy={cy + 4} rx="86" ry="22" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" strokeDasharray="2 4" />

        {/* Rocket */}
        <g style={{ transformOrigin: `${cx}px ${cy + 20}px`, animation: 'rl-launch 4s ease-in-out infinite' }}>
          {/* Flame */}
          <path d={`M ${cx - 10} ${cy + 50} Q ${cx} ${cy + 96} ${cx + 10} ${cy + 50} Z`} fill="url(#rl-flame)" />
          {/* Body */}
          <rect x={cx - 14} y={cy - 30} width="28" height="80" rx="6" fill="url(#rl-body)" stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" />
          {/* Nose */}
          <path d={`M ${cx - 14} ${cy - 30} Q ${cx} ${cy - 56} ${cx + 14} ${cy - 30} Z`} fill="#594CE8" stroke="#F8F8FF" strokeWidth="1.5" />
          {/* Window */}
          <circle cx={cx} cy={cy - 6} r="6" fill="#10141A" stroke="#F8F8FF" strokeWidth="1.5" />
          {/* Fins */}
          <path d={`M ${cx - 14} ${cy + 30} L ${cx - 30} ${cy + 50} L ${cx - 14} ${cy + 50} Z`} fill="#594CE8" />
          <path d={`M ${cx + 14} ${cy + 30} L ${cx + 30} ${cy + 50} L ${cx + 14} ${cy + 50} Z`} fill="#594CE8" />
        </g>

        {/* Readiness chip */}
        <g style={{ animation: 'rl-bob 5s ease-in-out infinite' }}>
          <rect x="20" y="70" width="84" height="56" rx="8" fill="rgba(16,20,26,0.78)" stroke="rgba(255,255,255,0.25)" />
          <text x="62" y="92" textAnchor="middle" fill="rgba(255,255,255,0.6)" fontSize="9" fontWeight="700" letterSpacing="1.4">READINESS</text>
          <text x="62" y="116" textAnchor="middle" fill="#F8F8FF" fontSize="20" fontWeight="800">{readinessPercent}%</text>
        </g>

        {/* Task chip */}
        <g style={{ animation: 'rl-bob 6s ease-in-out infinite', animationDelay: '0.5s' }}>
          <rect x="20" y="200" width="84" height="56" rx="8" fill="rgba(16,20,26,0.78)" stroke="rgba(255,255,255,0.25)" />
          <text x="62" y="222" textAnchor="middle" fill="rgba(255,255,255,0.6)" fontSize="9" fontWeight="700" letterSpacing="1.4">TASKS</text>
          <text x="62" y="246" textAnchor="middle" fill="#F8F8FF" fontSize="20" fontWeight="800">{taskCount}</text>
        </g>
      </svg>

      <style>{`
        @keyframes rl-launch { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes rl-bob    { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes rl-orbit  { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
