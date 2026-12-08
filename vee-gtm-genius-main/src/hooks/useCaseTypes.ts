import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export type CasePropertyType =
  | 'short_text' | 'long_text' | 'email' | 'phone' | 'integer' | 'decimal' | 'currency'
  | 'boolean' | 'date' | 'datetime' | 'duration' | 'single_select'
  | 'multi_select' | 'party_reference' | 'organisation_reference'
  | 'location' | 'case_reference' | 'external_reference' | 'evidence_reference'
  | 'user' | 'team' | 'computed';

export interface CaseTypeProperty {
  key: string;
  label: string;
  description?: string;
  dataType: CasePropertyType;
  required?: boolean;
  searchable?: boolean;
  filterable?: boolean;
  sensitive?: boolean;
  classification?: 'public' | 'operational' | 'personal' | 'special_category';
  allowedValues?: string[];
  ontologyMapping?: string;
  section?: string;
  displayOrder?: number;
  helpText?: string;
  aiUseAllowed?: boolean;
  /** Optional regular-expression constraint applied after built-in type validation. */
  pattern?: string;
  /** Business-facing error text shown when built-in or custom validation fails. */
  validationMessage?: string;
  /** Optional display/normalisation hint only. Never used to invent a country code. */
  defaultRegion?: string;
}

export interface CaseTypeStatus {
  key: string;
  label: string;
  category: 'open' | 'in_progress' | 'waiting' | 'closed' | 'cancelled';
  closed?: boolean;
}

export interface CaseTypeTransition {
  key: string;
  label: string;
  from: string;
  to: string;
  allowedActorTypes?: Array<'user' | 'agent' | 'system'>;
  rationaleRequired?: boolean;
  requiredProperties?: string[];
}

export interface CaseTypeVersionRow {
  id: string;
  case_type_id: string;
  version: number;
  status: 'draft' | 'review' | 'published' | 'retired';
  schema: { properties: CaseTypeProperty[] };
  layout: Record<string, unknown>;
  status_model: {
    initialStatus: string;
    statuses: CaseTypeStatus[];
    transitions: CaseTypeTransition[];
  };
  sla_model: { deadlines: Array<Record<string, unknown>> };
  permissions: Record<string, unknown>;
  schema_hash: string | null;
  published_at: string | null;
}

export interface CaseTypeRow {
  id: string;
  organization_id: string;
  service_area_id: string;
  case_type_key: string;
  name: string;
  description: string;
  is_enabled: boolean;
  case_count: number;
  versions: CaseTypeVersionRow[];
}

function raiseSupabaseError(error: unknown): never {
  if (error && typeof error === 'object' && 'message' in error) {
    throw new Error(String((error as { message?: unknown }).message ?? 'Unknown error'));
  }
  throw new Error('Unknown error');
}

export function useCaseTypes(serviceAreaId?: string) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['case-types', serviceAreaId, userId],
    enabled: Boolean(serviceAreaId && userId),
    queryFn: async (): Promise<CaseTypeRow[]> => {
      const { data, error } = await (supabase as any).rpc('list_case_types', {
        p_service_area_id: serviceAreaId,
        p_user_id: userId,
      });
      if (error) raiseSupabaseError(error);
      return ((data ?? []) as Array<CaseTypeRow & { versions: CaseTypeVersionRow[] | null; case_count?: number | string | null }>).map((row) => ({
        ...row,
        versions: row.versions ?? [],
        case_count: Number(row.case_count ?? 0),
      }));
    },
  });
}

export function useDeleteCaseType(serviceAreaId?: string) {
  const queryClient = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (caseTypeId: string) => {
      const { error } = await (supabase as any).rpc('delete_case_type', {
        p_case_type_id: caseTypeId,
        p_user_id: userId ?? null,
      });
      if (error) raiseSupabaseError(error);
      return true;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['case-types', serviceAreaId] });
      await queryClient.refetchQueries({ queryKey: ['case-types', serviceAreaId], type: 'active' });
      await queryClient.invalidateQueries({ queryKey: ['published-service-case-types', serviceAreaId] });
    },
  });
}

