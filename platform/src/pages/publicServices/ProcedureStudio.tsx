import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CalendarClock, CheckCircle2, ChevronRight, CircleAlert, FileText,
  Loader2, MoreHorizontal, Pencil, Play, Plus, Settings2, Trash2, Workflow, X,
} from 'lucide-react';
import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { useServiceArea } from '@/hooks/useServiceAreas';
import { useAutonomyServices } from '@/hooks/useAutonomyServices';
import {
  useDeleteServiceAreaProcedure,
  useRenameProcedure,
  useServiceAreaProcedures,
  useSetProcedureStatus,
  type ServiceAreaProcedureRow,
} from '@/hooks/useServiceAreaProcedures';
import {
  useCreateConfiguredProcedure,
  useProcedureAuthoringProfiles,
  useUpdateProcedureAuthoringProfile,
} from '@/hooks/useProcedureAuthoringProfiles';
import {
  PROCEDURE_TRIGGER_OPTIONS,
  defaultTriggerConfig,
  procedurePublicationCopy,
  procedureRelationshipLabel,
  procedureTriggerLabel,
  validateProcedureInput,
  validateProcedureSetup,
  type CreateProcedureInput,
  type ProcedureAuthoringProfile,
  type ProcedureRelationship,
  type ProcedureSetupInput,
  type ProcedureTriggerType,
} from '@/lib/procedureAuthoring';
import { procedureSteps } from '@/lib/procedureCanvas';
import { cn } from '@/lib/utils';

const DEFAULT_INPUT: CreateProcedureInput = {
  name: '',
  intent: '',
  relationship: 'standalone',
  serviceId: null,
  triggerType: 'manual',
  triggerConfig: {},
};

type ServiceOption = { id: string; name: string };

