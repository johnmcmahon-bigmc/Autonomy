import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronRight, CircleAlert, Loader2, MessageSquareText, Sparkles } from 'lucide-react';
import { PremiumIconTile } from '@/components/autonomy/ui/PremiumServiceComponents';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PrepareExperienceIcon } from '@/components/publicServices/ServiceActionIcons';
import type { AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import { useServiceBuilderContext } from '@/hooks/useServiceCreationJourney';
import { useServiceExperienceDesign } from '@/hooks/useServiceAccessDesign';
import { usePrepareServiceResidentExperiences, type ServiceResidentExperienceResult } from '@/hooks/usePrepareServiceResidentExperiences';
import { useToast } from '@/hooks/use-toast';


interface Props {
  service: AutonomyServiceRow;
  serviceAreaId: string;
  base: string;
}

export function PrepareServiceExperienceAction({ service, serviceAreaId, base }: Props) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<ServiceResidentExperienceResult[]>([]);
  const context = useServiceBuilderContext(service.id);
  const design = useServiceExperienceDesign(service.id);
  const prepare = usePrepareServiceResidentExperiences(serviceAreaId);
  const { toast } = useToast();
  const procedures = context.data?.procedures ?? [];
  const access = design.data?.accessRequirements.filter((item) => item.review_status === 'confirmed') ?? [];
  const interactions = design.data?.interactionRequirements.filter((item) => item.review_status === 'confirmed') ?? [];
  const ready = procedures.length > 0 && interactions.length > 0;

  async function handlePrepare() {
    try {
      const prepared = await prepare.mutateAsync({ serviceId: service.id, procedureIds: procedures.map((procedure: any) => String(procedure.id)) });
      setResults(prepared);
      const succeeded = prepared.filter((item) => item.status === 'prepared').length;
      const failed = prepared.length - succeeded;
      toast({
        title: `${succeeded} Resident Experience draft${succeeded === 1 ? '' : 's'} prepared`,
        description: failed ? `${failed} procedure${failed === 1 ? '' : 's'} need review.` : 'Review every journey before publication.',
        variant: failed && !succeeded ? 'destructive' : 'default',
      });
    } catch (error) {
      toast({ title: 'Resident Experiences could not be prepared', description: error instanceof Error ? error.message : 'Something went wrong.', variant: 'destructive' });
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="autonomy-action-row flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
        <PremiumIconTile icon={<PrepareExperienceIcon />} />
        <span className="min-w-0 flex-1 text-sm font-semibold text-mt-ink">Prepare Experience</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-mt-ink-subtle" />
      </button>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setResults([]); }}>

        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Prepare the Resident Experience</DialogTitle>
            <DialogDescription>
              Compile each procedure using the approved Canvas, policy model, confirmed service interactions and capability-specific access requirements.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <Prerequisite label="Procedures" ready={procedures.length > 0} detail={procedures.length ? `${procedures.length} procedure${procedures.length === 1 ? '' : 's'} will be compiled` : 'Generate or attach a procedure first'} />
            <Prerequisite label="Resident components" ready={interactions.length > 0} detail={interactions.length ? `${interactions.length} confirmed component${interactions.length === 1 ? '' : 's'}` : 'Confirm the proposed resident interactions first'} />
            <Prerequisite label="Data and action access" ready={access.length > 0} detail={access.length ? `${access.length} capability-specific requirement${access.length === 1 ? '' : 's'}` : 'No protected resident capability is currently confirmed; the existing compiler safeguards still apply'} optional />

            <div className="rounded-ds-12 border border-mt-accent/20 bg-mt-50 p-4">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 h-5 w-5 text-mt-accent" />
                <div><p className="text-sm font-semibold text-mt-ink">Minimum-sufficient interaction</p><p className="mt-1 text-xs leading-5 text-mt-ink-muted">The compiler prefers retrieve, confirm, derive, evidence, staff or human review before asking the resident. Authentication begins at the lowest practical level and steps up only before a protected capability.</p></div>
              </div>
            </div>

            {results.length > 0 && (
              <div className="rounded-ds-12 border border-mt-border bg-mt-surface-sunken p-4">
                <p className="text-sm font-semibold text-mt-ink">Compilation results</p>
                <ul className="mt-3 space-y-2">
                  {results.map((result) => {
                    const procedure = procedures.find((item: any) => String(item.id) === result.procedureId);
                    return (
                      <li key={result.procedureId} className="flex items-start gap-3 rounded-ds-10 border border-mt-border bg-white p-3">
                        {result.status === 'prepared' ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-mt-accent" /> : <CircleAlert className="mt-0.5 h-4 w-4 text-destructive" />}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-mt-ink">{String(procedure?.name || result.procedureId || "")}</p>
                          <p className="mt-1 text-xs text-mt-ink-muted">
                            {result.status === 'prepared'
                              ? `${result.questions ?? 0} resident question${result.questions === 1 ? '' : 's'} · ${result.readinessScore ?? 0}% readiness · ${result.errors ?? 0} blocking issue${result.errors === 1 ? '' : 's'}` as string
                              : String(result.message ?? "")}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <DialogFooter className="sm:justify-between">
            <Button variant="ghost" asChild><Link to={`${base}/procedures`}>Review in Procedures<ChevronRight className="ml-1 h-4 w-4" /></Link></Button>
            <div className="flex gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Close</Button><Button onClick={handlePrepare} disabled={!ready || prepare.isPending}>{prepare.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PrepareExperienceIcon className="mr-2 h-4 w-4" />}Prepare drafts</Button></div>
          </DialogFooter>

        </DialogContent>
      </Dialog>
    </>
  );
}

function Prerequisite({ label, ready, detail, optional = false }: { label: string; ready: boolean; detail: string; optional?: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-ds-10 border border-mt-border bg-white p-3">
      {ready || optional ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-mt-accent" /> : <CircleAlert className="mt-0.5 h-4 w-4 text-amber-800" />}
      <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><p className="text-sm font-semibold text-mt-ink">{label}</p><Badge variant="outline" className={ready || optional ? 'border-mt-accent/25 bg-mt-50 text-mt-accent' : 'border-amber-300 bg-amber-50 text-amber-900'}>{ready ? 'Ready' : optional ? 'Optional' : 'Required'}</Badge></div><p className="mt-1 text-xs text-mt-ink-muted">{detail}</p></div>
    </div>
  );
}
