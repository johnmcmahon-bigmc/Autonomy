import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Check, X, ExternalLink, Search } from '@/components/icons/ds';
import { ConfidenceChip, FreshnessChip } from './ConfidenceChip';
import { cn } from '@/lib/utils';

export interface EvidenceItem {
  id: string;
  sourceName: string;
  sourceType: 'crm' | 'calls' | 'competitors' | 'product' | 'market' | 'support' | 'website' | 'winloss' | 'enrichment';
  snippet: string;
  supportsField?: string;
  confidence?: number;
  freshness?: string;
  url?: string;
  approved?: 'approved' | 'pending' | 'rejected';
}

const SOURCE_LABELS: Record<EvidenceItem['sourceType'], string> = {
  crm: 'CRM',
  calls: 'Calls',
  competitors: 'Competitors',
  product: 'Product feedback',
  market: 'Market data',
  support: 'Support',
  website: 'Website',
  winloss: 'Win/loss',
  enrichment: 'Enrichment',
};

const SOURCE_TONES: Record<EvidenceItem['sourceType'], string> = {
  crm: 'bg-[#0D4BA8]/15 text-[#0D4BA8]',
  calls: 'bg-[#594CE8]/15 text-[#594CE8]',
  competitors: 'bg-[#C91E1C]/12 text-[#C91E1C]',
  product: 'bg-[#53C59D]/15 text-[#2E8B72]',
  market: 'bg-[#F09C4B]/15 text-[#A06A2E]',
  support: 'bg-corp-violet-light text-corp-violet-dark3',
  website: 'bg-corp-violet-light text-corp-violet-dark3',
  winloss: 'bg-[#0D4BA8]/15 text-[#0D4BA8]',
  enrichment: 'bg-[#594CE8]/15 text-[#594CE8]',
};

export interface EvidenceDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  items: EvidenceItem[];
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
}

const FILTERS: Array<{ key: 'all' | EvidenceItem['sourceType']; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'crm', label: 'CRM' },
  { key: 'calls', label: 'Calls' },
  { key: 'competitors', label: 'Competitors' },
  { key: 'product', label: 'Product' },
  { key: 'winloss', label: 'Win/Loss' },
];

export function EvidenceDrawer({
  open,
  onOpenChange,
  title = 'Evidence',
  description = 'Why Vee generated this artefact — quotes and signals from your connected data.',
  items,
  onApprove,
  onReject,
}: EvidenceDrawerProps) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all');
  const [search, setSearch] = useState('');

  const filtered = items.filter((item) => {
    if (filter !== 'all' && item.sourceType !== filter) return false;
    if (search && !`${item.snippet} ${item.sourceName} ${item.supportsField ?? ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto" side="right">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 text-xl">{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-corp-violet-dark3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search evidence…"
              className="w-full rounded-ds-8 border border-border bg-background pl-8 pr-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-[600] transition-colors',
                  filter === f.key
                    ? 'bg-[#594CE8] text-[#F8F8FF]'
                    : 'bg-corp-violet-white2 text-corp-violet-dark3 hover:bg-corp-violet-light',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-ds-8 border border-dashed border-border p-6 text-center text-xs text-corp-violet-dark3">
              No evidence matches this filter yet.
            </div>
          ) : (
            filtered.map((item) => (
              <article
                key={item.id}
                className="rounded-ds-12 border border-border bg-card p-4 space-y-3 shadow-card"
              >
                <header className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      className={cn(
                        'border-0 text-[10px] font-[700] uppercase tracking-[0.08em] rounded-full px-2 py-0.5',
                        SOURCE_TONES[item.sourceType],
                      )}
                    >
                      {SOURCE_LABELS[item.sourceType]}
                    </Badge>
                    <span className="text-[11px] font-[600] text-foreground">{item.sourceName}</span>
                  </div>
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-corp-violet-dark3 hover:text-[#594CE8] transition-colors"
                      title="Open source"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </header>

                <p className="text-sm leading-relaxed text-foreground">"{item.snippet}"</p>

                {item.supportsField && (
                  <p className="text-[11px] text-corp-violet-dark3">
                    Supports: <span className="font-[600] text-foreground">{item.supportsField}</span>
                  </p>
                )}

                <footer className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {typeof item.confidence === 'number' && (
                      <ConfidenceChip score={item.confidence} />
                    )}
                    {item.freshness && <FreshnessChip label={item.freshness} />}
                  </div>
                  {(onApprove || onReject) && (
                    <div className="flex items-center gap-1.5">
                      {onReject && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[11px]"
                          onClick={() => onReject(item.id)}
                          disabled={item.approved === 'rejected'}
                        >
                          <X className="h-3 w-3 mr-1" />
                          Reject
                        </Button>
                      )}
                      {onApprove && (
                        <Button
                          size="sm"
                          className="h-7 text-[11px]"
                          onClick={() => onApprove(item.id)}
                          disabled={item.approved === 'approved'}
                        >
                          <Check className="h-3 w-3 mr-1" />
                          {item.approved === 'approved' ? 'Approved' : 'Approve'}
                        </Button>
                      )}
                    </div>
                  )}
                </footer>
              </article>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
