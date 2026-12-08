// Friendly robot illustration for the Connected Agents empty state.
// Inline SVG so the page stays light. CSS animations add subtle life.

export function ConnectedAgentsEmptyVisual() {
  return (
    <div className="relative">
      <svg viewBox="0 0 120 120" className="w-[110px] h-[110px]" aria-hidden="true">
        <defs>
          <radialGradient id="cae-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(89,76,232,0.25)" />
            <stop offset="100%" stopColor="rgba(89,76,232,0)" />
          </radialGradient>
          <linearGradient id="cae-body" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F8F8FF" />
            <stop offset="100%" stopColor="#E1DBFF" />
          </linearGradient>
        </defs>

        {/* Background glow */}
        <circle cx="60" cy="60" r="58" fill="url(#cae-glow)" />

        {/* Antenna */}
        <line x1="60" y1="20" x2="60" y2="32" stroke="#594CE8" strokeWidth="2" strokeLinecap="round" />
        <circle cx="60" cy="18" r="3" fill="#594CE8" style={{ animation: 'cae-blink 2.4s ease-in-out infinite' }} />

        {/* Head */}
        <g style={{ transformOrigin: '60px 60px', animation: 'cae-tilt 4s ease-in-out infinite' }}>
          <rect x="32" y="32" width="56" height="48" rx="14" fill="url(#cae-body)" stroke="#594CE8" strokeWidth="1.5" />
          {/* Eyes */}
          <circle cx="48" cy="56" r="5" fill="#10141A" />
          <circle cx="72" cy="56" r="5" fill="#10141A" />
          <circle cx="50" cy="54" r="1.5" fill="#F8F8FF" />
          <circle cx="74" cy="54" r="1.5" fill="#F8F8FF" />
          {/* Smile */}
          <path d="M 50 70 Q 60 76 70 70" stroke="#594CE8" strokeWidth="2" strokeLinecap="round" fill="none" />
          {/* Side ears */}
          <rect x="26" y="50" width="6" height="14" rx="2" fill="#594CE8" />
          <rect x="88" y="50" width="6" height="14" rx="2" fill="#594CE8" />
        </g>

        {/* Body shadow */}
        <ellipse cx="60" cy="98" rx="28" ry="3" fill="rgba(89,76,232,0.18)" />
      </svg>

      <style>{`
        @keyframes cae-tilt  { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
        @keyframes cae-blink { 0%,90%,100% { opacity: 1; } 95% { opacity: 0.3; } }
      `}</style>
    </div>
  );
}