export function useArchiveCaseType(serviceAreaId?: string) {
  const queryClient = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (input: { caseTypeId: string; archived: boolean }) => {
      const { data, error } = await (supabase as any).rpc('set_case_type_archived', {
        p_case_type_id: input.caseTypeId,
        p_archived: input.archived,
        p_user_id: userId ?? null,
      });
      if (error) raiseSupabaseError(error);
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['case-types', serviceAreaId] });
      await queryClient.refetchQueries({ queryKey: ['case-types', serviceAreaId], type: 'active' });
      await queryClient.invalidateQueries({ queryKey: ['published-service-case-types', serviceAreaId] });
    },
  });
}

export function useCreateCaseType() {
  const queryClient = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (input: {
      organizationId: string;
      serviceAreaId: string;
      key: string;
      name: string;
      description?: string;
    }) => {
      await ensureRLSContext(userId);
      const { data, error } = await (supabase as any).rpc('create_case_type_draft', {
        p_organization_id: input.organizationId,
        p_service_area_id: input.serviceAreaId,
        p_case_type_key: input.key,
        p_name: input.name,
        p_description: input.description ?? '',
        p_actor_id: userId ?? null,
      });
      if (error) raiseSupabaseError(error);
      return data as CaseTypeVersionRow;
    },
    onSuccess: async (_data, input) => {
      await queryClient.invalidateQueries({ queryKey: ['case-types', input.serviceAreaId] });
      await queryClient.refetchQueries({ queryKey: ['case-types', input.serviceAreaId], type: 'active' });
    },
  });
}

export function useCloneCaseTypeDraft(serviceAreaId?: string) {
  const queryClient = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (caseTypeId: string) => {
      await ensureRLSContext(userId);
      const { data, error } = await (supabase as any).rpc('clone_case_type_draft', {
        p_case_type_id: caseTypeId,
        p_actor_id: userId ?? null,
      });
      if (error) raiseSupabaseError(error);
      return data as CaseTypeVersionRow;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['case-types', serviceAreaId] });
      await queryClient.refetchQueries({ queryKey: ['case-types', serviceAreaId], type: 'active' });
    },
  });
}

export function useSaveCaseTypeDraft(serviceAreaId?: string) {
  const queryClient = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (input: {
      versionId: string;
      schema: CaseTypeVersionRow['schema'];
      layout: Record<string, unknown>;
      statusModel: CaseTypeVersionRow['status_model'];
      slaModel: CaseTypeVersionRow['sla_model'];
      permissions: Record<string, unknown>;
      markForReview?: boolean;
    }) => {
      await ensureRLSContext(userId);
      const { data, error } = await (supabase as any).rpc('save_case_type_draft', {
        p_version_id: input.versionId,
        p_schema: input.schema,
        p_layout: input.layout,
        p_status_model: input.statusModel,
        p_sla_model: input.slaModel,
        p_permissions: input.permissions,
        p_mark_for_review: input.markForReview ?? false,
        p_actor_id: userId ?? null,
      });
      if (error) raiseSupabaseError(error);
      return data as CaseTypeVersionRow;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['case-types', serviceAreaId] });
      await queryClient.refetchQueries({ queryKey: ['case-types', serviceAreaId], type: 'active' });
    },
  });
}

export function usePublishCaseType(serviceAreaId?: string) {
  const queryClient = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (versionId: string) => {
      await ensureRLSContext(userId);
      const { data, error } = await (supabase as any).rpc('publish_case_type_version', {
        p_version_id: versionId,
        p_actor_id: userId ?? null,
      });
      if (error) raiseSupabaseError(error);
      return data as CaseTypeVersionRow;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['case-types', serviceAreaId] });
      await queryClient.refetchQueries({ queryKey: ['case-types', serviceAreaId], type: 'active' });
    },
  });
}

export function useCaseTypeImpact(versionId?: string) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['case-type-impact', versionId, userId],
    enabled: Boolean(versionId && userId),
    queryFn: async () => {
      await ensureRLSContext(userId);
      const { data, error } = await (supabase as any).rpc('get_case_type_change_impact', {
        p_version_id: versionId,
        p_actor_id: userId ?? null,
      });
      if (error) raiseSupabaseError(error);
      return data as {
        openCases: number;
        casesOnOlderVersions: number;
        liveProceduresReferencingProperties: number;
        breakingReviewRequired: boolean;
      };
    },
  });
}