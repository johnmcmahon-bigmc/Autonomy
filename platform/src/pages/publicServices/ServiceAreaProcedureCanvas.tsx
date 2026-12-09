import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@clerk/clerk-react';
import { useQueryClient } from '@tanstack/react-query';
import { ListTree, Loader2, Play } from 'lucide-react';
import { ArrowLeft } from '@/components/icons/ds';
import { Button } from '@/components/ui/button';
import { StarCanvasBuilder } from '@/components/stars/canvas/StarCanvasBuilder';
import { RunConfirmationDialog } from '@/components/stars/RunConfirmationDialog';
import { MobileProcedureOutline } from '@/components/publicServices/MobileProcedureOutline';
import { stubStar } from '@/data/publicSectorTemplates';
import { useServiceArea } from '@/hooks/useServiceAreas';
import { useServiceAreaProcedures, updateProcedureMeta } from '@/hooks/useServiceAreaProcedures';
import { useProcedureAuthoringProfiles } from '@/hooks/useProcedureAuthoringProfiles';
import { useProcedureResidentExperience } from '@/hooks/useProcedureResidentExperience';
import { useStarDefinitions } from '@/hooks/useStarDefinitions';
import type { ServiceSubmissionContext } from '@/components/stars/canvas/serviceSubmissionNode';
import { useToast } from '@/hooks/use-toast';
import type { StarDefinition } from '@/types/stars';
import { cn } from '@/lib/utils';

