import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileCheck2,
  Files,
  Layers,
  MoreHorizontal,
  Pencil,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Plus, X } from '@/components/icons/ds';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ResponsivePolicyAnalysisPanel } from '@/components/publicServices/ResponsivePolicyAnalysisPanel';
import { cn } from '@/lib/utils';
import type { ServiceArea } from '@/data/serviceAreaRegistry';
import { useServiceArea } from '@/hooks/useServiceAreas';
import { useKnowledgeSources, type KnowledgeSourceRow } from '@/hooks/useKnowledgeSources';
import {
  usePolicyPacks,
  usePolicyPackDocuments,
  useActivePolicyPack,
  useActivePolicyDecisionModel,
  useCreatePolicyPack,
  useAddPolicyPackDocument,
  useRemovePolicyPackDocument,
  usePublishPolicyPack,
  useRetirePolicyPack,
  useDeletePolicyPack,
  type PolicyPackDocPurpose,
  type PolicyPackDocumentRow,
  type PolicyPackRow,
} from '@/hooks/usePolicyPacks';
import {
  usePolicyPackControls,
  useSavePolicyPackControl,
  useDeletePolicyPackControl,
  type PolicyPackControlRow,
  type PolicyPackControlDraft,
  type PolicyControlStatementType,
  type PolicyControlSeverity,
  type PolicyControlViolation,
  type PolicyControlStatus,
} from '@/hooks/usePolicyPackControls';
import { toast } from 'sonner';

type PackSection = 'sources' | 'blueprint' | 'controls';

const PURPOSE_META: Record<PolicyPackDocPurpose, { label: string; className: string }> = {
  authority: { label: 'Authority', className: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  interpretation: { label: 'Interpretation', className: 'border-blue-200 bg-blue-50 text-blue-800' },
  procedure: { label: 'Procedure', className: 'border-teal-200 bg-teal-50 text-teal-800' },
  evidence: { label: 'Evidence', className: 'border-slate-200 bg-slate-50 text-slate-700' },
  communication: { label: 'Communication', className: 'border-amber-200 bg-amber-50 text-amber-800' },
};

const STATUS_META: Record<PolicyPackRow['status'], { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'border-slate-200 bg-white text-slate-600' },
  review: { label: 'In review', className: 'border-amber-200 bg-amber-50 text-amber-800' },
  published: { label: 'Published', className: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  retired: { label: 'Retired', className: 'border-slate-200 bg-slate-100 text-slate-700' },
};

const CONTROL_LABEL: Record<PolicyControlStatementType, string> = {
  must: 'Must',
  must_not: 'Must not',
  requires_review: 'Requires review',
};

const CONTROL_STYLE: Record<PolicyControlStatementType, string> = {
  must: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  must_not: 'border-red-200 bg-red-50 text-red-800',
  requires_review: 'border-amber-200 bg-amber-50 text-amber-800',
};

function StatusLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn('inline-flex min-h-6 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold', className)}>{children}</span>;
}

