import { History } from '@/components/icons/ds';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { ServiceArea } from '@/data/serviceAreaRegistry';
import { MT } from '@/lib/mtColors';

type ChangeStatus = 'published' | 'in_review' | 'proposed';

const STATUS_META: Record<ChangeStatus, { label: string; color: string }> = {
  published: { label: 'Published', color: MT.accent },
  in_review: { label: 'In review', color: MT.warn },
  proposed: { label: 'Proposed', color: MT.inkMuted },
};

interface ChangeEntry {
  version: string;
  date: string;
  author: string;
  status: ChangeStatus;
  summary: string;
  kind: string;
}

// Illustrative change history — every change is proposed, reviewed and published.
const CHANGELOG: ChangeEntry[] = [
  { version: 'v1.4', date: '2026-06-28', author: 'Assurance Lead', status: 'published', kind: 'Procedure', summary: 'Damp & Mould: ask for a photo before the vulnerability question to reduce drop-off.' },
  { version: 'v1.3', date: '2026-06-10', author: 'Head of Repairs', status: 'published', kind: 'Guidance', summary: 'Added plain-English example for “black mould around window”.' },
  { version: 'v1.2', date: '2026-05-22', author: 'Digital Services', status: 'published', kind: 'Knowledge', summary: 'Re-indexed Damp & Mould Repairs Policy 2025.' },
  { version: 'v1.5-rc', date: '2026-07-09', author: 'Operator (proposed)', status: 'in_review', kind: 'Procedure', summary: 'Add a simulation scenario for recurrent condensation with a vulnerable household.' },
  { version: 'v1.6-draft', date: '2026-07-11', author: 'Quality Officer', status: 'proposed', kind: 'Policy', summary: 'Bind Awaab’s Law timescales to the emergency-repair procedure as well.' },
];

export function TrainChangelogPanel({ area }: { area: ServiceArea }) {
  // The change history is populated for built-out demo areas; others start empty
  // rather than borrowing another service's (e.g. Housing's) changelog.
  if (!area.ready) {
    return (
      <Card className="p-10 bg-white/70 backdrop-blur-sm border-dashed border-border/70 text-center">
        <History className="h-7 w-7 mx-auto text-muted-foreground/50" />
        <p className="text-sm font-medium text-foreground mt-2">No changes recorded yet for {area.name}</p>
        <p className="text-xs text-muted-foreground mt-1">Changes to knowledge, guidance, policy and procedures will appear here as a versioned timeline.</p>
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground max-w-2xl">
        Every change to knowledge, guidance, policy or procedure is versioned and moves through
        proposed → reviewed → published — reconstructable for assurance.
      </p>
      <div className="relative pl-6">
        <div className="absolute left-[9px] top-1 bottom-1 w-px bg-border" />
        <div className="space-y-3">
          {CHANGELOG.map((c) => {
            const s = STATUS_META[c.status];
            return (
              <Card key={c.version} className="p-4 bg-white/70 backdrop-blur-sm border-border/60 relative">
                <span className="absolute -left-[21px] top-5 w-3.5 h-3.5 rounded-full border-2 border-mt-accent-fg" style={{ backgroundColor: s.color }} />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{c.version}</span>
                      <Badge variant="outline" className="text-[10px] border-border">{c.kind}</Badge>
                    </div>
                    <p className="text-sm text-foreground mt-1">{c.summary}</p>
                    <p className="text-[11px] text-muted-foreground mt-1">{c.author} · {c.date}</p>
                  </div>
                  <Badge variant="outline" className="shrink-0" style={{ color: s.color, borderColor: `${s.color}40` }}>{s.label}</Badge>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
