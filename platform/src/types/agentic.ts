export const AUTHENTICATION_LEVELS = ['A0', 'A1', 'A2', 'A3', 'A4'] as const;
export type AuthenticationLevel = (typeof AUTHENTICATION_LEVELS)[number];

export const AGENT_CONTRACT_STATUSES = [
  'draft',
  'testing',
  'published',
  'suspended',
  'retired',
] as const;
export type AgentContractStatus = (typeof AGENT_CONTRACT_STATUSES)[number];

export const AGENT_AUTHORITY_LEVELS = [
  'inspect',
  'propose',
  'perform',
  'approval_required',
  'prohibited',
] as const;
export type AgentAuthority = (typeof AGENT_AUTHORITY_LEVELS)[number];

export const AGENT_MODEL_PROFILES = ['fast', 'balanced', 'smart'] as const;
export type AgentModelProfile = (typeof AGENT_MODEL_PROFILES)[number];

export const CAPABILITY_PROVIDER_TYPES = ['connector', 'node', 'platform', 'procedure'] as const;
export type CapabilityProviderType = (typeof CAPABILITY_PROVIDER_TYPES)[number];

export const CAPABILITY_EFFECTS = [
  'read',
  'transform',
  'communicate',
  'write',
  'financial',
  'human_request',
] as const;
export type CapabilityEffect = (typeof CAPABILITY_EFFECTS)[number];

export const CAPABILITY_RISK_LEVELS = ['low', 'medium', 'high', 'critical'] as const;
export type CapabilityRisk = (typeof CAPABILITY_RISK_LEVELS)[number];

export const DATA_SENSITIVITY_LEVELS = ['operational', 'personal', 'special_category'] as const;
export type DataSensitivity = (typeof DATA_SENSITIVITY_LEVELS)[number];

export const CAPABILITY_CERTIFICATION_STATES = [
  'declared',
  'connected',
  'executable',
  'read_ready',
  'propose_ready',
  'autonomous_ready',
  'suspended',
  'deprecated',
] as const;
export type CapabilityCertification = (typeof CAPABILITY_CERTIFICATION_STATES)[number];

export type JsonSchema = Record<string, unknown>;

export interface AgentScopeBinding {
  source: string;
  requiredAuthentication?: AuthenticationLevel;
}

export interface AgentScope {
  organisationId: string;
  serviceAreaId: string;
  procedureReleaseId: string;
  caseBinding: 'current_case';
  personBinding?: AgentScopeBinding;
  propertyBinding?: AgentScopeBinding;
  objectTypes?: string[];
  allowedFields?: Record<string, string[]>;
  maximumRecords?: number;
}

export interface AgentCapabilityGrant {
  capabilityId: string;
  capabilityVersion: string;
  authority: AgentAuthority;
  constraints?: Record<string, unknown>;
  notifyAfterPerform?: boolean;
  approvalPolicyId?: string;
}

export interface AgentControlBinding {
  controlId: string;
  version: string;
  effect?: string;
}

export interface AgentBoundaries {
  may?: string[];
  must: string[];
  mustNot: string[];
}

export interface AgentLimits {
  maxActions: number;
  maxCapabilityCalls: number;
  maxClarificationTurns?: number;
  maxWrites?: number;
  maxDurationSeconds: number;
  maxCredits?: number;
  maxConsecutiveErrors: number;
}

export type CompletionFailureBehaviour = 'continue' | 'escalate' | 'stop' | 'fail';

export interface AgentCompletionCriterion {
  id: string;
  description: string;
  verification: Record<string, unknown>;
  mandatory: boolean;
  onFailure?: CompletionFailureBehaviour;
}

export interface AgentCompletionDefinition {
  criteria: AgentCompletionCriterion[];
  terminalStates: string[];
}

export interface AgentEscalationDefinition {
  conditions?: string[];
  capabilityId?: string;
  timeoutSeconds?: number;
  /** When false, a run that cannot progress ends blocked instead of handing to a person. */
  humanEscalationEnabled?: boolean;
}

/**
 * An artefact the agent must produce. Deliverable keys are the contract's
 * interface to the rest of the Procedure — a downstream node references them as
 * `{{<agentNodeId>.<key>}}` — so they are declared by the designer and never
 * invented by the model.
 */
export interface AgentDeliverableDefinition {
  key: string;
  label: string;
  description: string;
  format: 'text' | 'markdown' | 'timeline' | 'determination' | 'json';
  required: boolean;
  residentFacing?: boolean;
  decisionAreas?: string[];
}

export interface AgentContractProvenance {
  sourceType?: 'conversation' | 'policy' | 'procedure' | 'manual' | 'system';
  sourceId?: string;
  sourceVersion?: string;
  description?: string;
  [key: string]: unknown;
}

export interface AgentContract {
  id: string;
  version: number;
  status?: AgentContractStatus;
  label: string;
  objective: string;
  purpose?: string;
  scope: AgentScope;
  capabilities: AgentCapabilityGrant[];
  controls?: AgentControlBinding[];
  boundaries: AgentBoundaries;
  limits: AgentLimits;
  completion: AgentCompletionDefinition;
  escalation: AgentEscalationDefinition;
  deliverables?: AgentDeliverableDefinition[];
  modelProfile: AgentModelProfile;
  provenance?: AgentContractProvenance[];
}

export interface CapabilityProvider {
  type: CapabilityProviderType;
  id: string;
}

export interface CapabilityDefinition {
  id: string;
  version: string;
  name: string;
  description: string;
  provider: CapabilityProvider;
  effect: CapabilityEffect;
  risk: CapabilityRisk;
  dataSensitivity: DataSensitivity;
  minimumAuthentication?: AuthenticationLevel;
  defaultAuthority?: AgentAuthority;
  inputSchema: JsonSchema;
  outputSchema: JsonSchema;
  dryRunSupported?: boolean;
  dryRunRequired?: boolean;
  idempotent?: boolean;
  reversible?: boolean;
  rateLimit?: string;
  timeoutSeconds?: number;
  recoverableErrors?: string[];
  certification: CapabilityCertification;
  auditBehaviour?: string;
}

export interface ValidationIssue {
  path: string;
  message: string;
  code: string;
}

export type ValidationResult<T> =
  | { success: true; data: T; issues: ValidationIssue[] }
  | { success: false; data?: undefined; issues: ValidationIssue[] };
