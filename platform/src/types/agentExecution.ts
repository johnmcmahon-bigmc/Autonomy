export type AgentRunStatus = 'pending' | 'running' | 'continuing' | 'awaiting_input' | 'awaiting_approval' | 'completed' | 'escalated' | 'blocked' | 'failed' | 'cancelled';
export type AgentActionType = 'observe' | 'plan' | 'capability_call' | 'clarification' | 'approval_request' | 'completion_check' | 'escalation' | 'stop' | 'deliverable' | 'control_evaluation';
export type AgentActionStatus = 'proposed' | 'authorised' | 'denied' | 'running' | 'completed' | 'blocked' | 'failed' | 'cancelled';

export interface AgentRunRecord {
  id: string;
  organizationId: string;
  starExecutionId: string;
  parentNodeId: string;
  agentContractId: string;
  agentContractVersion: number;
  objective: string;
  scopeSnapshot: Record<string, unknown>;
  capabilitySnapshot: unknown[];
  controlSnapshot: unknown[];
  modelProfile: 'fast' | 'balanced' | 'smart';
  status: AgentRunStatus;
  completionResult?: Record<string, unknown> | null;
  actionCount: number;
  capabilityCallCount: number;
  writeCount: number;
  clarificationTurnCount: number;
  consecutiveErrorCount: number;
  creditsUsed: number;
  costUsd: number;
  /** The objective after upstream token interpolation — what was actually asked. */
  resolvedObjective?: string | null;
  promptTokens: number;
  completionTokens: number;
  modelCalls: number;
  /** Distinct sources the agent read from during the run. */
  systemsAccessed: string[];
  recordsRead: number;
  deliverableCount: number;
  sliceCount: number;
  /** Granted capabilities that were unavailable at run time. */
  capabilityDrift: Array<Record<string, unknown>>;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface AgentDeliverableRecord {
  id: string;
  agentRunId: string;
  actionId?: string | null;
  deliverableKey: string;
  label: string;
  format: 'text' | 'markdown' | 'timeline' | 'determination' | 'json';
  content: Record<string, unknown>;
  evidenceActionIds: string[];
  status: 'proposed' | 'accepted' | 'rejected' | 'superseded';
  sensitivity: 'operational' | 'personal' | 'special_category';
  revision: number;
  createdAt: string;
}

export interface AgentActionRecord {
  id: string;
  organizationId: string;
  agentRunId: string;
  sequenceNumber: number;
  actionType: AgentActionType;
  status: AgentActionStatus;
  capabilityDefinitionId?: string | null;
  capabilityVersion?: number | null;
  authority?: string | null;
  redactedArgumentSummary?: Record<string, unknown> | null;
  permissionDecision?: Record<string, unknown> | null;
  controlDecisions: unknown[];
  observation?: Record<string, unknown> | null;
  rationaleSummary?: string | null;
  error?: Record<string, unknown> | null;
  creditsUsed: number;
  costUsd: number;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface AgentEventRecord {
  id: number;
  organizationId: string;
  agentRunId: string;
  actionId?: string | null;
  eventType: string;
  eventVersion: number;
  payload: Record<string, unknown>;
  visibility: 'service' | 'audit' | 'restricted';
  occurredAt: string;
}