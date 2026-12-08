import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy, Wand2, FileText } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

export interface GeneratedOutput {
  id: string;
  format: string;
  title: string;
  body: string;
  channel?: string;
  approved?: boolean;
  confidence?: number;
}

export interface GeneratedOutputsPanelProps {
  title?: string;
  subtitle?: string;
  outputs: GeneratedOutput[];
  onCopy?: (output: GeneratedOutput) => void;
  onRegenerate?: (output: GeneratedOutput) => void;
  onApprove?: (output: GeneratedOutput) => void;
  className?: string;
}

export function GeneratedOutputsPanel({
  title = 'Generated outputs',
  subtitle = 'Practical assets Vee can produce from this artefact.',
  outputs,
  onCopy,
  onRegenerate,
  onApprove,
  className,
}: GeneratedOutputsPanelProps) {
  return (
    <Card className={cn('p-5 space-y-4', className)}>
      <header>
        <h3 className="text-base font-[700] tracking-tight text-foreground">{title}</h3>
        {subtitle && <p className="text-xs text-corp-violet-dark3 mt-0.5">{subtitle}</p>}
      </header>

      <div className="grid md:grid-cols-2 gap-3">
        {outputs.map((output) => (
          <article
            key={output.id}
            className="rounded-ds-12 border border-border bg-card p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-ds-8 bg-[#594CE8]/12 text-[#594CE8]">
                  <FileText className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.1em] font-[700] text-corp-violet-dark3">
                    {output.format}
                  </p>
                  <h4 className="text-sm font-[600] text-foreground leading-tight">{output.title}</h4>
                </div>
              </div>
              {output.approved && (
                <Badge className="bg-[#53C59D] text-[#F8F8FF] border-0 text-[10px] font-[700] uppercase tracking-[0.06em]">
                  Approved
                </Badge>
              )}
            </div>

            <p className="text-xs text-foreground leading-relaxed line-clamp-4">{output.body}</p>

            <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-border">
              <div className="flex items-center gap-1.5 flex-wrap">
                {output.channel && (
                  <Badge variant="outline" className="text-[10px] font-[600]">
                    {output.channel}
                  </Badge>
                )}
                {typeof output.confidence === 'number' && (
                  <span className="text-[11px] text-corp-violet-dark3">
                    Confidence <span className="font-[700] text-foreground">{output.confidence}%</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {onCopy && (
                  <Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={() => onCopy(output)}>
                    <Copy className="h-3 w-3 mr-1" />
                    Copy
                  </Button>
                )}
                {onRegenerate && (
                  <Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={() => onRegenerate(output)}>
                    <Wand2 className="h-3 w-3 mr-1" />
                    Regenerate
                  </Button>
                )}
                {onApprove && !output.approved && (
                  <Button size="sm" className="h-7 text-[11px]" onClick={() => onApprove(output)}>
                    Approve
                  </Button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </Card>
  );
}
