import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { generateSuggestedProcedureCanvas, type SuggestedCapabilityRequirement, type SuggestedProcedureStage } from '@/lib/suggestedProcedureCanvas';
import type { ServiceAreaProcedureRow } from '@/hooks/useServiceAreaProcedures';
import type { ServicePlan } from '@/hooks/useServiceCreationJourney';

export interface GeneratedServiceProcedureResult {
  procedureId: string;
  name: string;
  status: 'generated' | 'already_exists' | 'created_without_canvas';
  nodeCount: number;
  gaps: Array<{ key: string; severity: string; label: string }>;
  error?: string;
}

interface GenerateInput {
  serviceId: string;
  serviceAreaId: string;
  serviceName: string;
  plan: ServicePlan;
}

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function firstText(...values: unknown[]): string {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value.trim();
  return '';
}

function humanise(value: string): string {
  return value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

function procedureSpecs(plan: ServicePlan, serviceName: string) {
  const proposed = array(plan.procedures).map(object);
  if (!proposed.length) {
    return [{
      key: serviceName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      name: serviceName,
      purpose: firstText(plan.summary) || `Deliver ${serviceName}.`,
      stageKeys: [] as string[],
    }];
  }
  return proposed.map((row, index) => ({
    key: firstText(row.key, row.id, row.slug) || `procedure-${index + 1}`,
    name: firstText(row.name, row.label, row.title) || `${serviceName} ${index + 1}`,
    purpose: firstText(row.purpose, row.description, row.outcome) || `Deliver part of ${serviceName}.`,
    stageKeys: array(row.stageKeys ?? row.stage_keys ?? row.stages).map((value) => typeof value === 'string' ? value : firstText(object(value).key, object(value).id, object(value).name)).filter(Boolean),
  }));
}

function stagesFor(plan: ServicePlan, stageKeys: string[]): SuggestedProcedureStage[] {
  const stages = array(plan.stages).map(object);
  const selected = stageKeys.length
    ? stages.filter((stage) => stageKeys.includes(firstText(stage.key, stage.id, stage.name, stage.label)))
    : stages;
  return selected.map((stage, index) => ({
    id: firstText(stage.key, stage.id) || `stage-${index + 1}`,
    label: firstText(stage.label, stage.name, stage.title) || `Stage ${index + 1}`,
    description: firstText(stage.description, stage.purpose, stage.outcome),
    targetDecisions: array(stage.targetDecisions ?? stage.target_decisions ?? stage.decisions)
      .map((value) => typeof value === 'string' ? value : firstText(object(value).key, object(value).id))
      .filter(Boolean),
  }));
}

function capabilitiesFor(plan: ServicePlan): SuggestedCapabilityRequirement[] {
  return array(plan.systemUses).map((value, index) => {
    const row = object(value);
    const operation = firstText(row.operation, row.action, row.capability, row.capabilityKey, row.capability_key);
    const directionCandidate = firstText(row.direction, row.effect).toLowerCase();
    const direction: 'read' | 'write' | 'invoke' = directionCandidate === 'write' || /create|update|send|book|raise|append|submit|notify/i.test(operation)
      ? 'write'
      : directionCandidate === 'invoke'
        ? 'invoke'
        : 'read';
    return {
      id: firstText(row.id, row.key) || `capability-${index + 1}`,
      capabilityKey: firstText(row.capabilityKey, row.capability_key, row.key, operation) || `capability.${index + 1}`,
      label: firstText(row.label, row.name, row.title) || humanise(operation || `Capability ${index + 1}`),
      description: firstText(row.description, row.purpose, row.rationale),
      direction,
      operation,
      inputs: array(row.inputs),
      outputs: array(row.outputs),
      available: row.available !== false && row.runtimeConfirmed !== false,
      permitted: row.permitted !== false,
      required: row.required !== false,
    };
  });
}

function errorMessage(error: any, fallback: string) {
  const message = [error?.message, error?.details, error?.hint]
    .filter((value) => typeof value === 'string' && value.trim())
    .join(' · ');
  return message || fallback;
}

export function useGenerateServiceProcedures() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: GenerateInput): Promise<GeneratedServiceProcedureResult[]> => {
      if (!userId) throw new Error('You must be signed in.');
      if (!workspace?.organization_id) throw new Error('Organisation context is unavailable.');
      await ensureRLSContext(userId);

      const { data: context, error: contextError } = await (supabase as any).rpc('get_autonomy_service_builder_context', {
        p_service_id: input.serviceId,
        p_user_id: userId,
      });
      if (contextError) throw new Error(errorMessage(contextError, 'The Service context could not be loaded.'));

      const { data: activeRows, error: modelError } = await (supabase as any).rpc('get_active_policy_decision_model', {
        p_service_area_id: input.serviceAreaId,
        p_user_id: userId,
      });
      if (modelError) throw new Error(errorMessage(modelError, 'The published policy model could not be loaded.'));
      const activeModel = (activeRows ?? [])[0];
      if (!activeModel?.policy_pack_id || !activeModel?.decision_model_id) {
        throw new Error('Publish the service policy pack before generating governed procedures.');
      }
      const decisions = array(activeModel.model?.decisions);
      if (!decisions.length) throw new Error('The published policy model contains no scoped business decisions.');

      const { data: analysis } = await (supabase as any).rpc('get_policy_pack_analysis', {
        p_policy_pack_id: activeModel.policy_pack_id,
        p_user_id: userId,
      });
      const sourceManifestHash = analysis?.run?.source_manifest_hash ?? null;
      const existing = array(context?.procedures).map(object);
      const results: GeneratedServiceProcedureResult[] = [];

      for (const spec of procedureSpecs(input.plan, input.serviceName)) {
        const match = existing.find((procedure) => firstText(procedure.name).toLowerCase() === spec.name.toLowerCase());
        if (match?.id) {
          results.push({ procedureId: String(match.id), name: spec.name, status: 'already_exists', nodeCount: 0, gaps: [] });
          continue;
        }

        const { data: created, error: createError } = await (supabase as any).rpc('create_service_area_procedure', {
          p_service_area_id: input.serviceAreaId,
          p_organization_id: workspace.organization_id,
          p_name: spec.name,
          p_intent: spec.purpose,
          p_user_id: userId,
        });
        if (createError) throw new Error(errorMessage(createError, `Could not create ${spec.name}.`));
        const procedure = created as ServiceAreaProcedureRow;

        const { error: attachError } = await (supabase as any).rpc('attach_procedure_to_autonomy_service', {
          p_service_id: input.serviceId,
          p_procedure_id: procedure.id,
          p_purpose: spec.purpose,
          p_is_primary: results.length === 0,
          p_user_id: userId,
        });
        if (attachError) throw new Error(errorMessage(attachError, `${spec.name} could not be linked to the Service.`));

        const generated = generateSuggestedProcedureCanvas({
          procedureId: procedure.id,
          procedureName: spec.name,
          serviceAreaId: input.serviceAreaId,
          generatedAt: new Date().toISOString(),
          policyPack: {
            id: activeModel.policy_pack_id,
            name: activeModel.pack_name,
            version: activeModel.pack_version,
            modelId: activeModel.decision_model_id,
            modelVersion: activeModel.model_version,
            modelHash: activeModel.model_hash,
          },
          decisions,
          rules: array(activeModel.model?.rules).map(object),
          stages: stagesFor(input.plan, spec.stageKeys),
          capabilities: capabilitiesFor(input.plan),
          caseBehaviour: {
            enabled: true,
            connectorId: 'autonomy_cases',
            capabilityKey: 'case.create',
            label: `Create ${input.serviceName} case`,
          },
          communication: {
            enabled: Boolean(input.plan.communications?.length),
            channel: 'configured',
            capabilityKey: 'communication.send',
            label: 'Send resident update',
          },
        });

        try {
          const { error: applyError } = await (supabase as any).rpc('apply_suggested_procedure_canvas', {
            p_procedure_id: procedure.id,
            p_canvas: generated.canvas,
            p_input_manifest: generated.inputManifest,
            p_generation_summary: generated.summary,
            p_readiness_gaps: generated.gaps,
            p_source_manifest_hash: sourceManifestHash,
            p_user_id: userId,
          });
          if (applyError) throw applyError;
          results.push({ procedureId: procedure.id, name: spec.name, status: 'generated', nodeCount: generated.summary.nodes, gaps: generated.gaps });
        } catch (error) {
          results.push({
            procedureId: procedure.id,
            name: spec.name,
            status: 'created_without_canvas',
            nodeCount: 0,
            gaps: generated.gaps,
            error: errorMessage(error, 'The procedure was created, but its suggested Canvas could not be applied.'),
          });
        }
      }

      return results;
    },
    onSuccess: async (_data, input) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['autonomy-service-builder', input.serviceId] }),
        queryClient.invalidateQueries({ queryKey: ['autonomy-services', input.serviceAreaId] }),
        queryClient.invalidateQueries({ queryKey: ['service-area-procedures-detail', input.serviceAreaId] }),
        queryClient.invalidateQueries({ queryKey: ['service-area-procedure-counts'] }),
      ]);
    },
  });
}
