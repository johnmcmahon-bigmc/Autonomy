import { cn } from '@/lib/utils';
import { ShieldCheck, PlugZap, ThumbsUp } from 'lucide-react';
import { FileText, Package } from '@/components/icons/ds';
import type { EvidenceRef } from '@/data/autonomy';

/**
 * EvidenceChip — canonical evidence pill (PRD-00 EXP-005 / PRD-10).
 * Compact reference to a source, policy version, connector call, approval
 * or output. Used in traces and case views.
 */

const KIND = {
  source:         { icon: FileText,    label: 'Source' },
  policy:         { icon: ShieldCheck, label: 'Policy' },
  connector_call: { icon: PlugZap,     label: 'Connector' },
  approval:       { icon: ThumbsUp,    label: 'Approval' },
  output:         { icon: Package,     label: 'Output' },
} as const;

export function EvidenceChip({ evidence }: { evidence: EvidenceRef }) {
  const k = KIND[evidence.kind];
  const Icon = k.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 max-w-full px-2 py-1 rounded-ds-8 border border-mt-border bg-mt-surface text-xs text-mt-ink',
      )}
      title={`${k.label} · ${evidence.summary}`}
    >
      <Icon className="h-3.5 w-3.5 text-mt-ink-muted shrink-0" aria-hidden />
      <span className="truncate">{evidence.label}</span>
      <span className="text-mt-ink-subtle hidden md:inline">· {evidence.summary}</span>
    </span>
  );
}

export function EvidenceStrip({ items }: { items: EvidenceRef[] }) {
  if (items.length === 0) {
    return (
      <p className="text-xs text-mt-ink-muted italic">No evidence recorded yet.</p>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((e) => <EvidenceChip key={e.id} evidence={e} />)}
    </div>
  );
}
