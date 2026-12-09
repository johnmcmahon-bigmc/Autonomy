import { Card } from '@/components/ui/card';
import { AlertTriangle, Users } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export interface PainByPersonaGroup {
  personaName: string;
  personaRole: string;
  pains: string[];
}

export interface BuyerPainByPersonaProps {
  groups: PainByPersonaGroup[];
  className?: string;
}

const DEFAULT_GROUPS: PainByPersonaGroup[] = [
  {
    personaName: 'CRO',
    personaRole: 'Economic Buyer',
    pains: ['No clear view of intent', 'Sales cycle too long', 'Inconsistent messaging'],
  },
  {
    personaName: 'CMO',
    personaRole: 'Economic Buyer',
    pains: ['Slow launch readiness', 'Fragmented stack', 'Hard to prove campaign attribution'],
  },
  {
    personaName: 'RevOps',
    personaRole: 'Champion',
    pains: ['Manual data stitching', 'Brittle integrations', 'Reporting black holes'],
  },
  {
    personaName: 'PMM',
    personaRole: 'Solution Evaluator',
    pains: ['Disconnected positioning + messaging', 'Battlecard drift', 'Slow rev enablement loop'],
  },
];

export function BuyerPainByPersona({ groups, className }: BuyerPainByPersonaProps) {
  const resolved = groups.length > 0 ? groups : DEFAULT_GROUPS;
  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header>
        <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">Buyer pains by persona</p>
        <h3 className="text-base font-[700] tracking-tight text-foreground">What hurts, and who feels it most</h3>
      </header>
      <div className="grid sm:grid-cols-2 gap-3">
        {resolved.map((group) => (
          <article key={group.personaName} className="rounded-ds-12 border border-border bg-card p-4 space-y-3">
            <header className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-ds-8 bg-[#594CE8]/12 text-[#594CE8]">
                  <Users className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-sm font-[700] text-foreground">{group.personaName}</p>
                  <p className="text-[10px] uppercase tracking-[0.08em] font-[600] text-corp-violet-dark3">
                    {group.personaRole}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-corp-violet-light dark:bg-corp-violet-black px-2 py-0.5 text-[10px] font-[700] text-corp-violet-dark3">
                {group.pains.length} pains
              </span>
            </header>
            <ul className="space-y-1.5">
              {group.pains.map((pain, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-foreground leading-relaxed">
                  <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0 text-[#C91E1C]" />
                  <span>{pain}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </Card>
  );
}
