import { useState, useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface QuadrantCompetitor {
  id: string;
  name: string;
  /** 0–1 — AI autonomy axis (vertical). */
  autonomy: number;
  /** 0–1 — Breadth of GTM coverage axis (horizontal). */
  coverage: number;
  threatTier: 'leader' | 'strong-challenger' | 'challenger' | 'niche' | 'execution-heavy';
  isYou?: boolean;
  movement?: 'up' | 'down' | 'flat';
}

export interface CompetitiveQuadrantProps {
  competitors: QuadrantCompetitor[];
  onSelect?: (id: string) => void;
  selectedId?: string | null;
  className?: string;
}

const TIER_COLORS: Record<QuadrantCompetitor['threatTier'], string> = {
  leader: '#594CE8',
  'strong-challenger': '#0D4BA8',
  challenger: '#53C59D',
  niche: '#F09C4B',
  'execution-heavy': '#676597',
};

const TIER_LABELS: Record<QuadrantCompetitor['threatTier'], string> = {
  leader: 'Leader',
  'strong-challenger': 'Strong Challenger',
  challenger: 'Challenger',
  niche: 'Niche Player',
  'execution-heavy': 'Execution-heavy',
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();
}

export function CompetitiveQuadrant({ competitors, onSelect, selectedId, className }: CompetitiveQuadrantProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const sorted = useMemo(
    () => [...competitors].sort((a, b) => (a.isYou ? -1 : b.isYou ? 1 : 0)),
    [competitors],
  );

  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
            Competitive intelligence map
          </p>
          <h3 className="text-base font-[700] tracking-tight text-foreground">
            Magic quadrant — AI autonomy × GTM coverage
          </h3>
        </div>
        <div className="flex items-center gap-2 flex-wrap text-[10px] uppercase tracking-[0.08em] font-[700]">
          {(['leader', 'strong-challenger', 'challenger', 'niche', 'execution-heavy'] as const).map((tier) => (
            <span key={tier} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: TIER_COLORS[tier] }} />
              <span className="text-corp-violet-dark3">{TIER_LABELS[tier]}</span>
            </span>
          ))}
        </div>
      </header>

      <div className="relative">
        <div className="relative aspect-[4/3] rounded-ds-16 border border-border bg-gradient-to-br from-corp-violet-white2 to-card overflow-hidden">
          <div className="absolute inset-0">
            <div className="absolute top-0 left-1/2 bottom-0 w-px bg-border" />
            <div className="absolute left-0 top-1/2 right-0 h-px bg-border" />
            <svg className="absolute inset-0 w-full h-full opacity-50" aria-hidden="true">
              <defs>
                <pattern id="grid" width="40" height="30" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 30" fill="none" stroke="rgba(89,76,232,0.06)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />
            </svg>
          </div>

          <div className="absolute top-2 right-3 text-[10px] uppercase tracking-[0.1em] font-[700] text-[#594CE8]">
            Leaders
          </div>
          <div className="absolute top-2 left-3 text-[10px] uppercase tracking-[0.1em] font-[700] text-[#0D4BA8]">
            Specialists
          </div>
          <div className="absolute bottom-2 right-3 text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">
            Execution-heavy
          </div>
          <div className="absolute bottom-2 left-3 text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">
            Point solutions
          </div>

          <div className="absolute -left-2 top-1/2 -translate-y-1/2 -rotate-90 origin-center text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3 whitespace-nowrap">
            AI Autonomy →
          </div>
          <div className="absolute left-1/2 -translate-x-1/2 -bottom-1 text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3 whitespace-nowrap">
            Breadth of GTM Coverage →
          </div>

          {sorted.map((c) => {
            const left = `${Math.max(4, Math.min(96, c.coverage * 100))}%`;
            const top = `${Math.max(4, Math.min(96, (1 - c.autonomy) * 100))}%`;
            const isSelected = selectedId === c.id;
            const isHovered = hovered === c.id;
            const color = TIER_COLORS[c.threatTier];
            return (
              <button
                key={c.id}
                onClick={() => onSelect?.(c.id)}
                onMouseEnter={() => setHovered(c.id)}
                onMouseLeave={() => setHovered(null)}
                className={cn(
                  'absolute -translate-x-1/2 -translate-y-1/2 transition-all group',
                  isSelected || isHovered ? 'z-20' : 'z-10',
                )}
                style={{ left, top }}
                title={c.name}
              >
                {c.isYou && (
                  <div
                    className="absolute -inset-3 rounded-full animate-pulse"
                    style={{ background: 'radial-gradient(circle, rgba(89,76,232,0.35), transparent 70%)' }}
                  />
                )}
                <div
                  className={cn(
                    'relative h-10 w-10 rounded-full flex items-center justify-center text-[11px] font-[800] text-[#F8F8FF] shadow-card-lg ring-2 ring-[#F8F8FF] transition-transform',
                    (isHovered || isSelected) && 'scale-110',
                  )}
                  style={{ background: color }}
                >
                  {getInitials(c.name)}
                </div>
                {(isHovered || isSelected) && (
                  <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 rounded-ds-8 bg-corp-black text-[#F8F8FF] px-2.5 py-1.5 whitespace-nowrap shadow-card-lg">
                    <p className="text-[11px] font-[700]">{c.name}</p>
                    <p className="text-[10px] text-[#F8F8FF]/70 uppercase tracking-[0.08em]">
                      {TIER_LABELS[c.threatTier]}
                    </p>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
