import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import type { AutonomyServiceRow } from '@/hooks/useAutonomyServices';
import { extractEdgeFunctionError } from '@/lib/edgeFunctionError';

export interface ServiceBuilderSource {
  id: string;
  title: string;
  document_type: string;
  source_publisher: string | null;
  binding_status: string;
  indexing_status: string;
  applicability: 'governing' | 'supporting' | 'reference';
  effective_from: string | null;
  effective_to: string | null;
}

export interface ServiceBuilderSystem {
  id: string;
  service_id: string;
  connector_id: string;
  role_description: string;
  datasets: Array<Record<string, unknown> | string>;
  required_capabilities: Array<Record<string, unknown> | string>;
  resident_runtime_enabled: boolean;
  procedure_runtime_enabled: boolean;
  staff_runtime_enabled: boolean;
  mapping_status: 'unreviewed' | 'partial' | 'ready' | 'blocked';
}

export interface ServiceBuilderDecision {
  id: string;
  decision_key: string;
  label: string;
  question: string;
  rationale: string;
  recommendation: Record<string, unknown>;
  resolution: Record<string, unknown> | null;
  decision_class: string;
  confidence: number | null;
  status: 'unresolved' | 'confirmed' | 'needs_governance' | 'superseded';
  source_refs: Array<Record<string, unknown>>;
  owner_role: string;
}

export interface ServicePlan {
  summary?: string;
  scope?: {
    included?: string[];
    excluded?: string[];
    audiences?: string[];
    entryPoints?: string[];
  };
  stages?: Array<Record<string, unknown>>;
  facts?: Array<Record<string, unknown>>;
  timers?: Array<Record<string, unknown>>;
  communications?: Array<Record<string, unknown>>;
  evidenceRequirements?: Array<Record<string, unknown>>;
  procedures?: Array<Record<string, unknown>>;
  systemUses?: Array<Record<string, unknown>>;
  policyChecks?: Array<Record<string, unknown>>;
  humanReviewConditions?: Array<Record<string, unknown>>;
  residentExperience?: {
    principles?: string[];
    likelyQuestions?: Array<Record<string, unknown>>;
    components?: Array<Record<string, unknown>>;
    authenticationMoments?: Array<Record<string, unknown>>;
    completion?: Record<string, unknown>;
  };
  authenticationRecommendations?: Array<Record<string, unknown>>;
  explanations?: Record<string, unknown>;
  readiness?: {
    ready?: boolean;
    blocking?: Array<Record<string, unknown> | string>;
    warnings?: Array<Record<string, unknown> | string>;
    assumptions?: Array<Record<string, unknown> | string>;
  };
}

export interface ServiceGenerationRun {
  id: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  service_plan: ServicePlan;
  warnings: Array<Record<string, unknown> | string>;
  error_message: string | null;
  model_name: string | null;
  prompt_version: string | null;
  system_prompt: string | null;
  user_prompt: string | null;
  raw_response: Record<string, unknown> | null;
  generation_explanation: Record<string, unknown> | null;
  quality_score: number | null;
  quality_issues: Array<Record<string, unknown> | string>;
  source_coverage: Array<Record<string, unknown>>;
  system_coverage: Array<Record<string, unknown>>;
  revision_count: number;
  created_at: string;
  completed_at: string | null;
}

export interface ServiceBuilderContext {
  service: AutonomyServiceRow;
  service_area: Record<string, unknown>;
  sources: ServiceBuilderSource[];
  systems: ServiceBuilderSystem[];
  decisions: ServiceBuilderDecision[];
  procedures: Array<Record<string, unknown>>;
  latest_generation: ServiceGenerationRun | null;
}

const key = (serviceId?: string) => ['autonomy-service-builder', serviceId ?? 'none'];

function errorMessage(error: any, fallback: string) {
  const message = [error?.message, error?.details, error?.hint]
    .filter((value) => typeof value === 'string' && value.trim())
    .join(' · ');
  return new Error(message || fallback);
}

