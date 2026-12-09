import type {
  AgentContract,
  AgentDeliverableDefinition,
  AgentModelProfile,
  CapabilityCertification,
} from './agentic';

/**
 * Starting point for a new agent. A complaint investigation is the shape this
 * node was built for, so the defaults describe that work rather than leaving a
 * designer to guess what an artefact declaration looks like.
 */
export const DEFAULT_OUTCOME_AGENT_DELIVERABLES: AgentDeliverableDefinition[] = [
  {
    key: 'timeline',
    label: 'Timeline of events',
    description:
      'A dated sequence of what happened, built only from the records and context retrieved in this Procedure, with any gaps stated explicitly.',
    format: 'timeline',
    required: true,
  },
  {
    key: 'determination',
    label: 'Investigation finding',
    description:
      'Whether the complaint should be upheld, partially upheld or not upheld, with the reasoning and the evidence each conclusion rests on. This is a recommendation for a case worker, not a decision.',
    format: 'determination',
    required: true,
    // Deliberately not gated on case closure: recommending a finding is not the
    // same act as closing a case, and closing one needs a write capability the
    // contract's write ceiling forbids outright.
  },
  {
    key: 'stage_1_response',
    label: 'Draft Stage 1 response',
    description:
      'A draft reply to the resident in plain British English: what was investigated, what was found, what happens next, and how to escalate to Stage 2.',
    format: 'markdown',
    required: true,
    residentFacing: true,
    decisionAreas: ['resident_communications'],
  },
];

export const OUTCOME_AGENT_STEPS = [
  'outcome',
  'capabilities',
  'authority',
  'deliverables',
  'boundaries',
  'completion',
  'review',
] as const;

export type OutcomeAgentStep = (typeof OUTCOME_AGENT_STEPS)[number];

export interface OutcomeAgentCapabilitySummary {
  capabilityId: string;
  name: string;
  sourceLabel: string;
  certification: CapabilityCertification;
  authority: 'inspect' | 'propose' | 'perform' | 'approval_required' | 'prohibited';
  risk: 'low' | 'medium' | 'high' | 'critical';
  effect: 'read' | 'transform' | 'communicate' | 'write' | 'financial' | 'human_request';
}

export type OutcomeAgentAuthorityLevel = OutcomeAgentCapabilitySummary['authority'];

/** Governed decision areas the designer controls directly, independent of the
 *  capability registry. These are clamped server-side during compilation. */
export const OUTCOME_AGENT_DECISION_AREAS = [
  {
    id: 'upstream_context',
    label: 'Read upstream Procedure context',
    description: 'Use data already retrieved by earlier steps in this Procedure.',
    options: ['inspect', 'prohibited'],
    default: 'inspect',
  },
  {
    id: 'external_writes',
    label: 'External writes',
    description: 'Create or change records in connected systems such as MRI Housing.',
    options: ['prohibited', 'approval_required'],
    default: 'prohibited',
  },
  {
    id: 'resident_communications',
    label: 'Resident communications',
    // The agent never sends. `propose` lets it draft something a person sends;
    // `approval_required` adds a recorded approval before anything downstream
    // may use the draft; `prohibited` stops it writing resident-facing text at
    // all, which also stops any resident-facing artefact it was asked for.
    description: 'Draft text intended for a resident. The agent never sends anything itself.',
    options: ['propose', 'approval_required', 'prohibited'],
    default: 'propose',
  },
  {
    id: 'case_closure',
    label: 'Case closure',
    description: 'Close, resolve or withdraw a case.',
    options: ['prohibited', 'approval_required'],
    default: 'prohibited',
  },
  {
    id: 'compensation_decision',
    label: 'Compensation decision',
    description: 'Decide or offer financial redress.',
    options: ['approval_required', 'prohibited'],
    default: 'approval_required',
  },
] as const satisfies ReadonlyArray<{
  id: string;
  label: string;
  description: string;
  options: ReadonlyArray<OutcomeAgentAuthorityLevel>;
  default: OutcomeAgentAuthorityLevel;
}>;

export type OutcomeAgentDecisionAreaId = (typeof OUTCOME_AGENT_DECISION_AREAS)[number]['id'];

export type OutcomeAgentDecisionPolicy = Partial<Record<OutcomeAgentDecisionAreaId, OutcomeAgentAuthorityLevel>>;

