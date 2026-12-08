import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Copy, Wand2, Check, Plus, ChevronDown, ChevronUp } from '@/components/icons/ds';
import { ConfidenceChip } from '@/components/gtm-hq/intelligence/ConfidenceChip';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface ValuePropVariant {
  id: string;
  label: string;
  useCase: string;
  statement: string;
  proofPoints: string[];
  confidence: number;
}

export interface ValuePropStatementsRowProps {
  variants?: ValuePropVariant[];
  onRefine?: (variant: ValuePropVariant) => void;
  className?: string;
}

const DEFAULT_VARIANTS: ValuePropVariant[] = [
  {
    id: 'exec',
    label: 'Executive',
    useCase: 'Board / CRO / CMO',
    statement:
      'Vee unifies your GTM strategy and execution so every team — product, marketing, sales — moves on the same intelligence. The result: faster launches, sharper messaging and revenue you can predict.',
    proofPoints: ['35% faster launch readiness', '28% lift in sales conversion', '41% better account targeting'],
    confidence: 90,
  },
  {
    id: 'sales',
    label: 'Sales',
    useCase: 'AE / SDR enablement',
    statement:
      'Vee gives your reps persona-tuned messaging, battlecards and briefings — generated from your live CRM, calls and competitor signals. Reps walk into every call with the right talk track.',
    proofPoints: ['Persona-specific openers', 'Always-fresh battlecards', 'Objection rebuttals in seconds'],
    confidence: 85,
  },
  {
    id: 'website',
    label: 'Website',
    useCase: 'Hero + product pages',
    statement: 'The AI-native GTM operating system that turns strategy into execution.',
    proofPoints: ['Trusted by leading SaaS teams', 'Production-ready in days, not months', 'AI-native end-to-end'],
    confidence: 82,
  },
  {
    id: 'investor',
    label: 'Investor',
    useCase: 'Pitch deck / category creation',
    statement:
      'Vee is creating the GTM operating system category — where strategy, messaging and activation live on one AI-native layer. GTM teams stop fighting their stack and start compounding their playbook.',
    proofPoints: ['Net-new category positioning', 'AI-native moat', 'Cross-functional GTM compression'],
    confidence: 78,
  },
  {
    id: 'competitive',
    label: 'Competitive',
    useCase: 'Displacement / outbound',
    statement:
      'If your GTM stack ends at content, Vee picks up where it leaves off. We unify the strategy → activation loop the way no point tool can.',
    proofPoints: ['End-to-end coverage', 'AI-agent activation', 'Continuous learning loop'],
    confidence: 81,
  },
];

export function ValuePropStatementsRow({ variants = DEFAULT_VARIANTS, onRefine, className }: ValuePropStatementsRowProps) {
  const [expanded, setExpanded] = useState<string | null>(variants[0]?.id ?? null);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Statement copied');
    } catch {
      toast.error('Copy failed');
    }
  };

  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
            Value proposition statements
          </p>
          <h3 className="text-base font-[700] tracking-tight text-foreground">
            Variants Vee generated for every channel
          </h3>
        </div>
        <Button variant="outline" size="sm">
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          New variant
        </Button>
      </header>

      <div className="space-y-2">
        {variants.map((variant) => {
          const isOpen = expanded === variant.id;
          return (
            <article
              key={variant.id}
              className={cn(
                'rounded-ds-12 border transition-all',
                isOpen ? 'border-[#594CE8]/30 bg-[#594CE8]/4' : 'border-border bg-card',
              )}
            >
              <button
                onClick={() => setExpanded(isOpen ? null : variant.id)}
                className="w-full p-4 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="rounded-full bg-[#594CE8] text-[#F8F8FF] px-2.5 py-1 text-[10px] font-[700] uppercase tracking-[0.06em]">
                    {variant.label}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-[600] text-foreground truncate">
                      {isOpen ? variant.useCase : variant.statement}
                    </p>
                    <p className="text-[11px] text-corp-violet-dark3 mt-0.5">{isOpen ? 'Use case' : variant.useCase}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <ConfidenceChip score={variant.confidence} />
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-corp-violet-dark3" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-corp-violet-dark3" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="px-4 pb-4 space-y-3">
                  <p className="text-sm text-foreground leading-relaxed">{variant.statement}</p>

                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">Proof points</p>
                    <ul className="space-y-1">
                      {variant.proofPoints.map((proof, i) => (
                        <li key={i} className="text-xs text-foreground flex items-start gap-1.5">
                          <Check className="h-3 w-3 mt-0.5 shrink-0 text-[#53C59D]" />
                          {proof}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-border">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[11px]"
                      onClick={() => handleCopy(variant.statement)}
                    >
                      <Copy className="h-3 w-3 mr-1" />
                      Copy
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={() => onRefine?.(variant)}>
                      <Wand2 className="h-3 w-3 mr-1" />
                      Refine
                    </Button>
                    <Button size="sm" className="h-7 text-[11px]">
                      Approve
                    </Button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </Card>
  );
}
