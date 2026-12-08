import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight, CircleAlert, Loader2, Workflow } from 'lucide-react';
import { PremiumIconTile } from '@/components/autonomy/ui/PremiumServiceComponents';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { GenerateCanvasIcon } from '@/components/publicServices/ServiceActionIcons';
import { useToast } from '@/hooks/use-toast';
import type { AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import { useActivePolicyDecisionModel } from '@/hooks/usePolicyPacks';
import { useServiceBuilderContext, type ServicePlan } from '@/hooks/useServiceCreationJourney';
import { useGenerateServiceProcedures, type GeneratedServiceProcedureResult } from '@/hooks/useGenerateServiceProcedures';


interface Props {
  service: AutonomyServiceRow;
  serviceAreaId: string;
  base: string;
}

export function GenerateServiceProceduresAction({ service, serviceAreaId, base }: Props) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<GeneratedServiceProcedureResult[]>([]);
  const { data: context } = useServiceBuilderContext(service.id);
  const activeModel = useActivePolicyDecisionModel(serviceAreaId);
  const generate = useGenerateServiceProcedures();
  const { toast } = useToast();
  const plan = context?.latest_generation?.service_plan
    ?? (service.setup_state?.servicePlan as ServicePlan | undefined);
  const proposedCount = plan?.procedures?.length || (plan ? 1 : 0);
  const ready = Boolean(plan && activeModel.data?.policy_pack_id && activeModel.data?.decision_model_id);

  async function handleGenerate() {
    if (!plan) return;
    try {
      const generated = await generate.mutateAsync({
        serviceId: service.id,
        serviceAreaId,
        serviceName: service.name,
        plan,
      });
      setResults(generated);
      const applied = generated.filter((item) => item.status === 'generated').length;
      toast({
        title: applied ? `${applied} suggested procedure${applied === 1 ? '' : 's'} generated` : 'Procedure generation completed',
        description: 'Review every generated flow on the Canvas before publication.',
      });
    } catch (error) {
      toast({ title: 'Procedures could not be generated', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
        <PremiumIconTile icon={<GenerateCanvasIcon />} />
        <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">Generate Canvas</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
      </button>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setResults([]); }}>

        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Generate suggested procedures</DialogTitle>
            <DialogDescription>
              Autonomy will create the proposed procedures and place a governed first flow on each empty Canvas. Existing procedures and Canvases are never overwritten.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <Prerequisite label="Service plan" ready={Boolean(plan)} detail={plan ? `${proposedCount} procedure${proposedCount === 1 ? '' : 's'} proposed` : 'Generate the Service plan first'} />
            <Prerequisite label="Published policy model" ready={Boolean(activeModel.data?.decision_model_id)} detail={activeModel.data ? `${activeModel.data.pack_name} v${activeModel.data.pack_version}` : 'Review and publish the service policy pack first'} />
            <Prerequisite label="Existing Canvas protection" ready detail="Only newly created, empty draft Canvases can receive generated nodes" />

            {results.length > 0 && (
              <div className="rounded-ds-12 border border-mt-border bg-mt-surface-sunken p-4">
                <p className="text-sm font-semibold text-mt-ink">Generation results</p>
                <ul className="mt-3 space-y-2">
                  {results.map((result) => (
                    <li key={result.procedureId} className="flex items-start gap-3 rounded-ds-10 border border-mt-border bg-white p-3">
                      {result.status === 'generated' ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-mt-accent" /> : <CircleAlert className="mt-0.5 h-4 w-4 text-amber-800" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-mt-ink">{result.name}</p>
                        <p className="mt-1 text-xs text-mt-ink-muted">
                          {result.status === 'generated' && `${result.nodeCount} nodes generated`}
                          {result.status === 'already_exists' && 'An attached procedure with this name already exists'}
                          {result.status === 'created_without_canvas' && (result.error || 'Created, but Canvas generation needs review')}
                        </p>
                      </div>
                      <Button size="sm" variant="ghost" asChild><Link to={`${base}/procedures/${result.procedureId}/canvas`}>Canvas<ChevronRight className="ml-1 h-4 w-4" /></Link></Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-ds-12 border border-mt-accent/20 bg-mt-50 p-4">
              <div className="flex items-start gap-3"><Workflow className="mt-0.5 h-5 w-5 text-mt-accent" /><div><p className="text-sm font-semibold text-mt-ink">The Canvas remains authoritative</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">Generated nodes are suggestions with governance provenance. Service designers can inspect, edit, reconnect, lock and test them before approval.</p></div></div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Close</Button>
            <Button onClick={handleGenerate} disabled={!ready || generate.isPending}>
              {generate.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <GenerateCanvasIcon className="mr-2 h-4 w-4" />}
              Generate suggested procedures
            </Button>
          </DialogFooter>

        </DialogContent>
      </Dialog>
    </>
  );
}

function Prerequisite({ label, ready, detail }: { label: string; ready: boolean; detail: string }) {
  return (
    <div className="flex items-start gap-3 rounded-ds-10 border border-mt-border bg-white p-3">
      {ready ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-mt-accent" /> : <CircleAlert className="mt-0.5 h-4 w-4 text-amber-800" />}
      <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><p className="text-sm font-semibold text-mt-ink">{label}</p><Badge variant="outline" className={ready ? 'border-mt-accent/25 bg-mt-50 text-mt-accent' : 'border-amber-300 bg-amber-50 text-amber-900'}>{ready ? 'Ready' : 'Required'}</Badge></div><p className="mt-1 text-xs text-mt-ink-muted">{detail}</p></div>
    </div>
  );
}
