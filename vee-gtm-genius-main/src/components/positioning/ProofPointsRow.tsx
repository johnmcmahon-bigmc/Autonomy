import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trophy, Users, Wand2, ArrowRight } from '@/components/icons/ds';
import { ConfidenceChip } from '@/components/gtm-hq/intelligence/ConfidenceChip';
import { cn } from '@/lib/utils';

export interface ProofPoint {
  id: string;
  type: 'analyst' | 'customer' | 'workflow' | 'metric';
  title: string;
  claim: string;
  source: string;
  confidence?: number;
}

export interface ProofPointsRowProps {
  proofs?: ProofPoint[];
  className?: string;
  onView?: (proof: ProofPoint) => void;
}

const DEFAULT_PROOFS: ProofPoint[] = [
  {
    id: 'analyst',
    type: 'analyst',
    title: 'Analyst proof',
    claim: 'Recognised by leading analysts for end-to-end AI-native GTM coverage.',
    source: 'Industry analyst report · Q1 2026',
    confidence: 78,
  },
  {
    id: 'customer',
    type: 'customer',
    title: 'Customer proof',
    claim: '“Vee compressed our launch readiness from 12 weeks to 18 days — and tightened our messaging.”',
    source: 'VP Marketing · Mid-market SaaS',
    confidence: 86,
  },
  {
    id: 'workflow',
    type: 'workflow',
    title: 'Workflow proof',
    claim: 'Agents activate every artefact — SDR, sales briefings, launch plans — from one source of truth.',
    source: 'Product analytics · Last 90 days',
    confidence: 92,
  },
];

const PROOF_TONES = {
  analyst: { bg: 'bg-[#0D4BA8]/10', text: 'text-[#0D4BA8]', icon: 'text-[#0D4BA8]' },
  customer: { bg: 'bg-[#594CE8]/10', text: 'text-[#594CE8]', icon: 'text-[#594CE8]' },
  workflow: { bg: 'bg-[#53C59D]/10', text: 'text-[#2E8B72]', icon: 'text-[#53C59D]' },
  metric: { bg: 'bg-[#F09C4B]/10', text: 'text-[#A06A2E]', icon: 'text-[#F09C4B]' },
} as const;

const PROOF_ICONS = {
  analyst: Trophy,
  customer: Users,
  workflow: Wand2,
  metric: Trophy,
} as const;

export function ProofPointsRow({ proofs = DEFAULT_PROOFS, className, onView }: ProofPointsRowProps) {
  return (
    <section className={cn('space-y-3', className)}>
      <header>
        <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">Strategic proof points</p>
        <h3 className="text-base font-[700] tracking-tight text-foreground">Why your positioning is credible</h3>
      </header>
      <div className="grid md:grid-cols-3 gap-3">
        {proofs.map((proof) => {
          const tone = PROOF_TONES[proof.type];
          const Icon = PROOF_ICONS[proof.type];
          return (
            <Card key={proof.id} className="p-4 space-y-3 hover:shadow-card-lg transition-shadow">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={cn('flex h-7 w-7 items-center justify-center rounded-ds-8', tone.bg, tone.icon)}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <p className={cn('text-[10px] uppercase tracking-[0.1em] font-[700]', tone.text)}>{proof.title}</p>
                </div>
                {typeof proof.confidence === 'number' && <ConfidenceChip score={proof.confidence} />}
              </div>
              <p className="text-sm text-foreground leading-relaxed">{proof.claim}</p>
              <footer className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                <span className="text-[11px] text-corp-violet-dark3 truncate">{proof.source}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-[11px] shrink-0"
                  onClick={() => onView?.(proof)}
                >
                  View
                  <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </footer>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
