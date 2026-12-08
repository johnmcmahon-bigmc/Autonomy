import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
  Bot,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  FileText,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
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

import { PageHeader } from '@/components/autonomy/shell/PageHeader';
import {
  PremiumIconTile,
  PremiumSurface,
  ReadinessProgress,
  ServiceMetric,
  ServiceStatus,
} from '@/components/autonomy/ui/PremiumServiceComponents';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { GuidedServiceSetupSheet } from '@/components/publicServices/GuidedServiceSetupSheet';
import { useServiceDesignReview } from '@/components/publicServices/ServiceDesignSections';
import { guidedReadiness, guidedReadinessText, type ServiceSetupStageId } from '@/lib/serviceSetupLanguage';
import type { ServiceDesignOutstanding } from '@/lib/serviceAccessPresets';
import { ServiceChannelSelector } from '@/components/publicServices/ServiceChannelSelector';
import { ServiceCanvasAction } from '@/components/publicServices/ServiceProcedureActions';
import {
  LaunchExperienceAction,
  PreviewExperienceAction,
  PublishServiceAction,
} from '@/components/publicServices/PublishServiceAction';
import { serviceLifecycle } from '@/lib/servicePublication';
import { useAutonomyServiceReleases } from '@/hooks/useAutonomyServiceReleases';
import {
  GuidedSetupIcon,
  ProceduresMetricIcon,
  SourcesMetricIcon,
  SystemsMetricIcon,
  DecisionsMetricIcon,
} from '@/components/publicServices/ServiceActionIcons';


import { useToast } from '@/hooks/use-toast';
import { useServiceArea } from '@/hooks/useServiceAreas';
import { useAutonomyServices, useCreateAutonomyService, useDeleteAutonomyService, type AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import { cn } from '@/lib/utils';

export default function ServiceAreaOverview() {
  const { areaId } = useParams<{ areaId: string }>();
  const { data: area, isLoading: areaLoading } = useServiceArea(areaId);
  const { data: services, isLoading: servicesLoading } = useAutonomyServices(area?.id);
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<AutonomyServiceRow | null>(null);
  const [initialStage, setInitialStage] = useState<ServiceSetupStageId | undefined>(undefined);


  if (areaLoading || servicesLoading) return <div className="py-16 text-center text-sm text-mt-ink-muted">Loading services…</div>;
  if (!area) return null;

  const list = services ?? [];
  const live = list.filter((service) => service.status === 'live').length;
  const unresolved = list.reduce((total, service) => total + service.unresolved_decision_count, 0);
  const procedureCount = list.reduce((total, service) => total + service.procedures.length, 0);
  const base = `/public-services/${area.slug}`;

  return (
    <div className="space-y-7 pb-8">
      <PageHeader
        title={`${area.name} · Services`}
        description="Design, govern and operate complete public-facing services from one coherent workspace."
        actions={<Button onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" />Create service</Button>}
      />

      <PremiumSurface className="grid overflow-hidden sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-mt-border">
        <AreaMetric label="Services" value={list.length} icon={Boxes} />
        <AreaMetric label="Live" value={live} icon={CheckCircle2} tone="success" />
        <AreaMetric label="Decisions needed" value={unresolved} icon={CircleAlert} tone={unresolved ? 'warning' : 'default'} />
        <AreaMetric label="Procedures" value={procedureCount} icon={FileText} to={`${base}/procedures`} />
      </PremiumSurface>

      {list.length === 0 ? (
        <Card className="autonomy-premium-surface border-dashed px-6 py-16 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-mt-50 text-mt-accent"><Bot className="h-8 w-8" /></span>
          <h2 className="mt-5 text-2xl font-semibold text-mt-ink">Create the first service</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-mt-ink-muted">Describe the outcome, add governing documents and select the systems involved. Autonomy will derive the service plan and suggest an editable Canvas and Resident Experience.</p>
          <Button className="mt-6" onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" />Create service</Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {list.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              serviceAreaId={area.id}
              base={base}
              onOpen={(stage) => { setInitialStage(stage); setSelected(service); }}
            />
          ))}
        </div>
      )}

      <CreateServiceDialog open={createOpen} onOpenChange={setCreateOpen} serviceAreaId={area.id} serviceAreaName={area.name} onCreated={setSelected} />
      <GuidedServiceSetupSheet
        open={Boolean(selected)}
        onOpenChange={(open) => { if (!open) { setSelected(null); setInitialStage(undefined); } }}
        service={selected}
        area={area}
        base={base}
        initialStage={initialStage}
      />
    </div>
  );
}

