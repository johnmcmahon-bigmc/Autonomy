import { Card } from '@/components/ui/card';
import { Brain, Users, Target, AlertTriangle, Lightbulb, Trophy, MessageSquare } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

type Satellite = {
  id: string;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
};

const SATELLITES: Satellite[] = [
  { id: 'icp', label: 'ICP', sublabel: 'Ideal customers', icon: Target, active: true },
  { id: 'personas', label: 'Personas', sublabel: 'Who you serve', icon: Users, active: true },
  { id: 'competitors', label: 'Competitors', sublabel: 'Who you beat', icon: AlertTriangle, active: true },
  { id: 'problem', label: 'Problem', sublabel: 'Why it matters', icon: AlertTriangle, active: true },
  { id: 'diff', label: 'Differentiators', sublabel: 'Why you win', icon: Trophy, active: true },
  { id: 'proof', label: 'Proof', sublabel: 'Why it’s true', icon: Lightbulb, active: false },
  { id: 'narrative', label: 'Narrative', sublabel: 'Why now', icon: MessageSquare, active: false },
];

export interface PositioningIntelligenceMapProps {
  className?: string;
}

export function PositioningIntelligenceMap({ className }: PositioningIntelligenceMapProps) {
  return (
    <Card className={cn('p-6 overflow-hidden relative', className)}>
      <div className="absolute inset-0 opacity-50 pointer-events-none" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(89,76,232,0.08), transparent 65%)',
          }}
        />
      </div>

      <div className="relative">
        <header className="mb-6 space-y-1">
          <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
            Strategic dependency map
          </p>
          <h3 className="text-base font-[700] tracking-tight text-foreground">
            Your positioning is connected to 7 living intelligence streams
          </h3>
        </header>

        <div className="grid grid-cols-7 gap-3 items-center">
          {SATELLITES.slice(0, 3).map((s) => (
            <SatellitePill key={s.id} satellite={s} />
          ))}
          <div className="col-span-1 flex justify-center">
            <div className="relative">
              <div className="h-20 w-20 rounded-full bg-gradient-to-br from-[#594CE8] to-[#0D4BA8] flex items-center justify-center shadow-card-lg">
                <Brain className="h-8 w-8 text-[#F8F8FF]" />
              </div>
              <p className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] uppercase tracking-[0.12em] font-[700] text-[#594CE8] whitespace-nowrap">
                Positioning
              </p>
            </div>
          </div>
          {SATELLITES.slice(3, 6).map((s) => (
            <SatellitePill key={s.id} satellite={s} />
          ))}
        </div>

        <div className="mt-12 grid grid-cols-7 gap-3 items-center">
          <div className="col-span-3" />
          <SatellitePill satellite={SATELLITES[6]} />
          <div className="col-span-3" />
        </div>

        <div className="mt-6 flex items-center justify-between text-[10px] uppercase tracking-[0.08em] font-[600] text-corp-violet-dark3 pt-4 border-t border-border">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#53C59D]" /> Active
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-corp-violet-gray2" /> Needs evidence
            </span>
          </div>
          <p>Auto-refreshes from ICP, CRM, competitor + market signals.</p>
        </div>
      </div>
    </Card>
  );
}

function SatellitePill({ satellite }: { satellite: Satellite }) {
  const Icon = satellite.icon;
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-1 p-2 rounded-ds-12 border bg-card',
        satellite.active ? 'border-[#594CE8]/30' : 'border-corp-violet-light',
      )}
    >
      <div
        className={cn(
          'h-9 w-9 rounded-full flex items-center justify-center',
          satellite.active ? 'bg-[#594CE8]/15 text-[#594CE8]' : 'bg-corp-violet-light text-corp-violet-dark3',
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <p className="text-[11px] font-[700] text-foreground">{satellite.label}</p>
      <p className="text-[9px] uppercase tracking-[0.06em] font-[600] text-corp-violet-dark3 text-center">
        {satellite.sublabel}
      </p>
    </div>
  );
}
