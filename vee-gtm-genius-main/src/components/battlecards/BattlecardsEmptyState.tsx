import { Button } from '@/components/ui/button';
import { Wand2, Trophy } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

interface BattlecardsEmptyStateProps {
  onGenerate: () => void;
  generating?: boolean;
}

const GHOST_CARDS = [
  { x: '8%',  y: '14%', rotate: '-7deg', threat: 'High',   threatColor: '#C91E1C', name: 'Acme Co' },
  { x: '72%', y: '8%',  rotate: '6deg',  threat: 'Medium', threatColor: '#F09C4B', name: 'Northwind' },
  { x: '4%',  y: '62%', rotate: '8deg',  threat: 'Low',    threatColor: '#53C59D', name: 'Globex' },
  { x: '76%', y: '58%', rotate: '-4deg', threat: 'High',   threatColor: '#C91E1C', name: 'Initech' },
];

export function BattlecardsEmptyState({
  onGenerate,
  generating = false,
}: BattlecardsEmptyStateProps) {
  return (
    <div className="relative overflow-hidden rounded-ds-16 border border-border/40 bg-gradient-to-br from-corp-violet-light/60 to-background py-16 px-6">
      {/* Ghost cards */}
      {GHOST_CARDS.map((card) => (
        <div
          key={card.name}
          className={cn(
            'absolute hidden md:flex w-44 flex-col gap-2 rounded-ds-12 border border-border/40 bg-background/60 p-3 backdrop-blur-sm shadow-sm pointer-events-none select-none',
          )}
          style={{
            left: card.x,
            top: card.y,
            transform: `rotate(${card.rotate})`,
            opacity: 0.55,
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-6 w-6 rounded-full bg-corp-violet-light/80" />
              <p className="text-xs font-semibold text-foreground truncate">{card.name}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: card.threatColor }} />
            <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: card.threatColor }}>
              {card.threat} threat
            </span>
          </div>
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full bg-muted/60" />
            <div className="h-1.5 w-3/4 rounded-full bg-muted/60" />
          </div>
        </div>
      ))}

      {/* Central glass panel */}
      <div className="relative z-10 mx-auto max-w-lg">
        <div className="rounded-ds-16 border border-border/50 bg-background/80 backdrop-blur-md shadow-card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-ds-16 bg-corp-violet-light text-corp-accent mb-4">
            <Trophy className="h-7 w-7" />
          </div>
          <h3 className="ds-h3 text-corp-violet-black mb-2">Build your competitive intelligence layer</h3>
          <p className="ds-body text-corp-violet-dark3 mb-6">
            Generate competitor profiles, threat scores and counter-objections from your knowledge base
            and external research.
          </p>
          <div className="flex justify-center">
            <Button onClick={onGenerate} disabled={generating} className="w-full sm:w-auto">
              <Wand2 className="w-4 h-4 mr-2" />
              {generating ? 'Vee is mapping competitors…' : 'Ask Vee to map competitors'}
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground mt-4">
            Enterprise-grade AI · Your data stays private and secure
          </p>
        </div>
      </div>
    </div>
  );
}