export function useServiceBuilderContext(serviceId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: key(serviceId),
    queryFn: async (): Promise<ServiceBuilderContext | null> => {
      if (!userId || !serviceId) return null;
      const { data, error } = await (supabase as any).rpc('get_autonomy_service_builder_context', {
        p_service_id: serviceId,
        p_user_id: userId,
      });
      if (error) throw errorMessage(error, 'The service workspace could not be loaded.');
      const context = data as ServiceBuilderContext;
      return {
        ...context,
        sources: Array.isArray(context.sources) ? context.sources : [],
        systems: Array.isArray(context.systems) ? context.systems : [],
        decisions: Array.isArray(context.decisions) ? context.decisions : [],
        procedures: Array.isArray(context.procedures) ? context.procedures : [],
        latest_generation: context.latest_generation ?? null,
      };
    },
    enabled: Boolean(userId && serviceId),
    refetchInterval: (query) => {
      const status = (query.state.data as ServiceBuilderContext | null | undefined)?.latest_generation?.status;
      return status === 'queued' || status === 'running' ? 1800 : false;
    },
    refetchOnWindowFocus: true,
  });
}

export function useLinkServiceSource(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ documentId, applicability = 'governing' }: {
      documentId: string;
      applicability?: ServiceBuilderSource['applicability'];
    }) => {
      if (!userId || !serviceId) throw new Error('Missing user or service.');
      const { error } = await (supabase as any).rpc('link_autonomy_service_source', {
        p_service_id: serviceId,
        p_knowledge_document_id: documentId,
        p_applicability: applicability,
        p_user_id: userId,
      });
      if (error) throw errorMessage(error, 'The source could not be linked.');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key(serviceId) });
      queryClient.invalidateQueries({ queryKey: ['autonomy-services'] });
    },
  });
}

export function useUnlinkServiceSource(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (documentId: string) => {
      if (!userId || !serviceId) throw new Error('Missing user or service.');
      const { error } = await (supabase as any).rpc('unlink_autonomy_service_source', {
        p_service_id: serviceId,
        p_knowledge_document_id: documentId,
        p_user_id: userId,
      });
      if (error) throw errorMessage(error, 'The source could not be removed from the service.');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key(serviceId) });
      queryClient.invalidateQueries({ queryKey: ['autonomy-services'] });
    },
  });
}

export function useUpsertServiceSystem(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      connectorId: string;
      roleDescription?: string;
      datasets?: Array<Record<string, unknown> | string>;
      capabilities?: Array<Record<string, unknown> | string>;
      residentRuntime?: boolean;
      procedureRuntime?: boolean;
      staffRuntime?: boolean;
    }) => {
      if (!userId || !serviceId) throw new Error('Missing user or service.');
      const { data, error } = await (supabase as any).rpc('upsert_autonomy_service_system', {
        p_service_id: serviceId,
        p_connector_id: input.connectorId,
        p_role_description: input.roleDescription ?? '',
        p_datasets: input.datasets ?? [],
        p_required_capabilities: input.capabilities ?? [],
        p_resident_runtime_enabled: input.residentRuntime ?? false,
        p_procedure_runtime_enabled: input.procedureRuntime ?? true,
        p_staff_runtime_enabled: input.staffRuntime ?? true,
        p_user_id: userId,
      });
      if (error) throw errorMessage(error, 'The system could not be added to the service.');
      return data as ServiceBuilderSystem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key(serviceId) });
      queryClient.invalidateQueries({ queryKey: ['autonomy-services'] });
    },
  });
}

export function useRemoveServiceSystem(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (connectorId: string) => {
      if (!userId || !serviceId) throw new Error('Missing user or service.');
      const { error } = await (supabase as any).rpc('remove_autonomy_service_system', {
        p_service_id: serviceId,
        p_connector_id: connectorId,
        p_user_id: userId,
      });
      if (error) throw errorMessage(error, 'The system could not be removed from the service.');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key(serviceId) });
      queryClient.invalidateQueries({ queryKey: ['autonomy-services'] });
    },
  });
}

