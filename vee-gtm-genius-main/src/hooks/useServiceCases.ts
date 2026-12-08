import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth as useClerkAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface ServiceCaseRow {
  id: string;
  organization_id: string;
  service_area_id: string;
  case_type_id: string;
  case_type_version_id: string;
  reference: string;
  title: string;
  summary: string;
  status_key: string;
  priority_key: string;
  owning_team_id: string | null;
  assigned_user_id: string | null;
  primary_party_id: string | null;
  primary_location_id: string | null;
  source_channel: string;
  opened_at: string;
  closed_at: string | null;
  next_action_at: string | null;
  sla_state: 'not_started' | 'on_track' | 'at_risk' | 'breached' | 'completed' | 'paused';
  properties: Record<string, unknown>;
  record_version: number;
  updated_at: string;
  case_types?: { name: string; case_type_key: string } | null;
  case_tasks?: CaseTaskRow[];
}

export interface CaseTaskOutcome {
  key: string;
  label: string;
  description?: string;
  tone?: 'primary' | 'neutral' | 'warning' | 'danger';
  rationaleRequired?: boolean;
  resumeMode?: string;
}

export interface CaseTaskRow {
  id: string;
  organization_id: string;
  case_id: string | null;
  execution_id: string | null;
  node_execution_id: string | null;
  node_id: string | null;
  task_type: string;
  title: string;
  description: string;
  status: 'open' | 'assigned' | 'in_review' | 'completed' | 'cancelled' | 'expired';
  assigned_team_id: string | null;
  assigned_user_id: string | null;
  decision_contract: { outcomes?: CaseTaskOutcome[] };
  evidence_context: unknown[];
  policy_context: unknown[];
  due_at: string | null;
  escalation_at: string | null;
  outcome_key: string | null;
  rationale: string | null;
  completed_by: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface CaseWorkspaceBundle {
  case: ServiceCaseRow;
  caseType: { id: string; name: string; case_type_key: string; description: string };
  caseTypeVersion: {
    id: string;
    version: number;
    schema: { properties?: Array<Record<string, unknown>> };
    layout: Record<string, unknown>;
    status_model: Record<string, unknown>;
    sla_model: Record<string, unknown>;
  };
  notes: Array<Record<string, unknown>>;
  events: Array<Record<string, unknown>>;
  tasks: CaseTaskRow[];
  deadlines: Array<Record<string, unknown>>;
  evidence: Array<Record<string, unknown>>;
  executions: Array<{
    link: { relationship: string; created_at: string };
    execution: { id: string; status: string; star_id: string; awaiting_async_node?: string | null; created_at?: string };
    starName?: string | null;
  }>;
  conversations: Array<Record<string, unknown>>;
}

const OPEN_TASK_STATUSES = ['open', 'assigned', 'in_review'];

export function useServiceCases(serviceAreaId?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['service-cases', serviceAreaId, user?.id],
    enabled: Boolean(serviceAreaId) && Boolean(user?.id),
    refetchInterval: 15_000,
    // Keep the last successful list on screen while refetching so cases never
    // blink out of existence between polls.
    placeholderData: (previous) => previous,
    staleTime: 5_000,
    queryFn: async (): Promise<ServiceCaseRow[]> => {
      const { data, error } = await (supabase as any).rpc('list_service_cases', {
        p_service_area_id: serviceAreaId,
        p_user_id: user?.id ?? null,
      });
      if (error) throw error;
      return (data ?? []) as ServiceCaseRow[];
    },
  });
}


export function openCaseTasks(caseRow: ServiceCaseRow): CaseTaskRow[] {
  return (caseRow.case_tasks ?? []).filter((task) => OPEN_TASK_STATUSES.includes(task.status));
}

export function useCaseWorkspace(caseId?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['case-workspace', caseId, user?.id],
    enabled: Boolean(caseId) && Boolean(user?.id),
    refetchInterval: 10_000,
    queryFn: async (): Promise<CaseWorkspaceBundle> => {
      const { data, error } = await (supabase as any).rpc('get_case_workspace_bundle', {
        p_case_id: caseId,
        p_user_id: user?.id ?? null,
      });
      if (error) throw error;
      return data as CaseWorkspaceBundle;
    },
  });
}

export function useCompleteCaseReview(caseId?: string, serviceAreaId?: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { getToken } = useClerkAuth();

  return useMutation({
    mutationFn: async (input: { taskId: string; outcomeKey: string; rationale: string }) => {
      const { data, error } = await (supabase as any).rpc('complete_case_review_and_prepare_resume', {
        p_task_id: input.taskId,
        p_outcome_key: input.outcomeKey,
        p_rationale: input.rationale,
        p_actor_id: user?.id ?? 'unknown-user',
      });
      if (error) throw error;
      const resume = Array.isArray(data) ? data[0] : data;
      if (!resume?.execution_id || !resume?.node_id) return resume;

      const clerkToken = await getToken();
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      const response = await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${clerkToken ?? anonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          execution_id: resume.execution_id,
          resume_from_node: resume.node_id,
          approval_outcome: resume.outcome_key,
          rejection_reason: resume.resume_mode === 'reject' ? input.rationale : undefined,
          human_review: {
            task_id: input.taskId,
            outcome: resume.outcome_key,
            rationale: input.rationale,
            actor_id: user?.id ?? null,
          },
        }),
      });
      if (!response.ok) {
        throw new Error(`The review was recorded, but execution resume failed (${response.status}).`);
      }
      return resume;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case-workspace', caseId] });
      queryClient.invalidateQueries({ queryKey: ['service-cases', serviceAreaId] });
      queryClient.invalidateQueries({ queryKey: ['flow-xflow'] });
      queryClient.invalidateQueries({ queryKey: ['star-executions'] });
    },
  });
}

export function useAddCaseNote(caseId?: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (body: string) => {
      const { data, error } = await (supabase as any).rpc('add_service_case_note', {
        p_case_id: caseId,
        p_note_kind: 'internal',
        p_body: body,
        p_actor_type: 'user',
        p_actor_id: user?.id ?? 'unknown-user',
        p_execution_id: null,
        p_node_id: null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['case-workspace', caseId] }),
  });
}

export interface ManualCaseInput {
  caseTypeId: string;
  title: string;
  summary?: string;
  priority?: string;
  initialStatus?: string | null;
  properties: Record<string, unknown>;
}

/**
 * Raises a case by hand. The RPC re-validates required properties server-side
 * against the published case-type version, so a caseworker can never persist a
 * case that is missing a mandatory field.
 */
export function useCreateManualCase(serviceAreaId?: string) {
  const queryClient = useQueryClient();
  const { userId } = useClerkAuth();

  return useMutation({
    mutationFn: async (input: ManualCaseInput): Promise<ServiceCaseRow> => {
      if (!serviceAreaId) throw new Error('No service selected.');
      const { data, error } = await (supabase as any).rpc('create_service_case_manual', {
        p_service_area_id: serviceAreaId,
        p_case_type_id: input.caseTypeId,
        p_title: input.title,
        p_summary: input.summary ?? '',
        p_priority: input.priority ?? 'normal',
        p_properties: input.properties ?? {},
        p_user_id: userId ?? null,
        p_initial_status: input.initialStatus ?? null,
        p_idempotency_key: `manual:${crypto.randomUUID()}`,
      });
      if (error) throw new Error(error.message ?? 'The case could not be created.');
      return (Array.isArray(data) ? data[0] : data) as ServiceCaseRow;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['service-cases', serviceAreaId] });
      await queryClient.refetchQueries({ queryKey: ['service-cases', serviceAreaId], type: 'active' });
    },
  });
}