export default function ServiceAreaProcedureCanvas() {
  const { areaId, procedureId } = useParams<{ areaId: string; procedureId: string }>();
  const navigate = useNavigate();
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { executeStar } = useStarDefinitions();
  const { data: area, isLoading: areaLoading } = useServiceArea(areaId);
  const { data: procedures, isLoading: proceduresLoading } = useServiceAreaProcedures(area?.id);
  const { data: authoringProfiles, isLoading: profilesLoading } = useProcedureAuthoringProfiles(area?.id);
  const { data: residentExperience, isLoading: experienceLoading } = useProcedureResidentExperience(procedureId);
  const [mobileMode, setMobileMode] = useState<'outline' | 'canvas'>('outline');
  const [runDialogOpen, setRunDialogOpen] = useState(false);

  const procedure = procedures?.find((item) => item.id === procedureId);
  const authoringProfile = authoringProfiles?.find((item) => item.procedure_id === procedureId);
  const serviceSubmission = useMemo<ServiceSubmissionContext | null>(() => {
    const invokedBy = authoringProfile?.trigger_config?.invokedBy;
    const enabled = authoringProfile?.relationship === 'service_linked'
      && authoringProfile.trigger_type === 'invoked'
      && (invokedBy === 'service' || invokedBy === 'either');
    if (!enabled || !authoringProfile?.service_id || !procedure) return null;
    const facts = (residentExperience?.facts ?? []).filter((fact) => fact.reviewState !== 'rejected').map((fact) => ({
      key: fact.key,
      label: fact.label || fact.key,
      acquisition: fact.acquisition?.mode ?? (fact.residentAskable === false ? 'staff' : 'ask'),
      valueType: fact.valueType,
      required: fact.blocking !== false,
      conditional: Boolean(fact.requiredWhen && Object.keys(fact.requiredWhen).length || fact.offeredWhen && Object.keys(fact.offeredWhen).length),
      sensitive: fact.sensitive === true || fact.echoPolicy === 'redacted' || fact.echoPolicy === 'hidden',
    }));
    const evidenceCount = facts.filter((fact) => fact.valueType === 'attachment' || fact.valueType === 'evidence' || String(fact.acquisition) === 'evidence').length;
    return {
      enabled: true,
      serviceId: authoringProfile.service_id,
      serviceName: authoringProfile.service_name || 'Linked Service',
      procedureId: procedure.id,
      procedureKey: procedure.procedure_key,
      contractId: residentExperience?.contractId ?? null,
      contractVersion: residentExperience?.contractVersion ?? null,
      assuranceLevel: String(residentExperience?.contract?.requiredAssurance ?? 'anonymous'),
      facts,
      evidenceCount,
      mappingStatus: residentExperience?.hasPublishedContract ? 'ready' : facts.length ? 'incomplete' : 'unpublished',
    };
  }, [authoringProfile, procedure, residentExperience]);
  const backTo = `/public-services/${areaId}/procedures`;

  const star: StarDefinition | null = useMemo(() => {
    if (!procedure) return null;
    const definition = procedure.star_definitions;
    return stubStar({
      id: procedure.star_definition_id,
      name: definition?.name ?? 'Untitled procedure',
      description: definition?.description ?? '',
      canvas_data: definition?.canvas_data ?? { nodes: [], edges: [] },
      enabled: definition?.enabled ?? false,
    });
  }, [procedure]);

  if (areaLoading || proceduresLoading || profilesLoading || experienceLoading || area === undefined || procedures === undefined) {
    return <div className="p-8 text-sm text-muted-foreground">Loading…</div>;
  }

  if (!procedure || !star) {
    return (
      <div className="p-8">
        <p className="text-sm text-muted-foreground">Procedure not found.</p>
        <button onClick={() => navigate(backTo)} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-mt-accent hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to procedures
        </button>
      </div>
    );
  }

  const handleSave = async (fields: Partial<StarDefinition>) => {
    if (!userId) return;
    const patch: { name?: string; description?: string; canvas_data?: StarDefinition['canvas_data'] } = {};
    if (fields.name) patch.name = fields.name;
    if (fields.description !== undefined) patch.description = fields.description ?? undefined;
    if (fields.canvas_data) patch.canvas_data = fields.canvas_data;
    if (Object.keys(patch).length === 0) return;
    await updateProcedureMeta(userId, star.id, patch);
    queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', area.id] });
  };

  const handleConfirmRun = async () => {
    try {
      const result = await executeStar.mutateAsync(star.id) as Record<string, unknown> | null;
      await queryClient.invalidateQueries({ queryKey: ['service-area-xflow', area.id] });
      setRunDialogOpen(false);

      const executionId = typeof result?.execution_id === 'string'
        ? result.execution_id
        : typeof result?.id === 'string'
          ? result.id
          : null;
      const status = typeof result?.status === 'string' ? result.status.replaceAll('_', ' ') : 'started';

      toast({
        title: 'Procedure run started',
        description: `${star.name} is ${status}. Opening XFlow so you can inspect each node.`,
      });

      const xflowPath = `/public-services/${areaId}/operator?view=xflow`;
      navigate(executionId ? `${xflowPath}&execution=${encodeURIComponent(executionId)}` : xflowPath);
    } catch (error) {
      toast({
        title: 'Procedure run failed',
        description: error instanceof Error ? error.message : 'The procedure could not be started.',
        variant: 'destructive',
      });
    }
  };

  const openRunDialog = async () => {
    setRunDialogOpen(true);
  };

  return (
    <div className="h-screen bg-mt-surface-sunken">
      <div className={cn('h-full md:hidden', mobileMode !== 'outline' && 'hidden')}>
        <div className="flex h-16 items-center gap-3 border-b border-mt-border bg-white px-3">
          <button onClick={() => navigate(backTo)} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-mt-ink-muted hover:bg-mt-50" aria-label="Back to procedures"><ArrowLeft className="h-5 w-5" /></button>
          <div className="min-w-0 flex-1"><p className="text-[10px] font-semibold uppercase tracking-wide text-mt-ink-subtle">Procedure Canvas</p><p className="truncate text-sm font-semibold text-mt-ink">{star.name}</p></div>
          <Button size="sm" className="min-h-11 shrink-0" onClick={() => setRunDialogOpen(true)} disabled={executeStar.isPending || (star.canvas_data?.nodes?.length ?? 0) === 0}>
            {executeStar.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Play className="mr-1.5 h-4 w-4" />}
            {executeStar.isPending ? 'Running…' : 'Run'}
          </Button>
        </div>
        <div className="h-[calc(100%-4rem)]">
          <MobileProcedureOutline
            star={star}
            onSave={handleSave}
            onOpenVisual={() => setMobileMode('canvas')}
          />
        </div>
      </div>

      <div className={cn('relative h-full', mobileMode === 'outline' ? 'hidden md:block' : 'block')}>
        <StarCanvasBuilder
          star={star}
          serviceAreaId={area.id}
          serviceSubmission={serviceSubmission}
          onBack={() => navigate(backTo)}
          onSave={handleSave}
          onRun={openRunDialog}
          isRunning={executeStar.isPending}
          embedded
          showRunInEmbedded
        />
        {mobileMode === 'canvas' && (
          <button
            type="button"
            onClick={() => setMobileMode('outline')}
            className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-50 inline-flex min-h-11 items-center gap-2 rounded-full border border-mt-border bg-white/95 px-4 text-sm font-semibold text-mt-accent-strong shadow-lg backdrop-blur-xl md:hidden"
          >
            <ListTree className="h-4 w-4" /> Flow outline
          </button>
        )}
      </div>

      <RunConfirmationDialog
        star={star}
        open={runDialogOpen}
        onOpenChange={setRunDialogOpen}
        onConfirm={() => void handleConfirmRun()}
        isRunning={executeStar.isPending}
        subject="procedure"
      />
    </div>
  );
}
