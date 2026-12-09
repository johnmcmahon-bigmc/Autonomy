import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronRight, FileText, GitCompareArrows, Loader2, Plus, Search, ShieldCheck } from 'lucide-react';
import type { OntologyDomain } from '@/data/ontologyRegistry';
import { useServiceArea } from '@/hooks/useServiceAreas';
import {
  useKnowledgeSources, type IndexingStatus, type DocumentType, type CitationBehaviour,
  type KnowledgeSourceRow,
} from '@/hooks/useKnowledgeSources';
import { AddSourceModal } from '@/components/publicServices/AddSourceModal';
import { EditSourceSheet } from '@/components/publicServices/EditSourceSheet';
import { useAnalyzeSourceImpact } from '@/hooks/useSourceImpact';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const DOC_TYPE_LABEL: Record<DocumentType, string> = {
  primary_legislation: 'Primary legislation',
  secondary_legislation: 'Secondary legislation',
  statutory_guidance: 'Statutory guidance',
  local_policy: 'Local policy',
  procedure: 'Procedure',
  service_standard: 'Service standard',
  operational_guidance: 'Operational guidance',
  faq: 'FAQ',
  research: 'Research',
};

const STATUS_META: Record<IndexingStatus, { label: string; className: string }> = {
  pending: { label: 'Queued', className: 'border-mt-border bg-mt-surface-sunken text-mt-ink-muted' },
  fetching: { label: 'Indexing', className: 'border-mt-info/25 bg-mt-info/5 text-mt-info' },
  indexed: { label: 'Ready', className: 'border-mt-accent/20 bg-mt-accent/8 text-mt-accent' },
  failed: { label: 'Sync failed', className: 'border-mt-critical/25 bg-mt-critical/5 text-mt-critical' },
  superseded: { label: 'Superseded', className: 'border-mt-warn/25 bg-mt-warn/5 text-mt-warn' },
};

const CITATION_LABEL: Record<CitationBehaviour, string> = {
  always: 'Always cite',
  when_relevant: 'Cite when relevant',
  never: 'No citation',
};

