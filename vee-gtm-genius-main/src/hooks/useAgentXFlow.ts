/* eslint-disable @typescript-eslint/no-explicit-any --
   The agent audit tables are not in the generated Supabase types, so every row
   arrives untyped and each mapper below is the boundary that gives it a shape.
   Typing the raw rows as `unknown` would only move the casts inline. */
import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type {
  AgentActionRecord,
  AgentDeliverableRecord,
  AgentEventRecord,
  AgentRunRecord,
} from '@/types/agentExecution';

export interface AgentXFlowData {
  run: AgentRunRecord;
  actions: AgentActionRecord[];
  events: AgentEventRecord[];
  deliverables: AgentDeliverableRecord[];
}

/** Statuses where more rows are still expected to arrive. */
const LIVE_STATUSES = new Set(['pending', 'running', 'continuing', 'awaiting_input', 'awaiting_approval']);

function mapRun(row: any): AgentRunRecord {
  return {
    id: row.id, organizationId: row.organization_id, starExecutionId: row.star_execution_id,
    parentNodeId: row.parent_node_id, agentContractId: row.agent_contract_id,
    agentContractVersion: row.agent_contract_version, objective: row.objective,
    resolvedObjective: row.resolved_objective ?? null,
    scopeSnapshot: row.scope_snapshot ?? {}, capabilitySnapshot: row.capability_snapshot ?? [],
    controlSnapshot: row.control_snapshot ?? [], modelProfile: row.model_profile, status: row.status,
    completionResult: row.completion_result, actionCount: row.action_count,
    capabilityCallCount: row.capability_call_count, writeCount: row.write_count,
    clarificationTurnCount: row.clarification_turn_count, consecutiveErrorCount: row.consecutive_error_count,
    creditsUsed: row.credits_used, costUsd: Number(row.cost_usd ?? 0),
    promptTokens: Number(row.prompt_tokens ?? 0), completionTokens: Number(row.completion_tokens ?? 0),
    modelCalls: Number(row.model_calls ?? 0),
    systemsAccessed: Array.isArray(row.systems_accessed) ? row.systems_accessed.map(String) : [],
    recordsRead: Number(row.records_read ?? 0), deliverableCount: Number(row.deliverable_count ?? 0),
    sliceCount: Number(row.slice_count ?? 0),
    capabilityDrift: Array.isArray(row.capability_drift) ? row.capability_drift : [],
    startedAt: row.started_at, completedAt: row.completed_at, createdAt: row.created_at,
  };
}

function mapAction(row: any): AgentActionRecord {
  return {
    id: row.id, organizationId: row.organization_id, agentRunId: row.agent_run_id,
    sequenceNumber: row.sequence_number, actionType: row.action_type, status: row.status,
    capabilityDefinitionId: row.capability_definition_id, capabilityVersion: row.capability_version,
    authority: row.authority, redactedArgumentSummary: row.redacted_argument_summary,
    permissionDecision: row.permission_decision, controlDecisions: row.control_decisions ?? [],
    observation: row.observation, rationaleSummary: row.rationale_summary, error: row.error,
    creditsUsed: row.credits_used, costUsd: Number(row.cost_usd ?? 0),
    startedAt: row.started_at, completedAt: row.completed_at, createdAt: row.created_at,
  };
}

function mapEvent(row: any): AgentEventRecord {
  return {
    id: row.id, organizationId: row.organization_id, agentRunId: row.agent_run_id,
    actionId: row.action_id, eventType: row.event_type, eventVersion: row.event_version,
    payload: row.payload ?? {}, visibility: row.visibility, occurredAt: row.occurred_at,
  };
}

function mapDeliverable(row: any): AgentDeliverableRecord {
  return {
    id: row.id, agentRunId: row.agent_run_id, actionId: row.action_id,
    deliverableKey: row.deliverable_key, label: row.label, format: row.format,
    content: row.content ?? {}, evidenceActionIds: Array.isArray(row.evidence_action_ids) ? row.evidence_action_ids : [],
    status: row.status, sensitivity: row.sensitivity, revision: Number(row.revision ?? 1),
    createdAt: row.created_at,
  };
}

/**
 * The agent's audit trail, streamed. Actions and events are written as the loop
 * proceeds, so a realtime subscription shows the run assembling itself rather
 * than appearing complete some seconds after it finished. Polling is kept as a
 * slow safety net for the case where replication is unavailable.
 */
export function useAgentXFlow(starExecutionId: string | null, parentNodeId: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ['agent-xflow', starExecutionId, parentNodeId], [starExecutionId, parentNodeId]);

  const query = useQuery({
    queryKey,
    enabled: Boolean(user?.id && starExecutionId && parentNodeId),
    queryFn: async (): Promise<AgentXFlowData | null> => {
      const { data: run, error: runError } = await (supabase as any)
        .from('agent_runs')
        .select('*')
        .eq('star_execution_id', starExecutionId!)
        .eq('parent_node_id', parentNodeId!)
        .maybeSingle();
      if (runError) throw new Error(`Agent XFlow could not be loaded: ${runError.message}`);
      if (!run) return null;

      const [
        { data: actions, error: actionsError },
        { data: events, error: eventsError },
        { data: deliverables, error: deliverablesError },
      ] = await Promise.all([
        (supabase as any).from('agent_actions').select('*').eq('agent_run_id', run.id).order('sequence_number'),
        (supabase as any).from('agent_events').select('*').eq('agent_run_id', run.id).order('id'),
        (supabase as any).from('agent_run_deliverables').select('*').eq('agent_run_id', run.id).order('created_at'),
      ]);
      if (actionsError) throw new Error(`Agent actions could not be loaded: ${actionsError.message}`);
      if (eventsError) throw new Error(`Agent events could not be loaded: ${eventsError.message}`);
      // Deliverables are a newer table; a workspace mid-migration should still
      // get its audit trail rather than an error screen.
      if (deliverablesError) console.warn('[useAgentXFlow] deliverables unavailable', deliverablesError.message);

      return {
        run: mapRun(run),
        actions: (actions ?? []).map(mapAction),
        events: (events ?? []).map(mapEvent),
        deliverables: (deliverables ?? []).map(mapDeliverable),
      };
    },
    // Only poll while the run could still change, and slowly — realtime is the
    // primary signal, this just covers replication gaps.
    refetchInterval: (query) => {
      const status = query.state.data?.run?.status;
      if (!status) return 4_000;
      return LIVE_STATUSES.has(status) ? 6_000 : false;
    },
  });

  const runId = query.data?.run?.id ?? null;
  const isLive = query.data ? LIVE_STATUSES.has(query.data.run.status) : true;

  useEffect(() => {
    if (!runId || !isLive) return;
    const invalidate = () => { void queryClient.invalidateQueries({ queryKey }); };
    const channel = supabase
      .channel(`agent-xflow-${runId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agent_actions', filter: `agent_run_id=eq.${runId}` }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agent_events', filter: `agent_run_id=eq.${runId}` }, invalidate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'agent_run_deliverables', filter: `agent_run_id=eq.${runId}` }, invalidate)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'agent_runs', filter: `id=eq.${runId}` }, invalidate)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [runId, isLive, queryClient, queryKey]);

  return query;
}