export function useDesignAutonomyService(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation<{ run_id: string; status: string; error?: string }, Error, string>({
    mutationFn: async (instructions = '') => {
      if (!userId || !serviceId) throw new Error('Missing user or service.');
      const { data, error } = await supabase.functions.invoke('design-autonomy-service', {
        body: { service_id: serviceId, user_id: userId, instructions },
      });
      if (error) throw await extractEdgeFunctionError(error, data);
      if (data?.error) throw new Error(String(data.error));
      return data as { run_id: string; status: string; error?: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key(serviceId) });
      queryClient.invalidateQueries({ queryKey: ['procedure-resident-experience-editor'] });
    },
  });
}

export function useResolveServiceDecision(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ decisionId, resolution, needsGovernance = false }: {
      decisionId: string;
      resolution: Record<string, unknown>;
      needsGovernance?: boolean;
    }) => {
      if (!userId || !serviceId) throw new Error('Missing user or service.');
      const { data: context, error: contextError } = await (supabase as any).rpc('get_autonomy_service_builder_context', {
        p_service_id: serviceId,
        p_user_id: userId,
      });
      if (contextError || !context) throw errorMessage(contextError, 'The service could not be verified.');
      if (!context.service?.organization_id) throw new Error('Organisation context is unavailable.');

      const { error } = await (supabase as any).rpc('resolve_autonomy_service_decision', {
        p_decision_id: decisionId,
        p_resolution: resolution,
        p_status: needsGovernance ? 'needs_governance' : 'confirmed',
        p_user_id: userId,
      });
      if (error) throw errorMessage(error, 'The decision could not be saved.');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key(serviceId) });
      queryClient.invalidateQueries({ queryKey: ['autonomy-services'] });
    },
  });
}

export function usePrepareServicePolicyPack(serviceAreaId: string | undefined, serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ service, sources }: { service: AutonomyServiceRow; sources: ServiceBuilderSource[] }) => {
      if (!userId || !serviceAreaId || !serviceId) throw new Error('Missing service context.');
      if (!sources.length) throw new Error('Add at least one governing source first.');
      const unavailableSources = sources.filter((source) => source.indexing_status !== 'indexed');
      if (unavailableSources.length) {
        const titles = unavailableSources.map((source) => source.title).join(', ');
        throw new Error(
          `${unavailableSources.length} governing document${unavailableSources.length === 1 ? ' is' : 's are'} not ready for analysis: ${titles}. Remove or replace ${unavailableSources.length === 1 ? 'it' : 'them'} in Rules and guidance.`,
        );
      }

      const packKey = `service-${serviceId}`;
      const { data: existing, error: listError } = await (supabase as any).rpc('list_policy_packs', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (listError) throw errorMessage(listError, 'Policy packs could not be loaded.');
      let packId = (existing ?? []).find((pack: any) => pack.pack_key === packKey && pack.status !== 'retired')?.id as string | undefined;

      if (!packId) {
        const { data, error } = await (supabase as any).rpc('create_policy_pack', {
          p_service_area_id: serviceAreaId,
          p_name: `${service.name} policy pack`,
          p_description: `Governing material for ${service.name}. Prepared through the guided Service journey.`,
          p_pack_key: packKey,
          p_user_id: userId,
        });
        if (error) throw errorMessage(error, 'The service policy pack could not be created.');
        packId = String(data);
      }

      for (const source of sources) {
        const purpose = source.document_type === 'procedure'
          ? 'procedure'
          : /legislation|guidance|policy/.test(source.document_type)
            ? 'authority'
            : 'evidence';
        const { error } = await (supabase as any).rpc('add_policy_pack_document', {
          p_policy_pack_id: packId,
          p_knowledge_document_id: source.id,
          p_purpose: purpose,
          p_precedence: purpose === 'authority' ? 10 : purpose === 'procedure' ? 50 : 100,
          p_user_id: userId,
        });
        if (error && error.code !== '23505') throw errorMessage(error, `Could not add ${source.title} to the policy pack.`);
      }

      const { data: analysis, error: analysisError } = await supabase.functions.invoke('analyze-policy-pack', {
        body: { policy_pack_id: packId, user_id: userId, force: true },
      });
      if (analysisError) throw await extractEdgeFunctionError(analysisError, analysis);
      if (analysis?.error) throw new Error(String(analysis.error));
      return { packId, analysis };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key(serviceId) });
      queryClient.invalidateQueries({ queryKey: ['policy-packs', serviceAreaId] });
    },
  });
}