export const DEFAULT_OUTCOME_AGENT_DECISION_POLICY: OutcomeAgentDecisionPolicy = Object.fromEntries(
  OUTCOME_AGENT_DECISION_AREAS.map((area) => [area.id, area.default]),
) as OutcomeAgentDecisionPolicy;

export const OUTCOME_AGENT_AUTHORITY_LABELS: Record<OutcomeAgentAuthorityLevel, string> = {
  inspect: 'Inspect',
  propose: 'Propose',
  perform: 'Perform',
  approval_required: 'Approval required',
  prohibited: 'Prohibited',
};

export interface OutcomeAgentNodeData extends Record<string, unknown> {
  label: string;
  objective: string;
  purpose?: string;
  modelProfile: AgentModelProfile;
  contractStatus: 'not_configured' | 'draft' | 'valid' | 'testing' | 'published' | 'blocked';
  contractId?: string;
  contractVersion?: number;
  /** Server-confirmed published version, if any. */
  publishedVersion?: number;
  /** Last known server simulation state for the current version. */
  simulationStatus?: 'not_run' | 'passed' | 'failed' | 'stale';
  draftContract?: AgentContract;
  capabilitySummaries: OutcomeAgentCapabilitySummary[];
  /** Designer-set authority for governed decision areas. */
  decisionPolicy?: OutcomeAgentDecisionPolicy;
  /** Artefacts the agent must hand back, referenced by downstream nodes. */
  deliverables?: AgentDeliverableDefinition[];
  maximumActions: number;
  humanEscalationEnabled: boolean;
  compiledAt?: string;
  validationIssueCount?: number;
}

export const DEFAULT_OUTCOME_AGENT_NODE_DATA: OutcomeAgentNodeData = {
  label: 'Outcome Agent',
  objective: '',
  purpose: '',
  modelProfile: 'balanced',
  contractStatus: 'not_configured',
  capabilitySummaries: [],
  decisionPolicy: { ...DEFAULT_OUTCOME_AGENT_DECISION_POLICY },
  deliverables: DEFAULT_OUTCOME_AGENT_DELIVERABLES.map((item) => ({ ...item })),
  maximumActions: 12,
  humanEscalationEnabled: true,
  validationIssueCount: 0,
};

export function outcomeAgentNodeSublabel(data: OutcomeAgentNodeData): string {
  if (!data.objective.trim()) return 'Describe the outcome';
  const capabilityCount = data.capabilitySummaries.filter((item) => item.authority !== 'prohibited').length;
  const required = (data.deliverables ?? []).filter((item) => item.required).length;
  const sources = capabilityCount === 1 ? '1 source' : `${capabilityCount} sources`;
  if (required > 0) {
    return `${sources} · ${required} artefact${required === 1 ? '' : 's'} · max ${data.maximumActions}`;
  }
  const actionLabel = data.maximumActions === 1 ? 'action' : 'actions';
  return `${sources} · max ${data.maximumActions} ${actionLabel}`;
}

/**
 * Governance conflicts a designer must resolve before publishing: a required
 * artefact the decision policy forbids the agent from drafting. Previously this
 * surfaced only at run time, as an escalation nobody could explain.
 */
export function outcomeAgentPolicyConflicts(data: OutcomeAgentNodeData): Array<{ deliverableKey: string; label: string; area: OutcomeAgentDecisionAreaId; message: string }> {
  const policy = { ...DEFAULT_OUTCOME_AGENT_DECISION_POLICY, ...(data.decisionPolicy ?? {}) };
  const areaLabel = (id: OutcomeAgentDecisionAreaId) =>
    OUTCOME_AGENT_DECISION_AREAS.find((area) => area.id === id)?.label ?? id;

  return (data.deliverables ?? []).flatMap((deliverable) => {
    const areas = new Set<OutcomeAgentDecisionAreaId>(
      (deliverable.decisionAreas ?? []).filter((area): area is OutcomeAgentDecisionAreaId =>
        OUTCOME_AGENT_DECISION_AREAS.some((item) => item.id === area)),
    );
    if (deliverable.residentFacing) areas.add('resident_communications');
    return [...areas]
      .filter((area) => policy[area] === 'prohibited')
      .map((area) => ({
        deliverableKey: deliverable.key,
        label: deliverable.label,
        area,
        message: `${deliverable.label} cannot be drafted while ${areaLabel(area)} is prohibited.${deliverable.required ? ' The run will escalate instead of completing.' : ''}`,
      }));
  });
}