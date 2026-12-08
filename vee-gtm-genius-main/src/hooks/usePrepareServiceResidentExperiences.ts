import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import {
  compileResidentExperience,
  type ExperienceContext,
} from '@/lib/residentExperienceCompiler';
import {
  applyResidentJourneyDesign,
  journeyDesignPayload,
  prepareMinimumSufficientEvidencePlan,
  type ResidentJourneyDesign,
} from '@/lib/residentJourneyDesigner';
import { applyServiceExperienceDesign } from '@/lib/serviceResidentExperienceOverlay';
import { projectResidentExperienceFromServiceDesign } from '@/lib/serviceDesignResidentProjection';

export interface ServiceResidentExperienceResult {
  procedureId: string;
  status: 'prepared' | 'failed';
  draftId?: string;
  readinessScore?: number;
  errors?: number;
  warnings?: number;
  questions?: number;
  message?: string;
}

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function array(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function strings(value: unknown): string[] {
  return array(value).filter((item): item is string => typeof item === 'string');
}

function contextFromPayload(payload: any): ExperienceContext {
  return {
    procedure: object(payload?.procedure),
    serviceArea: object(payload?.serviceArea),
    policyContext: payload?.policyContext ? object(payload.policyContext) : null,
    policyPack: payload?.policyPack ? object(payload.policyPack) : null,
    decisionModel: payload?.decisionModel ? object(payload.decisionModel) : null,
    policyAnalysis: payload?.policyAnalysis ? payload.policyAnalysis : null,
    controls: array(payload?.controls).map(object),
    targetDecisions: strings(payload?.targetDecisions),
    caseTypes: array(payload?.caseTypes).map(object),
    currentContract: payload?.currentContract ? object(payload.currentContract) : null,
    activeDraft: payload?.activeDraft ? object(payload.activeDraft) : null,
    itemReviews: array(payload?.itemReviews).map(object),
    latestCompileRun: payload?.latestCompileRun ? object(payload.latestCompileRun) : null,
    readiness: object(payload?.readiness),
    service: payload?.service ? object(payload.service) : null,
    serviceAccessRequirements: array(payload?.serviceAccessRequirements).map(object),
    serviceInteractionRequirements: array(payload?.serviceInteractionRequirements).map(object),
    authenticationMethods: array(payload?.authenticationMethods).map(object),
  } as ExperienceContext;
}

function message(error: any, fallback: string) {
  return [error?.message, error?.details, error?.hint]
    .filter((value) => typeof value === 'string' && value.trim())
    .join(' · ') || fallback;
}

export function usePrepareServiceResidentExperiences(serviceAreaId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ procedureIds }: { serviceId: string; procedureIds: string[] }): Promise<ServiceResidentExperienceResult[]> => {
      if (!userId) throw new Error('You must be signed in.');
      if (!procedureIds.length) throw new Error('Generate or attach at least one procedure first.');

      const results: ServiceResidentExperienceResult[] = [];
      for (const procedureId of procedureIds) {
        try {
          const { data: startData, error: startError } = await (supabase as any).rpc('start_resident_experience_compile', {
            p_procedure_id: procedureId,
            p_user_id: userId,
            p_force: true,
            p_trigger: 'manual_regenerate',
          });
          if (startError) throw new Error(message(startError, 'Resident Experience compilation could not start.'));

          const context = contextFromPayload(startData?.context);
          const serviceDesign = object(startData?.context?.serviceDesign);
          const compiledBaseline = compileResidentExperience(context);
          const serviceProjected = projectResidentExperienceFromServiceDesign(compiledBaseline, serviceDesign);
          const deterministic = applyServiceExperienceDesign(
            prepareMinimumSufficientEvidencePlan(serviceProjected, context),
            context,
          );
          const payload = {
            ...journeyDesignPayload(deterministic, context),
            serviceDesign: Object.keys(object(serviceDesign.plan)).length ? {
              ...object(serviceDesign.plan),
              generationId: serviceDesign.generationId,
              modelName: serviceDesign.modelName,
              promptVersion: serviceDesign.promptVersion,
            } : null,
          };

          let design: ResidentJourneyDesign | null = null;
          let designError: string | null = null;
          try {
            const { data, error } = await supabase.functions.invoke('design-resident-experience', { body: { payload } });
            if (error) throw error;
            if (data?.error) throw new Error(String(data.error));
            design = data as ResidentJourneyDesign;
          } catch (error) {
            designError = error instanceof Error ? error.message : 'Resident Journey Designer failed.';
            console.error('[usePrepareServiceResidentExperiences] journey design failed', procedureId, error);
          }

          const designed = applyResidentJourneyDesign(deterministic, design, context);
          const compiled = applyServiceExperienceDesign(designed, context);
          if (designError) compiled.provenance = { ...compiled.provenance, journeyDesignerError: designError };
          const readiness = { ...compiled.readinessReport, tests: compiled.tests, summary: compiled.summary };

          const { data: completeData, error: completeError } = await (supabase as any).rpc('complete_resident_experience_compile', {
            p_compile_run_id: startData?.run?.id,
            p_user_id: userId,
            p_presentation: compiled.presentation,
            p_contract: compiled.contract,
            p_information_plan: compiled.informationPlan,
            p_provenance: compiled.provenance,
            p_readiness_report: readiness,
            p_change_summary: compiled.changeSummary,
            p_item_reviews: compiled.itemReviews,
          });
          if (completeError) throw new Error(message(completeError, 'The generated Resident Experience draft could not be saved.'));

          results.push({
            procedureId,
            status: 'prepared',
            draftId: completeData?.draft?.id,
            readinessScore: compiled.readinessReport.score,
            errors: compiled.readinessReport.errors.length,
            warnings: compiled.readinessReport.warnings.length,
            questions: compiled.summary.questions,
          });
        } catch (error) {
          results.push({
            procedureId,
            status: 'failed',
            message: error instanceof Error ? error.message : 'Resident Experience preparation failed.',
          });
        }
      }
      return results;
    },
    onSuccess: async (results) => {
      await Promise.all([
        ...results.map((result) => queryClient.invalidateQueries({ queryKey: ['procedure-resident-experience-editor', result.procedureId] })),
        queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', serviceAreaId] }),
        queryClient.invalidateQueries({ queryKey: ['resident-capabilities', serviceAreaId] }),
      ]);
    },
  });
}
