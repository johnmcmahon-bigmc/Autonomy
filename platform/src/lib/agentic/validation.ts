import { z } from 'zod';
import {
  AGENT_AUTHORITY_LEVELS,
  AGENT_CONTRACT_STATUSES,
  AGENT_MODEL_PROFILES,
  AUTHENTICATION_LEVELS,
  CAPABILITY_CERTIFICATION_STATES,
  CAPABILITY_EFFECTS,
  CAPABILITY_PROVIDER_TYPES,
  CAPABILITY_RISK_LEVELS,
  DATA_SENSITIVITY_LEVELS,
  type AgentContract,
  type CapabilityDefinition,
  type ValidationIssue,
  type ValidationResult,
} from '@/types/agentic';

const nonEmptyString = z.string().trim().min(1);
const jsonObject = z.record(z.unknown());

export const agentScopeBindingSchema = z.object({
  source: nonEmptyString,
  requiredAuthentication: z.enum(AUTHENTICATION_LEVELS).optional(),
}).strict();

export const capabilityGrantSchema = z.object({
  capabilityId: nonEmptyString,
  capabilityVersion: nonEmptyString,
  authority: z.enum(AGENT_AUTHORITY_LEVELS),
  constraints: jsonObject.optional(),
  notifyAfterPerform: z.boolean().optional(),
  approvalPolicyId: nonEmptyString.optional(),
}).strict().superRefine((grant, context) => {
  if (grant.authority === 'approval_required' && !grant.approvalPolicyId) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['approvalPolicyId'],
      message: 'Approval-required capabilities must identify an approval policy.',
    });
  }

  if (grant.notifyAfterPerform && grant.authority !== 'perform') {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['notifyAfterPerform'],
      message: 'Post-action notification is only valid for perform authority.',
    });
  }
});

export const completionCriterionSchema = z.object({
  id: nonEmptyString,
  description: nonEmptyString,
  verification: jsonObject,
  mandatory: z.boolean(),
  onFailure: z.enum(['continue', 'escalate', 'stop', 'fail']).optional(),
}).strict();

export const agentContractSchema = z.object({
  id: nonEmptyString,
  version: z.number().int().min(1),
  status: z.enum(AGENT_CONTRACT_STATUSES).optional(),
  label: nonEmptyString.max(120),
  objective: nonEmptyString,
  purpose: z.string().optional(),
  scope: z.object({
    organisationId: nonEmptyString,
    serviceAreaId: nonEmptyString,
    procedureReleaseId: nonEmptyString,
    caseBinding: z.literal('current_case'),
    personBinding: agentScopeBindingSchema.optional(),
    propertyBinding: agentScopeBindingSchema.optional(),
    objectTypes: z.array(nonEmptyString).refine((items) => new Set(items).size === items.length, {
      message: 'Object types must be unique.',
    }).optional(),
    allowedFields: z.record(z.array(nonEmptyString)).optional(),
    maximumRecords: z.number().int().min(1).optional(),
  }).strict(),
  capabilities: z.array(capabilityGrantSchema),
  controls: z.array(z.object({
    controlId: nonEmptyString,
    version: nonEmptyString,
    effect: z.string().optional(),
  }).strict()).optional(),
  boundaries: z.object({
    may: z.array(nonEmptyString).optional(),
    must: z.array(nonEmptyString),
    mustNot: z.array(nonEmptyString),
  }).strict(),
  limits: z.object({
    maxActions: z.number().int().min(1),
    maxCapabilityCalls: z.number().int().min(1),
    maxClarificationTurns: z.number().int().min(0).optional(),
    maxWrites: z.number().int().min(0).optional(),
    maxDurationSeconds: z.number().int().min(1),
    maxCredits: z.number().min(0).optional(),
    maxConsecutiveErrors: z.number().int().min(1),
  }).strict(),
  completion: z.object({
    criteria: z.array(completionCriterionSchema),
    terminalStates: z.array(nonEmptyString).min(1),
  }).strict(),
  escalation: z.object({
    conditions: z.array(nonEmptyString).optional(),
    capabilityId: nonEmptyString.optional(),
    timeoutSeconds: z.number().int().min(1).optional(),
  }).strict(),
  modelProfile: z.enum(AGENT_MODEL_PROFILES),
  provenance: z.array(jsonObject).optional(),
}).strict().superRefine((contract, context) => {
  const grantedIds = contract.capabilities.map((grant) => `${grant.capabilityId}@${grant.capabilityVersion}`);
  if (new Set(grantedIds).size !== grantedIds.length) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['capabilities'],
      message: 'A capability version may only be granted once in an Agent Contract.',
    });
  }

  if (contract.limits.maxWrites && !contract.capabilities.some((grant) => grant.authority === 'perform')) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['limits', 'maxWrites'],
      message: 'A positive write limit requires at least one perform capability.',
    });
  }

  if (contract.limits.maxCapabilityCalls > contract.limits.maxActions) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['limits', 'maxCapabilityCalls'],
      message: 'Capability calls cannot exceed the total action limit.',
    });
  }
});

