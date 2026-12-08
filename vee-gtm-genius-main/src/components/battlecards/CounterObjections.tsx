import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MessageSquare, Copy, Wand2 } from '@/components/icons/ds';
import { ConfidenceChip } from '@/components/gtm-hq/intelligence/ConfidenceChip';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface ObjectionResponse {
  id: string;
  objection: string;
  response: string;
  competitor?: string;
  confidence?: number;
}

export interface CounterObjectionsProps {
  responses?: ObjectionResponse[];
  className?: string;
}

const DEFAULT_RESPONSES: ObjectionResponse[] = [
  {
    id: 'o1',
    objection: '"Northwind is cheaper and more established."',
    response:
      'Vee delivers faster onboarding, lower TCO over 12 months and a platform built for continuous innovation — most customers see payback within 90 days.',
    competitor: 'Northwind',
    confidence: 84,
  },
  {
    id: 'o2',
    objection: '"Acme Co integrates better with Salesforce."',
    response:
      'Vee offers bi-directional sync, real-time updates and prebuilt playbooks that Acme lacks. Our customers cite this as the #1 reason they switched.',
    competitor: 'Acme Co',
    confidence: 88,
  },
  {
    id: 'o3',
    objection: '"We are happy with our current solution."',
    response:
      'Many of our customers started exactly where you are. They saw a 20–30% lift in rep productivity within 90 days — would a 15-minute look at a comparable team be worth your time?',
    confidence: 76,
  },
];

export function CounterObjections({ responses = DEFAULT_RESPONSES, className }: CounterObjectionsProps) {
  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Response copied');
    } catch {
      toast.error('Copy failed');
    }
  };

  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <p className="text-[10px] uppercase tracking-[0.12em] font-[700] text-corp-violet-dark3">
            Counter-objections
          </p>
          <h3 className="text-base font-[700] tracking-tight text-foreground">
            Rebuttals reps can use this week
          </h3>
        </div>
        <Button variant="outline" size="sm">
          <Wand2 className="h-3.5 w-3.5 mr-1.5" />
          Generate from calls
        </Button>
      </header>

      <div className="grid md:grid-cols-3 gap-3">
        {responses.map((r) => (
          <article key={r.id} className="rounded-ds-12 border border-border bg-card p-4 space-y-3">
            <header className="flex items-start gap-2">
              <MessageSquare className="h-3.5 w-3.5 text-[#C91E1C] mt-0.5 shrink-0" />
              <p className="text-sm font-[600] text-[#C91E1C] leading-relaxed">{r.objection}</p>
            </header>
            <div className="rounded-ds-8 border border-[#594CE8]/25 bg-[#594CE8]/5 p-3">
              <p className="text-xs text-foreground leading-relaxed">{r.response}</p>
            </div>
            <footer className="flex items-center justify-between gap-2 pt-2 border-t border-border">
              <div className="flex items-center gap-1.5">
                {r.competitor && (
                  <span className="rounded-full bg-corp-violet-light dark:bg-corp-violet-black px-2 py-0.5 text-[10px] font-[600] text-corp-violet-dark3">
                    vs {r.competitor}
                  </span>
                )}
                {typeof r.confidence === 'number' && <ConfidenceChip score={r.confidence} />}
              </div>
              <Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={() => handleCopy(r.response)}>
                <Copy className="h-3 w-3 mr-1" />
                Copy
              </Button>
            </footer>
          </article>
        ))}
      </div>
    </Card>
  );
}