function PackList({ packs, selectedPackId, onSelect }: {
  packs: PolicyPackRow[];
  selectedPackId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      {packs.map((pack) => {
        const selected = selectedPackId === pack.id;
        return (
          <button
            key={pack.id}
            type="button"
            onClick={() => onSelect(pack.id)}
            className={cn(
              'relative w-full border border-transparent bg-white/50 px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent',
              selected ? 'border-mt-border bg-white shadow-sm before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-mt-accent' : 'hover:border-mt-border/70 hover:bg-white/80',
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-mt-ink">{pack.name}</p>
                <p className="mt-1 text-[11px] text-mt-ink-muted">v{pack.version} · {pack.document_count} source{pack.document_count === 1 ? '' : 's'}</p>
              </div>
              <StatusLabel className={STATUS_META[pack.status].className}>{STATUS_META[pack.status].label}</StatusLabel>
            </div>
            {pack.is_active && <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-mt-accent"><CheckCircle2 className="h-3.5 w-3.5" /> Active runtime pack</p>}
          </button>
        );
      })}
    </div>
  );
}

export function ResponsiveTrainPolicyPanel({ area }: { area: ServiceArea }) {
  const { data: realArea } = useServiceArea(area.id);
  const [searchParams, setSearchParams] = useSearchParams();
  const areaId = realArea?.id ?? null;
  const { data: packs = [], isLoading: loadingPacks } = usePolicyPacks(areaId);
  const { data: activeDocs = [] } = useActivePolicyPack(areaId);
  const { data: activeModel } = useActivePolicyDecisionModel(areaId);
  const { data: sources = [] } = useKnowledgeSources(areaId);

  const [selectedPackId, setSelectedPackId] = useState<string | null>(() => searchParams.get('pack'));
  const [activeSection, setActiveSection] = useState<PackSection>(() => {
    const value = searchParams.get('section');
    return value === 'blueprint' || value === 'controls' ? value : 'sources';
  });
  const [packDrawerOpen, setPackDrawerOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [addingDocument, setAddingDocument] = useState(false);
  const [viewingDocument, setViewingDocument] = useState<PolicyPackDocumentRow | null>(null);
  const [editingControl, setEditingControl] = useState<PolicyPackControlRow | 'new' | null>(null);

  useEffect(() => {
    if (packs.length === 0) { setSelectedPackId(null); return; }
    if (!selectedPackId || !packs.some((pack) => pack.id === selectedPackId)) {
      setSelectedPackId((packs.find((pack) => pack.is_active) ?? packs[0]).id);
    }
  }, [packs, selectedPackId]);

  const selectedPack = packs.find((pack) => pack.id === selectedPackId) ?? null;
  const { data: packDocs = [] } = usePolicyPackDocuments(selectedPackId);
  const { data: controls = [] } = usePolicyPackControls(selectedPackId);
  const boundDocIds = useMemo(() => new Set(packDocs.map((document) => document.document_id)), [packDocs]);
  const availableSources = sources.filter((source) => source.indexing_status === 'indexed' && !boundDocIds.has(source.id));

  const createPack = useCreatePolicyPack(areaId);
  const addDoc = useAddPolicyPackDocument(selectedPackId, areaId);
  const removeDoc = useRemovePolicyPackDocument(selectedPackId, areaId);
  const publish = usePublishPolicyPack(areaId);
  const retire = useRetirePolicyPack(areaId);
  const deletePack = useDeletePolicyPack(areaId);
  const saveControl = useSavePolicyPackControl(selectedPackId);
  const deleteControl = useDeletePolicyPackControl(selectedPackId);

  const activePack = packs.find((pack) => pack.is_active);
  const editable = selectedPack?.status === 'draft' || selectedPack?.status === 'review';
  const unapprovedControls = controls.filter((control) => !['approved', 'retired'].includes(control.status));
  const invalidApprovedControls = controls.filter((control) => control.status === 'approved' && (
    control.target_decisions.length === 0
    || !control.owner_role?.trim()
    || (control.source_refs.length === 0 && !control.rationale?.trim())
  ));

  const updateLocation = (packId: string | null, section: PackSection) => {
    const updated = new URLSearchParams(searchParams);
    if (packId) updated.set('pack', packId);
    else updated.delete('pack');
    if (section === 'sources') updated.delete('section');
    else updated.set('section', section);
    setSearchParams(updated, { replace: true });
  };

  const selectPack = (id: string) => {
    setSelectedPackId(id);
    setPackDrawerOpen(false);
    setActiveSection('sources');
    updateLocation(id, 'sources');
  };

  const selectSection = (section: PackSection) => {
    setActiveSection(section);
    updateLocation(selectedPackId, section);
  };

  const publishSelected = async () => {
    if (!selectedPack) return;
    if (packDocs.length === 0) { toast.error('Add at least one governed source before publishing'); return; }
    if (unapprovedControls.length > 0) { toast.error('Approve or retire every policy control before publishing'); return; }
    if (invalidApprovedControls.length > 0) { toast.error(`${invalidApprovedControls.length} approved control${invalidApprovedControls.length === 1 ? '' : 's'} still need target decisions, an owner and provenance`); return; }
    try {
      const result = await publish.mutateAsync(selectedPack.id);
      toast.success(`Published ${selectedPack.name} with executable model ${result.model_hash.slice(0, 10)}…`);
    } catch (error: any) {
      toast.error(error?.message ?? 'Publish failed');
    }
  };

  return (
    <div className="space-y-5 pb-32 md:pb-20 xl:pb-0">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm leading-6 text-mt-ink-muted">
            Add governed documents, let Autonomy propose the first service blueprint, review exceptions, then publish one accountable executable model.
          </p>
          {activePack && (
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-mt-accent">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Active: <span className="font-semibold">{activePack.name}</span> · v{activePack.version} · {activePack.document_count} source{activePack.document_count === 1 ? '' : 's'}
              {activeModel && <> · model v{activeModel.model_version}</>}
            </p>
          )}
        </div>
        <Button className="min-h-11 w-full sm:w-auto" size="sm" onClick={() => setCreating(true)} disabled={!areaId}>
          <Plus className="mr-1.5 h-4 w-4" /> New pack
        </Button>
      </div>

      {selectedPack && (
        <button
          type="button"
          onClick={() => setPackDrawerOpen(true)}
          className="flex min-h-[76px] w-full items-center gap-3 border border-mt-border bg-white/80 p-4 text-left shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent xl:hidden"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mt-50 text-mt-accent"><Files className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-semibold text-mt-ink">{selectedPack.name}</span>
              <StatusLabel className={STATUS_META[selectedPack.status].className}>{STATUS_META[selectedPack.status].label}</StatusLabel>
            </span>
            <span className="mt-1 block text-xs text-mt-ink-muted">v{selectedPack.version} · {selectedPack.document_count} source{selectedPack.document_count === 1 ? '' : 's'}</span>
          </span>
          <ChevronDown className="h-5 w-5 shrink-0 text-mt-ink-muted" />
        </button>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="hidden xl:block" aria-label="Policy packs">
          <div className="sticky top-4 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-mt-ink">Policy packs</h2>
              <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Choose the governed pack to review and publish.</p>
            </div>
            {loadingPacks && <p className="px-3 py-2 text-xs italic text-mt-ink-muted">Loading packs…</p>}
            {!loadingPacks && packs.length === 0 && (
              <Card className="border-dashed border-mt-border bg-white/70 p-5 text-center">
                <Layers className="mx-auto h-6 w-6 text-mt-ink-subtle" />
                <p className="mt-2 text-sm font-semibold text-mt-ink">No policy packs yet</p>
                <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Create a draft and add governed sources.</p>
              </Card>
            )}
            <PackList packs={packs} selectedPackId={selectedPackId} onSelect={selectPack} />
          </div>
        </aside>

        {selectedPack ? (
          <Card className="overflow-hidden border-mt-border/75 bg-white/80 shadow-sm backdrop-blur-sm">
            <div className="border-b border-mt-border/70 bg-white/95 p-4 sm:p-5 xl:sticky xl:top-4 xl:z-20">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-mt-ink sm:text-xl">{selectedPack.name}</h2>
                    <StatusLabel className={STATUS_META[selectedPack.status].className}>{STATUS_META[selectedPack.status].label}</StatusLabel>
                    {selectedPack.is_active && <StatusLabel className="border-emerald-200 bg-emerald-50 text-emerald-800">Active</StatusLabel>}
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-mt-ink-muted">
                    <Scale className="h-3.5 w-3.5" /> {selectedPack.pack_key} · version {selectedPack.version}
                  </p>
                  {selectedPack.description && <p className="mt-2 max-w-2xl text-sm leading-6 text-mt-ink-muted">{selectedPack.description}</p>}
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
                  {editable && <Button className="min-h-11 flex-1 sm:flex-none" size="sm" disabled={publish.isPending} onClick={() => void publishSelected()}>{publish.isPending ? 'Publishing…' : 'Publish'}</Button>}
                  {selectedPack.status === 'published' && (
                    <Button className="min-h-11 flex-1 sm:flex-none" size="sm" variant="outline" onClick={async () => {
                      try { await retire.mutateAsync(selectedPack.id); toast.success('Pack retired'); }
                      catch (error: any) { toast.error(error?.message ?? 'Retire failed'); }
                    }}><Archive className="mr-1.5 h-4 w-4" /> Retire</Button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button className="min-h-11 min-w-11 px-0" size="sm" variant="outline" aria-label="Policy pack actions"><MoreHorizontal className="h-5 w-5" /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setPackDrawerOpen(true)} className="xl:hidden">Switch policy pack</DropdownMenuItem>
                      {!selectedPack.is_active && <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-mt-critical focus:text-mt-critical" onSelect={async () => {
                          if (!window.confirm(`Delete "${selectedPack.name}"? This removes its governed sources and policy controls and can't be undone.`)) return;
                          try { await deletePack.mutateAsync(selectedPack.id); toast.success('Pack deleted'); }
                          catch (error: any) { toast.error(error?.message ?? 'Delete failed'); }
                        }}><Trash2 className="mr-2 h-4 w-4" /> Delete pack</DropdownMenuItem>
                      </>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 bg-mt-50/75 p-1 xl:hidden" role="tablist" aria-label="Policy pack sections">
                {([
                  ['sources', 'Sources', FileCheck2],
                  ['blueprint', 'Blueprint', Layers],
                  ['controls', 'Controls', ShieldCheck],
                ] as const).map(([id, label, Icon]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={activeSection === id}
                    onClick={() => selectSection(id)}
                    className={cn('flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors sm:text-sm', activeSection === id ? 'bg-white text-mt-accent shadow-sm' : 'text-mt-ink-muted')}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-6 p-4 sm:p-5">
              {editable && unapprovedControls.length > 0 && (
                <div className="flex items-start gap-2 border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{unapprovedControls.length} control{unapprovedControls.length === 1 ? '' : 's'} still require approval or retirement before publication.</span>
                </div>
              )}
              {editable && invalidApprovedControls.length > 0 && (
                <div className="flex items-start gap-2 border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{invalidApprovedControls.length} approved control{invalidApprovedControls.length === 1 ? '' : 's'} need target decisions, an accountable owner and source provenance.</span>
                </div>
              )}

              <section className={cn(activeSection !== 'sources' && 'hidden xl:block')} aria-labelledby="governed-sources-title">
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h3 id="governed-sources-title" className="text-xs font-semibold uppercase tracking-wide text-mt-accent">Governed sources</h3>
                    <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Legislation, guidance, local policy and procedures that establish the service context.</p>
                  </div>
                  {editable && <Button className="min-h-11 w-full sm:w-auto" size="sm" variant="outline" onClick={() => setAddingDocument(true)} disabled={availableSources.length === 0}><Plus className="mr-1.5 h-4 w-4" /> Add source</Button>}
                </div>

                {packDocs.length === 0 ? (
                  <p className="border border-dashed border-mt-border p-4 text-sm text-mt-ink-muted">No governed sources in this pack.</p>
                ) : (
                  <ul className="divide-y divide-mt-border/60 border border-mt-border/70 bg-white">
                    {packDocs.map((document) => {
                      const purpose = PURPOSE_META[document.purpose];
                      return (
                        <li key={document.binding_id} className="group flex min-h-[72px] items-center gap-3 p-3 sm:px-4">
                          <button type="button" onClick={() => setViewingDocument(document)} className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mt-50 text-mt-accent"><FileCheck2 className="h-[18px] w-[18px]" /></span>
                            <span className="min-w-0 flex-1">
                              <span className="block line-clamp-2 text-sm font-medium leading-5 text-mt-ink">{document.title}</span>
                              <span className="mt-1 block text-[11px] text-mt-ink-muted">{document.document_type.replace(/_/g, ' ')} · authority {document.authority_level} · {document.binding_status}</span>
                            </span>
                          </button>
                          <StatusLabel className={purpose.className}>{purpose.label}</StatusLabel>
                          {editable ? (
                            <button
                              type="button"
                              onClick={async () => {
                                try { await removeDoc.mutateAsync(document.document_id); }
                                catch (error: any) { toast.error(error?.message ?? 'Remove failed'); }
                              }}
                              title="Remove from pack"
                              aria-label={`Remove ${document.title} from pack`}
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-mt-ink-muted transition-colors hover:bg-red-50 hover:text-mt-critical focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent xl:opacity-0 xl:group-hover:opacity-100 xl:focus:opacity-100"
                            ><X className="h-4 w-4" /></button>
                          ) : <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <div className={cn(activeSection !== 'blueprint' && 'hidden xl:block')}>
                <ResponsivePolicyAnalysisPanel packId={selectedPack.id} editable={Boolean(editable)} sourceCount={packDocs.length} />
              </div>

              <section className={cn(activeSection !== 'controls' && 'hidden xl:block')} aria-labelledby="approved-controls-title">
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h3 id="approved-controls-title" className="text-xs font-semibold uppercase tracking-wide text-mt-accent">Approved policy controls</h3>
                    <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Accountable rules compiled into the live service. AI proposals appear here only after a person accepts them.</p>
                  </div>
                  {editable && <Button className="min-h-11 w-full sm:w-auto" size="sm" variant="outline" onClick={() => setEditingControl('new')}><Plus className="mr-1.5 h-4 w-4" /> Add manually</Button>}
                </div>

                {controls.length === 0 ? (
                  <p className="border border-dashed border-mt-border p-4 text-sm text-mt-ink-muted">No controls have been accepted yet. Analyse the governed sources, or add a local governance control manually.</p>
                ) : (
                  <ul className="space-y-3">
                    {controls.map((control) => (
                      <li key={control.id} className="border border-mt-border/70 bg-white p-4 shadow-sm">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusLabel className={CONTROL_STYLE[control.statement_type]}>{CONTROL_LABEL[control.statement_type]}</StatusLabel>
                              <StatusLabel className={control.status === 'approved' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600'}>{control.status.replace(/_/g, ' ')}</StatusLabel>
                            </div>
                            <p className="mt-3 text-sm font-semibold leading-6 text-mt-ink">{control.statement}</p>
                            <div className="mt-3 grid gap-1.5 text-xs text-mt-ink-muted sm:grid-cols-2">
                              <p>Severity: {control.severity} · {control.on_violation.replace(/_/g, ' ')}</p>
                              <p>Owner: {control.owner_role || 'Not assigned'}</p>
                              {control.target_decisions.length > 0 && <p className="sm:col-span-2">Decisions: {control.target_decisions.join(', ')}</p>}
                              {control.origin === 'ai_proposed' && <p className="font-medium text-mt-accent sm:col-span-2">AI proposed · human approved</p>}
                            </div>
                          </div>
                          {editable && (
                            <div className="grid grid-cols-2 gap-2 sm:flex">
                              <Button className="min-h-11" size="sm" variant="outline" onClick={() => setEditingControl(control)}><Pencil className="mr-1.5 h-4 w-4" /> Edit</Button>
                              <Button className="min-h-11 text-mt-critical hover:text-mt-critical" size="sm" variant="outline" onClick={async () => {
                                try { await deleteControl.mutateAsync(control.id); }
                                catch (error: any) { toast.error(error?.message ?? 'Delete failed'); }
                              }}><Trash2 className="mr-1.5 h-4 w-4" /> Delete</Button>
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {selectedPack.is_active && activeDocs.length > 0 && (
                <p className="flex items-start gap-1.5 border-t border-mt-border/60 pt-4 text-xs leading-5 text-mt-ink-muted">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mt-accent" />
                  New Policy Gate nodes resolve target decisions from this pack's published executable model.
                </p>
              )}
            </div>
          </Card>
        ) : !loadingPacks && (
          <Card className="border-dashed border-mt-border bg-white/70 p-10 text-center">
            <Layers className="mx-auto h-7 w-7 text-mt-ink-subtle" />
            <p className="mt-2 text-sm font-semibold text-mt-ink">Select or create a policy pack</p>
          </Card>
        )}
      </div>

      {selectedPack && editable && (
        <div className="fixed inset-x-0 bottom-[calc(4.55rem+env(safe-area-inset-bottom))] z-30 border-t border-mt-border bg-white/95 p-3 backdrop-blur-xl md:bottom-5 md:left-auto md:right-6 md:w-auto md:border md:shadow-lg xl:hidden">
          <Button className="min-h-11 w-full md:w-auto" disabled={publish.isPending} onClick={() => void publishSelected()}>
            {publish.isPending ? 'Publishing…' : `Publish ${selectedPack.name}`}
          </Button>
        </div>
      )}

      <Sheet open={packDrawerOpen} onOpenChange={setPackDrawerOpen}>
        <SheetContent side="left" className="w-[min(90vw,380px)] overflow-y-auto p-0 sm:max-w-[380px]">
          <SheetHeader className="border-b border-mt-border px-5 py-5 text-left"><SheetTitle>Policy packs</SheetTitle></SheetHeader>
          <div className="p-4"><PackList packs={packs} selectedPackId={selectedPackId} onSelect={selectPack} /></div>
          <div className="sticky bottom-0 border-t border-mt-border bg-white p-4"><Button className="min-h-11 w-full" onClick={() => { setPackDrawerOpen(false); setCreating(true); }}><Plus className="mr-1.5 h-4 w-4" /> New pack</Button></div>
        </SheetContent>
      </Sheet>

      <CreatePackSheet open={creating} onClose={() => setCreating(false)} onCreate={async (input) => {
        try {
          const id = await createPack.mutateAsync(input);
          setSelectedPackId(id);
          setCreating(false);
          toast.success('Draft pack created');
        } catch (error: any) { toast.error(error?.message ?? 'Create failed'); }
      }} />

      <AddDocumentSheet open={addingDocument} onClose={() => setAddingDocument(false)} sources={availableSources} onAdd={async (documentId, purpose, precedence) => {
        try { await addDoc.mutateAsync({ documentId, purpose, precedence }); setAddingDocument(false); }
        catch (error: any) { toast.error(error?.message ?? 'Add failed'); }
      }} />

      <SourceDetailSheet document={viewingDocument} editable={Boolean(editable)} onClose={() => setViewingDocument(null)} onRemove={async (documentId) => {
        try { await removeDoc.mutateAsync(documentId); setViewingDocument(null); toast.success('Source removed from pack'); }
        catch (error: any) { toast.error(error?.message ?? 'Remove failed'); }
      }} />

      <PolicyControlSheet open={editingControl !== null} control={editingControl === 'new' ? null : editingControl} onClose={() => setEditingControl(null)} onSave={async (draft) => {
        try {
          await saveControl.mutateAsync(draft);
          setEditingControl(null);
          toast.success(draft.status === 'approved' ? 'Policy control approved' : 'Policy control saved');
        } catch (error: any) { toast.error(error?.message ?? 'Control save failed'); }
      }} />
    </div>
  );
}

function CreatePackSheet({ open, onClose, onCreate }: {
  open: boolean;
  onClose: () => void;
  onCreate: (input: { name: string; description?: string }) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  useEffect(() => { if (open) { setName(''); setDescription(''); } }, [open]);
  return (
    <Sheet open={open} onOpenChange={(value) => !value && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="text-left"><SheetTitle>New policy pack</SheetTitle></SheetHeader>
        <div className="mt-6 space-y-4">
          <div><Label htmlFor="pack-name">Name</Label><Input className="min-h-11" id="pack-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Housing damp & mould policy" /></div>
          <div><Label htmlFor="pack-desc">Description (optional)</Label><Textarea id="pack-desc" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What this pack governs and who owns it" rows={4} /></div>
          <p className="text-xs leading-5 text-mt-ink-muted">Created as a draft. Add governed sources, analyse them, review the proposed controls and publish.</p>
        </div>
        <SheetFooter className="mt-6 gap-2"><Button className="min-h-11" variant="outline" onClick={onClose}>Cancel</Button><Button className="min-h-11" disabled={!name.trim()} onClick={() => onCreate({ name: name.trim(), description: description.trim() || undefined })}>Create draft</Button></SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function AddDocumentSheet({ open, onClose, sources, onAdd }: {
  open: boolean;
  onClose: () => void;
  sources: KnowledgeSourceRow[];
  onAdd: (documentId: string, purpose: PolicyPackDocPurpose, precedence: number) => Promise<void>;
}) {
  const [documentId, setDocumentId] = useState('');
  const [purpose, setPurpose] = useState<PolicyPackDocPurpose>('authority');
  const [precedence, setPrecedence] = useState(100);
  useEffect(() => { if (open) { setDocumentId(''); setPurpose('authority'); setPrecedence(100); } }, [open]);
  return (
    <Sheet open={open} onOpenChange={(value) => !value && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="text-left"><SheetTitle>Add governed source</SheetTitle></SheetHeader>
        <div className="mt-6 space-y-4">
          <div>
            <Label>Knowledge source</Label>
            <Select value={documentId} onValueChange={setDocumentId}><SelectTrigger className="min-h-11"><SelectValue placeholder="Select an indexed source" /></SelectTrigger><SelectContent>{sources.map((source) => <SelectItem key={source.id} value={source.id}>{source.title}</SelectItem>)}</SelectContent></Select>
            {sources.length === 0 && <p className="mt-1 text-xs text-mt-ink-muted">No indexed sources are available. Add them in Train → Sources first.</p>}
          </div>
          <div><Label>Purpose</Label><Select value={purpose} onValueChange={(value) => setPurpose(value as PolicyPackDocPurpose)}><SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(PURPOSE_META) as PolicyPackDocPurpose[]).map((value) => <SelectItem key={value} value={value}>{PURPOSE_META[value].label}</SelectItem>)}</SelectContent></Select></div>
          <div><Label htmlFor="precedence">Precedence (lower = higher priority)</Label><Input className="min-h-11" id="precedence" type="number" value={precedence} onChange={(event) => setPrecedence(Number(event.target.value) || 100)} /></div>
        </div>
        <SheetFooter className="mt-6 gap-2"><Button className="min-h-11" variant="outline" onClick={onClose}>Cancel</Button><Button className="min-h-11" disabled={!documentId} onClick={() => onAdd(documentId, purpose, precedence)}>Add to pack</Button></SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function SourceDetailSheet({ document, editable, onClose, onRemove }: {
  document: PolicyPackDocumentRow | null;
  editable: boolean;
  onClose: () => void;
  onRemove: (documentId: string) => Promise<void>;
}) {
  return (
    <Sheet open={Boolean(document)} onOpenChange={(value) => !value && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        {document && <>
          <SheetHeader className="pr-8 text-left"><SheetTitle>{document.title}</SheetTitle></SheetHeader>
          <div className="mt-6 space-y-5">
            <div className="grid gap-3 border border-mt-border/70 bg-mt-50/40 p-4 text-sm sm:grid-cols-2">
              <div><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-subtle">Document type</p><p className="mt-1 text-mt-ink">{document.document_type.replace(/_/g, ' ')}</p></div>
              <div><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-subtle">Purpose</p><p className="mt-1 text-mt-ink">{PURPOSE_META[document.purpose].label}</p></div>
              <div><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-subtle">Authority</p><p className="mt-1 text-mt-ink">{document.authority_level}</p></div>
              <div><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-subtle">Binding</p><p className="mt-1 text-mt-ink">{document.binding_status}</p></div>
              <div><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-subtle">Indexing</p><p className="mt-1 text-mt-ink">{document.indexing_status}</p></div>
              <div><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-subtle">Passages</p><p className="mt-1 text-mt-ink">{document.chunk_count}</p></div>
            </div>
            {document.source_url && <a href={document.source_url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-mt-accent hover:underline">Open original source</a>}
            <p className="text-xs leading-5 text-mt-ink-muted">Supporting passages used by accepted controls are shown within each control's provenance and AI reasoning.</p>
          </div>
          {editable && <SheetFooter className="mt-8"><Button className="min-h-11 text-mt-critical hover:text-mt-critical" variant="outline" onClick={() => onRemove(document.document_id)}><Trash2 className="mr-1.5 h-4 w-4" /> Remove from pack</Button></SheetFooter>}
        </>}
      </SheetContent>
    </Sheet>
  );
}

const CONTROL_STEPS = ['Rule', 'Applies when', 'Decision', 'Governance', 'Sources'] as const;

function PolicyControlSheet({ open, control, onClose, onSave }: {
  open: boolean;
  control: PolicyPackControlRow | null;
  onClose: () => void;
  onSave: (draft: PolicyPackControlDraft) => Promise<void>;
}) {
  const [step, setStep] = useState(0);
  const [statementType, setStatementType] = useState<PolicyControlStatementType>('must');
  const [statement, setStatement] = useState('');
  const [targetDecisions, setTargetDecisions] = useState('');
  const [severity, setSeverity] = useState<PolicyControlSeverity>('blocking');
  const [onViolation, setOnViolation] = useState<PolicyControlViolation>('human_review');
  const [sourceCitation, setSourceCitation] = useState('');
  const [sourceRefs, setSourceRefs] = useState<Array<Record<string, unknown>>>([]);
  const [rationale, setRationale] = useState('');
  const [ownerRole, setOwnerRole] = useState('');
  const [status, setStatus] = useState<PolicyControlStatus>('draft');

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setStatementType(control?.statement_type ?? 'must');
    setStatement(control?.statement ?? '');
    setTargetDecisions(control?.target_decisions.join(', ') ?? '');
    setSeverity(control?.severity ?? 'blocking');
    setOnViolation(control?.on_violation ?? 'human_review');
    const refs = control?.source_refs ?? [];
    const firstRef = refs[0] as Record<string, unknown> | undefined;
    const generatedCitation = [firstRef?.documentTitle, firstRef?.section].filter(Boolean).join(' · ');
    setSourceRefs(refs);
    setSourceCitation(String(firstRef?.sourceCitation ?? generatedCitation ?? ''));
    setRationale(control?.rationale ?? '');
    setOwnerRole(control?.owner_role ?? '');
    setStatus(control?.status ?? 'draft');
  }, [open, control]);

  const hasTarget = targetDecisions.split(',').some((value) => value.trim().length > 0);
  const canSave = statement.trim().length > 0 && (status !== 'approved' || (hasTarget && ownerRole.trim().length > 0 && (sourceRefs.length > 0 || sourceCitation.trim().length > 0 || rationale.trim().length > 0)));
  const draft = (): PolicyPackControlDraft => ({
    id: control?.id,
    controlKey: control?.control_key,
    statementType,
    statement: statement.trim(),
    targetDecisions: targetDecisions.split(',').map((value) => value.trim()).filter(Boolean),
    conditions: control?.conditions ?? [],
    requiredFacts: control?.required_facts ?? [],
    result: control?.result ?? {},
    severity,
    onViolation,
    sourceRefs: sourceRefs.length > 0 ? sourceRefs : (sourceCitation.trim() ? [{ sourceCitation: sourceCitation.trim() }] : []),
    rationale: rationale.trim() || undefined,
    ownerRole: ownerRole.trim() || undefined,
    effectiveFrom: control?.effective_from ?? undefined,
    effectiveTo: control?.effective_to ?? undefined,
    status,
  });

  const ruleFields = <div className="space-y-4"><div><Label>Control type</Label><Select value={statementType} onValueChange={(value) => setStatementType(value as PolicyControlStatementType)}><SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="must">Must</SelectItem><SelectItem value="must_not">Must not</SelectItem><SelectItem value="requires_review">Requires review</SelectItem></SelectContent></Select></div><div><Label htmlFor="control-statement">Plain-English control</Label><Textarea id="control-statement" rows={5} value={statement} onChange={(event) => setStatement(event.target.value)} placeholder="A report involving water near electrics must not follow the routine route." /></div><div><Label>Severity</Label><Select value={severity} onValueChange={(value) => setSeverity(value as PolicyControlSeverity)}><SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="advisory">Advisory</SelectItem><SelectItem value="blocking">Blocking</SelectItem><SelectItem value="critical">Critical</SelectItem></SelectContent></Select></div></div>;
  const appliesFields = <div className="space-y-4"><div><Label htmlFor="target-decisions">Target decisions</Label><Input className="min-h-11" id="target-decisions" value={targetDecisions} onChange={(event) => setTargetDecisions(event.target.value)} placeholder="hazard.urgency, hazard.route" /><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Semantic decisions exposed to Policy Gate nodes.</p></div>{control?.required_facts?.length ? <div className="border border-mt-border/70 bg-mt-50/50 p-3"><p className="text-xs font-semibold text-mt-ink">Information needed</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{control.required_facts.join(', ')}</p></div> : null}{control?.conditions?.length ? <div className="border border-mt-border/70 bg-mt-50/50 p-3"><p className="text-xs font-semibold text-mt-ink">Structured conditions</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Generated conditions are preserved when this control is saved.</p></div> : null}</div>;
  const decisionFields = <div className="space-y-4"><div><Label>On violation</Label><Select value={onViolation} onValueChange={(value) => setOnViolation(value as PolicyControlViolation)}><SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="halt">Halt</SelectItem><SelectItem value="human_review">Human review</SelectItem><SelectItem value="redact_and_continue">Redact and continue</SelectItem></SelectContent></Select></div>{control && Object.keys(control.result ?? {}).length > 0 && <div className="border border-mt-border/70 bg-mt-50/50 p-3"><p className="text-xs font-semibold text-mt-ink">Decision outputs</p><pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs text-mt-ink-muted">{JSON.stringify(control.result, null, 2)}</pre></div>}</div>;
  const governanceFields = <div className="space-y-4"><div><Label htmlFor="owner-role">Accountable owner</Label><Input className="min-h-11" id="owner-role" value={ownerRole} onChange={(event) => setOwnerRole(event.target.value)} placeholder="Head of Housing Repairs" /></div><div><Label htmlFor="control-rationale">Interpretation rationale</Label><Textarea id="control-rationale" rows={4} value={rationale} onChange={(event) => setRationale(event.target.value)} placeholder="Explain why this source requires this operational control and how conflicts were resolved." /></div><div><Label>Status</Label><Select value={status} onValueChange={(value) => setStatus(value as PolicyControlStatus)}><SelectTrigger className="min-h-11"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="review">In review</SelectItem><SelectItem value="approved">Approved</SelectItem><SelectItem value="retired">Retired</SelectItem></SelectContent></Select>{status === 'approved' && (!hasTarget || !ownerRole.trim() || (sourceRefs.length === 0 && !sourceCitation.trim() && !rationale.trim())) && <p className="mt-1 text-xs leading-5 text-amber-700">Approval requires a target decision, accountable owner and either source provenance or a governance rationale.</p>}</div></div>;
  const sourceFields = <div className="space-y-4"><div><Label htmlFor="source-citation">Source or governance citation</Label><Input className="min-h-11" id="source-citation" value={sourceCitation} onChange={(event) => { setSourceCitation(event.target.value); setSourceRefs([]); }} placeholder="Camden Damp and Mould Policy §4.2" />{sourceRefs.length > 0 && <p className="mt-1 text-xs leading-5 text-mt-accent">Structured passage-level provenance is attached. Editing this field replaces it with a manual citation.</p>}</div>{sourceRefs.length > 0 && <div className="space-y-2">{sourceRefs.map((reference, index) => <div key={index} className="border border-mt-border/70 bg-mt-50/50 p-3 text-xs leading-5 text-mt-ink-muted"><p className="font-semibold text-mt-ink">{String(reference.documentTitle ?? reference.sourceCitation ?? `Source ${index + 1}`)}</p>{reference.section && <p>{String(reference.section)}</p>}{reference.supportingText && <blockquote className="mt-2 border-l-2 border-mt-accent/40 pl-3">“{String(reference.supportingText)}”</blockquote>}</div>)}</div>}</div>;

  return (
    <Sheet open={open} onOpenChange={(value) => !value && onClose()}>
      <SheetContent className="flex h-full w-full max-w-none flex-col overflow-hidden p-0 sm:max-w-xl">
        <SheetHeader className="border-b border-mt-border px-5 py-5 pr-12 text-left"><SheetTitle>{control ? 'Edit policy control' : 'Add policy control'}</SheetTitle></SheetHeader>
        <div className="border-b border-mt-border bg-mt-50/60 px-4 py-3 md:hidden">
          <div className="grid grid-cols-5 gap-1">{CONTROL_STEPS.map((label, index) => <button key={label} type="button" onClick={() => setStep(index)} className={cn('min-h-10 rounded-lg px-1 text-[10px] font-semibold', step === index ? 'bg-white text-mt-accent shadow-sm' : 'text-mt-ink-muted')}><span className="block">{index + 1}</span><span className="sr-only sm:not-sr-only">{label}</span></button>)}</div>
          <p className="mt-2 text-sm font-semibold text-mt-ink">{CONTROL_STEPS[step]}</p>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <div className="md:hidden">{step === 0 && ruleFields}{step === 1 && appliesFields}{step === 2 && decisionFields}{step === 3 && governanceFields}{step === 4 && sourceFields}</div>
          <div className="hidden space-y-7 md:block"><section><h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-mt-accent">Rule</h3>{ruleFields}</section><section><h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-mt-accent">Applies when</h3>{appliesFields}</section><section><h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-mt-accent">Decision</h3>{decisionFields}</section><section><h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-mt-accent">Governance</h3>{governanceFields}</section><section><h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-mt-accent">Sources</h3>{sourceFields}</section></div>
        </div>
        <div className="border-t border-mt-border bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-2 md:flex md:justify-end">
            <Button className="min-h-11 md:hidden" variant="outline" disabled={step === 0} onClick={() => setStep((value) => Math.max(0, value - 1))}>Back</Button>
            {step < CONTROL_STEPS.length - 1 ? <Button className="min-h-11 md:hidden" onClick={() => setStep((value) => Math.min(CONTROL_STEPS.length - 1, value + 1))}>Next</Button> : <Button className="min-h-11 md:hidden" disabled={!canSave} onClick={() => onSave(draft())}>Save control</Button>}
            <Button className="hidden min-h-11 md:inline-flex" variant="outline" onClick={onClose}>Cancel</Button>
            <Button className="hidden min-h-11 md:inline-flex" disabled={!canSave} onClick={() => onSave(draft())}>Save control</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