export function TrainKnowledgePanel({ domain, accent, areaSlug }: { domain: OntologyDomain; accent: string; areaSlug?: string }) {
  void domain;
  const { data: area } = useServiceArea(areaSlug);
  const serviceAreaId = area?.id ?? null;
  const { data: sources, isLoading } = useKnowledgeSources(serviceAreaId ?? undefined);
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<KnowledgeSourceRow | null>(null);
  const [query, setQuery] = useState('');
  const analyze = useAnalyzeSourceImpact();
  const { toast } = useToast();
  const canAdd = !!serviceAreaId;

  const filtered = useMemo(() => {
    const normalised = query.trim().toLowerCase();
    if (!normalised) return sources ?? [];
    return (sources ?? []).filter((source) => [source.title, source.source_publisher, source.document_type]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(normalised)));
  }, [query, sources]);

  const indexedCount = (sources ?? []).filter((source) => source.indexing_status === 'indexed').length;
  const issueCount = (sources ?? []).filter((source) => source.indexing_status === 'failed').length;
  const mappedCount = (sources ?? []).filter((source) => source.ontology_mappings.length > 0).length;
  const coverage = sources?.length ? Math.round((mappedCount / sources.length) * 100) : 0;

  async function analyseImpact(docId: string) {
    if (!serviceAreaId) return;
    try {
      const result = await analyze.mutateAsync({ serviceAreaId, knowledgeDocumentId: docId });
      const count = result.count ?? 0;
      toast({
        title: count > 0 ? `${count} impact${count === 1 ? '' : 's'} detected` : 'No impacts detected',
        description: count > 0 ? 'Review them on the Change impact tab.' : 'This source does not change the current resident experience.',
      });
    } catch (error) {
      toast({ title: 'Impact analysis failed', description: error instanceof Error ? error.message : 'Error', variant: 'destructive' });
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="grid flex-1 grid-cols-2 overflow-hidden rounded-ds-12 border border-mt-border bg-white/80 md:grid-cols-4">
          <Metric icon={ShieldCheck} value={indexedCount} label="Approved sources" />
          <Metric icon={FileText} value={sources?.length ?? 0} label="Total sources" bordered />
          <Metric icon={AlertTriangle} value={issueCount} label="Sync issues" bordered warning={issueCount > 0} />
          <Metric icon={GitCompareArrows} value={`${coverage}%`} label="Ontology coverage" bordered />
        </div>
        <button
          disabled={!canAdd}
          onClick={() => setAddOpen(true)}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-ds-8 bg-mt-accent px-5 text-sm font-semibold text-mt-accent-fg shadow-sm transition-colors hover:bg-mt-accent-strong disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Add source
        </button>
      </div>

      <div className="rounded-ds-12 border border-mt-border bg-white/85 backdrop-blur-sm">
        <div className="flex flex-col gap-3 border-b border-mt-border p-3 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mt-ink-subtle" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search sources…"
              className="h-10 w-full rounded-ds-8 border border-mt-border bg-white pl-9 pr-3 text-sm text-mt-ink outline-none transition-shadow placeholder:text-mt-ink-subtle focus:ring-2 focus:ring-mt-accent/25"
            />
          </label>
          <span className="text-xs text-mt-ink-muted">{filtered.length} source{filtered.length === 1 ? '' : 's'}</span>
        </div>

        {isLoading || area === undefined ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-mt-ink-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading sources…</div>
        ) : !sources || sources.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <FileText className="mx-auto h-7 w-7 text-mt-ink-subtle" />
            <p className="mt-3 text-sm font-semibold text-mt-ink">No approved sources yet</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-mt-ink-muted">Add a policy, guidance document, website or reference source to begin training this service.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-mt-ink-muted">No sources match “{query}”.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr className="border-b border-mt-border text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">
                  <th className="px-4 py-3">Source</th><th className="px-4 py-3">Type & authority</th><th className="px-4 py-3">Behaviour</th><th className="px-4 py-3">Coverage</th><th className="px-4 py-3">Valid until</th><th className="px-4 py-3">Status</th><th className="w-10 px-2 py-3"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((source) => {
                  const status = STATUS_META[source.indexing_status] ?? STATUS_META.pending;
                  const active = selected?.id === source.id;
                  return (
                    <tr
                      key={source.id}
                      onClick={() => setSelected(source)}
                      className={cn('cursor-pointer border-b border-mt-border last:border-0 transition-colors hover:bg-mt-surface-sunken', active && 'bg-mt-50')}
                    >
                      <td className="px-4 py-3"><div className="flex items-start gap-3"><FileText className="mt-0.5 h-4 w-4 shrink-0 text-mt-accent" /><div><p className="text-sm font-semibold text-mt-ink">{source.title}</p><p className="mt-0.5 text-[11px] text-mt-ink-muted">{source.version_label ? `Version ${source.version_label}` : 'Current version'}</p></div></div></td>
                      <td className="px-4 py-3"><p className="text-xs text-mt-ink">{DOC_TYPE_LABEL[source.document_type] ?? source.document_type}</p><p className="mt-0.5 text-[11px] text-mt-ink-muted">{source.source_publisher ?? 'Authority not set'}</p></td>
                      <td className="px-4 py-3"><span className="autonomy-status-badge inline-flex border border-mt-border bg-mt-surface-sunken px-2 py-0.5 text-[10px] font-medium capitalize text-mt-ink">{source.binding_status}</span><p className="mt-1 text-[11px] text-mt-ink-muted">{CITATION_LABEL[source.citation_behaviour]}</p></td>
                      <td className="px-4 py-3"><p className="text-xs font-medium text-mt-ink">{source.ontology_mappings.length} concepts</p><div className="mt-1 flex items-center gap-1">{source.ontology_mappings.slice(0, 1).map((mapping) => <span key={mapping} className="autonomy-status-badge border border-mt-border bg-mt-50 px-2 py-0.5 text-[10px] text-mt-ink-muted">{mapping}</span>)}{source.ontology_mappings.length > 1 && <span className="text-[10px] text-mt-ink-muted">+{source.ontology_mappings.length - 1}</span>}</div></td>
                      <td className="px-4 py-3 text-xs text-mt-ink">{source.effective_to ?? '—'}</td>
                      <td className="px-4 py-3"><span className={cn('autonomy-status-badge inline-flex items-center gap-1.5 border px-2 py-1 text-[10px] font-semibold', status.className)}>{(source.indexing_status === 'pending' || source.indexing_status === 'fetching') && <Loader2 className="h-3 w-3 animate-spin" />}{status.label}</span>{source.indexing_status === 'indexed' && <button onClick={(event) => { event.stopPropagation(); void analyseImpact(source.id); }} className="mt-1 block text-[10px] font-medium text-mt-accent hover:underline">Analyse impact</button>}</td>
                      <td className="px-2 py-3"><ChevronRight className="h-4 w-4 text-mt-ink-subtle" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canAdd && <AddSourceModal open={addOpen} onOpenChange={setAddOpen} serviceAreaId={serviceAreaId} serviceAreaName={area?.name ?? 'this service'} serviceAreaDomain={area?.domain} accent={accent} />}
      <EditSourceSheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)} source={selected} />
    </div>
  );
}

function Metric({ icon: Icon, value, label, bordered = false, warning = false }: { icon: typeof ShieldCheck; value: string | number; label: string; bordered?: boolean; warning?: boolean }) {
  return <div className={cn('flex min-h-20 items-center gap-3 px-5 py-4', bordered && 'border-l border-mt-border')}><Icon className={cn('h-5 w-5 shrink-0', warning ? 'text-mt-warn' : 'text-mt-accent')} /><div><p className="text-lg font-semibold text-mt-ink">{value}</p><p className="text-[11px] text-mt-ink-muted">{label}</p></div></div>;
}