export const capabilityDefinitionSchema = z.object({
  id: nonEmptyString,
  version: nonEmptyString,
  name: nonEmptyString,
  description: nonEmptyString,
  provider: z.object({
    type: z.enum(CAPABILITY_PROVIDER_TYPES),
    id: nonEmptyString,
  }).strict(),
  effect: z.enum(CAPABILITY_EFFECTS),
  risk: z.enum(CAPABILITY_RISK_LEVELS),
  dataSensitivity: z.enum(DATA_SENSITIVITY_LEVELS),
  minimumAuthentication: z.enum(AUTHENTICATION_LEVELS).optional(),
  defaultAuthority: z.enum(AGENT_AUTHORITY_LEVELS).optional(),
  inputSchema: jsonObject,
  outputSchema: jsonObject,
  dryRunSupported: z.boolean().optional(),
  dryRunRequired: z.boolean().optional(),
  idempotent: z.boolean().optional(),
  reversible: z.boolean().optional(),
  rateLimit: z.string().optional(),
  timeoutSeconds: z.number().int().min(1).optional(),
  recoverableErrors: z.array(nonEmptyString).optional(),
  certification: z.enum(CAPABILITY_CERTIFICATION_STATES),
  auditBehaviour: z.string().optional(),
}).strict().superRefine((capability, context) => {
  if (capability.dryRunRequired && !capability.dryRunSupported) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['dryRunRequired'],
      message: 'A capability cannot require dry-run unless dry-run is supported.',
    });
  }

  if (['write', 'financial'].includes(capability.effect) && capability.certification === 'autonomous_ready' && !capability.idempotent) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['idempotent'],
      message: 'Autonomous write and financial capabilities must be idempotent.',
    });
  }

  if (capability.effect === 'read' && capability.defaultAuthority === 'perform') {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['defaultAuthority'],
      message: 'Read capabilities should use inspect authority.',
    });
  }
});

function toIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
    code: issue.code,
  }));
}

export function validateAgentContract(value: unknown): ValidationResult<AgentContract> {
  const result = agentContractSchema.safeParse(value);
  return result.success
    ? { success: true, data: result.data as AgentContract, issues: [] }
    : { success: false, issues: toIssues(result.error) };
}

export function validateCapabilityDefinition(value: unknown): ValidationResult<CapabilityDefinition> {
  const result = capabilityDefinitionSchema.safeParse(value);
  return result.success
    ? { success: true, data: result.data as CapabilityDefinition, issues: [] }
    : { success: false, issues: toIssues(result.error) };
}

export function assertAgentContract(value: unknown): AgentContract {
  return agentContractSchema.parse(value) as AgentContract;
}

export function assertCapabilityDefinition(value: unknown): CapabilityDefinition {
  return capabilityDefinitionSchema.parse(value) as CapabilityDefinition;
}
