import { supabase } from '@/integrations/supabase/client';
import type { AgentCompilerInput, AgentCompilerProposal } from '@/lib/agentic/compiler';

export interface CompileAgentContractRequest extends AgentCompilerInput {
  userId: string;
}

export async function compileAgentContract(input: CompileAgentContractRequest): Promise<AgentCompilerProposal> {
  const { data, error } = await supabase.functions.invoke('compile-agent-contract', {
    body: {
      user_id: input.userId,
      organization_id: input.organisationId,
      service_area_id: input.serviceAreaId,
      procedure_release_id: input.procedureReleaseId,
      label: input.label,
      objective: input.objective,
      available_capabilities: input.availableCapabilities,
      policy_controls: input.policyControls ?? [],
      deliverables: input.deliverables ?? [],
      human_escalation_enabled: input.humanEscalationEnabled !== false,
      existing_contract: input.existingContract,
    },
  });

  if (error) {
    // `functions.invoke` collapses every non-2xx into "non-2xx status code".
    // Read the JSON body so the designer sees the actual governance reason.
    let detail = '';
    const context = (error as { context?: Response }).context;
    if (context && typeof context.text === 'function') {
      try {
        const raw = await context.text();
        const parsed = raw ? JSON.parse(raw) : null;
        detail = parsed?.error?.message ?? parsed?.message ?? raw ?? '';
      } catch {
        detail = '';
      }
    }
    throw new Error(detail || error.message || 'Autonomy could not interpret this outcome.');
  }
  if (data?.error) throw new Error(data.error.message || 'Autonomy could not interpret this outcome.');
  if (!data?.proposal) throw new Error('Autonomy returned no Agent Contract proposal.');
  return data.proposal as AgentCompilerProposal;
}