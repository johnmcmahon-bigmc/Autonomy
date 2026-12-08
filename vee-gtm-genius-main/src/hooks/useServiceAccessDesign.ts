import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';

export interface ServiceAccessRequirement {
  id: string;
  service_id: string;
  procedure_id: string | null;
  connector_key: string;
  dataset_key: string | null;
  capability_key: string;
  label: string;
  description: string;
  runtime_scope: 'resident' | 'procedure' | 'staff' | 'background';
  availability: 'available' | 'available_filtered' | 'human_only' | 'not_available';
  minimum_identity_assurance: 'I0' | 'I1' | 'I2' | 'I3' | 'I4';
  required_relationships: string[];
  required_resource_bindings: Array<Record<string, unknown>>;
  accepted_proof_methods: string[];
  action_confirmation_required: boolean;
  permitted_output_fields: string[];
  prohibited_output_fields: string[];
  fallback: 'continue_without' | 'ask' | 'step_up' | 'human_review' | 'deny';
  purpose: string;
  source: string;
  review_status: 'suggested' | 'confirmed' | 'needs_governance' | 'rejected';
  published_policy_id?: string | null;
  published_at?: string | null;
}

export interface ServiceInteractionRequirement {
  id: string;
  service_id: string;
  procedure_id: string | null;
  requirement_key: string;
  component_key: string;
  label: string;
  purpose: string;
  semantic_fact_keys: string[];
  supported_channels: string[];
  required: boolean;
  skippable: boolean;
  configuration: Record<string, unknown>;
  accessibility_fallback: Record<string, unknown>;
  minimum_access_requirement_id: string | null;
  source: string;
  review_status: 'suggested' | 'confirmed' | 'needs_governance' | 'rejected';
  display_order: number;
}

export interface AvailableAuthenticationMethod {
  methodKey: string;
  label: string;
  description: string;
  strength: string;
  issuedClaims: Array<Record<string, unknown>>;
  accessibilityRoutes: Array<Record<string, unknown>>;
}

export interface ServiceExperienceDesign {
  accessRequirements: ServiceAccessRequirement[];
  interactionRequirements: ServiceInteractionRequirement[];
  authenticationMethods: AvailableAuthenticationMethod[];
}

export interface PublishedServiceAccessResult {
  serviceId: string;
  published: number;
  policyIds: string[];
  warnings: Array<{ requirementId?: string; capabilityKey?: string; message: string }>;
  publishedAt: string;
}

const key = (serviceId?: string) => ['autonomy-service-experience-design', serviceId ?? 'none'];

function message(error: any, fallback: string) {
  return [error?.message, error?.details, error?.hint].filter((value) => typeof value === 'string' && value.trim()).join(' · ') || fallback;
}

export function useServiceExperienceDesign(serviceId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: key(serviceId),
    queryFn: async (): Promise<ServiceExperienceDesign | null> => {
      if (!userId || !serviceId) return null;
      const { data, error } = await (supabase as any).rpc('get_autonomy_service_experience_design', {
        p_service_id: serviceId,
        p_user_id: userId,
      });
      if (error) throw new Error(message(error, 'Service access design could not be loaded.'));
      return {
        accessRequirements: Array.isArray(data?.accessRequirements) ? data.accessRequirements : [],
        interactionRequirements: Array.isArray(data?.interactionRequirements) ? data.interactionRequirements : [],
        authenticationMethods: Array.isArray(data?.authenticationMethods) ? data.authenticationMethods : [],
      };
    },
    enabled: Boolean(userId && serviceId),
  });
}

export function useUpsertServiceAccessRequirement(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (requirement: Record<string, unknown>) => {
      if (!userId || !serviceId) throw new Error('Missing Service context.');
      const { data, error } = await (supabase as any).rpc('upsert_autonomy_service_access_requirement', {
        p_service_id: serviceId,
        p_requirement: requirement,
        p_user_id: userId,
      });
      if (error) throw new Error(message(error, 'The access requirement could not be saved.'));
      return data as ServiceAccessRequirement;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key(serviceId) }),
  });
}

export function useUpsertServiceInteractionRequirement(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (requirement: Record<string, unknown>) => {
      if (!userId || !serviceId) throw new Error('Missing Service context.');
      const { data, error } = await (supabase as any).rpc('upsert_autonomy_service_interaction_requirement', {
        p_service_id: serviceId,
        p_requirement: requirement,
        p_user_id: userId,
      });
      if (error) throw new Error(message(error, 'The interaction requirement could not be saved.'));
      return data as ServiceInteractionRequirement;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key(serviceId) }),
  });
}

export function useDeleteServiceExperienceRequirement(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ kind, id }: { kind: 'access' | 'interaction'; id: string }) => {
      if (!userId || !serviceId) throw new Error('Missing Service context.');
      const { error } = await (supabase as any).rpc('delete_autonomy_service_experience_requirement', {
        p_kind: kind,
        p_id: id,
        p_user_id: userId,
      });
      if (error) throw new Error(message(error, 'The requirement could not be removed.'));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key(serviceId) }),
  });
}

export function usePublishServiceAccessPolicies(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<PublishedServiceAccessResult> => {
      if (!userId || !serviceId) throw new Error('Missing Service context.');
      const { data, error } = await (supabase as any).rpc('publish_autonomy_service_access_policies', {
        p_service_id: serviceId,
        p_user_id: userId,
      });
      if (error) throw new Error(message(error, 'Runtime access policies could not be published.'));
      return {
        serviceId: String(data?.serviceId ?? serviceId),
        published: Number(data?.published ?? 0),
        policyIds: Array.isArray(data?.policyIds) ? data.policyIds : [],
        warnings: Array.isArray(data?.warnings) ? data.warnings : [],
        publishedAt: String(data?.publishedAt ?? new Date().toISOString()),
      };
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key(serviceId) }),
        queryClient.invalidateQueries({ queryKey: ['autonomy-service-builder', serviceId] }),
      ]);
    },
  });
}
