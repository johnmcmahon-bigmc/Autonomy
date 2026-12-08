import type {
  AgentAuthority,
  CapabilityCertification,
  CapabilityDefinition,
  CapabilityEffect,
  CapabilityRisk,
  DataSensitivity,
  JsonSchema,
} from '@/types/agentic';

export interface ConnectorActionLike {
  name: string;
  write: boolean;
  dryRunRequired?: boolean;
  description?: string;
  inputSchema?: JsonSchema;
  outputSchema?: JsonSchema;
  idempotent?: boolean;
  reversible?: boolean;
  risk?: CapabilityRisk;
  minimumAuthentication?: CapabilityDefinition['minimumAuthentication'];
}

export interface ConnectorLike {
  id: string;
  name: string;
  dataSensitivity: DataSensitivity;
  dryRunSupported: boolean;
  rateLimit?: string;
  errorHandling?: string;
  auditBehaviour?: string;
  actions: ConnectorActionLike[];
}

export interface DraftCapabilityDefinition extends CapabilityDefinition {
  capabilityKey: string;
  sourceReference: Record<string, unknown>;
  scopeTemplate: Record<string, unknown>;
  approvalDefaults: Record<string, unknown>;
  errorPolicy: Record<string, unknown>;
  enabled: boolean;
}

function slug(value: string): string {
  return value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function defaultEffect(action: ConnectorActionLike): CapabilityEffect {
  return action.write ? 'write' : 'read';
}

function defaultRisk(action: ConnectorActionLike): CapabilityRisk {
  if (action.risk) return action.risk;
  return action.write ? 'medium' : 'low';
}

function defaultAuthority(action: ConnectorActionLike): AgentAuthority {
  return action.write ? 'propose' : 'inspect';
}

function declaredCertification(): CapabilityCertification {
  return 'declared';
}

export function connectorActionToDraftCapability(
  connector: ConnectorLike,
  action: ConnectorActionLike,
): DraftCapabilityDefinition {
  const capabilityKey = `${slug(connector.id)}.${slug(action.name)}`;
  const inputSchema = action.inputSchema ?? { type: 'object', properties: {}, additionalProperties: false };
  const outputSchema = action.outputSchema ?? { type: 'object', properties: {} };

  return {
    id: capabilityKey,
    version: '1',
    capabilityKey,
    name: `${connector.name}: ${action.name}`,
    description: action.description ?? `${action.write ? 'Perform' : 'Read'} ${action.name} through ${connector.name}.`,
    provider: { type: 'connector', id: connector.id },
    effect: defaultEffect(action),
    risk: defaultRisk(action),
    dataSensitivity: connector.dataSensitivity,
    minimumAuthentication: action.minimumAuthentication,
    defaultAuthority: defaultAuthority(action),
    inputSchema,
    outputSchema,
    dryRunSupported: connector.dryRunSupported,
    dryRunRequired: Boolean(action.dryRunRequired),
    idempotent: Boolean(action.idempotent),
    reversible: Boolean(action.reversible),
    rateLimit: connector.rateLimit,
    timeoutSeconds: 30,
    recoverableErrors: connector.errorHandling ? ['connector_transient_error'] : [],
    certification: declaredCertification(),
    auditBehaviour: connector.auditBehaviour ?? 'Every capability invocation must be recorded in the agent audit spine.',
    sourceReference: {
      connectorId: connector.id,
      actionName: action.name,
    },
    scopeTemplate: {
      organisation: 'current_organisation',
      case: 'current_case',
    },
    approvalDefaults: action.write
      ? { authority: 'propose', approvalRequiredForPerform: true }
      : { authority: 'inspect' },
    errorPolicy: {
      retryTransientErrors: true,
      maximumRetries: action.write ? 1 : 2,
      escalatePermanentErrors: true,
    },
    enabled: true,
  };
}

export function connectorToDraftCapabilities(connector: ConnectorLike): DraftCapabilityDefinition[] {
  return connector.actions.map((action) => connectorActionToDraftCapability(connector, action));
}

export function isAutonomousCertificationCandidate(capability: CapabilityDefinition): boolean {
  if (capability.risk === 'high' || capability.risk === 'critical') return false;
  if (capability.effect === 'financial') return false;
  // 'financial' already returned above, so only 'write' remains to check here.
  if (capability.effect === 'write' && capability.idempotent !== true) return false;
  if (capability.dryRunRequired && !capability.dryRunSupported) return false;
  if (!capability.auditBehaviour?.trim()) return false;
  return true;
}