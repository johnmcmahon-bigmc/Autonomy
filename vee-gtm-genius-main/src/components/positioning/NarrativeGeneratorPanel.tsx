import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Wand2, Copy, RefreshCw, Check, MessageSquare } from '@/components/icons/ds';
import { ConfidenceChip, SourceCountChip } from '@/components/gtm-hq/intelligence/ConfidenceChip';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface NarrativeOutput {
  id: 'one-liner' | 'elevator' | 'long';
  label: string;
  description: string;
  body: string;
  whyItWorks: string;
  confidence: number;
  sources: number;
  approved?: boolean;
}

export interface NarrativeGeneratorPanelProps {
  narratives?: Partial<Record<NarrativeOutput['id'], string>>;
  onRegenerate?: (id: NarrativeOutput['id']) => void;
  onApprove?: (id: NarrativeOutput['id']) => void;
  loading?: boolean;
  className?: string;
}

const DEFAULTS: Record<NarrativeOutput['id'], NarrativeOutput> = {
  'one-liner': {
    id: 'one-liner',
    label: 'One-liner',
    description: 'Single sentence — instantly placeable in a hero, deck, or pitch.',
    body: 'Vee is the AI-native GTM operating system that turns strategy into execution.',
    whyItWorks: 'Anchors the category, surfaces the AI-native moat, and resolves to a clear outcome.',
    confidence: 88,
    sources: 12,
  },
  elevator: {
    id: 'elevator',
    label: 'Elevator pitch',
    description: 'Two to three sentences — for sales discovery and analyst briefings.',
    body:
      'GTM teams lose months stitching strategy across disconnected tools. Vee unifies ICP, personas, positioning, messaging and battlecards into one AI-native platform that ships strategy into execution — faster, sharper, with measurable impact.',
    whyItWorks: 'Pain → contrast → outcome arc. Names the specific cost and the specific shift.',
    confidence: 84,
    sources: 18,
  },
  long: {
    id: 'long',
    label: 'Long-form narrative',
    description: 'Multi-paragraph — for landing pages, investor narrative, exec briefings.',
    body:
      'Go-to-market used to be a slide. Then a stack of tools. Now it is an intelligence problem — one your competitors are already solving with AI. Vee is built for that world. We unify the strategy layer — ICP, personas, positioning, value proposition, messaging — with the activation layer — battlecards, launch plans, AI SDR, sales briefings — into a single GTM operating system. Each artefact stays fresh from your connected sources, and Vee’s agents push them into the channels your teams already use. GTM becomes a living intelligence layer instead of a deck deck refresh.',
    whyItWorks: 'Frames a market shift, names what is missing, and explains why an AI-native architecture is the answer.',
    confidence: 76,
    sources: 22,
  },
};

export function NarrativeGeneratorPanel({
  narratives,
  onRegenerate,
  onApprove,
  loading,
  className,
}: NarrativeGeneratorPanelProps) {
  const [approved, setApproved] = useState<Record<string, boolean>>({});

  const outputs: NarrativeOutput[] = (['one-liner', 'elevator', 'long'] as NarrativeOutput['id'][]).map((id) => {
    const base = DEFAULTS[id];
    const override = narratives?.[id];
    return override ? { ...base, body: override } : base;
  });

  const handleCopy = async (body: string) => {
    try {
      await navigator.clipboard.writeText(body);
      toast.success('Narrative copied');
    } catch {
      toast.error('Copy failed');
    }
  };

  const handleApprove = (id: NarrativeOutput['id']) => {
    setApproved((prev) => ({ ...prev, [id]: true }));
    onApprove?.(id);
    toast.success('Narrative approved');
  };

  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-[#594CE8]">
              AI-generated narratives
            </p>
          </div>
          <h3 className="text-base font-[700] tracking-tight text-foreground mt-1">
            Narrative generator outputs
          </h3>
          <p className="text-xs text-corp-violet-dark3 mt-0.5">
            Drafts ready for hero copy, sales decks and investor briefings.
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={loading} onClick={() => onRegenerate?.('elevator')}>
          {loading ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              Regenerating…
            </>
          ) : (
            <>
              <Wand2 className="h-3.5 w-3.5 mr-1.5" />
              Regenerate all
            </>
          )}
        </Button>
      </header>

      <div className="space-y-3">
        {outputs.map((output) => {
          const isApproved = approved[output.id] ?? output.approved;
          return (
            <article
              key={output.id}
              className={cn(
                'rounded-ds-12 border p-4 space-y-3 transition-all',
                isApproved ? 'border-[#53C59D]/40 bg-[#53C59D]/5' : 'border-border bg-card',
              )}
            >
              <header className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5 text-[#594CE8]" />
                    <h4 className="text-sm font-[700] text-foreground">{output.label}</h4>
                    {isApproved && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#53C59D] px-2 py-0.5 text-[10px] font-[700] uppercase tracking-[0.08em] text-[#F8F8FF]">
                        <Check className="h-2.5 w-2.5" />
                        Approved
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-corp-violet-dark3 mt-0.5">{output.description}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <ConfidenceChip score={output.confidence} />
                  <SourceCountChip count={output.sources} />
                </div>
              </header>

              <p className="text-sm text-foreground leading-relaxed">{output.body}</p>

              <div className="rounded-ds-8 bg-[#594CE8]/8 border border-[#594CE8]/15 p-2.5">
                <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-[#594CE8] mb-1">Why this works</p>
                <p className="text-xs text-foreground leading-relaxed">{output.whyItWorks}</p>
              </div>

              <footer className="flex items-center justify-end gap-1.5 pt-2 border-t border-border">
                <Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={() => handleCopy(output.body)}>
                  <Copy className="h-3 w-3 mr-1" />
                  Copy
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-[11px]"
                  onClick={() => onRegenerate?.(output.id)}
                  disabled={loading}
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Regenerate
                </Button>
                {!isApproved && (
                  <Button size="sm" className="h-7 text-[11px]" onClick={() => handleApprove(output.id)}>
                    <Check className="h-3 w-3 mr-1" />
                    Approve
                  </Button>
                )}
              </footer>
            </article>
          );
        })}
      </div>
    </Card>
  );
}
