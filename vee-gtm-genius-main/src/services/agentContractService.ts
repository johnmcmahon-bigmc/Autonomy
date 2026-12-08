import { supabase } from '@/integrations/supabase/client';
import type { AgentContract, ValidationIssue } from '@/types/agentic';

export interface AgentContractRow {
  id: string;
  organization_id: string;
  service_area_id: string;
  procedure_release_id: string;
  canvas_node_id: string;
  label: string;
  status: 'draft' | 'testing' | 'published' | 'suspended' | 'retired';
  current_version: number;
  published_version: number | null;
  contract: AgentContract;
  validation_summary: { valid: boolean; issues: ValidationIssue[] };
  simulation_status?: string | null;
  simulation_required?: boolean | null;
  last_simulation_run_id?: string | null;
}

export interface AgentSimulationOutcome {
  status: 'passed' | 'failed' | 'running';
  passedScenarios: number;
  failedScenarios: number;
  totalScenarios: number;
  runId: string;
}

async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) throw new Error(error.message || `${fn} failed.`);
  if (data?.error) throw new Error(data.error.message || `${fn} failed.`);
  return data as T;
}

/** Retrieve the persisted contract so the modal never forgets a passed test. */
export async function getAgentContract(input: {
  organizationId: string;
  userId: string;
  id: string;
}): Promise<AgentContractRow | null> {
  try {
    const data = await invoke<{ contract: AgentContractRow }>('agent-contracts', {
      action: 'get',
      organization_id: input.organizationId,
      user_id: input.userId,
      id: input.id,
    });
    return data.contract ?? null;
  } catch {
    return null;
  }
}

export async function createAgentContract(input: {
  organizationId: string;
  userId: string;
  serviceAreaId: string;
  procedureReleaseId: string;
  canvasNodeId: string;
  label: string;
  contract: AgentContract;
  compiledFrom?: unknown[];
}): Promise<AgentContractRow> {
  const data = await invoke<{ contract: AgentContractRow }>('agent-contracts', {
    action: 'create',
    organization_id: input.organizationId,
    user_id: input.userId,
    service_area_id: input.serviceAreaId,
    procedure_release_id: input.procedureReleaseId,
    canvas_node_id: input.canvasNodeId,
    label: input.label,
    contract: input.contract,
    compiled_from: input.compiledFrom ?? [],
  });
  return data.contract;
}

export async function updateAgentContract(input: {
  organizationId: string;
  userId: string;
  id: string;
  label: string;
  contract: AgentContract;
}): Promise<AgentContractRow> {
  const data = await invoke<{ contract: AgentContractRow }>('agent-contracts', {
    action: 'update',
    organization_id: input.organizationId,
    user_id: input.userId,
    id: input.id,
    label: input.label,
    contract: input.contract,
  });
  return data.contract;
}

export async function publishAgentContract(input: {
  organizationId: string;
  userId: string;
  id: string;
  reason?: string;
}): Promise<AgentContractRow> {
  const data = await invoke<{ contract: AgentContractRow }>('agent-contracts', {
    action: 'publish',
    organization_id: input.organizationId,
    user_id: input.userId,
    id: input.id,
    reason: input.reason ?? 'Published from the procedure canvas.',
  });
  return data.contract;
}

export interface CapabilitySyncResult {
  synced: Array<Record<string, unknown>>;
  rejected: Array<{ capability_key: string; reason: string }>;
}

/**
 * Register the read capabilities this Procedure's canvas implies, so the agent
 * can be granted them. Discovery alone never made a capability grantable: the
 * registry is the only source the runtime loads from.
 */
export async function syncProcedureNodeCapabilities(input: {
  organizationId: string;
  userId: string;
  procedureReleaseId: string;
  capabilities: Array<Record<string, unknown>>;
}): Promise<CapabilitySyncResult> {
  if (!input.capabilities.length) return { synced: [], rejected: [] };
  const data = await invoke<CapabilitySyncResult>('capability-registry', {
    action: 'sync_procedure_nodes',
    organization_id: input.organizationId,
    user_id: input.userId,
    procedure_release_id: input.procedureReleaseId,
    capabilities: input.capabilities,
  });
  return { synced: data.synced ?? [], rejected: data.rejected ?? [] };
}

export async function runAgentSimulation(input: {
  organizationId: string;
  userId: string;
  agentContractId: string;
  mode?: 'simulation' | 'shadow';
}): Promise<AgentSimulationOutcome> {
  const data = await invoke<{ run: Record<string, unknown> }>('simulate-outcome-agent', {
    action: 'run',
    organization_id: input.organizationId,
    user_id: input.userId,
    agent_contract_id: input.agentContractId,
    mode: input.mode ?? 'simulation',
  });
  const run = data.run ?? {};
  return {
    status: (run.status as AgentSimulationOutcome['status']) ?? 'failed',
    passedScenarios: Number(run.passed_scenarios ?? 0),
    failedScenarios: Number(run.failed_scenarios ?? 0),
    totalScenarios: Number(run.total_scenarios ?? 0),
    runId: String(run.id ?? ''),
  };
}