export default function ProcedureStudio() {
  const { areaId } = useParams<{ areaId: string }>();
  const { data: area, isLoading: areaLoading } = useServiceArea(areaId);
  const { data: procedures, isLoading: proceduresLoading } = useServiceAreaProcedures(area?.id);
  const { data: profiles, isLoading: profilesLoading } = useProcedureAuthoringProfiles(area?.id);
  const { data: services, isLoading: servicesLoading } = useAutonomyServices(area?.id);
  const [selectedId, setSelectedId] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);

  if (areaLoading || proceduresLoading || profilesLoading || servicesLoading) {
    return <div className="py-16 text-center text-sm text-mt-ink-muted">Loading Procedures…</div>;
  }
  if (!area) return null;

  const list = procedures ?? [];
  const profileMap = new Map((profiles ?? []).map((profile) => [profile.procedure_id, profile]));
  const selected = list.find((procedure) => procedure.id === selectedId) ?? list[0];
  const selectedProfile = selected ? profileMap.get(selected.id) : undefined;
  const serviceOptions = services ?? [];

  function selectProcedure(id: string) {
    setSelectedId(id);
    setListOpen(false);
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={`${area.name} · Procedures`}
        description="Build and run bounded operational workflows. A Procedure can stand alone, run on a schedule or support a complete Service."
        actions={<Button onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" />Create procedure</Button>}
      />

      {list.length > 0 && selected && (
        <button type="button" onClick={() => setListOpen(true)} className="flex min-h-14 w-full items-center gap-3 rounded-ds-12 border border-mt-border bg-white px-4 py-3 text-left shadow-sm xl:hidden">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10 bg-mt-50 text-mt-accent"><Workflow className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-mt-ink-muted">Selected Procedure</span>
            <span className="mt-0.5 block truncate text-sm font-semibold text-mt-ink">{selected.star_definitions?.name ?? 'Untitled Procedure'}</span>
          </span>
          <ChevronRight className="h-4 w-4 text-mt-ink-subtle" />
        </button>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="hidden h-fit overflow-hidden rounded-ds-16 border border-mt-border bg-white shadow-card xl:block">
          <ProcedureList list={list} profiles={profileMap} selectedId={selected?.id} onSelect={selectProcedure} onAdd={() => setCreateOpen(true)} />
        </aside>

        {selected ? (
          <ProcedureDetail
            procedure={selected}
            profile={selectedProfile}
            base={`/public-services/${area.slug}`}
            serviceAreaId={area.id}
            services={serviceOptions}
          />
        ) : (
          <Card className="border-dashed px-6 py-16 text-center">
            <Workflow className="mx-auto h-8 w-8 text-mt-ink-subtle" />
            <h2 className="mt-4 text-xl font-semibold text-mt-ink">Create the first Procedure</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-mt-ink-muted">Use a Procedure for scheduled back-office work, event-driven automation or reusable operational logic. It does not need a resident-facing Service wrapper.</p>
            <Button className="mt-6" onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" />Create procedure</Button>
          </Card>
        )}
      </div>

      <Sheet open={listOpen} onOpenChange={setListOpen}>
        <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto rounded-t-3xl p-0">
          <SheetHeader className="border-b border-mt-border px-5 py-5 text-left"><SheetTitle>Choose a Procedure</SheetTitle></SheetHeader>
          <ProcedureList list={list} profiles={profileMap} selectedId={selected?.id} onSelect={selectProcedure} onAdd={() => { setListOpen(false); setCreateOpen(true); }} compact />
        </SheetContent>
      </Sheet>

      <CreateProcedureDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        serviceAreaId={area.id}
        services={serviceOptions}
        onCreated={setSelectedId}
      />
    </div>
  );
}

function CreateProcedureDialog({ open, onOpenChange, serviceAreaId, services, onCreated }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceAreaId: string;
  services: ServiceOption[];
  onCreated: (id: string) => void;
}) {
  const [input, setInput] = useState<CreateProcedureInput>(DEFAULT_INPUT);
  const [errors, setErrors] = useState<string[]>([]);
  const create = useCreateConfiguredProcedure(serviceAreaId);
  const { toast } = useToast();

  function close(next: boolean) {
    onOpenChange(next);
    if (!next) {
      setInput(DEFAULT_INPUT);
      setErrors([]);
    }
  }

  async function submit() {
    const nextErrors = validateProcedureInput(input);
    setErrors(nextErrors);
    if (nextErrors.length) return;
    try {
      const created = await create.mutateAsync(input);
      toast({ title: 'Procedure created', description: `${input.name.trim()} is ready to design in Canvas.` });
      close(false);
      onCreated(created.id);
    } catch (error) {
      toast({ title: 'Could not create the Procedure', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b border-mt-border px-5 py-5 text-left sm:px-7">
          <DialogTitle>Create a Procedure</DialogTitle>
          <DialogDescription>Define the bounded job, how it starts and whether it supports a Service. Resident channels and verification are only added through a Service.</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7">
          <ValidationErrors errors={errors} />

          <div className="space-y-4">
            <div><Label htmlFor="procedure-name">What should this Procedure be called?</Label><Input id="procedure-name" className="mt-2" value={input.name} onChange={(event) => setInput((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Prepare the weekly stalled repairs report" autoFocus /></div>
            <div><Label htmlFor="procedure-outcome">What should it achieve?</Label><Textarea id="procedure-outcome" className="mt-2 min-h-24" value={input.intent} onChange={(event) => setInput((current) => ({ ...current, intent: event.target.value }))} placeholder="Describe the completed operational outcome, not the technical steps." /></div>
          </div>

          <ProcedureSetupFields
            input={input}
            services={services}
            onChange={(setup) => setInput((current) => ({ ...current, ...setup }))}
          />
        </div>

        <DialogFooter className="shrink-0 border-t border-mt-border bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7">
          <Button variant="outline" onClick={() => close(false)}>Cancel</Button>
          <Button onClick={submit} disabled={create.isPending}>{create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Create Procedure</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditProcedureSetupDialog({ open, onOpenChange, procedure, profile, serviceAreaId, services }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  procedure: ServiceAreaProcedureRow;
  profile?: ProcedureAuthoringProfile;
  serviceAreaId: string;
  services: ServiceOption[];
}) {
  const [input, setInput] = useState<ProcedureSetupInput>(() => setupFromProfile(profile));
  const [errors, setErrors] = useState<string[]>([]);
  const update = useUpdateProcedureAuthoringProfile(serviceAreaId);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setInput(setupFromProfile(profile));
      setErrors([]);
    }
  }, [open, profile]);

  async function submit() {
    const nextErrors = validateProcedureSetup(input);
    setErrors(nextErrors);
    if (nextErrors.length) return;
    try {
      await update.mutateAsync({ procedureId: procedure.id, ...input });
      toast({
        title: 'Procedure setup updated',
        description: procedure.status === 'draft' ? 'The new relationship and trigger are saved.' : 'The Procedure has returned to Draft so the change can be reviewed and published.',
      });
      onOpenChange(false);
    } catch (error) {
      toast({ title: 'Could not update the Procedure', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[94dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b border-mt-border px-5 py-5 text-left sm:px-7">
          <DialogTitle>Edit Procedure setup</DialogTitle>
          <DialogDescription>Change which Service this Procedure supports and exactly how it starts. Existing published Service releases remain pinned to their current version.</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7">
          <ValidationErrors errors={errors} />
          <ProcedureSetupFields input={input} services={services} onChange={setInput} />
        </div>

        <DialogFooter className="shrink-0 border-t border-mt-border bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={update.isPending}>{update.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save setup</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function setupFromProfile(profile?: ProcedureAuthoringProfile): ProcedureSetupInput {
  if (!profile) {
    return { relationship: 'standalone', serviceId: null, triggerType: 'manual', triggerConfig: {} };
  }
  const triggerConfig = profile.trigger_type === 'invoked' && !profile.trigger_config?.invokedBy
    ? { ...profile.trigger_config, invokedBy: profile.relationship === 'service_linked' ? 'service' as const : 'procedure' as const }
    : profile.trigger_config ?? {};
  return {
    relationship: profile.relationship,
    serviceId: profile.service_id,
    triggerType: profile.trigger_type,
    triggerConfig,
  };
}

function ProcedureSetupFields({ input, services, onChange }: {
  input: ProcedureSetupInput;
  services: ServiceOption[];
  onChange: (input: ProcedureSetupInput) => void;
}) {
  function setRelationship(relationship: ProcedureRelationship) {
    const serviceId = relationship === 'standalone' ? null : input.serviceId;
    const triggerConfig = relationship === 'standalone'
      && input.triggerType === 'invoked'
      && (input.triggerConfig.invokedBy === 'service' || input.triggerConfig.invokedBy === 'either')
      ? { ...input.triggerConfig, invokedBy: 'procedure' as const }
      : input.triggerConfig;
    onChange({ ...input, relationship, serviceId, triggerConfig });
  }

  function setTrigger(triggerType: ProcedureTriggerType) {
    onChange({ ...input, triggerType, triggerConfig: defaultTriggerConfig(triggerType, input.relationship) });
  }

  return (
    <>
      <section>
        <h3 className="text-sm font-semibold text-mt-ink">Does it belong to a Service?</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Choice selected={input.relationship === 'standalone'} title="Standalone" description="Runs independently without resident channels or a Service release." onClick={() => setRelationship('standalone')} />
          <Choice selected={input.relationship === 'service_linked'} title="Supports a Service" description="Uses Service context and is included when that Service is published." onClick={() => setRelationship('service_linked')} />
        </div>
        {input.relationship === 'service_linked' && (
          <div className="mt-3"><Label>Which Service?</Label><Select value={input.serviceId ?? ''} onValueChange={(serviceId) => onChange({ ...input, serviceId })}><SelectTrigger className="mt-2"><SelectValue placeholder="Choose a Service" /></SelectTrigger><SelectContent>{services.map((service) => <SelectItem key={service.id} value={service.id}>{service.name}</SelectItem>)}</SelectContent></Select></div>
        )}
      </section>

      <section>
        <h3 className="text-sm font-semibold text-mt-ink">How does it start?</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {PROCEDURE_TRIGGER_OPTIONS.map((option) => <Choice key={option.value} selected={input.triggerType === option.value} title={option.label} description={option.description} onClick={() => setTrigger(option.value)} />)}
        </div>

        {input.triggerType === 'schedule' && (
          <div className="mt-4 grid gap-4 rounded-ds-12 border border-mt-border bg-mt-surface-sunken p-4 sm:grid-cols-2">
            <div><Label>How often?</Label><Select value={input.triggerConfig.cadence ?? ''} onValueChange={(cadence) => onChange({ ...input, triggerConfig: { ...input.triggerConfig, cadence: cadence as ProcedureSetupInput['triggerConfig']['cadence'] } })}><SelectTrigger className="mt-2 bg-white"><SelectValue placeholder="Choose cadence" /></SelectTrigger><SelectContent><SelectItem value="daily">Every day</SelectItem><SelectItem value="weekdays">Every weekday</SelectItem><SelectItem value="weekly">Every week</SelectItem><SelectItem value="monthly">Every month</SelectItem></SelectContent></Select></div>
            {(input.triggerConfig.cadence === 'weekly' || input.triggerConfig.cadence === 'monthly') && <div><Label>{input.triggerConfig.cadence === 'weekly' ? 'Which day?' : 'Day of month'}</Label><Input className="mt-2 bg-white" value={input.triggerConfig.day ?? ''} onChange={(event) => onChange({ ...input, triggerConfig: { ...input.triggerConfig, day: event.target.value } })} placeholder={input.triggerConfig.cadence === 'weekly' ? 'Friday' : '1'} /></div>}
            <div><Label>What time?</Label><Input type="time" className="mt-2 bg-white" value={input.triggerConfig.time ?? ''} onChange={(event) => onChange({ ...input, triggerConfig: { ...input.triggerConfig, time: event.target.value } })} /></div>
            <div><Label>Timezone</Label><Input className="mt-2 bg-white" value={input.triggerConfig.timezone ?? ''} onChange={(event) => onChange({ ...input, triggerConfig: { ...input.triggerConfig, timezone: event.target.value } })} /></div>
          </div>
        )}

        {input.triggerType === 'system_event' && (
          <div className="mt-4 grid gap-4 rounded-ds-12 border border-mt-border bg-mt-surface-sunken p-4 sm:grid-cols-2">
            <div><Label>Connected system</Label><Input className="mt-2 bg-white" value={input.triggerConfig.source ?? ''} onChange={(event) => onChange({ ...input, triggerConfig: { ...input.triggerConfig, source: event.target.value } })} placeholder="e.g. MRI Housing" /></div>
            <div><Label>What event starts it?</Label><Input className="mt-2 bg-white" value={input.triggerConfig.event ?? ''} onChange={(event) => onChange({ ...input, triggerConfig: { ...input.triggerConfig, event: event.target.value } })} placeholder="e.g. a repair passes its target date" /></div>
          </div>
        )}

        {input.triggerType === 'invoked' && (
          <div className="mt-4 rounded-ds-12 border border-mt-border bg-mt-surface-sunken p-4">
            <Label>What calls it?</Label>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Choice
                selected={input.triggerConfig.invokedBy === 'service'}
                title="The linked Service is submitted"
                description="Starts after a resident completes and submits the Service interaction."
                onClick={() => onChange({ ...input, triggerConfig: { invokedBy: 'service' } })}
              />
              <Choice
                selected={input.triggerConfig.invokedBy === 'procedure'}
                title="Another Procedure"
                description="Starts when a Call Procedure step invokes it with an approved payload."
                onClick={() => onChange({ ...input, triggerConfig: { invokedBy: 'procedure' } })}
              />
              <Choice
                selected={input.triggerConfig.invokedBy === 'either'}
                title="Either"
                description="Accepts both a completed Service submission and a Procedure call."
                onClick={() => onChange({ ...input, triggerConfig: { invokedBy: 'either' } })}
              />
            </div>
            {(input.triggerConfig.invokedBy === 'service' || input.triggerConfig.invokedBy === 'either') && input.relationship === 'service_linked' && (
              <p className="mt-3 rounded-ds-8 border border-mt-accent/20 bg-mt-50 px-3 py-2 text-xs leading-5 text-mt-ink-muted">The Resident Experience collects and reviews the required information first. Submitting it invokes this Procedure with the captured facts and evidence.</p>
            )}
          </div>
        )}
      </section>
    </>
  );
}

function ValidationErrors({ errors }: { errors: string[] }) {
  if (!errors.length) return null;
  return (
    <div className="rounded-ds-12 border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-semibold text-mt-ink">Complete these details</p>
      <ul className="mt-2 space-y-1 text-xs leading-5 text-mt-ink-muted">{errors.map((error) => <li key={error}>• {error}</li>)}</ul>
    </div>
  );
}

function Choice({ selected, title, description, onClick }: { selected: boolean; title: string; description: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className={cn('rounded-ds-12 border p-4 text-left transition', selected ? 'border-mt-accent bg-mt-50 ring-1 ring-mt-accent/20' : 'border-mt-border bg-white hover:border-mt-accent/40')}><span className="block text-sm font-semibold text-mt-ink">{title}</span><span className="mt-1 block text-xs leading-5 text-mt-ink-muted">{description}</span></button>;
}

function ProcedureList({ list, profiles, selectedId, onSelect, onAdd, compact = false }: {
  list: ServiceAreaProcedureRow[];
  profiles: Map<string, ProcedureAuthoringProfile>;
  selectedId?: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  compact?: boolean;
}) {
  return <div><header className={cn('flex items-center justify-between border-b border-mt-border px-5 py-4', compact && 'sticky top-0 z-10 bg-white')}><div><h2 className="text-lg font-semibold text-mt-ink">Procedures</h2><p className="mt-0.5 text-xs text-mt-ink-muted">{list.length} configured</p></div><button type="button" onClick={onAdd} className="inline-flex min-h-11 items-center gap-1.5 rounded-ds-8 px-3 text-sm font-semibold text-mt-accent hover:bg-mt-50"><Plus className="h-4 w-4" />Create</button></header>{list.length === 0 ? <div className="px-5 py-12 text-center text-sm text-mt-ink-muted">No Procedures yet</div> : <ul className="divide-y divide-mt-border">{list.map((procedure) => { const profile = profiles.get(procedure.id); const active = selectedId === procedure.id; return <li key={procedure.id}><button type="button" onClick={() => onSelect(procedure.id)} className={cn('relative flex min-h-24 w-full items-start gap-3 px-5 py-4 text-left hover:bg-mt-surface-sunken', active && 'bg-mt-50 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-mt-accent')}><span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10 bg-mt-50 text-mt-accent">{profile?.trigger_type === 'schedule' ? <CalendarClock className="h-5 w-5" /> : <Workflow className="h-5 w-5" />}</span><span className="min-w-0 flex-1"><span className="flex items-start justify-between gap-3"><span className="text-sm font-semibold leading-5 text-mt-ink">{procedure.star_definitions?.name ?? 'Untitled Procedure'}</span><span className="shrink-0 text-[10px] font-semibold capitalize text-mt-ink-muted">{procedure.status}</span></span><span className="mt-1 block text-[11px] text-mt-ink-muted">{procedureRelationshipLabel(profile)}</span><span className="mt-1 block line-clamp-2 text-xs leading-5 text-mt-ink-muted">{procedureTriggerLabel(profile)}</span></span></button></li>; })}</ul>}</div>;
}

function ProcedureDetail({ procedure, profile, base, serviceAreaId, services }: {
  procedure: ServiceAreaProcedureRow;
  profile?: ProcedureAuthoringProfile;
  base: string;
  serviceAreaId: string;
  services: ServiceOption[];
}) {
  const star = procedure.star_definitions;
  const rename = useRenameProcedure(serviceAreaId);
  const remove = useDeleteServiceAreaProcedure(serviceAreaId);
  const setStatus = useSetProcedureStatus(serviceAreaId);
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const canvasHref = `${base}/procedures/${procedure.id}/canvas`;
  const stepCount = procedureSteps(star?.canvas_data).length;
  const readyToPublish = stepCount > 0;

  async function saveName() {
    if (!draftName.trim()) return;
    try { await rename.mutateAsync({ starDefinitionId: procedure.star_definition_id, name: draftName.trim() }); setEditing(false); toast({ title: 'Procedure renamed' }); }
    catch (error) { toast({ title: 'Could not rename the Procedure', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); }
  }
  async function changeStatus(status: 'draft' | 'staged' | 'live') {
    if (status === 'live' && !readyToPublish) { toast({ title: 'Add the Procedure steps first', description: 'Open Canvas and design at least one executable step before publishing.', variant: 'destructive' }); return; }
    try { await setStatus.mutateAsync({ procedureId: procedure.id, status }); toast({ title: status === 'live' ? 'Procedure published' : `Procedure set to ${status}` }); }
    catch (error) { toast({ title: 'Could not update the Procedure', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); }
  }
  async function deleteProcedure() {
    try { await remove.mutateAsync(procedure.id); setConfirmDelete(false); toast({ title: 'Procedure deleted' }); }
    catch (error) { toast({ title: 'Could not delete the Procedure', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); }
  }

  return (
    <section className="min-w-0 overflow-hidden rounded-ds-16 border border-mt-border bg-white shadow-card">
      <div className="border-b border-mt-border bg-gradient-to-br from-mt-50 via-white to-white px-5 py-6 sm:px-7">
        <div className="flex flex-col gap-5 2xl:flex-row 2xl:items-start 2xl:justify-between">
          <div className="min-w-0 max-w-3xl">
            <div className="flex flex-wrap gap-2"><span className="rounded-ds-8 border border-mt-accent/20 bg-white px-2.5 py-1 text-[11px] font-semibold text-mt-accent">{procedureRelationshipLabel(profile)}</span><span className="rounded-ds-8 border border-mt-border bg-white px-2.5 py-1 text-[11px] font-semibold text-mt-ink-muted">{procedureTriggerLabel(profile)}</span></div>
            {editing ? <div className="mt-4 flex items-center gap-2"><Input value={draftName} onChange={(event) => setDraftName(event.target.value)} autoFocus /><Button size="icon" onClick={saveName}><CheckCircle2 className="h-4 w-4" /></Button><Button size="icon" variant="outline" onClick={() => setEditing(false)}><X className="h-4 w-4" /></Button></div> : <div className="mt-4 flex items-start gap-2"><h2 className="text-2xl font-semibold text-mt-ink">{star?.name ?? 'Untitled Procedure'}</h2><button type="button" onClick={() => { setDraftName(star?.name ?? ''); setEditing(true); }} className="flex h-10 w-10 items-center justify-center rounded-ds-10 text-mt-ink-muted hover:bg-white hover:text-mt-accent"><Pencil className="h-4 w-4" /></button></div>}
            <p className="mt-3 max-w-2xl text-sm leading-6 text-mt-ink-muted">{star?.description || procedure.intent || 'Bounded operational logic maintained in Canvas.'}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-ds-12 border border-mt-border bg-white p-2 shadow-sm">
            <Select value={procedure.status} onValueChange={(value) => void changeStatus(value as 'draft' | 'staged' | 'live')} disabled={setStatus.isPending}><SelectTrigger className="h-11 w-fit min-w-28"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="draft">Draft</SelectItem><SelectItem value="staged">Ready for review</SelectItem><SelectItem value="live">Published</SelectItem></SelectContent></Select>
            <Button asChild className="h-11"><Link to={canvasHref}><Workflow className="mr-2 h-4 w-4" />Open Canvas</Link></Button>
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-11 w-11" aria-label="More Procedure actions"><MoreHorizontal className="h-5 w-5" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => setSetupOpen(true)}><Settings2 className="mr-2 h-4 w-4" />Edit setup</DropdownMenuItem><DropdownMenuItem onClick={() => { setDraftName(star?.name ?? ''); setEditing(true); }}><Pencil className="mr-2 h-4 w-4" />Rename</DropdownMenuItem><DropdownMenuItem className="text-mt-critical" onClick={() => setConfirmDelete(true)}><Trash2 className="mr-2 h-4 w-4" />Delete Procedure</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-7">
        <div className={cn('flex items-start gap-3 rounded-ds-12 border p-4', procedure.status === 'live' ? 'border-mt-accent/20 bg-mt-50' : 'border-mt-border bg-mt-surface-sunken')}><CheckCircle2 className={cn('mt-0.5 h-5 w-5', procedure.status === 'live' ? 'text-mt-accent' : 'text-mt-ink-muted')} /><div><p className="text-sm font-semibold text-mt-ink">{procedure.status === 'live' ? 'Published' : procedure.status === 'staged' ? 'Ready for review' : 'Draft'}</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{procedurePublicationCopy(procedure.status, profile)}</p></div></div>

        <div className="grid gap-3 sm:grid-cols-3">
          <InfoCard icon={Play} label="How it starts" value={procedureTriggerLabel(profile)} onClick={() => setSetupOpen(true)} actionLabel="Edit trigger" />
          <InfoCard icon={FileText} label="Relationship" value={procedureRelationshipLabel(profile)} onClick={() => setSetupOpen(true)} actionLabel="Edit relationship" />
          <InfoCard icon={Workflow} label="Canvas" value={stepCount ? `${stepCount} executable step${stepCount === 1 ? '' : 's'}` : 'No steps yet'} warning={!stepCount} href={canvasHref} actionLabel="Open Canvas" />
        </div>

        {!readyToPublish && <button type="button" className="flex w-full items-start gap-3 rounded-ds-12 border border-amber-200 bg-amber-50 p-4 text-left" onClick={() => { window.location.href = canvasHref; }}><CircleAlert className="mt-0.5 h-5 w-5 text-amber-800" /><span><span className="block text-sm font-semibold text-mt-ink">Design the Canvas before publishing</span><span className="mt-1 block text-xs leading-5 text-mt-ink-muted">Add the operational steps, controls and system actions that make this Procedure executable.</span></span><ChevronRight className="ml-auto mt-1 h-4 w-4 text-mt-ink-muted" /></button>}
      </div>

      <EditProcedureSetupDialog open={setupOpen} onOpenChange={setSetupOpen} procedure={procedure} profile={profile} serviceAreaId={serviceAreaId} services={services} />
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Delete this Procedure?</DialogTitle><DialogDescription>This removes the Procedure and its Canvas. This cannot be undone.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button><Button variant="destructive" onClick={deleteProcedure} disabled={remove.isPending}>{remove.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Delete Procedure</Button></DialogFooter></DialogContent></Dialog>
    </section>
  );
}

function InfoCard({ icon: Icon, label, value, warning = false, onClick, href, actionLabel }: {
  icon: typeof Workflow;
  label: string;
  value: string;
  warning?: boolean;
  onClick?: () => void;
  href?: string;
  actionLabel?: string;
}) {
  const className = 'group relative min-h-40 rounded-ds-12 border border-mt-border bg-white p-4 text-left shadow-sm transition hover:border-mt-accent/40 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent';
  const content = (
    <>
      <Icon className={cn('h-5 w-5', warning ? 'text-amber-700' : 'text-mt-accent')} />
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">{label}</p>
      <p className="mt-1 pr-6 text-sm font-semibold leading-5 text-mt-ink">{value}</p>
      {(onClick || href) && <ChevronRight className="absolute right-4 top-4 h-4 w-4 text-mt-ink-subtle transition group-hover:translate-x-0.5 group-hover:text-mt-accent" />}
    </>
  );
  if (href) return <Link to={href} className={className} aria-label={actionLabel}>{content}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={className} aria-label={actionLabel}>{content}</button>;
  return <div className={className}>{content}</div>;
}
