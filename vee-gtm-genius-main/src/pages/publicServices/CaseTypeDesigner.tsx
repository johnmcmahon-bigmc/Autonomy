import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ChevronRight, Loader2, Plus, Copy, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { useToast } from '@/hooks/use-toast';
import { useAutoSeedServiceAreas } from '@/hooks/useServiceAreas';
import { validationMessageForProperty } from '@/lib/caseTypeFormFields';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  type CasePropertyType,
  type CaseTypeProperty,
  type CaseTypeRow,
  type CaseTypeVersionRow,
  useArchiveCaseType,
  useCaseTypes,
  useCaseTypeImpact,
  useCloneCaseTypeDraft,
  useCreateCaseType,
  useDeleteCaseType,
  usePublishCaseType,
  useSaveCaseTypeDraft,
} from '@/hooks/useCaseTypes';

const PROPERTY_TYPES: Array<{ value: CasePropertyType; label: string }> = [
  { value: 'short_text', label: 'Short text' },
  { value: 'long_text', label: 'Long text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'integer', label: 'Integer' },
  { value: 'decimal', label: 'Decimal' },
  { value: 'currency', label: 'Currency' },
  { value: 'boolean', label: 'Yes / No' },
  { value: 'date', label: 'Date' },
  { value: 'datetime', label: 'Date and time' },
  { value: 'duration', label: 'Duration' },
  { value: 'single_select', label: 'Single select' },
  { value: 'multi_select', label: 'Multi-select' },
  { value: 'party_reference', label: 'Person or party' },
  { value: 'organisation_reference', label: 'Organisation' },
  { value: 'location', label: 'Address or location' },
  { value: 'case_reference', label: 'Related case' },
  { value: 'external_reference', label: 'External record' },
  { value: 'evidence_reference', label: 'Evidence' },
  { value: 'user', label: 'User' },
  { value: 'team', label: 'Team' },
  { value: 'computed', label: 'Computed value' },
];

const STATUS_CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'waiting', label: 'Waiting on someone' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function statusLabel(statuses: Array<{ key: string; label: string }>, key: string): string {
  return statuses.find((status) => status.key === key)?.label ?? key;
}

type EditorSection = 'properties' | 'workflow';

const emptyProperty = (): CaseTypeProperty => ({
  key: '',
  label: '',
  dataType: 'short_text',
  required: false,
  searchable: false,
  filterable: false,
  sensitive: false,
  classification: 'operational',
  aiUseAllowed: false,
  pattern: '',
  validationMessage: '',
  defaultRegion: '',
});

function normaliseKey(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export default function CaseTypeDesigner() {
  const { areaId } = useParams<{ areaId: string }>();
  const { data: areas } = useAutoSeedServiceAreas();
  const area = areas?.find((candidate) => candidate.slug === areaId);
  const { data: caseTypes = [], isLoading } = useCaseTypes(area?.id);
  const createType = useCreateCaseType();
  const cloneDraft = useCloneCaseTypeDraft(area?.id);
  const saveDraft = useSaveCaseTypeDraft(area?.id);
  const publish = usePublishCaseType(area?.id);
  const archiveType = useArchiveCaseType(area?.id);
  const deleteType = useDeleteCaseType(area?.id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { toast } = useToast();

  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [typeListOpen, setTypeListOpen] = useState(false);
  const [editorSection, setEditorSection] = useState<EditorSection>('properties');
  const selectedType = useMemo(
    () => caseTypes.find((item) => item.id === selectedTypeId) ?? caseTypes[0] ?? null,
    [caseTypes, selectedTypeId],
  );
  const editableVersion = useMemo(
    () => selectedType?.versions.find((version) => version.status === 'draft' || version.status === 'review') ?? null,
    [selectedType],
  );
  const publishedVersion = useMemo(
    () => selectedType?.versions.find((version) => version.status === 'published') ?? null,
    [selectedType],
  );

  const [draft, setDraft] = useState<CaseTypeVersionRow | null>(null);
  const [newType, setNewType] = useState({ name: '', description: '' });
  const [showNewType, setShowNewType] = useState(false);
  const [newProperty, setNewProperty] = useState<CaseTypeProperty>(emptyProperty());
  const [newStatus, setNewStatus] = useState<{ key: string; label: string; category: string }>({ key: '', label: '', category: 'open' });
  const [newTransition, setNewTransition] = useState({ label: '', from: '', to: '' });
  const { data: impact } = useCaseTypeImpact(draft?.id);

  useEffect(() => {
    if (!selectedTypeId && caseTypes[0]) setSelectedTypeId(caseTypes[0].id);
    if (selectedTypeId && caseTypes.length > 0 && !caseTypes.some((item) => item.id === selectedTypeId)) setSelectedTypeId(caseTypes[0].id);
  }, [caseTypes, selectedTypeId]);

  useEffect(() => {
    setDraft(editableVersion ? structuredClone(editableVersion) : null);
    setEditorSection('properties');
  }, [editableVersion?.id]);

  if (!area) return null;

  async function handleCreateType() {
    if (!newType.name.trim()) return;
    try {
      const created = await createType.mutateAsync({
        organizationId: area.organization_id,
        serviceAreaId: area.id,
        key: normaliseKey(newType.name),
        name: newType.name,
        description: newType.description,
      });
      toast({ title: 'Case type created', description: 'A draft schema is ready to configure.' });
      setNewType({ name: '', description: '' });
      setShowNewType(false);
      if (created.case_type_id) setSelectedTypeId(created.case_type_id);
    } catch (error) {
      toast({ title: 'Could not create case type', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    }
  }

  function addProperty() {
    if (!draft || !newProperty.label.trim()) return;
    const key = normaliseKey(newProperty.key || newProperty.label);
    if (draft.schema.properties.some((property) => property.key === key)) {
      toast({ title: 'Property key already exists', description: key, variant: 'destructive' });
      return;
    }
    if (newProperty.pattern?.trim()) {
      try {
        new RegExp(newProperty.pattern);
      } catch {
        toast({ title: 'Validation pattern is invalid', description: 'Enter a valid regular expression before adding this property.', variant: 'destructive' });
        return;
      }
    }
    setDraft({
      ...draft,
      schema: {
        properties: [
          ...draft.schema.properties,
          {
            ...newProperty,
            key,
            label: newProperty.label.trim(),
            pattern: newProperty.pattern?.trim() || undefined,
            validationMessage: newProperty.validationMessage?.trim() || undefined,
            defaultRegion: newProperty.defaultRegion?.trim() || undefined,
            displayOrder: draft.schema.properties.length,
          },
        ],
      },
    });
    setNewProperty(emptyProperty());
  }

  function removeProperty(key: string) {
    if (!draft) return;
    setDraft({ ...draft, schema: { properties: draft.schema.properties.filter((property) => property.key !== key) } });
  }

  function updateStatusModel(next: Partial<CaseTypeVersionRow['status_model']>) {
    if (!draft) return;
    setDraft({ ...draft, status_model: { ...draft.status_model, ...next } });
  }

  function addStatus() {
    if (!draft || !newStatus.label.trim()) return;
    const key = normaliseKey(newStatus.key || newStatus.label);
    if (draft.status_model.statuses.some((status) => status.key === key)) {
      toast({ title: 'Status already exists', description: newStatus.label, variant: 'destructive' });
      return;
    }
    const statuses = [...draft.status_model.statuses, { ...newStatus, category: newStatus.category as (typeof draft.status_model.statuses)[number]['category'], key, label: newStatus.label.trim(), closed: newStatus.category === 'closed' || newStatus.category === 'cancelled' }];
    updateStatusModel({ statuses, initialStatus: draft.status_model.initialStatus || key });
    setNewStatus({ key: '', label: '', category: 'open' });
  }

  function removeStatus(key: string) {
    if (!draft) return;
    updateStatusModel({
      statuses: draft.status_model.statuses.filter((status) => status.key !== key),
      transitions: draft.status_model.transitions.filter((transition) => transition.from !== key && transition.to !== key),
      initialStatus: draft.status_model.initialStatus === key
        ? draft.status_model.statuses.find((status) => status.key !== key)?.key ?? ''
        : draft.status_model.initialStatus,
    });
  }

  function addTransition() {
    if (!draft || !newTransition.from || !newTransition.to || newTransition.from === newTransition.to) return;
    const label = newTransition.label.trim() || `${newTransition.from} to ${newTransition.to}`;
    const key = normaliseKey(`${newTransition.from}_to_${newTransition.to}`);
    if (draft.status_model.transitions.some((transition) => transition.key === key)) {
      toast({ title: 'That transition already exists', variant: 'destructive' });
      return;
    }
    updateStatusModel({ transitions: [...draft.status_model.transitions, { key, label, from: newTransition.from, to: newTransition.to }] });
    setNewTransition({ label: '', from: '', to: '' });
  }

  function removeTransition(key: string) {
    if (!draft) return;
    updateStatusModel({ transitions: draft.status_model.transitions.filter((transition) => transition.key !== key) });
  }

  async function handlePublish() {
    if (!draft) return;
    try {
      const saved = await saveDraft.mutateAsync({
        versionId: draft.id,
        schema: draft.schema,
        layout: draft.layout,
        statusModel: draft.status_model,
        slaModel: draft.sla_model,
        permissions: draft.permissions,
        markForReview: false,
      });
      setDraft(saved);
      await publish.mutateAsync(saved.id);
      toast({ title: 'Case type published', description: `${selectedType?.name ?? 'Case type'} v${saved.version} is now live.` });
    } catch (error) {
      toast({ title: 'Could not publish case type', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    }
  }

  async function handleCreateNewVersion() {
    if (!selectedType) return;
    try {
      await cloneDraft.mutateAsync(selectedType.id);
      toast({ title: 'Draft version created', description: 'The published schema has been copied.' });
    } catch (error) {
      toast({ title: 'Could not create draft', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    }
  }

  function chooseType(id: string) {
    setSelectedTypeId(id);
    setTypeListOpen(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${area.name} · Case configuration`}
        description="Configure typed properties, statuses, transitions and deadlines for each service-specific case type."
        actions={<Button size="sm" onClick={() => setShowNewType((current) => !current)}><Plus className="mr-1.5 h-4 w-4" /> Add case type</Button>}
      />

      {showNewType && (
        <Card className="space-y-4 p-4 sm:p-5">
          <Field label="Name"><Input value={newType.name} onChange={(event) => setNewType((current) => ({ ...current, name: event.target.value }))} placeholder="Missed collection" /></Field>
          <Field label="Description"><Textarea value={newType.description} onChange={(event) => setNewType((current) => ({ ...current, description: event.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end"><Button variant="outline" onClick={() => setShowNewType(false)}>Cancel</Button><Button onClick={handleCreateType} disabled={!newType.name.trim() || createType.isPending}>{createType.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Create draft</Button></div>
        </Card>
      )}

      {selectedType && (
        <button type="button" onClick={() => setTypeListOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-ds-12 border border-mt-border bg-white px-4 py-3 text-left shadow-sm lg:hidden">
          <span className="min-w-0 flex-1"><span className="block text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Selected case type</span><span className="mt-0.5 block truncate text-sm font-semibold text-mt-ink">{selectedType.name}</span></span>
          <span className="text-xs text-mt-ink-muted">{selectedType.versions.length} versions</span><ChevronRight className="h-4 w-4 text-mt-ink-subtle" />
        </button>
      )}

      {selectedType && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="text-sm text-muted-foreground">
            {selectedType.case_count > 0
              ? <>Used by <strong className="text-foreground">{selectedType.case_count}</strong> {selectedType.case_count === 1 ? 'case' : 'cases'}. It cannot be deleted, but it can be archived so no new cases use it.</>
              : <>Never used. This case type can be deleted permanently.</>}
            {!selectedType.is_enabled && <Badge variant="secondary" className="ml-2">Archived</Badge>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={archiveType.isPending}
              onClick={async () => {
                try {
                  await archiveType.mutateAsync({ caseTypeId: selectedType.id, archived: selectedType.is_enabled });
                  toast({ title: selectedType.is_enabled ? 'Case type archived' : 'Case type restored' });
                } catch (error) {
                  toast({ title: 'Could not update case type', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
                }
              }}
            >
              {archiveType.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {selectedType.is_enabled ? 'Archive' : 'Restore'}
            </Button>
            {selectedType.case_count === 0 && (
              <Button variant="outline" size="sm" className="text-destructive" onClick={() => setConfirmDelete(true)} disabled={deleteType.isPending}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Card>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this case type?</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedType?.name} and all of its draft versions will be permanently removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!selectedType) return;
                try {
                  await deleteType.mutateAsync(selectedType.id);
                  setSelectedTypeId(null);
                  setConfirmDelete(false);
                  toast({ title: 'Case type deleted' });
                } catch (error) {
                  toast({ title: 'Could not delete case type', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <Card className="hidden h-fit p-3 lg:block"><CaseTypeList caseTypes={caseTypes} selectedType={selectedType} isLoading={isLoading} onSelect={chooseType} /></Card>

        {!selectedType ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">Select or create a case type.</Card>
        ) : !draft ? (
          <Card className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div><h2 className="text-lg font-semibold">{selectedType.name}</h2><p className="mt-1 text-sm text-muted-foreground">{selectedType.description}</p>{publishedVersion && <Badge className="mt-3">Published v{publishedVersion.version}</Badge>}</div>
              <Button className="w-full sm:w-auto" onClick={handleCreateNewVersion} disabled={!publishedVersion || cloneDraft.isPending}><Copy className="mr-1.5 h-4 w-4" /> New draft version</Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-5 pb-24 md:pb-0">
            <Card className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{selectedType.name}</h2><Badge variant={draft.status === 'review' ? 'default' : 'secondary'}>{draft.status} v{draft.version}</Badge></div><p className="mt-1 text-sm text-muted-foreground">Property keys become immutable once this version is published.</p></div>
                <div className="hidden flex-wrap gap-2 md:flex"><Button onClick={handlePublish} disabled={saveDraft.isPending || publish.isPending}>{(saveDraft.isPending || publish.isPending) && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Publish</Button></div>
              </div>
              {impact && <div className={`mt-4 rounded-lg border p-3 text-sm ${impact.breakingReviewRequired ? 'border-amber-300 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}><strong>Change impact:</strong> {impact.openCases} open cases; {impact.casesOnOlderVersions} cases on older versions; {impact.liveProceduresReferencingProperties} live procedures reference these properties.</div>}
            </Card>

            <nav className="sticky top-16 z-20 grid grid-cols-2 gap-1 rounded-xl border border-mt-border bg-white/95 p-1 backdrop-blur-xl md:hidden" aria-label="Case type editor sections">
              <button type="button" onClick={() => setEditorSection('properties')} className={cn('min-h-11 rounded-lg text-sm font-semibold', editorSection === 'properties' ? 'bg-mt-50 text-mt-accent-strong' : 'text-mt-ink-muted')}>Properties {draft.schema.properties.length}</button>
              <button type="button" onClick={() => setEditorSection('workflow')} className={cn('min-h-11 rounded-lg text-sm font-semibold', editorSection === 'workflow' ? 'bg-mt-50 text-mt-accent-strong' : 'text-mt-ink-muted')}>Workflow</button>
            </nav>

            <Card className={cn('space-y-5 p-4 sm:p-5', editorSection !== 'properties' && 'hidden md:block')}>
              <div><h3 className="font-semibold">Properties</h3><p className="text-sm text-muted-foreground">Typed fields are shared by the staff UI, connector nodes and runtime validation.</p></div>
              <div className="space-y-2">
                {draft.schema.properties.map((property) => (
                  <div key={property.key} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[1fr_auto] md:grid-cols-[1fr_160px_auto] md:items-center">
                    <div><div className="text-sm font-medium">{property.label}</div><div className="break-all font-mono text-xs text-muted-foreground">{property.key}</div><div className="mt-1 flex flex-wrap gap-1">{property.required && <Badge variant="outline" className="text-[10px]">Required</Badge>}{property.searchable && <Badge variant="outline" className="text-[10px]">Searchable</Badge>}{property.sensitive && <Badge variant="destructive" className="text-[10px]">Sensitive</Badge>}{property.pattern && <Badge variant="outline" className="text-[10px]">Pattern</Badge>}{property.aiUseAllowed && <Badge variant="secondary" className="text-[10px]">AI permitted</Badge>}</div></div>
                    <div className="text-sm text-muted-foreground">{PROPERTY_TYPES.find((item) => item.value === property.dataType)?.label ?? property.dataType}</div>
                    <Button variant="ghost" size="icon" className="h-11 w-11" onClick={() => removeProperty(property.key)} aria-label={`Remove ${property.label}`}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>

              <div className="space-y-4 rounded-lg bg-muted/50 p-4">
                <h4 className="text-sm font-medium">Add property</h4>
                <div className="grid gap-4 md:grid-cols-3"><Field label="Label"><Input value={newProperty.label} onChange={(event) => setNewProperty((current) => ({ ...current, label: event.target.value, key: current.key || normaliseKey(event.target.value) }))} /></Field><Field label="Key"><Input value={newProperty.key} onChange={(event) => setNewProperty((current) => ({ ...current, key: normaliseKey(event.target.value) }))} /></Field><Field label="Type"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={newProperty.dataType} onChange={(event) => setNewProperty((current) => ({ ...current, dataType: event.target.value as CasePropertyType }))}>{PROPERTY_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select></Field></div>

                {['short_text', 'long_text', 'email', 'phone'].includes(newProperty.dataType) && (
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Validation pattern (optional)"><Input value={newProperty.pattern ?? ''} onChange={(event) => setNewProperty((current) => ({ ...current, pattern: event.target.value }))} placeholder="Regular expression" /></Field>
                    <Field label="Validation message (optional)"><Input value={newProperty.validationMessage ?? ''} onChange={(event) => setNewProperty((current) => ({ ...current, validationMessage: event.target.value }))} placeholder="Enter a value in the required format." /></Field>
                    {newProperty.dataType === 'phone' && <Field label="Default region hint (optional)"><Input value={newProperty.defaultRegion ?? ''} onChange={(event) => setNewProperty((current) => ({ ...current, defaultRegion: event.target.value }))} placeholder="GB" /></Field>}
                  </div>
                )}

                {(newProperty.dataType === 'email' || newProperty.dataType === 'phone' || newProperty.pattern) && <PropertyPreview property={newProperty} />}

                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2"><Checkbox label="Required" checked={Boolean(newProperty.required)} onChange={(checked) => setNewProperty((current) => ({ ...current, required: checked }))} /><Checkbox label="Searchable" checked={Boolean(newProperty.searchable)} onChange={(checked) => setNewProperty((current) => ({ ...current, searchable: checked }))} /><Checkbox label="Filterable" checked={Boolean(newProperty.filterable)} onChange={(checked) => setNewProperty((current) => ({ ...current, filterable: checked }))} /><Checkbox label="Sensitive" checked={Boolean(newProperty.sensitive)} onChange={(checked) => setNewProperty((current) => ({ ...current, sensitive: checked }))} /><Checkbox label="Allow in AI context" checked={Boolean(newProperty.aiUseAllowed)} onChange={(checked) => setNewProperty((current) => ({ ...current, aiUseAllowed: checked }))} /></div>
                <Button variant="outline" className="w-full sm:w-auto" onClick={addProperty} disabled={!newProperty.label.trim()}><Plus className="mr-1.5 h-4 w-4" /> Add property</Button>
              </div>
            </Card>

            <Card className={cn('space-y-4 p-4 sm:p-5', editorSection !== 'workflow' && 'hidden md:block')}>
              <div><h3 className="font-semibold">Statuses and transitions</h3><p className="text-sm text-muted-foreground">The published model governs every staff and agent transition.</p></div>
              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-3">
                  <h4 className="text-sm font-medium">Statuses</h4>
                  <div className="space-y-2">
                    {draft.status_model.statuses.map((status) => (
                      <div key={status.key} className="flex items-center gap-2 rounded-lg border px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <Input
                            value={status.label}
                            onChange={(event) => updateStatusModel({
                              statuses: draft.status_model.statuses.map((item) => item.key === status.key ? { ...item, label: event.target.value } : item),
                            })}
                            className="h-9"
                          />
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <select
                              className="h-8 rounded-md border bg-background px-2 text-xs"
                              value={status.category ?? 'open'}
                              onChange={(event) => updateStatusModel({
                                statuses: draft.status_model.statuses.map((item) => item.key === status.key
                                  ? { ...item, category: event.target.value as typeof item.category, closed: event.target.value === 'closed' || event.target.value === 'cancelled' }
                                  : item),
                              })}
                            >
                              {STATUS_CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
                            </select>
                            <label className="inline-flex items-center gap-1.5">
                              <input type="radio" name="initial-status" checked={draft.status_model.initialStatus === status.key} onChange={() => updateStatusModel({ initialStatus: status.key })} />
                              Starting status
                            </label>
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => removeStatus(status.key)} aria-label={`Remove ${status.label}`}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    ))}
                    {draft.status_model.statuses.length === 0 && <p className="text-sm text-muted-foreground">No statuses yet. Add the stages a case moves through.</p>}
                  </div>
                  <div className="space-y-3 rounded-lg bg-muted/50 p-3">
                    <Field label="Status name"><Input value={newStatus.label} onChange={(event) => setNewStatus((current) => ({ ...current, label: event.target.value }))} placeholder="Awaiting inspection" /></Field>
                    <Field label="Stage"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={newStatus.category} onChange={(event) => setNewStatus((current) => ({ ...current, category: event.target.value }))}>{STATUS_CATEGORIES.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select></Field>
                    <Button variant="outline" className="w-full sm:w-auto" onClick={addStatus} disabled={!newStatus.label.trim()}><Plus className="mr-1.5 h-4 w-4" /> Add status</Button>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-medium">Transitions</h4>
                  <div className="space-y-2">
                    {draft.status_model.transitions.map((transition) => (
                      <div key={transition.key} className="flex items-center gap-2 rounded-lg border px-3 py-2">
                        <div className="min-w-0 flex-1"><div className="text-sm font-medium">{transition.label}</div><div className="text-xs text-muted-foreground">{statusLabel(draft.status_model.statuses, transition.from)} → {statusLabel(draft.status_model.statuses, transition.to)}</div></div>
                        <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => removeTransition(transition.key)} aria-label={`Remove ${transition.label}`}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    ))}
                    {draft.status_model.transitions.length === 0 && <p className="text-sm text-muted-foreground">No transitions yet. Any status change will be unrestricted.</p>}
                  </div>
                  <div className="space-y-3 rounded-lg bg-muted/50 p-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="From"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={newTransition.from} onChange={(event) => setNewTransition((current) => ({ ...current, from: event.target.value }))}><option value="">Choose status</option>{draft.status_model.statuses.map((status) => <option key={status.key} value={status.key}>{status.label}</option>)}</select></Field>
                      <Field label="To"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={newTransition.to} onChange={(event) => setNewTransition((current) => ({ ...current, to: event.target.value }))}><option value="">Choose status</option>{draft.status_model.statuses.map((status) => <option key={status.key} value={status.key}>{status.label}</option>)}</select></Field>
                    </div>
                    <Field label="Action name (optional)"><Input value={newTransition.label} onChange={(event) => setNewTransition((current) => ({ ...current, label: event.target.value }))} placeholder="Send for inspection" /></Field>
                    <Button variant="outline" className="w-full sm:w-auto" onClick={addTransition} disabled={!newTransition.from || !newTransition.to || newTransition.from === newTransition.to}><Plus className="mr-1.5 h-4 w-4" /> Add transition</Button>
                  </div>
                </div>
              </div>
            </Card>

            <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 border-t border-mt-border bg-white/95 p-3 backdrop-blur-xl md:hidden">
              <Button className="w-full" size="sm" onClick={handlePublish} disabled={saveDraft.isPending || publish.isPending}>{(saveDraft.isPending || publish.isPending) && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Publish</Button>
            </div>
          </div>
        )}
      </div>

      <Sheet open={typeListOpen} onOpenChange={setTypeListOpen}>
        <SheetContent side="bottom" className="max-h-[82vh] overflow-y-auto rounded-t-3xl p-4"><SheetHeader className="text-left"><SheetTitle>Choose a case type</SheetTitle></SheetHeader><div className="mt-4"><CaseTypeList caseTypes={caseTypes} selectedType={selectedType} isLoading={isLoading} onSelect={chooseType} /></div></SheetContent>
      </Sheet>
    </div>
  );
}

function PropertyPreview({ property }: { property: CaseTypeProperty }) {
  const [value, setValue] = useState('');
  const error = validationMessageForProperty(property, value);
  const inputType = property.dataType === 'email' ? 'email' : property.dataType === 'phone' ? 'tel' : 'text';
  return (
    <div className="rounded-lg border border-mt-border bg-white p-4">
      <div className="mb-3"><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">Input preview</p><p className="mt-1 text-xs text-mt-ink-muted">This uses the same validation rules as case creation.</p></div>
      <Label htmlFor="property-format-preview">{property.label || 'Property label'}</Label>
      <Input id="property-format-preview" type={inputType} inputMode={property.dataType === 'phone' ? 'tel' : property.dataType === 'email' ? 'email' : 'text'} value={value} onChange={(event) => setValue(event.target.value)} placeholder={property.dataType === 'email' ? 'name@example.org' : property.dataType === 'phone' ? '+44 20 7946 0958' : 'Enter a value'} className={cn('mt-2', error && 'border-destructive')} aria-invalid={Boolean(error)} />
      {property.dataType === 'phone' && property.defaultRegion && <p className="mt-1 text-xs text-mt-ink-muted">Region hint: {property.defaultRegion}. The stored value is not rewritten or given an invented country code.</p>}
      {error && <p className="mt-1 text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}

function CaseTypeList({ caseTypes, selectedType, isLoading, onSelect }: { caseTypes: CaseTypeRow[]; selectedType: CaseTypeRow | null; isLoading: boolean; onSelect: (id: string) => void }) {
  return <div><div className="px-2 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Case types</div>{isLoading ? <div className="flex items-center justify-center py-8"><Loader2 className="h-4 w-4 animate-spin" /></div> : caseTypes.length === 0 ? <p className="px-2 py-6 text-sm text-muted-foreground">No case types configured.</p> : <div className="space-y-1">{caseTypes.map((caseType) => { const active = caseType.id === selectedType?.id; const published = caseType.versions.find((version) => version.status === 'published'); const pending = caseType.versions.find((version) => version.status === 'draft' || version.status === 'review'); return <button key={caseType.id} type="button" onClick={() => onSelect(caseType.id)} className={`min-h-14 w-full rounded-lg px-3 py-2 text-left ${active ? 'bg-mt-accent/10 text-mt-accent-strong' : 'hover:bg-muted'}`}><div className="text-sm font-medium">{caseType.name}</div><div className="mt-1 flex gap-1">{published && <Badge variant="outline" className="text-[10px]">Live v{published.version}</Badge>}{pending && <Badge variant="secondary" className="text-[10px]">{pending.status} v{pending.version}</Badge>}</div></button>; })}</div>}</div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}

function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span>{label}</span></label>;
}
