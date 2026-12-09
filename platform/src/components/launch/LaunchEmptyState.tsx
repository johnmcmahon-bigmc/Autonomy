import { Button } from '@/components/ui/button';
import { Plus } from '@/components/icons/ds';
import { Rocket } from 'lucide-react';
import { cn } from '@/lib/utils';

// Visual-rich empty state for /launch-plan. Orbiting data points around a
// rocket illustration with a readiness chart preview and the canonical
// "Create New Launch" / "Talk to Will" CTAs.

interface LaunchEmptyStateProps {
  onCreateNew: () => void;
  onTalkToWill?: () => void;
}

const ORBIT_POINTS = [
  { angle: -Math.PI / 2,         label: 'Brief',   r: 130 },
  { angle: -Math.PI / 2 + 0.9,   label: 'Goals',   r: 130 },
  { angle: -Math.PI / 2 + 1.9,   label: 'Tasks',   r: 130 },
  { angle: -Math.PI / 2 + 2.9,   label: 'Channels',r: 130 },
  { angle: -Math.PI / 2 + 3.9,   label: 'Assets',  r: 130 },
  { angle: -Math.PI / 2 + 4.9,   label: 'Metrics', r: 130 },
];

export function LaunchEmptyState({ onCreateNew, onTalkToWill }: LaunchEmptyStateProps) {
  const cx = 175;
  const cy = 175;

  return (
    <div className="relative overflow-hidden rounded-ds-16 border border-border/40 bg-gradient-to-br from-corp-violet-light/60 to-background p-10">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        {/* Visual: rocket + orbit + data points */}
        <div className="relative h-[350px] flex items-center justify-center">
          <svg viewBox="0 0 350 350" className="w-full max-w-[350px]" aria-hidden="true">
            <defs>
              <radialGradient id="le-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(89,76,232,0.3)" />
                <stop offset="100%" stopColor="rgba(89,76,232,0)" />
              </radialGradient>
              <linearGradient id="le-body" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#F8F8FF" />
                <stop offset="100%" stopColor="#A5BDED" />
              </linearGradient>
              <linearGradient id="le-flame" x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#F09C4B" />
                <stop offset="100%" stopColor="#C91E1C" stopOpacity="0" />
              </linearGradient>
            </defs>

            <circle cx={cx} cy={cy} r="160" fill="url(#le-glow)" />

            {/* Orbit ring (rotating) */}
            <ellipse
              cx={cx}
              cy={cy + 4}
              rx="138"
              ry="42"
              fill="none"
              stroke="rgba(89,76,232,0.4)"
              strokeWidth="1"
              strokeDasharray="3 6"
              style={{ transformOrigin: `${cx}px ${cy}px`, animation: 'le-orbit 30s linear infinite' }}
            />

            {/* Orbit points */}
            {ORBIT_POINTS.map((p, i) => {
              const x = cx + Math.cos(p.angle) * p.r;
              const y = cy + Math.sin(p.angle) * 42 + 4;
              return (
                <g
                  key={p.label}
                  style={{
                    transformOrigin: `${x}px ${y}px`,
                    animation: `le-bob ${4 + i * 0.4}s ease-in-out infinite`,
                    animationDelay: `${i * 0.18}s`,
                  }}
                >
                  <circle cx={x} cy={y} r="14" fill="rgba(89,76,232,0.2)" />
                  <circle cx={x} cy={y} r="6" fill="#594CE8" stroke="#F8F8FF" strokeWidth="1.5" />
                  <text
                    x={x}
                    y={y - 22}
                    textAnchor="middle"
                    fill="rgba(40,33,90,0.85)"
                    fontSize="10"
                    fontWeight="700"
                    letterSpacing="1.2"
                  >
                    {p.label.toUpperCase()}
                  </text>
                </g>
              );
            })}

            {/* Rocket */}
            <g style={{ transformOrigin: `${cx}px ${cy + 20}px`, animation: 'le-launch 4s ease-in-out infinite' }}>
              <path d={`M ${cx - 12} ${cy + 50} Q ${cx} ${cy + 100} ${cx + 12} ${cy + 50} Z`} fill="url(#le-flame)" />
              <rect x={cx - 16} y={cy - 36} width="32" height="86" rx="6" fill="url(#le-body)" stroke="rgba(89,76,232,0.5)" strokeWidth="1.5" />
              <path d={`M ${cx - 16} ${cy - 36} Q ${cx} ${cy - 64} ${cx + 16} ${cy - 36} Z`} fill="#594CE8" stroke="#F8F8FF" strokeWidth="1.5" />
              <circle cx={cx} cy={cy - 8} r="6" fill="#10141A" stroke="#F8F8FF" strokeWidth="1.5" />
              <path d={`M ${cx - 16} ${cy + 30} L ${cx - 32} ${cy + 50} L ${cx - 16} ${cy + 50} Z`} fill="#594CE8" />
              <path d={`M ${cx + 16} ${cy + 30} L ${cx + 32} ${cy + 50} L ${cx + 16} ${cy + 50} Z`} fill="#594CE8" />
            </g>
          </svg>
        </div>

        {/* Copy + CTAs */}
        <div className="flex flex-col gap-4 max-w-md">
          <div className="flex h-14 w-14 items-center justify-center rounded-ds-16 bg-corp-violet-light text-corp-accent">
            <Rocket className="h-7 w-7" />
          </div>
          <h3 className="ds-h3 text-corp-violet-black">Plan your first launch</h3>
          <p className="ds-body text-corp-violet-dark3">
            Vee scans your roadmap tools and customer signals to draft a complete launch plan —
            briefs, goals, tasks, channels, assets and metrics. Sequence and ship with confidence.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button onClick={onCreateNew} className={cn('w-full sm:w-auto')}>
              <Plus className="w-4 h-4 mr-2" />
              Create New Launch
            </Button>
            {onTalkToWill && (
              <Button variant="outline" onClick={onTalkToWill} className="w-full sm:w-auto">
                Talk to Will
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">
            Connect Productboard, Linear or Jira to surface launch candidates automatically.
          </p>
        </div>
      </div>

      <style>{`
        @keyframes le-orbit  { to { transform: rotate(360deg); } }
        @keyframes le-launch { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes le-bob    { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
      `}</style>
    </div>
  );
}
