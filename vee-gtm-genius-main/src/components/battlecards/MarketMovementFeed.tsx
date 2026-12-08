import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  AlertTriangle,
  Wand2,
  DollarSign,
  GitBranch,
  Star,
  Megaphone,
  ArrowRight,
} from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export type MovementType = 'pricing' | 'integration' | 'funding' | 'review' | 'launch' | 'leadership';

export interface MarketMovement {
  id: string;
  competitor: string;
  type: MovementType;
  description: string;
  detectedAt: string;
  impact: 'high' | 'medium' | 'low';
  affectedArtefacts?: string[];
  recommendedAction?: string;
}

export interface MarketMovementFeedProps {
  movements?: MarketMovement[];
  className?: string;
  onAction?: (movement: MarketMovement) => void;
}

const DEFAULT_MOVEMENTS: MarketMovement[] = [
  {
    id: 'm1',
    competitor: 'Northwind',
    type: 'pricing',
    description: 'Reduced Pro plan pricing by 15%.',
    detectedAt: '2h ago',
    impact: 'high',
    affectedArtefacts: ['Battlecards', 'Sales email'],
    recommendedAction: 'Refresh price-objection rebuttals',
  },
  {
    id: 'm2',
    competitor: 'Acme Co',
    type: 'integration',
    description: 'Announced native Salesforce integration.',
    detectedAt: '6h ago',
    impact: 'medium',
    affectedArtefacts: ['Battlecards', 'Positioning'],
    recommendedAction: 'Update integration comparison',
  },
  {
    id: 'm3',
    competitor: 'Initech',
    type: 'funding',
    description: 'Raised $25M Series B.',
    detectedAt: '1d ago',
    impact: 'medium',
    affectedArtefacts: ['Positioning'],
    recommendedAction: 'Monitor positioning shifts',
  },
  {
    id: 'm4',
    competitor: 'Globex',
    type: 'review',
    description: 'Spike in G2 reviews mentioning "slow onboarding".',
    detectedAt: '2d ago',
    impact: 'low',
    affectedArtefacts: ['Battlecards'],
    recommendedAction: 'Add onboarding speed proof',
  },
];

const TYPE_META: Record<MovementType, { icon: React.ComponentType<{ className?: string }>; label: string; tone: string }> = {
  pricing: { icon: DollarSign, label: 'Pricing change', tone: 'text-[#F09C4B] bg-[#F09C4B]/15' },
  integration: { icon: GitBranch, label: 'New integration', tone: 'text-[#0D4BA8] bg-[#0D4BA8]/15' },
  funding: { icon: Star, label: 'Funding round', tone: 'text-[#594CE8] bg-[#594CE8]/15' },
  review: { icon: AlertTriangle, label: 'Review trend', tone: 'text-[#C91E1C] bg-[#C91E1C]/12' },
  launch: { icon: Megaphone, label: 'Product launch', tone: 'text-[#53C59D] bg-[#53C59D]/15' },
  leadership: { icon: Wand2, label: 'Leadership change', tone: 'text-[#46446C] bg-corp-violet-light' },
};

const IMPACT_TONES = {
  high: 'bg-[#C91E1C] text-[#F8F8FF]',
  medium: 'bg-[#F09C4B] text-[#F8F8FF]',
  low: 'bg-corp-violet-light text-corp-violet-dark3',
} as const;

export function MarketMovementFeed({ movements = DEFAULT_MOVEMENTS, className, onAction }: MarketMovementFeedProps) {
  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#53C59D] animate-pulse" />
            <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
              Market movement · live
            </p>
          </div>
          <h3 className="text-base font-[700] tracking-tight text-foreground mt-0.5">
            What changed this week
          </h3>
          <p className="text-xs text-corp-violet-dark3 mt-0.5">
            Vee is monitoring 18 competitors across pricing, integrations, funding and review signals.
          </p>
        </div>
        <Button variant="outline" size="sm">
          <Wand2 className="h-3.5 w-3.5 mr-1.5" />
          Refresh feed
        </Button>
      </header>

      <ul className="space-y-2">
        {movements.map((m) => {
          const meta = TYPE_META[m.type];
          const Icon = meta.icon;
          return (
            <li
              key={m.id}
              className="group rounded-ds-12 border border-border bg-card p-3 hover:shadow-card-lg transition-shadow"
            >
              <div className="flex items-start gap-3 flex-wrap">
                <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-ds-8', meta.tone)}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-[700] text-foreground">{m.competitor}</p>
                    <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-[700] uppercase tracking-[0.06em]', meta.tone)}>
                      {meta.label}
                    </span>
                    <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-[700] uppercase tracking-[0.06em]', IMPACT_TONES[m.impact])}>
                      {m.impact}
                    </span>
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">{m.description}</p>
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                    <span className="text-corp-violet-dark3">Detected {m.detectedAt}</span>
                    {m.affectedArtefacts && (
                      <>
                        <span className="text-corp-violet-dark3">·</span>
                        <span className="text-corp-violet-dark3">Affects:</span>
                        {m.affectedArtefacts.map((a) => (
                          <span
                            key={a}
                            className="rounded-full bg-corp-violet-light dark:bg-corp-violet-black px-1.5 py-0.5 text-[10px] font-[600] text-corp-violet-dark3"
                          >
                            {a}
                          </span>
                        ))}
                      </>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-[11px] opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => onAction?.(m)}
                >
                  {m.recommendedAction ?? 'Take action'}
                  <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
