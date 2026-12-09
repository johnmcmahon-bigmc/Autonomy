import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useToast } from '@/hooks/use-toast';
import { usePublishedServiceCaseTypes, type PublishedServiceCaseType } from '@/hooks/useServiceCaseTypes';
import { useCreateManualCase } from '@/hooks/useServiceCases';
import {
  controlForProperty,
  groupFormProperties,
  missingRequiredLabels,
  serialiseCaseProperties,
  validationErrorsForCaseProperties,
  validationMessageForProperty,
  type CaseFormProperty,
} from '@/lib/caseTypeFormFields';

const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

interface CreateCaseSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceAreaId: string;
  onCreated?: (caseId: string) => void;
}

export function CreateCaseSheet({ open, onOpenChange, serviceAreaId, onCreated }: CreateCaseSheetProps) {
  const { toast } = useToast();
  const { data: caseTypes = [], isLoading } = usePublishedServiceCaseTypes(serviceAreaId, open);
  const createCase = useCreateManualCase(serviceAreaId);

  const [caseTypeId, setCaseTypeId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [priority, setPriority] = useState('normal');
  const [values, setValues] = useState<Record<string, unknown>>({});

  const selectedType: PublishedServiceCaseType | undefined = useMemo(
    () => caseTypes.find((item) => item.case_type_id === caseTypeId),
    [caseTypes, caseTypeId],
  );

  const properties = useMemo<CaseFormProperty[]>(
    () => ((selectedType?.schema?.properties ?? []) as unknown as CaseFormProperty[]),
    [selectedType],
  );
  const groups = useMemo(() => groupFormProperties(properties), [properties]);
  const missing = useMemo(() => missingRequiredLabels(properties, values), [properties, values]);
  const validationErrors = useMemo(() => validationErrorsForCaseProperties(properties, values), [properties, values]);
  const initialStatus = selectedType?.status_model?.initialStatus
    ?? selectedType?.status_model?.statuses?.[0]?.key
    ?? null;
  const initialStatusLabel = selectedType?.status_model?.statuses?.find((status) => status.key === initialStatus)?.label
    ?? initialStatus;

  function reset() {
    setCaseTypeId('');
    setTitle('');
    setSummary('');
    setPriority('normal');
    setValues({});
  }

  function chooseCaseType(id: string) {
    setCaseTypeId(id);
    setValues({});
  }

  const canSubmit = Boolean(selectedType)
    && title.trim().length > 0
    && missing.length === 0
    && Object.keys(validationErrors).length === 0
    && !createCase.isPending;

  async function handleCreate() {
    if (!selectedType) return;
    try {
      const created = await createCase.mutateAsync({
        caseTypeId: selectedType.case_type_id,
        title: title.trim(),
        summary: summary.trim(),
        priority,
        initialStatus,
        properties: serialiseCaseProperties(properties, values),
      });
      toast({ title: 'Case created', description: created?.reference ? `Reference ${created.reference}` : selectedType.name });
      reset();
      onOpenChange(false);
      if (created?.id) onCreated?.(created.id);
    } catch (error) {
      toast({
        title: 'Could not create the case',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <SheetHeader className="border-b border-mt-border p-5 text-left">
          <SheetTitle>New case</SheetTitle>
          <SheetDescription>
            Raise a case by hand. The fields shown come from the published configuration for the case type you choose.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 p-5">
          <div className="space-y-2">
            <Label>Case type</Label>
            {isLoading ? (
              <p className="text-sm text-mt-ink-muted">Loading case types…</p>
            ) : caseTypes.length === 0 ? (
              <p className="rounded-ds-12 border border-mt-border bg-mt-surface-sunken p-3 text-sm text-mt-ink-muted">
                No published case types are available for this service. Publish a case type in Case configuration first.
              </p>
            ) : (
              <div className="space-y-2">
                {caseTypes.map((item) => (
                  <button
                    key={item.case_type_id}
                    type="button"
                    onClick={() => chooseCaseType(item.case_type_id)}
                    className={`w-full rounded-ds-12 border px-3 py-3 text-left transition-colors ${
                      item.case_type_id === caseTypeId
                        ? 'border-mt-accent bg-mt-accent/10'
                        : 'border-mt-border hover:bg-mt-surface-sunken'
                    }`}
                  >
                    <span className="block text-sm font-semibold text-mt-ink">{item.name}</span>
                    <span className="mt-0.5 block text-xs text-mt-ink-muted">{item.description || 'No description recorded.'}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedType && (
            <>
              <div className="space-y-4">
                <div className="space-y-1.5"><Label htmlFor="case-title">Title <span className="text-mt-critical">*</span></Label><Input id="case-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Short description of the case" /></div>
                <div className="space-y-1.5"><Label htmlFor="case-summary">Summary</Label><Textarea id="case-summary" value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="What has happened and what is needed" /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label htmlFor="case-priority">Priority</Label><select id="case-priority" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={priority} onChange={(event) => setPriority(event.target.value)}>{PRIORITIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div>
                  <div className="space-y-1.5"><Label>Opening status</Label><p className="flex h-10 items-center rounded-md border border-dashed border-mt-border px-3 text-sm capitalize text-mt-ink-muted">{String(initialStatusLabel ?? 'new').replace(/_/g, ' ')}</p></div>
                </div>
              </div>

              {groups.map((group) => (
                <div key={group.section} className="space-y-4">
                  <h3 className="text-sm font-semibold text-mt-ink">{group.section}</h3>
                  {group.properties.map((property) => (
                    <PropertyField key={property.key} property={property} value={values[property.key]} onChange={(next) => setValues((current) => ({ ...current, [property.key]: next }))} />
                  ))}
                </div>
              ))}

              {missing.length > 0 && <p className="rounded-ds-12 border border-mt-warn/30 bg-mt-warn/10 p-3 text-xs text-mt-ink">Still required: {missing.join(', ')}.</p>}
              {Object.keys(validationErrors).length > 0 && <p className="rounded-ds-12 border border-mt-critical/25 bg-mt-critical/5 p-3 text-xs text-mt-ink">Correct the highlighted field{Object.keys(validationErrors).length === 1 ? '' : 's'} before creating this case.</p>}
            </>
          )}
        </div>

        <div className="sticky bottom-0 grid grid-cols-2 gap-2 border-t border-mt-border bg-white/95 p-4 backdrop-blur-xl">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleCreate} disabled={!canSubmit}>{createCase.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Create case</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function PropertyField({ property, value, onChange }: { property: CaseFormProperty; value: unknown; onChange: (value: unknown) => void }) {
  const control = controlForProperty(property);
  const id = `case-property-${property.key}`;
  const options = property.allowedValues ?? [];
  const error = validationMessageForProperty(property, value);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{property.label}{property.required && <span className="ml-1 text-mt-critical">*</span>}</Label>
      {control === 'long_text' ? (
        <Textarea id={id} value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} className={error ? 'border-mt-critical' : undefined} aria-invalid={Boolean(error)} />
      ) : control === 'boolean' ? (
        <div className="flex min-h-10 items-center gap-2"><Switch id={id} checked={Boolean(value)} onCheckedChange={(checked) => onChange(checked)} /><span className="text-sm text-mt-ink-muted">{value ? 'Yes' : 'No'}</span></div>
      ) : control === 'select' ? (
        <select id={id} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={String(value ?? '')} onChange={(event) => onChange(event.target.value)}><option value="">Select…</option>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select>
      ) : control === 'multi_select' ? (
        <div className="flex flex-wrap gap-2">
          {options.map((option) => {
            const selected = Array.isArray(value) && (value as string[]).includes(option);
            return <button key={option} type="button" onClick={() => { const current = Array.isArray(value) ? (value as string[]) : []; onChange(selected ? current.filter((item) => item !== option) : [...current, option]); }} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${selected ? 'border-mt-accent bg-mt-accent/10 text-mt-accent-strong' : 'border-mt-border text-mt-ink-muted'}`}>{option}</button>;
          })}
          {options.length === 0 && <Input value={String(value ?? '')} onChange={(event) => onChange(event.target.value.split(',').map((item) => item.trim()).filter(Boolean))} placeholder="Comma separated" />}
        </div>
      ) : (
        <Input
          id={id}
          type={control === 'number' ? 'number' : control === 'date' ? 'date' : control === 'datetime' ? 'datetime-local' : control === 'email' ? 'email' : control === 'phone' ? 'tel' : 'text'}
          inputMode={control === 'email' ? 'email' : control === 'phone' ? 'tel' : undefined}
          pattern={property.pattern || undefined}
          value={String(value ?? '')}
          onChange={(event) => onChange(event.target.value)}
          className={error ? 'border-mt-critical' : undefined}
          aria-invalid={Boolean(error)}
        />
      )}
      {error ? <p className="text-xs font-medium text-mt-critical">{error}</p> : (property.helpText || property.description) && <p className="text-xs text-mt-ink-muted">{property.helpText || property.description}</p>}
      {control === 'phone' && property.defaultRegion && <p className="text-xs text-mt-ink-muted">Region hint: {property.defaultRegion}. Enter the number as supplied; Autonomy will not invent a country code.</p>}
    </div>
  );
}
