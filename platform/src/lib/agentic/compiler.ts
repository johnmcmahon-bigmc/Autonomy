import type { AgentContract, AgentAuthority, CapabilityDefinition } from '@/types/agentic';

export interface AgentCompilerCapability extends CapabilityDefinition {
  sourceLabel?: string;
}

export interface AgentCompilerProposal {
  summary: string;
  contract: AgentContract;
  capabilityRationale: Record<string, string>;
  questions: string[];
  warnings: string[];
}

/** An artefact the agent must hand back for the rest of the Procedure to use. */
export interface AgentDeliverableSpec {
  key: string;
  label: string;
  description: string;
  format: 'text' | 'markdown' | 'timeline' | 'determination' | 'json';
  required: boolean;
  /** Goes to a resident, so resident-communication authority applies. */
  residentFacing?: boolean;
  decisionAreas?: string[];
}

export interface AgentCompilerInput {
  organisationId: string;
  serviceAreaId: string;
  procedureReleaseId: string;
  label: string;
  objective: string;
  availableCapabilities: AgentCompilerCapability[];
  policyControls?: Array<{ id: string; version: string; description?: string; effect?: string }>;
  deliverables?: AgentDeliverableSpec[];
  humanEscalationEnabled?: boolean;
  existingContract?: AgentContract;
}

function safeAuthority(capability: CapabilityDefinition): AgentAuthority {
  if (capability.certification === 'suspended' || capability.certification === 'deprecated') return 'prohibited';
  if (capability.risk === 'critical' || capability.effect === 'financial') return 'approval_required';
  // The conservative fallback never grants a high-risk write: an operator must
  // grant it deliberately through a compiled and reviewed contract.
  if (capability.risk === 'high' && capability.effect !== 'read') return 'prohibited';
  if (capability.certification === 'autonomous_ready' && capability.defaultAuthority === 'perform') return 'propose';
  if (capability.certification === 'propose_ready' || capability.certification === 'autonomous_ready') return 'propose';
  if (capability.certification === 'read_ready' && capability.effect === 'read') return 'inspect';
  return 'prohibited';
}

export function createSafeCompilerFallback(input: AgentCompilerInput): AgentCompilerProposal {
  const grants = input.availableCapabilities.map((capability) => ({
    capabilityId: capability.id,
    capabilityVersion: capability.version,
    authority: safeAuthority(capability),
  }));

  return {
    summary: input.objective.trim(),
    contract: {
      id: input.existingContract?.id ?? `draft-${crypto.randomUUID()}`,
      version: input.existingContract?.version ?? 1,
      status: 'draft',
      label: input.label.trim() || 'Outcome Agent',
      objective: input.objective.trim(),
      scope: {
        organisationId: input.organisationId,
        serviceAreaId: input.serviceAreaId,
        procedureReleaseId: input.procedureReleaseId,
        caseBinding: 'current_case',
      },
      capabilities: grants,
      controls: input.policyControls?.map((control) => ({ controlId: control.id, version: control.version, effect: control.effect })),
      boundaries: {
        may: ['Use explicitly approved capabilities within the current procedure and case scope.'],
        must: ['Respect capability authority, policy controls, authentication requirements and runtime limits.', 'Escalate when required information or authority is unavailable.'],
        mustNot: ['Access capabilities not listed in this contract.', 'Expand organisation, case, person or property scope.', 'Treat generated text as approval.'],
      },
      limits: {
        maxActions: 12,
        maxCapabilityCalls: 12,
        maxClarificationTurns: 5,
        maxWrites: 0,
        maxDurationSeconds: 600,
        maxCredits: 100,
        maxConsecutiveErrors: 2,
      },
      completion: {
        criteria: [{
          id: 'outcome-evidenced',
          description: 'The requested outcome is either completed with evidence or explicitly escalated with the unresolved reason.',
          verification: { type: 'agent_completion_evaluator' },
          mandatory: true,
          onFailure: 'escalate',
        }],
        terminalStates: ['completed', 'escalated', 'blocked'],
      },
      escalation: {
        conditions: ['A prohibited action is required.', 'Policy requires human judgement.', 'Required evidence cannot be obtained.', 'Two consecutive capability errors occur.'],
      },
      modelProfile: 'balanced',
      provenance: [{ sourceType: 'conversation', description: 'Compiled from the service designer outcome statement.' }],
    },
    capabilityRationale: Object.fromEntries(input.availableCapabilities.map((capability) => [capability.id, `Proposed as ${safeAuthority(capability)} from ${capability.certification} certification.`])),
    questions: input.objective.trim() ? [] : ['What clear service outcome should the agent achieve?'],
    warnings: grants.some((grant) => grant.authority === 'prohibited') ? ['Some available capabilities are not certified for agent use and remain prohibited.'] : [],
  };
}

export function clampCompilerProposal(input: AgentCompilerInput, proposal: AgentCompilerProposal): AgentCompilerProposal {
  const available = new Map(input.availableCapabilities.map((capability) => [capability.id, capability]));
  const contract = proposal.contract;
  contract.scope = {
    ...contract.scope,
    organisationId: input.organisationId,
    serviceAreaId: input.serviceAreaId,
    procedureReleaseId: input.procedureReleaseId,
    caseBinding: 'current_case',
  };
  contract.status = 'draft';
  contract.limits.maxWrites = 0;
  contract.capabilities = contract.capabilities
    .filter((grant) => available.has(grant.capabilityId))
    .map((grant) => {
      const capability = available.get(grant.capabilityId)!;
      const maximum = safeAuthority(capability);
      const authorityOrder: AgentAuthority[] = ['prohibited', 'inspect', 'propose', 'approval_required', 'perform'];
      return {
        ...grant,
        capabilityVersion: capability.version,
        authority: authorityOrder.indexOf(grant.authority) > authorityOrder.indexOf(maximum) ? maximum : grant.authority,
      };
    });
  return { ...proposal, contract };
}