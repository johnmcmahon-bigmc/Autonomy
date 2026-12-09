import { Card } from '@/components/ui/card';
import { AlertTriangle, Wand2, Trophy } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export interface PainCapabilityFlowProps {
  pains: string[];
  capabilities: string[];
  outcomes: Array<{ label: string; delta: string; deltaTone?: 'positive' | 'negative' }>;
  productName?: string;
  className?: string;
}

const DEFAULT_PAINS = [
  'Time wasted on manual tasks',
  'No clear view of buyer intent',
  'Disconnected GTM data',
  'Inconsistent messaging',
];

const DEFAULT_CAPS = ['GTM Strategy Pack', 'AgentStore', 'Launch Copilot', 'AI SDR Briefings'];

const DEFAULT_OUTCOMES = [
  { label: 'Faster launch readiness', delta: '-35%', deltaTone: 'positive' as const },
  { label: 'Stronger sales conversations', delta: '+28%', deltaTone: 'positive' as const },
  { label: 'Better targeting + prioritisation', delta: '+41%', deltaTone: 'positive' as const },
  { label: 'Less manual GTM work', delta: '-43%', deltaTone: 'positive' as const },
];

export function PainCapabilityFlow({
  pains,
  capabilities,
  outcomes,
  productName = 'Vee',
  className,
}: PainCapabilityFlowProps) {
  const resolvedPains = pains.length > 0 ? pains : DEFAULT_PAINS;
  const resolvedCaps = capabilities.length > 0 ? capabilities : DEFAULT_CAPS;
  const resolvedOutcomes = outcomes.length > 0 ? outcomes : DEFAULT_OUTCOMES;
  return (
    <Card className={cn('p-5 space-y-5', className)}>
      <header>
        <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
          Value flow
        </p>
        <h3 className="text-base font-[700] tracking-tight text-foreground">
          Customer pains → {productName} capabilities → measured outcomes
        </h3>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1fr] gap-4 items-center">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-[#C91E1C]" />
            <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-[#C91E1C]">Customer pains</p>
          </div>
          <ul className="space-y-1.5">
            {resolvedPains.slice(0, 4).map((pain, i) => (
              <li
                key={i}
                className="rounded-ds-8 border border-[#C91E1C]/20 bg-[#C91E1C]/5 px-3 py-2 text-xs text-foreground leading-relaxed"
              >
                {pain}
              </li>
            ))}
          </ul>
        </div>

        <div className="hidden md:flex flex-col items-center justify-center">
          <span className="text-[#594CE8] text-2xl">→</span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Wand2 className="h-3.5 w-3.5 text-[#594CE8]" />
            <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-[#594CE8]">{productName} capabilities</p>
          </div>
          <div className="rounded-ds-12 border-2 border-[#594CE8]/30 bg-[#594CE8]/8 p-3 text-center space-y-2">
            <div className="h-12 w-12 mx-auto rounded-full bg-gradient-to-br from-[#594CE8] to-[#0D4BA8] flex items-center justify-center">
              <Wand2 className="h-5 w-5 text-[#F8F8FF]" />
            </div>
            <p className="text-sm font-[700] text-foreground">{productName}</p>
            <p className="text-[11px] text-corp-violet-dark3 leading-relaxed">
              AI-native GTM operating system
            </p>
            <ul className="space-y-1 pt-1">
              {resolvedCaps.slice(0, 4).map((cap, i) => (
                <li
                  key={i}
                  className="text-[11px] font-[600] text-[#594CE8] rounded-full bg-corp-violet-white2 dark:bg-corp-violet-black px-2 py-0.5"
                >
                  {cap}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="hidden md:flex flex-col items-center justify-center">
          <span className="text-[#53C59D] text-2xl">→</span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 text-[#53C59D]" />
            <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-[#2E8B72]">Measured outcomes</p>
          </div>
          <ul className="space-y-1.5">
            {resolvedOutcomes.slice(0, 4).map((outcome, i) => (
              <li
                key={i}
                className="rounded-ds-8 border border-[#53C59D]/25 bg-[#53C59D]/8 px-3 py-2 flex items-center justify-between gap-2"
              >
                <span className="text-xs text-foreground leading-tight">{outcome.label}</span>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-[10px] font-[700]',
                    outcome.deltaTone === 'negative'
                      ? 'bg-[#C91E1C] text-[#F8F8FF]'
                      : 'bg-[#53C59D] text-[#F8F8FF]',
                  )}
                >
                  {outcome.delta}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}
