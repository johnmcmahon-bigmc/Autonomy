import { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import {
  useUpdateKnowledgeSource, useDeleteKnowledgeSource,
  type KnowledgeSourceRow, type DocumentType, type BindingStatus, type CitationBehaviour,
} from '@/hooks/useKnowledgeSources';

/**
 * Governance editor for one indexed knowledge source. Uses the same right-side
 * Sheet pattern as Add Source so add and edit feel like a single flow.
 */
const DOC_TYPES: { value: DocumentType; label: string }[] = [
  { value: 'primary_legislation', label: 'Primary legislation' },
  { value: 'secondary_legislation', label: 'Secondary legislation' },
  { value: 'statutory_guidance', label: 'Statutory guidance' },
  { value: 'local_policy', label: 'Local policy' },
  { value: 'procedure', label: 'Procedure' },
  { value: 'service_standard', label: 'Service standard' },
  { value: 'operational_guidance', label: 'Operational guidance' },
  { value: 'faq', label: 'FAQ' },
  { value: 'research', label: 'Research' },
];

const BINDING: { value: BindingStatus; label: string }[] = [
  { value: 'binding', label: 'Binding' },
  { value: 'advisory', label: 'Advisory' },
  { value: 'informative', label: 'Informative' },
];

const CITATION: { value: CitationBehaviour; label: string }[] = [
  { value: 'always', label: 'Always cite' },
  { value: 'when_relevant', label: 'Cite when relevant' },
  { value: 'never', label: 'No citation' },
];

export function EditSourceSheet({
  open, onOpenChange, source,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  source: KnowledgeSourceRow | null;
}) {
  const { toast } = useToast();
  const update = useUpdateKnowledgeSource();
  const del = useDeleteKnowledgeSource();

  const [title, setTitle] = useState('');
  const [documentType, setDocumentType] = useState<DocumentType>('operational_guidance');
  const [bindingStatus, setBindingStatus] = useState<BindingStatus>('advisory');
  const [publisher, setPublisher] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [effectiveTo, setEffectiveTo] = useState('');
  const [ownerRole, setOwnerRole] = useState('');
  const [reviewCycle, setReviewCycle] = useState('');
  const [citation, setCitation] = useState<CitationBehaviour>('when_relevant');
  const [tagsText, setTagsText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!source) return;
    setTitle(source.title);
    setDocumentType(source.document_type);
    setBindingStatus(source.binding_status);
    setPublisher(source.source_publisher ?? '');
    setJurisdiction(source.jurisdiction ?? '');
    setSourceUrl(source.source_url ?? '');
    setVersionLabel(source.version_label ?? '');
    setEffectiveFrom(source.effective_from ?? '');
    setEffectiveTo(source.effective_to ?? '');
    setOwnerRole(source.owner_role ?? '');
    setReviewCycle(source.review_cycle ?? '');
    setCitation(source.citation_behaviour);
    setTagsText((source.ontology_mappings ?? []).join(', '));
    setConfirmDelete(false);
  }, [source]);

  if (!source) return null;

  async function handleSave() {
    if (!source) return;
    try {
      await update.mutateAsync({
        id: source.id,
        title: title.trim(),
        documentType,
        bindingStatus,
        sourcePublisher: publisher.trim() || null,
        jurisdiction: jurisdiction.trim() || null,
        sourceUrl: sourceUrl.trim() || null,
        versionLabel: versionLabel.trim() || null,
        effectiveFrom: effectiveFrom || null,
        effectiveTo: effectiveTo || null,
        ownerRole: ownerRole.trim() || null,
        reviewCycle: reviewCycle.trim() || null,
        citationBehaviour: citation,
        ontologyMappings: tagsText.split(',').map((t) => t.trim()).filter(Boolean),
      });
      toast({ title: 'Source updated', description: title.trim() });
      onOpenChange(false);
    } catch (err) {
      toast({
        title: 'Could not update source',
        description: err instanceof Error ? err.message : 'Something went wrong.',
        variant: 'destructive',
      });
    }
  }

  async function handleDelete() {
    if (!source) return;
    try {
      await del.mutateAsync(source.id);
      toast({ title: 'Source deleted', description: source.title });
      onOpenChange(false);
    } catch (err) {
      toast({
        title: 'Could not delete source',
        description: err instanceof Error ? err.message : 'Something went wrong.',
        variant: 'destructive',
      });
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-lg w-full overflow-y-auto flex flex-col">
        <SheetHeader>
          <SheetTitle>Edit knowledge source</SheetTitle>
          <p className="text-xs text-muted-foreground">
            Update governance metadata and tags, or remove this source.
          </p>
        </SheetHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-5 flex-1">
          <div className="md:col-span-2">
            <Label htmlFor="es-title">Title</Label>
            <Input id="es-title" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1.5" />
          </div>

          <div>
            <Label>Document type</Label>
            <Select value={documentType} onValueChange={(v) => setDocumentType(v as DocumentType)}>
              <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
              <SelectContent>{DOC_TYPES.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Binding status</Label>
            <Select value={bindingStatus} onValueChange={(v) => setBindingStatus(v as BindingStatus)}>
              <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
              <SelectContent>{BINDING.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="es-publisher">Publisher</Label>
            <Input id="es-publisher" value={publisher} onChange={(e) => setPublisher(e.target.value)} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="es-jurisdiction">Jurisdiction</Label>
            <Input id="es-jurisdiction" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} className="mt-1.5" />
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="es-url">Source URL</Label>
            <Input id="es-url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} className="mt-1.5" />
          </div>

          <div>
            <Label htmlFor="es-version">Version label</Label>
            <Input id="es-version" value={versionLabel} onChange={(e) => setVersionLabel(e.target.value)} className="mt-1.5" />
          </div>
          <div>
            <Label>Citation behaviour</Label>
            <Select value={citation} onValueChange={(v) => setCitation(v as CitationBehaviour)}>
              <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
              <SelectContent>{CITATION.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="es-from">Effective from</Label>
            <Input id="es-from" type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="es-to">Effective to</Label>
            <Input id="es-to" type="date" value={effectiveTo} onChange={(e) => setEffectiveTo(e.target.value)} className="mt-1.5" />
          </div>

          <div>
            <Label htmlFor="es-owner">Owner role</Label>
            <Input id="es-owner" value={ownerRole} onChange={(e) => setOwnerRole(e.target.value)} className="mt-1.5" />
          </div>
          <div>
            <Label htmlFor="es-review">Review cycle</Label>
            <Input id="es-review" value={reviewCycle} onChange={(e) => setReviewCycle(e.target.value)} placeholder="e.g. Annual" className="mt-1.5" />
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="es-tags">Ontology tags (comma-separated)</Label>
            <Textarea
              id="es-tags"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="mt-1.5 min-h-[64px]"
              placeholder="e.g. housing.damp, housing.repairs"
            />
          </div>

          {confirmDelete ? (
            <div className="md:col-span-2 rounded-ds-8 border border-mt-critical/30 bg-mt-critical/5 p-3">
              <p className="text-sm text-mt-critical font-medium">Delete this source?</p>
              <p className="text-xs text-mt-ink-muted mt-1">
                This removes “{source.title}” and all its indexed chunks. This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2 mt-3">
                <Button variant="outline" size="sm" onClick={() => setConfirmDelete(false)} disabled={del.isPending}>Cancel</Button>
                <Button variant="destructive" size="sm" onClick={handleDelete} disabled={del.isPending}>
                  {del.isPending && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />} Delete source
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        <SheetFooter className="mt-4 flex-row justify-between sm:justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            className="text-mt-critical hover:bg-mt-critical/10 hover:text-mt-critical"
            onClick={() => setConfirmDelete(true)}
            disabled={update.isPending || del.isPending}
          >
            <Trash2 className="h-4 w-4 mr-1.5" /> Delete
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={update.isPending}>Cancel</Button>
            <Button onClick={handleSave} disabled={!title.trim() || update.isPending}>
              {update.isPending && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />} Save changes
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
