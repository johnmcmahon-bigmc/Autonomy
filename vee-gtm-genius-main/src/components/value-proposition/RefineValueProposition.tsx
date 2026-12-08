import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Wand2, RefreshCw, AlertTriangle, Trophy, Brain, MessageSquare, MoreHorizontal } from '@/components/icons/ds';
import { ConfidenceChip } from '@/components/gtm-hq/intelligence/ConfidenceChip';
import { EvidenceDrawer, type EvidenceItem } from '@/components/gtm-hq/intelligence/EvidenceDrawer';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

type Tone = 'concise' | 'punchy' | 'formal';

export interface RefineValuePropositionProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialStatement?: string;
  evidence?: EvidenceItem[];
}

const REFINEMENT_ROWS: Array<{
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: 'danger' | 'success' | 'accent' | 'info';
  count: number;
  confidence: number;
  tags: string[];
  action: string;
}> = [
  {
    id: 'pains',
    title: 'Customer pains',
    icon: AlertTriangle,
    tone: 'danger',
    count: 8,
    confidence: 84,
    tags: ['CRM', 'Discovery calls'],
    action: 'Sharpen wording',
  },
  {
    id: 'gains',
    title: 'Customer gains',
    icon: Trophy,
    tone: 'success',
    count: 6,
    confidence: 78,
    tags: ['Win/loss', 'Surveys'],
    action: 'Add measurable outcomes',
  },
  {
    id: 'products',
    title: 'Products and services',
    icon: Wand2,
    tone: 'accent',
    count: 9,
    confidence: 88,
    tags: ['Product roadmap'],
    action: 'Map to capabilities',
  },
  {
    id: 'pain-relievers',
    title: 'Pain relievers',
    icon: Brain,
    tone: 'success',
    count: 7,
    confidence: 82,
    tags: ['Customer evidence'],
    action: 'Pull proof from won deals',
  },
  {
    id: 'gain-creators',
    title: 'Gain creators',
    icon: Trophy,
    tone: 'info',
    count: 5,
    confidence: 74,
    tags: ['Analyst notes', 'Reviews'],
    action: 'Add quantified outcomes',
  },
];

const ROW_TONES = {
  danger: { bg: 'bg-[#C91E1C]/8 border-[#C91E1C]/20', text: 'text-[#C91E1C]', dot: 'bg-[#C91E1C]' },
  success: { bg: 'bg-[#53C59D]/10 border-[#53C59D]/25', text: 'text-[#2E8B72]', dot: 'bg-[#53C59D]' },
  accent: { bg: 'bg-[#594CE8]/8 border-[#594CE8]/25', text: 'text-[#594CE8]', dot: 'bg-[#594CE8]' },
  info: { bg: 'bg-[#0D4BA8]/8 border-[#0D4BA8]/25', text: 'text-[#0D4BA8]', dot: 'bg-[#0D4BA8]' },
} as const;

export function RefineValueProposition({
  open,
  onOpenChange,
  initialStatement = 'Vee is the AI-native GTM operating system that turns strategy into execution.',
  evidence = [],
}: RefineValuePropositionProps) {
  const [tone, setTone] = useState<Tone>('concise');
  const [statement, setStatement] = useState(initialStatement);
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  const handleTighten = () => {
    toast.success('Vee tightened the statement based on the selected tone.');
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Refine Value Proposition
            </DialogTitle>
            <DialogDescription>
              Generated from ICP, personas, positioning and CRM evidence. Edit, refine and approve below.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-5">
            <div className="space-y-5">
              <div className="rounded-ds-12 border border-[#594CE8]/30 bg-[#594CE8]/5 p-4 flex items-center justify-between gap-3 flex-wrap">
                <div className="text-sm text-foreground">
                  <span className="font-[700]">Generated</span> from ICP, personas, positioning and CRM evidence.
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setEvidenceOpen(true)}>
                    <Brain className="h-3.5 w-3.5 mr-1.5" />
                    View evidence
                  </Button>
                  <Button size="sm">
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                    Regenerate from sources
                  </Button>
                </div>
              </div>

              <section className="space-y-3">
                <header className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-[700] text-foreground">Statement</h3>
                  <div className="flex items-center gap-1.5">
                    {(['concise', 'punchy', 'formal'] as Tone[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTone(t)}
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[11px] font-[600] capitalize transition-colors',
                          tone === t
                            ? 'bg-[#594CE8] text-[#F8F8FF]'
                            : 'bg-corp-violet-white2 text-corp-violet-dark3 hover:bg-corp-violet-light',
                        )}
                      >
                        {t}
                      </button>
                    ))}
                    <Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={handleTighten}>
                      <Wand2 className="h-3 w-3 mr-1" />
                      Tighten wording
                    </Button>
                  </div>
                </header>
                <textarea
                  value={statement}
                  onChange={(e) => setStatement(e.target.value)}
                  rows={3}
                  className="w-full rounded-ds-8 border border-border bg-background px-3 py-3 text-sm leading-relaxed"
                />
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-[700] text-foreground">Refinement blocks</h3>
                <div className="space-y-2">
                  {REFINEMENT_ROWS.map((row) => {
                    const palette = ROW_TONES[row.tone];
                    const Icon = row.icon;
                    return (
                      <div
                        key={row.id}
                        className={cn('rounded-ds-12 border p-3 flex items-center justify-between gap-3 flex-wrap', palette.bg)}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={cn('flex h-9 w-9 items-center justify-center rounded-ds-8 border', palette.bg, palette.text)}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-[700] text-foreground">{row.title}</p>
                            <p className="text-[11px] text-corp-violet-dark3 mt-0.5">
                              {row.count} items · {row.tags.join(' · ')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <ConfidenceChip score={row.confidence} />
                          <Button variant="outline" size="sm" className="h-7 text-[11px]">
                            <Wand2 className="h-3 w-3 mr-1" />
                            {row.action}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            <aside className="space-y-3">
              <h4 className="text-sm font-[700] text-foreground">Evidence sources</h4>
              {[
                { src: 'HubSpot', detail: 'Closed-won notes · 12 deals', confidence: 89 },
                { src: 'Gong', detail: 'Discovery + demo transcripts · 28 calls', confidence: 84 },
                { src: 'Battlecards', detail: 'Competitor positioning notes', confidence: 78 },
                { src: 'Productboard', detail: 'Top customer pain themes', confidence: 81 },
              ].map((item) => (
                <div key={item.src} className="rounded-ds-8 border border-border bg-card p-3 space-y-1.5">
                  <p className="text-xs font-[700] text-foreground">{item.src}</p>
                  <p className="text-[11px] text-corp-violet-dark3 leading-relaxed">{item.detail}</p>
                  <ConfidenceChip score={item.confidence} size="sm" />
                </div>
              ))}
            </aside>
          </div>

          <footer className="flex items-center justify-between gap-2 pt-4 border-t border-border flex-wrap">
            <Button variant="outline" size="sm">
              View templates
            </Button>
            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="outline" size="sm">
                Approve draft
              </Button>
              <Button variant="outline" size="sm">
                <MessageSquare className="h-3.5 w-3.5 mr-1.5" />
                Push to Messaging
              </Button>
              <Button size="sm">Create website variant</Button>
            </div>
          </footer>
        </DialogContent>
      </Dialog>

      <EvidenceDrawer
        open={evidenceOpen}
        onOpenChange={setEvidenceOpen}
        title="Value proposition evidence"
        items={evidence}
      />
    </>
  );
}