function ServiceCard({ service, serviceAreaId, base, onOpen }: {
  service: AutonomyServiceRow;
  serviceAreaId: string;
  base: string;
  onOpen: (stage?: ServiceSetupStageId) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const hasPlan = Boolean(service.setup_state?.servicePlan);
  const hasCanvas = service.procedures.some((procedure) => procedure.canvas_node_count > 1);
  const design = useServiceDesignReview(service);
  const readiness = serviceReadiness(service, hasPlan, hasCanvas, design.outstanding);
  const ready = readiness.ready;
  const releases = useAutonomyServiceReleases(service.id);
  const lifecycle = serviceLifecycle(releases.data);
  const detailId = `service-detail-${service.id}`;
  const deleteService = useDeleteAutonomyService(serviceAreaId);
  const { toast } = useToast();



  return (
    <article className="autonomy-premium-surface overflow-hidden">
      <section
        role="button"
        tabIndex={0}
        onClick={() => onOpen()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onOpen();
          }
        }}
        aria-label={`Open the guided service workspace for ${service.name}`}
        className="autonomy-premium-hero m-3 cursor-pointer p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:m-4 sm:p-7"
      >
        <div className="relative z-10">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <ServiceStatus status={service.status} />
              {service.owner_role && <span className="text-xs text-white/80">Owned by {service.owner_role}</span>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setConfirmDelete(true);
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white/85 backdrop-blur-sm transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                aria-label={`Delete ${service.name}`}
              >
                <Trash2 className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setExpanded((value) => !value);
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white/85 backdrop-blur-sm transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                aria-expanded={expanded}
                aria-controls={detailId}
                aria-label={expanded ? `Hide details for ${service.name}` : `Show details for ${service.name}`}
              >
                {expanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
              </button>
            </div>

          </div>

          <div className="mt-8 max-w-2xl pb-2">
            <h2 className="text-3xl font-semibold leading-tight tracking-[-0.035em] text-white sm:text-4xl">{service.name}</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/90 sm:text-base">{service.outcome || service.description || 'Define the outcome this service should achieve.'}</p>
          </div>
        </div>
      </section>

      {expanded && (
        <div id={detailId}>
          <section className="mx-3 grid grid-cols-2 divide-x divide-y divide-mt-border overflow-hidden rounded-[18px] border border-mt-border bg-white sm:mx-4 sm:grid-cols-4 sm:divide-y-0">
            <ServiceMetric value={service.procedures.length} label="Procedures" icon={<ProceduresMetricIcon />} />
            <ServiceMetric value={service.source_count} label="Sources" icon={<SourcesMetricIcon />} />
            <ServiceMetric value={service.system_count} label="Systems" icon={<SystemsMetricIcon />} />
            <ServiceMetric value={service.unresolved_decision_count} label="Decisions" icon={<DecisionsMetricIcon />} warning={service.unresolved_decision_count > 0} />
          </section>

          <section className="space-y-4 p-3 pt-5 sm:p-4 sm:pt-6">
            {!ready && (
              <button type="button" onClick={() => onOpen()} className="autonomy-readiness w-full p-4 text-left sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                    <CircleAlert className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <ReadinessProgress complete={readiness.complete} total={readiness.total} />
                    <p className="mt-3 text-sm font-semibold text-mt-ink">Continue setting up this service</p>
                    <p className="mt-1 text-xs leading-5 text-mt-ink-muted">{guidedReadinessText(readiness)}</p>
                  </div>
                  <ChevronRight className="mt-2 h-5 w-5 shrink-0 text-mt-ink-subtle" />
                </div>
              </button>
            )}

            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-mt-ink">Build and publish</p>
                  <p className="mt-0.5 text-xs text-mt-ink-muted">Continue with the most relevant part of this service.</p>
                </div>
              </div>

              <div className="autonomy-service-actions grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => onOpen()} className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
                  <PremiumIconTile icon={<GuidedSetupIcon />} />
                  <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">Guided setup</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
                </button>
                <ServiceCanvasAction service={service} serviceAreaId={serviceAreaId} base={base} />
                {lifecycle === 'draft' && <PreviewExperienceAction service={service} serviceAreaId={serviceAreaId} />}
                
                <PublishServiceAction
                  service={service}
                  serviceAreaId={serviceAreaId}
                  base={base}
                  onResolveInGuidedSetup={(stage) => onOpen(stage as ServiceSetupStageId)}
                />
                {lifecycle === 'published' && <LaunchExperienceAction service={service} serviceAreaId={serviceAreaId} />}
              </div>

            </div>
          </section>
        </div>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{service.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the service and everything set up within it, including its plan, systems, decisions and any published experience. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteService.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteService.isPending}
              onClick={(event) => {
                event.preventDefault();
                deleteService.mutate(service.id, {
                  onSuccess: () => {
                    setConfirmDelete(false);
                    toast({ title: 'Service deleted', description: `${service.name} has been removed.` });
                  },
                  onError: (error: unknown) => {
                    toast({
                      title: 'Could not delete this service',
                      description: error instanceof Error ? error.message : 'Please try again.',
                      variant: 'destructive',
                    });
                  },
                });
              }}
            >
              {deleteService.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Delete service
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </article>

  );
}




function CreateServiceDialog({ open, onOpenChange, serviceAreaId, serviceAreaName, onCreated }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceAreaId: string;
  serviceAreaName: string;
  onCreated: (service: AutonomyServiceRow) => void;
}) {
  const create = useCreateAutonomyService(serviceAreaId);
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [outcome, setOutcome] = useState('');
  const [audience, setAudience] = useState('');
  const [channels, setChannels] = useState<string[]>(['Web']);
  const canCreate = name.trim().length > 2 && outcome.trim().length > 10;

  async function handleCreate() {
    try {
      const created = await create.mutateAsync({ name, outcome, audience, channels });
      toast({ title: 'Service created', description: 'The guided workspace is ready for governing material and systems.' });
      setName('');
      setOutcome('');
      setAudience('');
      setChannels(['Web']);
      onOpenChange(false);
      onCreated(created);
    } catch (error) {
      toast({ title: 'Could not create service', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create a {serviceAreaName} service</DialogTitle>
          <DialogDescription>Start with the outcome. Autonomy will help derive policy, systems, procedures and the Resident Experience in one journey.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5 py-2">
          <div><Label htmlFor="service-name">Service name</Label><Input id="service-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Damp and mould reporting and resolution" className="mt-1.5" autoFocus /></div>
          <div><Label htmlFor="service-outcome">What should this service achieve?</Label><Textarea id="service-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value)} placeholder="Allow residents to report damp and mould and manage the case through investigation, repairs, communications and resolution in accordance with Awaab's Law." className="mt-1.5 min-h-28" /></div>
          <div><Label htmlFor="service-audience">Who is it for? <span className="font-normal text-mt-ink-muted">Optional</span></Label><Input id="service-audience" value={audience} onChange={(event) => setAudience(event.target.value)} placeholder="Council tenants, household members and authorised representatives" className="mt-1.5" /></div>
          <div>
            <Label>Initial channels</Label>
            <p className="mt-1 text-xs leading-5 text-mt-ink-muted">Choose where this service should initially be available. Channels can be reviewed before publication.</p>
            <ServiceChannelSelector value={channels} onChange={setChannels} className="mt-3" />
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={handleCreate} disabled={!canCreate || create.isPending}>{create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Create and continue</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AreaMetric({ label, value, icon: Icon, tone = 'default', to }: {
  label: string;
  value: string | number;
  icon: typeof Boxes;
  tone?: 'default' | 'success' | 'warning';
  to?: string;
}) {
  const classes = 'flex min-h-24 items-center gap-3 border-b border-mt-border p-4 last:border-b-0 sm:[&:nth-child(3)]:border-b-0 lg:border-b-0';
  const content = (
    <>
      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tone === 'success' ? 'bg-mt-50 text-mt-accent' : tone === 'warning' ? 'bg-amber-50 text-amber-800' : 'bg-mt-surface-sunken text-mt-ink-muted')}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1"><p className="text-2xl font-semibold text-mt-ink">{value}</p><p className="mt-1.5 text-xs font-medium text-mt-ink-muted">{label}</p></div>
      {to && <ChevronRight className="h-5 w-5 shrink-0 text-mt-ink-subtle" />}
    </>
  );

  if (to) {
    return <Link to={to} className={cn(classes, 'transition-colors hover:bg-mt-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mt-accent')}>{content}</Link>;
  }
  return <div className={classes}>{content}</div>;
}

function ActionLink({ to, icon, label }: { to: string; icon: typeof Bot | ReactNode; label: string }) {
  return (
    <Link to={to} className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5">
      <PremiumIconTile icon={icon} />
      <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">{label}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
    </Link>
  );
}

function serviceReadiness(service: AutonomyServiceRow, hasPlan: boolean, hasCanvas: boolean, design: ServiceDesignOutstanding) {
  return guidedReadiness({
    hasOutcome: Boolean(service.outcome || service.description),
    sourceCount: service.source_count,
    systemCount: service.system_count,
    hasPlan,
    procedureCount: service.procedures.length,
    hasCanvas,
    unresolvedDecisionCount: service.unresolved_decision_count,
    unconfirmedAccessCount: design.unconfirmedAccessCount,
    unresolvedVerificationCount: design.unresolvedVerificationCount,
    unconfirmedExperienceCount: design.unconfirmedExperienceCount,
    isLive: service.status === 'live',
  });
}
