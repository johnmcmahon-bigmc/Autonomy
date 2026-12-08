import { useMemo, useState } from 'react';
import {
  Check, CheckCircle2, ChevronDown, CircleAlert, FileUp, Loader2, Lock,
  MessageSquareText, ShieldCheck, Trash2, Users,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import type { AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import { useServiceBuilderContext } from '@/hooks/useServiceCreationJourney';
import {
  useDeleteServiceExperienceRequirement,
  useServiceExperienceDesign,
  useUpsertServiceAccessRequirement,
  useUpsertServiceInteractionRequirement,
  type ServiceAccessRequirement,
} from '@/hooks/useServiceAccessDesign';
import {
  componentDefinition,
  suggestInteractionRequirements,
  type SuggestedInteractionRequirement,
} from '@/lib/residentInteractionComponentCatalogue';
import {
  ACCESS_PRESETS, accessLabel, dedupeAccessSuggestions, effectivePreset, presetDescription,
  presetFromSaved, presetRequirement, requirementSummary, requiresVerification,
  savedAccessKey, serviceDesignOutstanding, suggestAccessRequirements, suggestionAccessKey,
  type AccessPreset, type SuggestedAccessRequirement,
} from '@/lib/serviceAccessPresets';
import { SERVICE_DESIGN_SECTIONS } from '@/lib/serviceSetupLanguage';
import { cn } from '@/lib/utils';

/**
 * Reads the persisted access and interaction models for a Service and reports
 * what remains outstanding. Used by Guided Setup readiness.
 */
export function useServiceDesignReview(service: AutonomyServiceRow) {
  const context = useServiceBuilderContext(service.id);
  const design = useServiceExperienceDesign(service.id);
  const plan = context.data?.latest_generation?.service_plan
    ?? (service.setup_state?.servicePlan as any);

  const accessSuggestions = useMemo(
    () => suggestAccessRequirements(context.data?.systems ?? [], plan?.systemUses ?? [], plan?.authenticationRecommendations ?? []),
    [context.data?.systems, plan],
  );
  const interactionSuggestions = useMemo(
    () => (plan ? suggestInteractionRequirements(plan, service.channels) : []),
    [plan, service.channels],
  );

  const outstanding = useMemo(() => serviceDesignOutstanding({
    accessSuggestions,
    savedAccess: design.data?.accessRequirements ?? [],
    interactionSuggestions,
    savedInteractions: design.data?.interactionRequirements ?? [],
    authenticationMethodCount: design.data?.authenticationMethods.length ?? 0,
  }), [accessSuggestions, interactionSuggestions, design.data]);

  return {
    plan,
    accessSuggestions,
    interactionSuggestions,
    savedAccess: design.data?.accessRequirements ?? [],
    savedInteractions: design.data?.interactionRequirements ?? [],
    authenticationMethods: design.data?.authenticationMethods ?? [],
    outstanding,
    isLoading: context.isLoading || design.isLoading,
  };
}

/**
 * The five business-facing service design sections. Embedded in Guided Setup
 * so a designer never has to discover a separate technical access flow.
 */
export function ServiceDesignReview({ service }: { service: AutonomyServiceRow }) {
  const review = useServiceDesignReview(service);

  if (review.isLoading) {
    return (
      <div className="flex min-h-72 items-center justify-center gap-3 text-sm text-mt-ink-muted">
        <Loader2 className="h-5 w-5 animate-spin text-mt-accent" />Loading service design…
      </div>
    );
  }

  const rows = dedupeAccessSuggestions(review.accessSuggestions);
  const savedMap = new Map(review.savedAccess.map((item) => [savedAccessKey(item), item]));

  return (
    <div className="space-y-6">
      <AudienceSection service={service} rows={rows} savedMap={savedMap} plan={review.plan} />

      <Section id="dataAndActions">
        <Principle />
        <AccessDesign
          serviceId={service.id}
          suggestions={rows}
          saved={review.savedAccess}
          methods={review.authenticationMethods}
        />
      </Section>

      <Section id="verification">
        <VerificationSection rows={rows} savedMap={savedMap} methods={review.authenticationMethods} />
      </Section>

      <Section id="information">
        <InformationSection plan={review.plan} />
      </Section>

      <Section id="controls">
        <InteractionDesign
          serviceId={service.id}
          suggestions={review.interactionSuggestions}
          saved={review.savedInteractions}
        />
      </Section>
    </div>
  );
}

function Section({ id, children }: { id: string; children: React.ReactNode }) {
  const section = SERVICE_DESIGN_SECTIONS.find((item) => item.id === id)!;
  return (
    <details data-service-design-section={section.id} className="group overflow-hidden rounded-ds-12 border border-mt-border/60/60 bg-white shadow-card">
      <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-mt-ink">{section.label}</h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-mt-ink-muted">{section.helper}</p>
        </div>
        <ChevronDown className="mt-1 h-5 w-5 shrink-0 text-mt-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-mt-border/60/60 p-4 sm:p-5">{children}</div>
    </details>
  );
}

function AudienceSection({ service, rows, savedMap, plan }: {
  service: AutonomyServiceRow;
  rows: SuggestedAccessRequirement[];
  savedMap: Map<string, ServiceAccessRequirement>;
  plan?: any;
}) {
  const presets = rows.map((row) => effectivePreset(row, savedMap.get(suggestionAccessKey(row))));
  const openCount = presets.filter((preset) => preset === 'public').length;
  const verifiedCount = presets.filter(requiresVerification).length;
  const staffCount = presets.filter((preset) => preset === 'staff').length;
  const audiences: string[] = Array.isArray(plan?.scope?.audiences) ? plan.scope.audiences : [];

  return (
    <Section id="audience">
      <Card className="border border-mt-border/60 bg-white p-5 shadow-card">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10 bg-mt-50 text-mt-accent"><Users className="h-5 w-5" /></span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-mt-ink">
              {audiences.length ? audiences.join(', ') : 'Anyone who needs this service'}
            </p>
            <p className="mt-1 text-sm leading-6 text-mt-ink-muted">
              {service.outcome || service.description || 'Set the outcome so Autonomy can describe who this service is for.'}
            </p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <AudienceMetric value={openCount} label="Open to anyone" />
          <AudienceMetric value={verifiedCount} label="Needs verification" />
          <AudienceMetric value={staffCount} label="Staff only" />
        </div>
      </Card>
    </Section>
  );
}

function AudienceMetric({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-[5px] border border-mt-border/60 bg-mt-surface-sunken px-3 py-3 text-center">
      <p className="text-xl font-semibold text-mt-ink">{value}</p>
      <p className="mt-1 text-xs font-medium text-mt-ink-muted">{label}</p>
    </div>
  );
}

function VerificationSection({ rows, savedMap, methods }: {
  rows: SuggestedAccessRequirement[];
  savedMap: Map<string, ServiceAccessRequirement>;
  methods: Array<{ methodKey: string; label: string; strength: string }>;
}) {
  const protectedRows = rows
    .map((row) => ({ row, preset: effectivePreset(row, savedMap.get(suggestionAccessKey(row))) }))
    .filter((item) => requiresVerification(item.preset));

  return (
    <div className="space-y-3">
      <Card className="border border-mt-border/60 bg-white p-4 shadow-card">
        <p className="text-sm font-semibold text-mt-ink">Ways to verify someone</p>
        {methods.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {methods.map((method) => <Badge key={method.methodKey} variant="outline" className="border-mt-accent/25 bg-mt-50 text-mt-accent">{method.label}</Badge>)}
          </div>
        ) : (
          <p className="mt-2 rounded-ds-10 border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
            No way to verify someone is published for this Service Area. Anything below will remain a readiness gap until an administrator configures one.
          </p>
        )}
      </Card>

      <p className="text-sm font-semibold text-mt-ink">Actions requiring verification</p>
      {protectedRows.length === 0 ? (
        <Card className="border border-mt-border/60 bg-white p-4 shadow-card">
          <p className="text-sm text-mt-ink-muted">Nothing in this service currently needs someone to be verified.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {protectedRows.map(({ row, preset }) => (
            <Card key={suggestionAccessKey(row)} className="flex items-start gap-3 border border-mt-border/60 bg-white p-4 shadow-card">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-mt-accent" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-mt-ink">{row.label}</p>
                <p className="mt-1 text-xs leading-5 text-mt-ink-muted">{accessLabel(preset)} · {presetDescription(preset, row.resourceType)}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function InformationSection({ plan }: { plan?: any }) {
  const facts: any[] = Array.isArray(plan?.facts) ? plan.facts : [];
  if (!facts.length) {
    return <Empty title="No information plan yet" detail="Generate the service design and Autonomy will propose what to retrieve, confirm, derive or ask for." />;
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {facts.map((fact, index) => {
        const label = String(fact.label ?? fact.name ?? fact.key ?? `Information ${index + 1}`).replace(/[_-]+/g, ' ');
        const acquisitionValue = typeof fact.acquisition === 'string' ? fact.acquisition : fact.acquisition?.mode;
        const acquisition = String(acquisitionValue ?? fact.acquisitionMethod ?? fact.acquisition_method ?? fact.method ?? fact.howObtained ?? fact.how_obtained ?? fact.source ?? 'ask').replace(/[_-]+/g, ' ');
        return (
          <Card key={`${label}-${index}`} className="border border-mt-border/60 bg-white p-4 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-semibold capitalize text-mt-ink">{label}</p>
              <Badge variant="outline" className="shrink-0 capitalize">{acquisition}</Badge>
            </div>
            {(fact.description || fact.purpose) && <p className="mt-2 text-xs leading-5 text-mt-ink-muted">{String(fact.description ?? fact.purpose)}</p>}
            <TechnicalDetails label="Technical detail" value={fact} />
          </Card>
        );
      })}
    </div>
  );
}

/** Advanced technical identifiers stay behind progressive disclosure. */
export function TechnicalDetails({ label, value }: { label: string; value: unknown }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex items-center gap-1 text-[11px] font-semibold text-mt-ink-muted hover:text-mt-accent"
      >
        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
        {label}
      </button>
      {open && (
        <pre className="mt-2 max-h-48 overflow-auto rounded-ds-8 border border-mt-border/60 bg-mt-surface-sunken p-2 text-[10px] leading-4 text-mt-ink-muted">
          {JSON.stringify(value, null, 2)}
        </pre>
      )}
    </div>
  );
}

function AccessDesign({ serviceId, suggestions, saved, methods }: {
  serviceId: string;
  suggestions: SuggestedAccessRequirement[];
  saved: ServiceAccessRequirement[];
  methods: Array<{ methodKey: string; label: string; strength: string }>;
}) {
  const [editing, setEditing] = useState<SuggestedAccessRequirement | null>(null);
  const savedMap = new Map(saved.map((item) => [savedAccessKey(item), item]));
  const rows = dedupeAccessSuggestions(suggestions);

  return (
    <div className="space-y-3">
      {!rows.length ? <Empty title="Nothing proposed yet" detail="Generate the service design and choose the systems this service may use." /> : (
        rows.map((suggestion) => {
          const existing = savedMap.get(suggestionAccessKey(suggestion));
          const preset = effectivePreset(suggestion, existing);
          return (
            <Card key={suggestionAccessKey(suggestion)} className="border border-mt-border/60 bg-white p-4 shadow-card">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  {existing && <Badge variant="outline" className="border-mt-accent/25 bg-mt-50 text-mt-accent">Confirmed</Badge>}
                  <h4 className="mt-2 text-base font-semibold text-mt-ink">{suggestion.label}</h4>
                  <p className="mt-1 text-sm leading-6 text-mt-ink-muted">{suggestion.description}</p>
                </div>
                <Button size="sm" variant={existing ? 'outline' : 'default'} className="shrink-0" onClick={() => setEditing({ ...suggestion, preset })}>
                  {existing ? 'Review' : 'Set who can use it'}
                </Button>
              </div>
              <div className="mt-4 flex items-start gap-3 rounded-ds-10 border border-mt-border/60 bg-mt-surface-sunken p-3">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-mt-accent" />
                <div>
                  <p className="text-xs font-semibold text-mt-ink">{accessLabel(preset)}</p>
                  <p className="mt-1 text-[11px] leading-5 text-mt-ink-muted">{existing ? requirementSummary(existing) : presetDescription(preset, suggestion.resourceType)}</p>
                </div>
              </div>
              <TechnicalDetails label="System access needed" value={{ connectorKey: suggestion.connectorKey, capabilityKey: suggestion.capabilityKey, datasetKey: suggestion.datasetKey }} />
            </Card>
          );
        })
      )}
      <AccessDialog
        serviceId={serviceId}
        suggestion={editing}
        existing={editing ? savedMap.get(suggestionAccessKey(editing)) : undefined}
        methods={methods}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

function AccessDialog({ serviceId, suggestion, existing, methods, onClose }: {
  serviceId: string;
  suggestion: SuggestedAccessRequirement | null;
  existing?: ServiceAccessRequirement;
  methods: Array<{ methodKey: string; label: string; strength: string }>;
  onClose: () => void;
}) {
  const [preset, setPreset] = useState<AccessPreset>('public');
  const [resourceType, setResourceType] = useState('');
  const upsert = useUpsertServiceAccessRequirement(serviceId);
  const remove = useDeleteServiceExperienceRequirement(serviceId);
  const { toast } = useToast();

  function initialise() {
    if (!suggestion) return;
    setPreset(existing ? presetFromSaved(existing) : suggestion.preset);
    setResourceType(existing?.required_resource_bindings?.[0]?.resourceType as string || suggestion.resourceType || '');
  }

  async function save() {
    if (!suggestion) return;
    const requirement = presetRequirement(preset, resourceType, methods.map((method) => method.methodKey));
    try {
      await upsert.mutateAsync({
        connectorKey: suggestion.connectorKey,
        datasetKey: suggestion.datasetKey,
        capabilityKey: suggestion.capabilityKey,
        label: suggestion.label,
        description: suggestion.description,
        runtimeScope: 'resident',
        purpose: suggestion.purpose,
        source: 'administrator',
        reviewStatus: 'confirmed',
        ...requirement,
      });
      toast({ title: 'Confirmed', description: suggestion.label });
      onClose();
    } catch (error) { toast({ title: 'This could not be saved', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); }
  }

  async function removeRequirement() {
    if (!existing) return;
    try { await remove.mutateAsync({ kind: 'access', id: existing.id }); onClose(); } catch (error) { toast({ title: 'This could not be removed', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); }
  }

  return (
    <Dialog open={Boolean(suggestion)} onOpenChange={(open) => { if (open) initialise(); else onClose(); }}>
      <DialogContent data-service-surface="builder" className="flex max-h-[92dvh] flex-col overflow-hidden sm:max-w-2xl">
        {suggestion && <>
          <DialogHeader className="shrink-0">
            <DialogTitle>{suggestion.label}</DialogTitle>
            <DialogDescription>Set the least you need to know about someone immediately before this information or action is used. Applies only to this Service.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain py-2">
            {ACCESS_PRESETS.map((option) => (
              <button key={option} type="button" onClick={() => setPreset(option)} className={cn('flex w-full items-start gap-3 rounded-ds-10 border p-3 text-left', preset === option ? 'border-mt-accent bg-mt-50' : 'border-mt-border/60 bg-white hover:border-mt-accent/30')}>
                <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border', preset === option ? 'border-mt-accent bg-mt-accent text-white' : 'border-mt-border/60')}>{preset === option && <Check className="h-3 w-3" />}</span>
                <span><span className="block text-sm font-semibold text-mt-ink">{accessLabel(option)}</span><span className="mt-1 block text-xs leading-5 text-mt-ink-muted">{presetDescription(option, resourceType || suggestion.resourceType)}</span></span>
              </button>
            ))}
            {(preset === 'record' || preset === 'strong_record') && (
              <div className="pt-2">
                <Label htmlFor="resource-type">Which specific record must be linked?</Label>
                <Input id="resource-type" value={resourceType} onChange={(event) => setResourceType(event.target.value)} placeholder="e.g. rent account, benefits claim, repair or case" className="mt-2" />
              </div>
            )}
            {methods.length === 0 && !['public', 'staff'].includes(preset) && (
              <p className="rounded-ds-10 border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-950">No way to verify someone is published for this Service Area. This will remain a readiness gap until an administrator configures one.</p>
            )}
          </div>
          <DialogFooter className="shrink-0 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:justify-between">
            {existing ? <Button variant="ghost" className="text-destructive" onClick={removeRequirement}><Trash2 className="mr-2 h-4 w-4" />Remove</Button> : <span />}
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={save} disabled={upsert.isPending || ((preset === 'record' || preset === 'strong_record') && !resourceType.trim())}>{upsert.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Confirm</Button>
            </div>
          </DialogFooter>
        </>}
      </DialogContent>
    </Dialog>
  );
}

function InteractionDesign({ serviceId, suggestions, saved }: { serviceId: string; suggestions: SuggestedInteractionRequirement[]; saved: any[] }) {
  const upsert = useUpsertServiceInteractionRequirement(serviceId);
  const remove = useDeleteServiceExperienceRequirement(serviceId);
  const { toast } = useToast();
  const savedMap = new Map(saved.map((item) => [item.requirement_key, item]));

  async function confirm(suggestion: SuggestedInteractionRequirement) {
    try {
      await upsert.mutateAsync({ ...suggestion, reviewStatus: 'confirmed' });
      toast({ title: `${suggestion.label} confirmed`, description: 'It can now be compiled into the governed experience.' });
    } catch (error) { toast({ title: 'This could not be saved', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); }
  }

  async function removeSaved(id: string) {
    try { await remove.mutateAsync({ kind: 'interaction', id }); } catch (error) { toast({ title: 'This could not be removed', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); }
  }

  if (!suggestions.length) {
    return <Empty title="No experience controls proposed" detail="Generate the service design first. Autonomy proposes controls from required information, evidence, systems and verification needs." />;
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {suggestions.map((suggestion) => {
        const existing = savedMap.get(suggestion.requirementKey);
        const definition = componentDefinition(suggestion.componentKey);
        return (
          <Card key={suggestion.requirementKey} className={cn('border p-4 shadow-card', existing ? 'border-mt-accent/30 bg-mt-50/60' : 'border-mt-border/60 bg-white')}>
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-ds-10 bg-white text-mt-accent">{suggestion.componentKey === 'evidence_upload' ? <FileUp className="h-5 w-5" /> : <MessageSquareText className="h-5 w-5" />}</span>
              {existing && <Badge variant="outline" className="border-mt-accent/25 bg-white text-mt-accent">Confirmed</Badge>}
            </div>
            <h4 className="mt-3 text-sm font-semibold text-mt-ink">{suggestion.label}</h4>
            <p className="mt-2 text-xs leading-5 text-mt-ink-muted">{suggestion.purpose}</p>
            <div className="mt-3 rounded-ds-8 border border-mt-border/60 bg-white p-3">
              <p className="text-[11px] font-semibold text-mt-ink">Service designer check</p>
              <p className="mt-1 text-[11px] leading-5 text-mt-ink-muted">{definition.serviceDesignerPrompt}</p>
            </div>
            <div className="mt-4 flex items-center gap-2">
              {existing
                ? <Button size="sm" variant="outline" onClick={() => removeSaved(existing.id)}><Trash2 className="mr-1.5 h-3.5 w-3.5" />Remove</Button>
                : <Button size="sm" onClick={() => confirm(suggestion)} disabled={upsert.isPending}><Check className="mr-1.5 h-3.5 w-3.5" />Confirm control</Button>}
              <span className="text-[10px] text-mt-ink-muted">{suggestion.supportedChannels.join(', ') || 'Channel mapping needed'}</span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function Principle() {
  return (
    <Card className="border border-mt-accent/20 bg-mt-50 p-4">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-mt-accent" />
        <div>
          <p className="text-sm font-semibold text-mt-ink">Knowing who someone is does not mean they are entitled</p>
          <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Someone may be strongly verified for Benefits but must still link the relevant rent account before Housing information is shown. This is set per piece of information or action, not once for the whole Service.</p>
        </div>
      </div>
    </Card>
  );
}

function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <Card className="border border-dashed border-mt-border/60 bg-white px-6 py-12 text-center">
      <CircleAlert className="mx-auto h-7 w-7 text-mt-ink-subtle" />
      <p className="mt-3 text-sm font-semibold text-mt-ink">{title}</p>
      <p className="mx-auto mt-2 max-w-xl text-xs leading-5 text-mt-ink-muted">{detail}</p>
    </Card>
  );
}

export { CheckCircle2 };
