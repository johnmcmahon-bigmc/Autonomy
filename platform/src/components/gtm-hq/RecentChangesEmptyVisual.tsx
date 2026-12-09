// Clock illustration for the Recent Strategic Changes empty state.

export function RecentChangesEmptyVisual() {
  return (
    <div className="relative">
      <svg viewBox="0 0 120 120" className="w-[100px] h-[100px]" aria-hidden="true">
        <defs>
          <radialGradient id="rce-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(89,76,232,0.25)" />
            <stop offset="100%" stopColor="rgba(89,76,232,0)" />
          </radialGradient>
          <linearGradient id="rce-face" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F8F8FF" />
            <stop offset="100%" stopColor="#E1DBFF" />
          </linearGradient>
        </defs>

        <circle cx="60" cy="60" r="58" fill="url(#rce-glow)" />

        {/* Clock face */}
        <circle cx="60" cy="60" r="34" fill="url(#rce-face)" stroke="#594CE8" strokeWidth="2" />
        {/* Tick marks */}
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i * Math.PI) / 6;
          const inner = 28;
          const outer = i % 3 === 0 ? 22 : 25;
          const cx = 60 + Math.sin(angle) * inner;
          const cy = 60 - Math.cos(angle) * inner;
          const cx2 = 60 + Math.sin(angle) * outer;
          const cy2 = 60 - Math.cos(angle) * outer;
          return (
            <line
              key={i}
              x1={cx2}
              y1={cy2}
              x2={cx}
              y2={cy}
              stroke="#594CE8"
              strokeWidth={i % 3 === 0 ? 2 : 1}
              strokeLinecap="round"
            />
          );
        })}
        {/* Hour hand */}
        <line
          x1="60"
          y1="60"
          x2="60"
          y2="42"
          stroke="#594CE8"
          strokeWidth="3"
          strokeLinecap="round"
          style={{ transformOrigin: '60px 60px', animation: 'rce-hour 60s linear infinite' }}
        />
        {/* Minute hand */}
        <line
          x1="60"
          y1="60"
          x2="78"
          y2="60"
          stroke="#594CE8"
          strokeWidth="2"
          strokeLinecap="round"
          style={{ transformOrigin: '60px 60px', animation: 'rce-minute 8s linear infinite' }}
        />
        <circle cx="60" cy="60" r="3" fill="#594CE8" />
      </svg>

      <style>{`
        @keyframes rce-hour   { to { transform: rotate(360deg); } }
        @keyframes rce-minute { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
