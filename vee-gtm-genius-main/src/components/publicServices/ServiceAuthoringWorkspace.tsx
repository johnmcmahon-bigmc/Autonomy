import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpenCheck, Check, ChevronDown, ChevronRight, CircleAlert,
  Database, FileText, KeyRound, Loader2, Plus, Search, SlidersHorizontal, Sparkles, Trash2, Upload, Workflow, X,
} from 'lucide-react';

import { AddSourceModal } from '@/components/publicServices/AddSourceModal';
import { ServiceDesignReview, useServiceDesignReview } from '@/components/publicServices/ServiceDesignSections';
import { ServiceDesignerDisclosure, ServiceDesignerSummary, ServiceTechnicalRationale } from '@/components/publicServices/ServiceDesignerSummary';
import { ServicePublishToPreview } from '@/components/publicServices/ServicePublishToPreview';
import { ServiceResidentExperienceEditor } from '@/components/publicServices/ServiceResidentExperienceEditor';
import { GenerationActivity } from '@/components/publicServices/GenerationActivity';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { PUBLIC_SERVICE_CONNECTORS, type PublicServiceConnector } from '@/data/publicServiceConnectorCatalogue';
import { serviceCapabilitiesForConnector } from '@/data/serviceCapabilityCatalogue';
import { usePublicSectorIntegrations } from '@/hooks/usePublicSectorIntegrations';
import { usePublicSectorConnectorConnections } from '@/hooks/usePublicSectorConnectorConnections';
import { integrationIcons } from '@/lib/integrationIcons';
import { ConnectedCornerBadge } from '@/components/publicServices/ConnectorShared';
import type { ServiceAreaRow } from '@/hooks/useServiceAreas';
import { useKnowledgeSources, type KnowledgeSourceRow } from '@/hooks/useKnowledgeSources';
import { useUpdateAutonomyService, type AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import {
  useDesignAutonomyService,
  useLinkServiceSource,
  useRemoveServiceSystem,
  useResolveServiceDecision,
  useServiceBuilderContext,
  useUnlinkServiceSource,
  useUpsertServiceSystem,
  type ServiceBuilderDecision,
  type ServiceBuilderSystem,
  type ServicePlan,
} from '@/hooks/useServiceCreationJourney';
import {
  usePrepareProcedureResidentExperience,
  useProcedureResidentExperience,
  usePublishProcedureResidentExperience,
} from '@/hooks/useProcedureResidentExperience';
import { useToast } from '@/hooks/use-toast';
import { formatRecommendation } from '@/lib/servicePlanPresentation';
import {
  guidedReadiness,
  MOBILE_SHEET_CLASSES,
  normaliseServiceSetupStage,
  SERVICE_SETUP_STAGES,
  type LegacyServiceSetupStageId,
  type ServiceSetupStageId,
} from '@/lib/serviceSetupLanguage';
import { cn } from '@/lib/utils';
import mountainsAsset from '@/assets/made-tech-mountains.jpg.asset.json';

type Step = ServiceSetupStageId;

const SERVICE_DESIGN_GENERATION_STEPS = [
  { key: 'guidance', label: 'Read the outcome and governing guidance' },
  { key: 'procedure', label: 'Resolve Procedure inputs and operational boundaries' },
  { key: 'systems', label: 'Check connectors, capabilities and available data' },
  { key: 'design', label: 'Design stages, information, rules and deadlines' },
  { key: 'resident', label: 'Design resident-facing requirements and communications' },
  { key: 'review', label: 'Review the complete Service Design for readiness' },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  service: AutonomyServiceRow | null;
  area: ServiceAreaRow;
  base: string;
  initialStage?: Step | LegacyServiceSetupStageId;
}

export function GuidedServiceSetupSheet({ open, onOpenChange, service, area, base, initialStage }: Props) {
  const [step, setStep] = useState<Step>(normaliseServiceSetupStage(initialStage));
  const contextQuery = useServiceBuilderContext(service?.id);
  const context = contextQuery.data;
  const plan = context?.latest_generation?.service_plan ?? (service?.setup_state?.servicePlan as ServicePlan | undefined);

  useEffect(() => {
    if (open) setStep(normaliseServiceSetupStage(initialStage));
  }, [open, initialStage]);

  return (
    <Sheet open={open} onOpenChange={(next) => { onOpenChange(next); if (!next) setStep('outcome'); }}>
      <SheetContent data-service-surface="builder" side="right" className={cn('w-full p-0 sm:max-w-[960px] xl:max-w-[1180px]', MOBILE_SHEET_CLASSES.shell)}>
        {service && (
          <>
            <SheetHeader className={cn('border-b border-mt-border/60 bg-white px-5 py-5 text-left sm:px-7', MOBILE_SHEET_CLASSES.header)}>
              <div className="flex items-start gap-3 pr-10">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-ds-12 border border-mt-border/60 bg-white"><img src={mountainsAsset.url} alt="" className="h-6 w-6 object-contain" /></span>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-mt-accent">{area.name} Service</p><SheetTitle className="mt-1 text-2xl">{service.name}</SheetTitle><p className="mt-2 max-w-3xl text-sm leading-6 text-mt-ink-muted">{service.outcome || service.description}</p></div>
              </div>
            </SheetHeader>

            <StageNav service={service} context={context} plan={plan} step={step} onStep={setStep} />

            <div className={cn('p-4 sm:p-7', MOBILE_SHEET_CLASSES.content)}>
              {contextQuery.isLoading || !context ? <Loading label="Loading Service workspace…" large /> : (
                <>
                  {step === 'outcome' && <Outcome service={service} area={area} context={context} onStep={setStep} />}
                  {step === 'training' && <Training serviceId={service.id} area={area} linked={context.sources} />}
                  {step === 'connectors' && <Connectors serviceId={service.id} areaDomain={area.domain} selected={context.systems} />}
                  {step === 'procedure' && <Procedure procedures={context.procedures} base={base} serviceAreaId={area.id} onStep={setStep} />}
                  {step === 'designer' && <ServiceDesigner service={service} serviceId={service.id} sources={context.sources} procedures={context.procedures} decisions={context.decisions} plan={plan} generation={context.latest_generation} />}
                  {step === 'resident' && <ServiceResidentExperienceEditor serviceAreaId={area.id} procedures={context.procedures} />}
                  {step === 'publish' && <ServicePublishToPreview service={service} serviceAreaId={area.id} procedures={context.procedures} onNavigate={setStep} />}
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function StageNav({ service, context, plan, step, onStep }: {
  service: AutonomyServiceRow;
  context: ReturnType<typeof useServiceBuilderContext>['data'];
  plan?: ServicePlan;
  step: Step;
  onStep: (step: Step) => void;
}) {
  const review = useServiceDesignReview(service);
  const readiness = guidedReadiness({
    hasOutcome: Boolean(service.outcome || service.description),
    sourceCount: context?.sources.length ?? 0,
    systemCount: context?.systems.length ?? 0,
    hasPlan: Boolean(plan),
    procedureCount: context?.procedures.length ?? 0,
    hasCanvas: service.procedures.some((procedure) => procedure.canvas_node_count > 1),
    unresolvedDecisionCount: context?.decisions.filter((decision) => !['confirmed', 'superseded'].includes(decision.status)).length ?? 0,
    unconfirmedAccessCount: review.outstanding.unconfirmedAccessCount,
    unresolvedVerificationCount: review.outstanding.unresolvedVerificationCount,
    unconfirmedExperienceCount: review.outstanding.unconfirmedExperienceCount,
    isLive: service.status === 'live',
  });
  const outstanding = new Map(readiness.stages.map((stage) => [stage.id, stage.outstanding.length]));
  return (
    <nav className={cn('overflow-x-auto bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-7', MOBILE_SHEET_CLASSES.nav)} aria-label="Service authoring">
      <div className="inline-flex min-w-max items-center gap-1 rounded-full border border-mt-border/60 bg-white p-1 shadow-[0_6px_18px_rgba(23,59,50,0.06)]">
        {SERVICE_SETUP_STAGES.map((stage) => {
          const count = outstanding.get(stage.id) ?? 0;
          const active = step === stage.id;
          return <button key={stage.id} type="button" onClick={() => onStep(stage.id)} aria-current={active ? 'page' : undefined} className={cn('flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors', active ? 'bg-mt-accent !text-white [&>*]:!text-white' : 'text-mt-ink-muted hover:bg-mt-surface-sunken hover:text-mt-ink')} style={active ? { color: '#ffffff', WebkitTextFillColor: '#ffffff' } : undefined}>{stage.label}{count > 0 && <span style={{ color: '#ffffff', WebkitTextFillColor: '#ffffff' }} className={cn('flex h-6 min-w-6 items-center justify-center rounded-[5px] px-1.5 text-xs font-semibold', active ? 'bg-white/20' : 'bg-mt-accent')}>{count}</span>}</button>;
        })}
      </div>
    </nav>
  );
}

function Outcome({ service, area, context, onStep }: {
  service: AutonomyServiceRow;
  area: ServiceAreaRow;
  context: NonNullable<ReturnType<typeof useServiceBuilderContext>['data']>;
  onStep: (step: Step) => void;
}) {
  const updateService = useUpdateAutonomyService(area.id);
  const { toast } = useToast();
  const [outcome, setOutcome] = useState(service.outcome || service.description || '');
  useEffect(() => { setOutcome(service.outcome || service.description || ''); }, [service.id, service.outcome, service.description]);
  const dirty = outcome.trim() !== (service.outcome || service.description || '').trim();
  async function saveOutcome() {
    try { await updateService.mutateAsync({ serviceId: service.id, patch: { outcome: outcome.trim() } }); toast({ title: 'Service outcome saved' }); }
    catch (error) { toast({ title: 'Service outcome could not be saved', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); }
  }
  return (
    <div className="space-y-5">
      <Intro icon={Sparkles} title="Define the outcome first" description="Outcome, Training & Guidance, Connectors and Procedure are the governed inputs. Autonomy then creates the Service design and Resident Experience." />
      <Card className="border border-mt-border/60 bg-white p-5 shadow-card"><Label htmlFor="service-outcome-editor">What should this Service achieve?</Label><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Describe the completed public-service outcome, not a screen, form or workflow.</p><Textarea id="service-outcome-editor" value={outcome} onChange={(event) => setOutcome(event.target.value)} className="mt-3 min-h-28 bg-white" /><div className="mt-3 flex justify-end"><Button variant="outline" onClick={() => void saveOutcome()} disabled={!dirty || outcome.trim().length < 10 || updateService.isPending}>{updateService.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save outcome</Button></div></Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><SetupButton label="Training & Guidance" value={`${context.sources.length} linked`} complete={context.sources.length > 0} onClick={() => onStep('training')} /><SetupButton label="Connectors" value={`${context.systems.length + 1} included`} complete onClick={() => onStep('connectors')} /><SetupButton label="Procedure" value={context.procedures.length ? `${context.procedures.length} linked` : 'Not linked'} complete={context.procedures.length > 0} onClick={() => onStep('procedure')} /><SetupButton label="Service Designer" value={context.latest_generation?.service_plan ? 'Generated' : 'Not generated'} complete={Boolean(context.latest_generation?.service_plan)} onClick={() => onStep('designer')} /></div>
    </div>
  );
}

function Training({ serviceId, area, linked }: { serviceId: string; area: ServiceAreaRow; linked: any[] }) {
  const { data: available, isLoading } = useKnowledgeSources(area.id);
  const link = useLinkServiceSource(serviceId);
  const unlink = useUnlinkServiceSource(serviceId);
  const [addOpen, setAddOpen] = useState(false);
  const linkedIds = new Set(linked.map((source) => source.id));
  const { toast } = useToast();
  async function toggle(source: KnowledgeSourceRow) {
    try { if (linkedIds.has(source.id)) await unlink.mutateAsync(source.id); else await link.mutateAsync({ documentId: source.id, applicability: 'governing' }); }
    catch (error) { toast({ title: 'Training & Guidance could not be updated', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); }
  }
  return (
    <div className="space-y-5">
      <Intro icon={BookOpenCheck} title="Training & Guidance" description="Only linked governing material is treated as Service truth by Service Architect." action={<Button onClick={() => setAddOpen(true)}><Upload className="mr-2 h-4 w-4" />Add document</Button>} />
      <Card className="overflow-hidden border border-mt-border/60 bg-white shadow-card">{isLoading ? <Loading label="Loading Training & Guidance…" /> : !available?.length ? <Empty icon={FileText} title="No Training & Guidance yet" detail="Add the first governing document." action={<Button onClick={() => setAddOpen(true)}><Plus className="mr-2 h-4 w-4" />Add document</Button>} /> : <ul className="divide-y divide-mt-border">{available.map((source) => { const selected = linkedIds.has(source.id); return <li key={source.id}><button type="button" onClick={() => void toggle(source)} className="flex w-full items-start gap-4 px-4 py-4 text-left hover:bg-mt-surface-sunken"><span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-ds-6 border', selected ? 'border-mt-accent bg-mt-accent text-white' : 'border-mt-border/60 bg-white')}>{selected && <Check className="h-4 w-4" />}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-mt-ink">{source.title}</p><p className="mt-1 text-xs text-mt-ink-muted">{humanise(source.document_type)} · {source.source_publisher || 'Authority not set'} · {source.indexing_status === 'indexed' ? 'Ready' : humanise(source.indexing_status)}</p></div><Badge variant="outline" className={selected ? 'border-mt-accent/30 bg-white text-mt-accent' : ''}>{selected ? 'Governs Service' : 'Not linked'}</Badge></button></li>; })}</ul>}</Card>
      <AddSourceModal open={addOpen} onOpenChange={setAddOpen} serviceAreaId={area.id} serviceAreaName={area.name} serviceAreaDomain={area.domain as any} accent={area.accent} />
    </div>
  );
}

function Connectors({ serviceId, areaDomain, selected }: { serviceId: string; areaDomain: string; selected: ServiceBuilderSystem[] }) {
  const [query, setQuery] = useState('');
  const [connector, setConnector] = useState<PublicServiceConnector | null>(null);
  const selectedMap = new Map(selected.map((system) => [system.connector_id, system]));
  const { data: integrations } = usePublicSectorIntegrations();
  const { connectedConnectorIds } = usePublicSectorConnectorConnections();
  const connected = new Set([...(integrations ?? []).filter((item) => item.status === 'connected').map((item) => item.integration_type as string), ...connectedConnectorIds, 'autonomy_cases']);
  const autonomy = PUBLIC_SERVICE_CONNECTORS.find((item) => item.id === 'autonomy_cases');
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const candidates = PUBLIC_SERVICE_CONNECTORS.filter((item) => item.id !== 'autonomy_cases').filter((item) => item.domain === areaDomain || item.essential || item.categories.includes('notifications_comms') || item.categories.includes('payments')).filter((item) => !q || `${item.name} ${item.vendor} ${item.readObjects.join(' ')} ${item.writeObjects.join(' ')}`.toLowerCase().includes(q));
    return candidates.sort((a, b) => Number(connected.has(b.id)) - Number(connected.has(a.id)) || Number(selectedMap.has(b.id)) - Number(selectedMap.has(a.id)) || Number(b.essential) - Number(a.essential));
  }, [areaDomain, query, selected, integrations, connectedConnectorIds]);
  const inService = list.filter((item) => selectedMap.has(item.id));
  const available = list.filter((item) => !selectedMap.has(item.id));
  return <div className="space-y-5">
    <Intro icon={Database} title="Connectors" description="Choose the applications this Service may read from or update. Autonomy is included by default." />
    <div className="space-y-3"><p className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-mt-ink-muted">Connectors in use</p><div className="grid gap-4 lg:grid-cols-2">
      {autonomy && <ConnectorServiceCard item={autonomy} existing={{ connector_id: 'autonomy_cases' } as ServiceBuilderSystem} status="Default" onClick={() => setConnector(autonomy)} />}
      {inService.map((item) => <ConnectorServiceCard key={item.id} item={item} existing={selectedMap.get(item.id)} status={connected.has(item.id) ? 'Connected' : 'In use'} onClick={() => setConnector(item)} />)}
    </div></div>
    <label className="relative block max-w-xl"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mt-ink-subtle" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search connectors, records or actions…" className="pl-9" /></label>
    <div className="space-y-3"><p className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-mt-ink-muted">Available connectors</p><div className="grid gap-4 lg:grid-cols-2">{available.map((item) => <ConnectorServiceCard key={item.id} item={item} status={(item as { comingSoon?: boolean }).comingSoon ? 'Coming soon' : connected.has(item.id) ? 'Connected' : 'Available'} onClick={() => setConnector(item)} />)}</div></div>
    <ConfigureServiceConnector serviceId={serviceId} connector={connector} existing={connector ? selectedMap.get(connector.id) : undefined} connected={connector ? connected.has(connector.id) : false} onClose={() => setConnector(null)} />
  </div>;
}

function ConnectorServiceCard({ item, existing, status, onClick }: { item: PublicServiceConnector; existing?: ServiceBuilderSystem; status: string; onClick: () => void }) {
  const logo = integrationIcons[item.iconKey] || integrationIcons[item.name];
  const capabilities = serviceCapabilitiesForConnector(item.id);
  const interactiveCount = capabilities.filter((capability) => capability.contexts.includes('interactive')).length;
  const workflowCount = capabilities.filter((capability) => capability.contexts.includes('workflow')).length;
  const roleDescription = existing?.role_description?.trim();
  return <Card className="relative overflow-hidden rounded-ds-16 border border-mt-border/60 bg-white p-0 shadow-card">
    <ConnectedCornerBadge label={status.toUpperCase()} color="#3978C5" />
    <div className="p-5 pt-12 sm:p-6 sm:pt-12">
      <div className="flex items-start gap-4 pr-20">{logo ? <img src={logo} alt="" className="h-14 w-14 shrink-0 rounded-ds-12 border border-mt-border/60 bg-white object-contain p-2 shadow-sm" /> : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-ds-12 border border-mt-border/60 bg-white text-mt-accent shadow-sm"><Database className="h-6 w-6" /></span>}<div className="min-w-0 pt-0.5"><p className="text-lg font-semibold leading-tight text-mt-ink">{item.name}</p><p className="mt-1 text-sm text-mt-ink-muted">{item.vendor}</p></div></div>
      <div className="mt-5 border-t border-mt-border/60 pt-4"><ConnectorDataRow icon={BookOpenCheck} label="Reads" values={item.readObjects.slice(0, 5)} empty="No declared records" /><ConnectorDataRow icon={Workflow} label="Updates" values={item.writeObjects.slice(0, 4)} empty="No declared records" /></div>
      {capabilities.length > 0 && <div className="mt-4 flex items-center gap-3 border-t border-mt-border/60 pt-4"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8F1FC] text-[#285F9F]"><Check className="h-4 w-4" /></span><p className="text-sm font-semibold text-mt-ink">{interactiveCount} interactive · {workflowCount} workflow capabilities</p></div>}
      {roleDescription && <div className="mt-4 rounded-ds-12 border border-[#AFC9E8] bg-white px-4 py-3"><p className="text-sm font-semibold text-[#285F9F]">How this app will be used</p><p className="mt-1.5 text-sm leading-6 text-mt-ink">{roleDescription}</p></div>}
      <Button size="sm" variant={existing ? 'outline' : 'default'} className={cn('mt-4 w-full min-h-11 text-sm font-semibold', existing && 'justify-between border-[#AFC9E8] text-[#285F9F] hover:bg-[#F4F8FD] hover:text-[#285F9F]')} onClick={onClick} disabled={(item as { comingSoon?: boolean }).comingSoon}>{existing ? <>{roleDescription ? 'Edit how this app will be used' : 'How this app will be used'}<ChevronRight className="h-4 w-4" /></> : 'Add connector'}</Button>
    </div>
  </Card>;
}

function ConnectorDataRow({ icon: Icon, label, values, empty }: { icon: typeof Database; label: string; values: readonly string[]; empty: string }) { return <div className="grid grid-cols-[auto_5.5rem_1fr] items-start gap-3 py-2.5 first:pt-0 last:pb-0"><span className="flex h-9 w-9 items-center justify-center rounded-ds-10 bg-[#E8F1FC] text-[#285F9F]"><Icon className="h-4 w-4" /></span><span className="pt-1.5 text-sm font-semibold text-[#285F9F]">{label}</span><span className="border-l border-mt-border/60 pl-4 pt-1.5 text-sm leading-6 text-mt-ink">{values.length ? values.join(', ') : empty}</span></div>; }

function ConfigureServiceConnector({ serviceId, connector, existing, connected, onClose }: { serviceId: string; connector: PublicServiceConnector | null; existing?: ServiceBuilderSystem; connected: boolean; onClose: () => void }) {
  const upsert = useUpsertServiceSystem(serviceId); const remove = useRemoveServiceSystem(serviceId); const [role, setRole] = useState(''); const { toast } = useToast(); const capabilities = connector ? serviceCapabilitiesForConnector(connector.id) : [];
  function populate() { if (!connector) return; setRole(existing?.role_description || `${connector.name} provides ${connector.readObjects.slice(0, 4).join(', ') || 'Service data'}${connector.writeObjects.length ? ` and supports updates to ${connector.writeObjects.slice(0, 3).join(', ')}` : ''}.`); }
  async function save() { if (!connector || connector.id === 'autonomy_cases') return onClose(); try { await upsert.mutateAsync({ connectorId: connector.id, roleDescription: role, datasets: [...connector.readObjects, ...connector.writeObjects].map((name) => ({ name })), capabilities: capabilities.length ? capabilities.map((capability) => ({ name: capability.key, direction: capability.direction === 'read' ? 'read' : 'write', runtimeConfirmed: connected, contexts: capability.contexts, outputs: capability.outputs, dependencies: capability.dependencies ?? [] })) : connector.actions.map((action) => ({ name: action.name, direction: action.write ? 'write' : 'read', runtimeConfirmed: connected })), residentRuntime: capabilities.some((capability) => capability.contexts.includes('interactive')), procedureRuntime: true, staffRuntime: true }); toast({ title: `${connector.name} saved` }); onClose(); } catch (error) { toast({ title: 'Connector could not be saved', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); } }
  async function removeSelected() { if (!connector) return; try { await remove.mutateAsync(connector.id); toast({ title: `${connector.name} removed from Service` }); onClose(); } catch (error) { toast({ title: 'Connector could not be removed', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' }); } }
  return <Dialog open={Boolean(connector)} onOpenChange={(open) => { if (open) populate(); else onClose(); }}><DialogContent className="sm:max-w-3xl">{connector && <><DialogHeader><DialogTitle>{connector.id === 'autonomy_cases' ? 'Autonomy is included' : `Use ${connector.name}`}</DialogTitle><DialogDescription>{connector.id === 'autonomy_cases' ? 'Autonomy provides native case, task, decision, evidence and audit capabilities for every Service.' : 'Describe how this app should contribute to this Service. Service Designer uses this as governed connector context.'}</DialogDescription></DialogHeader><div className="space-y-4 py-2">{connector.id !== 'autonomy_cases' && <div><Label htmlFor="connector-role">How will this app be used?</Label><Textarea id="connector-role" value={role} onChange={(event) => setRole(event.target.value)} className="mt-2 min-h-24" /></div>}<div className="grid gap-3 sm:grid-cols-2"><Capability title="Can read" values={connector.readObjects} /><Capability title="Can update" values={connector.writeObjects} /></div>{capabilities.length > 0 && <div><p className="text-sm font-semibold text-mt-ink">Shipped service capabilities</p><div className="mt-2 space-y-2">{capabilities.map((capability) => <div key={capability.key} className="rounded-ds-10 border border-mt-border/60 bg-mt-surface-sunken p-3"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-medium text-mt-ink">{capability.label}</p>{capability.contexts.map((context) => <Badge key={context} variant="outline">{context}</Badge>)}</div><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{capability.description}</p></div>)}</div></div>}</div><DialogFooter className="sm:justify-between">{existing && connector.id !== 'autonomy_cases' ? <Button variant="ghost" className="text-destructive" onClick={() => void removeSelected()}><Trash2 className="mr-2 h-4 w-4" />Remove connector</Button> : <span />}<div className="flex gap-2"><Button variant="outline" onClick={onClose}>Close</Button>{connector.id !== 'autonomy_cases' && <Button onClick={() => void save()} disabled={!role.trim() || upsert.isPending}>{existing ? 'Save changes' : 'Add connector'}</Button>}</div></DialogFooter></>}</DialogContent></Dialog>;
}
function Capability({ title, values }: { title: string; values: readonly string[] }) { return <div className="rounded-ds-10 border border-mt-border/60 bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wide text-mt-ink-muted">{title}</p><p className="mt-2 text-sm leading-6 text-mt-ink">{values.length ? values.join(', ') : 'None declared'}</p></div>; }

function Procedure({ procedures, base, serviceAreaId, onStep }: { procedures: Array<Record<string, unknown>>; base: string; serviceAreaId: string; onStep: (step: Step) => void }) {
  const linkedProcedure = procedures.find((value) => Boolean((value as any).is_primary)) ?? procedures[0];
  const linkedProcedureId = linkedProcedure ? String((linkedProcedure as any).id ?? '') : '';
  const linkedProcedureAction = linkedProcedureId
    ? <Button asChild><Link to={`${base}/procedures/${linkedProcedureId}/canvas`}>{procedures.length === 1 ? 'View linked Procedure' : 'View primary Procedure'}<ChevronRight className="ml-1 h-4 w-4" /></Link></Button>
    : undefined;
  return (
    <div className="space-y-5">
      <Intro icon={Workflow} title="Procedure" description="Review the operational Procedure and publish its input contract before Service Designer runs. The contract defines what any caller must supply; Resident Experience later decides how those inputs are acquired." action={linkedProcedureAction} />
      {!procedures.length ? <Empty icon={Workflow} title="No Procedure linked" detail="Create or link the operational Procedure first. Service Architect should not invent a resident journey before it knows the Procedure inputs." action={<Button asChild><Link to={`${base}/procedures`}>Create or link Procedure</Link></Button>} /> : <div className="space-y-3">{procedures.map((value, index) => <ProcedureInputContractCard key={String((value as any).id ?? index)} row={value as any} serviceAreaId={serviceAreaId} onStep={onStep} />)}</div>}
    </div>
  );
}

function ProcedureInputContractCard({ row, serviceAreaId, onStep }: { row: any; serviceAreaId: string; onStep: (step: Step) => void }) {
  const query = useProcedureResidentExperience(String(row.id));
  const prepare = usePrepareProcedureResidentExperience(serviceAreaId);
  const publish = usePublishProcedureResidentExperience(serviceAreaId);
  const { toast } = useToast();
  const experience = query.data;
  const publishedContract = row.invocation_contract?.contract ? row.invocation_contract : (experience?.hasPublishedContract ? { version: experience.contractVersion, contract: experience.contract } : null);
  const factCount = experience?.facts.length ?? (Array.isArray(publishedContract?.contract?.requiredFacts) ? publishedContract.contract.requiredFacts.length : 0);
  const blockers = experience?.readiness.errors.length ?? 0;

  async function prepareInputs() {
    try {
      await prepare.mutateAsync({ procedureId: String(row.id), force: true, trigger: experience?.hasPublishedContract ? 'manual_regenerate' : 'initial' });
      toast({ title: 'Procedure inputs prepared', description: 'Review the proposed inputs, then publish the contract before Service Designer runs.' });
    } catch (error) {
      toast({ title: 'Procedure inputs could not be prepared', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  async function publishInputs() {
    if (!experience) return;
    try {
      const result = await publish.mutateAsync(experience);
      toast({ title: `Procedure inputs published · v${result.version}`, description: `${factCount} semantic input${factCount === 1 ? '' : 's'} are now available to Service Designer.` });
    } catch (error) {
      toast({ title: 'Procedure inputs could not be published', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return <Card className="border border-mt-border/60 bg-white p-5 shadow-card">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-base font-semibold text-mt-ink">{row.name || row.procedure_key || 'Procedure'}</p><p className="mt-1 text-sm leading-6 text-mt-ink-muted">{row.purpose || row.description || 'Operational Procedure linked to this Service.'}</p></div>
      <div className="flex gap-2">{row.is_primary && <Badge variant="outline">Primary</Badge>}<Badge variant={publishedContract ? 'default' : 'outline'}>{publishedContract ? `Inputs ready · v${publishedContract.version ?? '?'}` : 'Inputs needed'}</Badge></div>
    </div>
    {query.isLoading ? <div className="mt-4 flex items-center gap-2 text-xs text-mt-ink-muted"><Loader2 className="h-4 w-4 animate-spin" />Checking Procedure inputs…</div> : <div className="mt-4 rounded-ds-10 border border-mt-border/60 bg-mt-surface-sunken p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-mt-ink">Procedure input contract</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">{publishedContract ? `${factCount} semantic input${factCount === 1 ? '' : 's'} define what the Service must supply.` : experience?.draftId ? `${factCount} inputs proposed · ${blockers} blocking issue${blockers === 1 ? '' : 's'}.` : 'Prepare the inputs from the Procedure Canvas, case schema and governed decisions.'}</p></div><div className="flex flex-wrap gap-2">{!publishedContract && !experience?.draftId && <Button size="sm" variant="outline" onClick={() => void prepareInputs()} disabled={!experience?.canGenerate || prepare.isPending}>{prepare.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Prepare Procedure inputs</Button>}{!publishedContract && experience?.draftId && blockers === 0 && <Button size="sm" onClick={() => void publishInputs()} disabled={publish.isPending}>{publish.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Publish Procedure inputs</Button>}{experience?.draftId && <Button size="sm" variant="outline" onClick={() => onStep('resident')}>{blockers ? 'Review input issues' : 'Review inputs'}</Button>}{publishedContract && <Button size="sm" variant="outline" onClick={() => onStep('resident')}>Review inputs</Button>}</div></div>
      {!publishedContract && experience && !experience.canGenerate && <p className="mt-3 text-xs text-amber-900">This Procedure does not yet expose enough operational context to compile an input contract. Complete its Canvas or case mapping first.</p>}
    </div>}
  </Card>;
}

function ServiceDesigner({ service, serviceId, sources, procedures, decisions, plan, generation }: {
  service: AutonomyServiceRow;
  serviceId: string;
  sources: any[];
  procedures: Array<Record<string, unknown>>;
  decisions: ServiceBuilderDecision[];
  plan?: ServicePlan;
  generation: any;
}) {
  const design = useDesignAutonomyService(serviceId);
  const { toast } = useToast();
  const [instruction, setInstruction] = useState('');
  const [generationDialogOpen, setGenerationDialogOpen] = useState(false);
  const hasPublishedProcedureInputs = procedures.length > 0 && procedures.every((value) => Boolean((value as any).invocation_contract?.contract));
  const canGenerate = sources.length > 0 && hasPublishedProcedureInputs;
  const generating = design.isPending || generation?.status === 'running' || generation?.status === 'queued';

  async function generate() {
    try {
      const result = await design.mutateAsync(instruction.trim());
      if (result.status === 'failed') throw new Error(result.error || 'The Service design could not be generated.');
      setInstruction('');
      setGenerationDialogOpen(false);
      toast({ title: plan ? 'Service design regenerated' : 'Service design generated', description: 'Autonomy used the linked guidance, connectors and published Procedure input contract.' });
    } catch (error) {
      toast({ title: 'Service design could not be generated', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return (
    <div className="space-y-6">
      <Intro
        icon={KeyRound}
        title="Service Designer"
        description="A single business-readable design across stages, information, decisions, timers, access and communications. Detailed provenance sits behind Technical Rationale rather than crowding the primary scroll."
        action={plan ? <Button onClick={() => setGenerationDialogOpen(true)} disabled={!canGenerate || generating}>Regenerate design</Button> : undefined}
      />
      <Plan sources={sources} procedures={procedures} plan={plan} generation={generation} generating={generating} onGenerate={() => setGenerationDialogOpen(true)} />
      {plan && <ServiceDesignerSummary plan={plan} />}
      {plan && (
        <ServiceDesignerDisclosure
          icon={SlidersHorizontal}
          title="Review detailed access and interaction controls"
          helper="Review the governed access, verification and interaction controls that sit beneath the business-readable Service Design."
        >
          <ServiceDesignReview service={service} />
        </ServiceDesignerDisclosure>
      )}
      {plan && <ServiceTechnicalRationale plan={plan} generation={generation} />}
      {plan && <Decisions serviceId={serviceId} decisions={decisions} />}

      <Dialog open={generationDialogOpen} onOpenChange={setGenerationDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{plan ? 'Regenerate Service Design' : 'Generate Service Design'}</DialogTitle>
            <DialogDescription>{plan ? 'Rebuild the Service Design from the current outcome, governing guidance, connectors and published Procedure inputs.' : 'Create the Service Design from the governed inputs already configured for this Service.'}</DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label htmlFor="architect-local-instructions">Additional instructions <span className="font-normal text-mt-ink-muted">(optional)</span></Label>
            <Textarea id="architect-local-instructions" value={instruction} onChange={(event) => setInstruction(event.target.value)} placeholder="For example: do not ask residents for information the Housing Management System already holds." className="mt-2 min-h-24" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGenerationDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => void generate()} disabled={!canGenerate || generating}>{generating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{plan ? 'Regenerate design' : 'Generate design'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Plan({ sources, procedures, plan, generation, generating, onGenerate }: {
  sources: any[];
  procedures: Array<Record<string, unknown>>;
  plan?: ServicePlan;
  generation: any;
  generating: boolean;
  onGenerate: () => void;
}) {
  const hasPublishedProcedureInputs = procedures.length > 0 && procedures.every((value) => Boolean((value as any).invocation_contract?.contract));
  const canGenerate = sources.length > 0 && hasPublishedProcedureInputs;
  if (generating) return <GenerationActivity title={plan ? 'Regenerating Service Design' : 'Generating Service Design'} detail={plan ? 'The current design remains visible below until the replacement is complete.' : 'Autonomy is building the governed Service Design. This can take a little while with the premium model.'} steps={SERVICE_DESIGN_GENERATION_STEPS} indeterminate />;
  if (generation?.status === 'failed') return <Empty icon={CircleAlert} title="Service design generation failed" detail={generation.error_message || 'The Service design could not be generated.'} action={<Button onClick={onGenerate} disabled={!canGenerate}>Try again</Button>} />;
  const missingMessage = sources.length === 0 ? 'Link at least one governing source before generation.' : !procedures.length ? 'Link a Procedure before generation.' : 'Publish the linked Procedure input contract in the Procedure step before Service Designer runs.';
  if (!plan) return <Empty icon={Sparkles} title="Generate Service Design" detail={canGenerate ? 'Autonomy will turn the governed outcome, guidance, connectors and Procedure inputs into a complete Service Design.' : missingMessage} action={<Button onClick={onGenerate} disabled={!canGenerate}>Generate Service Design</Button>} />;
  if (!canGenerate) return <Card className="border border-amber-300 bg-amber-50 p-4 shadow-none"><p className="text-sm font-semibold text-amber-950">Service Design inputs have changed</p><p className="mt-1 text-xs leading-5 text-amber-900">{missingMessage} The existing design remains visible, but it cannot be regenerated until this is resolved.</p></Card>;
  return null;
}

function Decisions({ serviceId, decisions }: { serviceId: string; decisions: ServiceBuilderDecision[] }) {
  const unresolved = decisions.filter((item) => !['confirmed', 'superseded'].includes(item.status));
  if (!unresolved.length) return null;
  return <div className="space-y-3"><div><h3 className="text-base font-semibold text-mt-ink">Decisions requiring confirmation</h3><p className="mt-1 text-sm text-mt-ink-muted">Accept Autonomy's recommendation, reject it and record an alternative, or mark the item for an accountable governance decision.</p></div>{unresolved.map((decision) => <Decision key={decision.id} serviceId={serviceId} decision={decision} />)}</div>;
}

function Decision({ serviceId, decision }: { serviceId: string; decision: ServiceBuilderDecision }) {
  const resolve = useResolveServiceDecision(serviceId);
  const [custom, setCustom] = useState('');
  const [rejected, setRejected] = useState(false);
  const { toast } = useToast();
  const recommended = formatRecommendation(decision.recommendation);
  const markedForGovernance = decision.status === 'needs_governance';

  async function save(value: string, governance = false) {
    try {
      await resolve.mutateAsync({ decisionId: decision.id, resolution: { value, recommendationRejected: rejected }, needsGovernance: governance });
      if (!governance) setRejected(false);
      toast({
        title: governance ? 'Marked for governance' : 'Decision confirmed',
        description: governance ? 'This decision remains unresolved and will block publishing until an accountable decision is recorded.' : decision.label,
      });
    } catch (error) {
      toast({ title: 'Decision could not be saved', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return <Card className="border border-mt-border/60 bg-white p-5 shadow-card">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h4 className="text-sm font-semibold text-mt-ink">{decision.question}</h4>{decision.rationale && <p className="mt-2 text-sm leading-6 text-mt-ink-muted">{decision.rationale}</p>}</div>
      {markedForGovernance && <Badge variant="outline" className="shrink-0 border-amber-300 bg-amber-50 text-amber-900">Needs governance · blocks publish</Badge>}
    </div>
    {recommended && <div className="mt-3 rounded-ds-10 border border-mt-border/60 border-l-4 border-l-mt-accent bg-mt-surface-sunken p-3"><p className="text-xs font-semibold uppercase tracking-wide text-mt-accent">Autonomy recommends</p><p className="mt-1 text-sm text-mt-ink">{recommended}</p></div>}
    <div className="mt-4 flex flex-wrap gap-2">
      {recommended && <Button size="sm" onClick={() => void save(recommended)} disabled={resolve.isPending}><Check className="mr-1.5 h-4 w-4" />Accept recommendation</Button>}
      {recommended && <Button size="sm" variant="outline" onClick={() => setRejected(true)} disabled={resolve.isPending || rejected}><X className="mr-1.5 h-4 w-4" />Reject recommendation</Button>}
      <Button size="sm" variant="outline" onClick={() => void save('Requires an accountable local governance decision', true)} disabled={resolve.isPending || markedForGovernance}>{markedForGovernance ? 'Marked for governance' : 'Mark for governance'}</Button>
    </div>
    {rejected && <p className="mt-3 rounded-ds-10 border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-950">Recommendation rejected. Record the local decision below, or mark this item for governance. Rejecting the recommendation alone does not resolve the decision.</p>}
    <div className="mt-3 flex flex-col gap-2 sm:flex-row"><Input value={custom} onChange={(event) => setCustom(event.target.value)} placeholder={rejected ? 'What should happen instead?' : 'Enter a different local decision…'} /><Button variant="outline" onClick={() => void save(custom)} disabled={!custom.trim() || resolve.isPending}>Confirm local decision</Button></div>
    <p className="mt-3 text-[11px] leading-5 text-mt-ink-muted"><strong>Mark for governance</strong> records this as unresolved and blocks Publish to Preview until an accountable decision is entered. It does not currently create a task or send a notification.</p>
  </Card>;
}

function SetupButton({ label, value, complete, onClick }: { label: string; value: string; complete: boolean; onClick: () => void }) { return <button type="button" onClick={onClick} className="service-setup-tile flex min-h-20 items-center gap-3 rounded-ds-10 border border-mt-border/60 bg-white px-4 text-left hover:border-mt-accent/35"><span className="service-setup-tile-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-full">{complete ? <Check className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}</span><span><span className="block text-sm font-semibold text-mt-ink">{label}</span><span className="mt-1 block text-xs text-mt-ink-muted">{value}</span></span></button>; }
function Intro({ icon: Icon, title, description, action }: { icon: typeof Database; title: string; description: string; action?: ReactNode }) { return <div className="service-section-hero p-5 sm:p-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div className="flex items-start gap-3"><span className="service-section-hero-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-ds-10"><Icon className="h-5 w-5" /></span><div><h2 className="text-lg font-semibold text-white">{title}</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-white/75">{description}</p></div></div>{action}</div></div>; }
function Empty({ icon: Icon, title, detail, action }: { icon: typeof Database; title: string; detail: string; action?: ReactNode }) { return <Card className="border border-mt-border/60 bg-white px-5 py-12 text-center shadow-card"><Icon className="mx-auto h-7 w-7 text-mt-ink-subtle" /><h2 className="mt-3 text-base font-semibold text-mt-ink">{title}</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-mt-ink-muted">{detail}</p>{action && <div className="mt-5">{action}</div>}</Card>; }
function Loading({ label, large = false }: { label: string; large?: boolean }) { return <div className={cn('flex items-center justify-center gap-3 text-sm text-mt-ink-muted', large ? 'min-h-72' : 'py-10')}><Loader2 className="h-5 w-5 animate-spin text-mt-accent" />{label}</div>; }
function humanise(value: string) { return value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()); }
