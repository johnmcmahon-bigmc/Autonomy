// Right-side hero anchor for the ICP page.
//
// PRD Screen 1 visual: darker purple radar/fit scanner with a central market
// fit score, floating account cards (top-fit examples), and a metric chip
// row (signals analysed, models running, confidence, freshness).
//
// Pure SVG + CSS keyframes — no external libs.

interface AccountCard {
  name: string;
  score: number;
}

interface ICPFitScannerProps {
  /** 0–100 market fit. */
  score: number;
  /** Number of signals scanned (e.g. 12_400_000 → "12.4M"). */
  signals?: number;
  /** Number of fit models running. */
  models?: number;
  /** Overall AI confidence as a percent. */
  confidence?: number;
  /** Last-updated relative label (e.g. "2m ago"). */
  updatedLabel?: string;
  /** Top fit accounts surfaced as glass chips. */
  accounts?: AccountCard[];
}

function formatSignals(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return n.toString();
}

export function ICPFitScanner({
  score,
  signals = 12_400_000,
  models = 8,
  confidence = 96,
  updatedLabel = '2m ago',
  accounts = [
    { name: 'Acme Corp', score: 94 },
    { name: 'Northbridge', score: 88 },
    { name: 'Vector Global', score: 72 },
  ],
}: ICPFitScannerProps) {
  const r = 56; // ring radius
  const circumference = 2 * Math.PI * r;
  const dash = (score / 100) * circumference;
  const fitLabel = score >= 75 ? 'Excellent' : score >= 50 ? 'Strong' : score >= 25 ? 'Building' : 'Weak';

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <svg
        viewBox="0 0 360 320"
        className="w-[320px] h-[280px] xl:w-[380px] xl:h-[330px] drop-shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="icp-scanner-panel" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="rgba(89,76,232,0.45)" />
            <stop offset="100%" stopColor="rgba(20,16,48,0.85)" />
          </radialGradient>
          <linearGradient id="icp-scanner-arc" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F8F8FF" />
            <stop offset="100%" stopColor="#A5BDED" />
          </linearGradient>
          <linearGradient id="icp-scanner-glass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.04)" />
          </linearGradient>
          <radialGradient id="icp-scanner-sweep" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(89,76,232,0.0)" />
            <stop offset="80%" stopColor="rgba(89,76,232,0.0)" />
            <stop offset="100%" stopColor="rgba(165,189,237,0.45)" />
          </radialGradient>
        </defs>

        {/* Background sparkles */}
        {[
          [40, 30],
          [310, 20],
          [340, 250],
          [20, 290],
          [200, 12],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="1.5"
            fill="rgba(255,255,255,0.6)"
            style={{
              animation: `icp-twinkle ${3 + i * 0.4}s ease-in-out infinite`,
              animationDelay: `${i * 0.3}s`,
            }}
          />
        ))}

        {/* Scanner panel — dark glass */}
        <g>
          <rect
            x="40"
            y="40"
            width="190"
            height="240"
            rx="20"
            fill="url(#icp-scanner-panel)"
            stroke="rgba(255,255,255,0.18)"
          />

          {/* Eyebrow */}
          <text
            x="135"
            y="64"
            textAnchor="middle"
            fill="rgba(255,255,255,0.75)"
            fontSize="8"
            fontWeight="700"
            letterSpacing="1.6"
          >
            ICP FIT ENGINE
          </text>

          {/* Radar concentric rings */}
          <g transform="translate(135 165)" style={{ animation: 'icp-scanner-pulse 5s ease-in-out infinite' }}>
            {[80, 64, 48, 32].map((rr, i) => (
              <circle
                key={i}
                r={rr}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="1"
              />
            ))}

            {/* Sweep wedge */}
            <g style={{ transformOrigin: '0 0', animation: 'icp-scanner-sweep 4s linear infinite' }}>
              <path d="M 0 0 L 0 -80 A 80 80 0 0 1 64 -48 Z" fill="url(#icp-scanner-sweep)" opacity="0.7" />
            </g>

            {/* Score ring */}
            <circle r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="5" />
            <circle
              r={r}
              fill="none"
              stroke="url(#icp-scanner-arc)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference}`}
              transform="rotate(-90)"
              style={{ animation: 'icp-scanner-grow 1.2s ease-out forwards' }}
            />

            {/* Score number */}
            <text
              textAnchor="middle"
              fill="#F8F8FF"
              fontSize="38"
              fontWeight="800"
              dominantBaseline="middle"
              dy="6"
            >
              {score}
            </text>
            <text
              textAnchor="middle"
              fill="rgba(255,255,255,0.65)"
              fontSize="8"
              fontWeight="700"
              letterSpacing="1.2"
              dy="28"
            >
              MARKET FIT
            </text>
          </g>

          {/* Bottom metric strip */}
          <g transform="translate(135 252)">
            <text textAnchor="middle" fill="rgba(255,255,255,0.55)" fontSize="8" fontWeight="600">
              {fitLabel} · Updated {updatedLabel}
            </text>
            <line x1="-72" y1="9" x2="72" y2="9" stroke="rgba(255,255,255,0.12)" />
            <g transform="translate(0 22)">
              <text x="-58" textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize="6" fontWeight="700" letterSpacing="0.6">
                SIGNALS
              </text>
              <text x="-58" y="11" textAnchor="middle" fill="#F8F8FF" fontSize="10" fontWeight="800">
                {formatSignals(signals)}
              </text>

              <text x="0" textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize="6" fontWeight="700" letterSpacing="0.6">
                MODELS
              </text>
              <text x="0" y="11" textAnchor="middle" fill="#F8F8FF" fontSize="10" fontWeight="800">
                {models}
              </text>

              <text x="58" textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize="6" fontWeight="700" letterSpacing="0.6">
                CONFIDENCE
              </text>
              <text x="58" y="11" textAnchor="middle" fill="#F8F8FF" fontSize="10" fontWeight="800">
                {confidence}%
              </text>
            </g>
          </g>
        </g>

        {/* Floating account chips on the right */}
        {accounts.slice(0, 3).map((acc, i) => {
          const y = 60 + i * 64;
          return (
            <g
              key={acc.name}
              style={{ animation: 'icp-scanner-float 5s ease-in-out infinite', animationDelay: `${i * 0.25}s` }}
            >
              <rect
                x="246"
                y={y}
                width="100"
                height="52"
                rx="12"
                fill="url(#icp-scanner-glass)"
                stroke="rgba(255,255,255,0.4)"
              />
              {/* Avatar */}
              <circle
                cx="262"
                cy={y + 26}
                r="11"
                fill={i === 0 ? '#594CE8' : i === 1 ? '#A5BDED' : '#0D4BA8'}
                stroke="#F8F8FF"
                strokeWidth="1.4"
              />
              <text
                x="262"
                y={y + 30}
                textAnchor="middle"
                fill="#F8F8FF"
                fontSize="8"
                fontWeight="800"
              >
                {acc.name.slice(0, 1)}
              </text>
              {/* Name */}
              <text
                x="280"
                y={y + 22}
                fill="#F8F8FF"
                fontSize="9"
                fontWeight="700"
              >
                {acc.name.length > 11 ? acc.name.slice(0, 11) + '…' : acc.name}
              </text>
              <text
                x="280"
                y={y + 34}
                fill="rgba(255,255,255,0.6)"
                fontSize="7"
                fontWeight="600"
                letterSpacing="0.6"
              >
                FIT
              </text>
              <text
                x="338"
                y={y + 34}
                textAnchor="end"
                fill="#F8F8FF"
                fontSize="13"
                fontWeight="800"
              >
                {acc.score}
              </text>
            </g>
          );
        })}
      </svg>

      <style>{`
        @keyframes icp-scanner-pulse  { 0%,100% { transform: scale(1); } 50% { transform: scale(1.02); } }
        @keyframes icp-scanner-float  { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes icp-scanner-twinkle { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } }
        @keyframes icp-twinkle         { 0%,100% { opacity: 0.4; } 50% { opacity: 1; } }
        @keyframes icp-scanner-sweep  { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        @keyframes icp-scanner-grow   { from { stroke-dasharray: 0 999; } }
      `}</style>
    </div>
  );
}
