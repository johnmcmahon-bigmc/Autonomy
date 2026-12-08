import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Wand2, Brain, MessageSquare, Target, Trophy } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export interface Capability {
  id: string;
  name: string;
  description: string;
  downstream: string;
  agentic?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}

export interface CapabilityCardsProps {
  capabilities?: Capability[];
  className?: string;
}

const DEFAULT_CAPABILITIES: Capability[] = [
  {
    id: 'strategy',
    name: 'GTM Strategy Pack',
    description: 'ICP, personas, positioning and value proposition generated from your evidence.',
    downstream: 'Powers messaging, battlecards, launch plans.',
    icon: Brain,
  },
  {
    id: 'agentstore',
    name: 'AgentStore',
    description: 'Pre-built AI agents — SDR, briefings, objection handler, account scoring.',
    downstream: 'Activates every artefact in your stack.',
    agentic: true,
    icon: Wand2,
  },
  {
    id: 'launch',
    name: 'Launch Copilot',
    description: 'Co-pilots the launch plan, messaging variants and channel sequencing.',
    downstream: 'Pushes copy into launch + content workflows.',
    agentic: true,
    icon: Trophy,
  },
  {
    id: 'intel',
    name: 'Competitive Intel Tracker',
    description: 'Continuously monitors competitor signals and refreshes battlecards.',
    downstream: 'Updates battlecards, displacement messaging.',
    agentic: true,
    icon: Target,
  },
  {
    id: 'sdr',
    name: 'AI SDR Briefings',
    description: 'Per-call briefings tailored to persona, account and live signals.',
    downstream: 'Used in AI SDR + outbound playbooks.',
    agentic: true,
    icon: MessageSquare,
  },
];

export function CapabilityCards({ capabilities = DEFAULT_CAPABILITIES, className }: CapabilityCardsProps) {
  return (
    <section className={cn('space-y-3', className)}>
      <header>
        <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">Capabilities</p>
        <h3 className="text-base font-[700] tracking-tight text-foreground">How Vee creates value</h3>
      </header>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {capabilities.map((cap) => {
          const Icon = cap.icon ?? Wand2;
          return (
            <Card key={cap.id} className="p-4 space-y-3 hover:shadow-card-lg transition-shadow">
              <header className="flex items-start justify-between gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-ds-8 bg-[#594CE8]/12 text-[#594CE8]">
                  <Icon className="h-4 w-4" />
                </span>
                {cap.agentic && (
                  <Badge className="bg-[#594CE8] text-[#F8F8FF] border-0 text-[10px] font-[700] uppercase tracking-[0.06em]">
                    AI Agent
                  </Badge>
                )}
              </header>
              <div className="space-y-1">
                <h4 className="text-sm font-[700] text-foreground">{cap.name}</h4>
                <p className="text-xs text-corp-violet-dark3 leading-relaxed">{cap.description}</p>
              </div>
              <p className="text-[11px] font-[600] text-[#594CE8] border-t border-border pt-2">{cap.downstream}</p>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
