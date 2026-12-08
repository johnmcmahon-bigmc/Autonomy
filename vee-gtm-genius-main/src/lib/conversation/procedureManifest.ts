export type ResidentChannel = 'web' | 'sms' | 'whatsapp' | 'phone';
export type AssuranceLevel = 'anonymous' | 'property_match' | 'account_step_up' | 'strong_identity';
export type ToolEffect = 'read' | 'write' | 'external_transaction';

export interface ProcedureFactRequirement {
  key: string;
  label: string;
  valueType: 'string' | 'number' | 'boolean' | 'date' | 'enum' | 'address' | 'attachment';
  requiredWhen?: Record<string, unknown>;
  sensitive?: boolean;
  residentAskable?: boolean;
  connectorSources?: string[];
}

export interface ProcedureToolPermission {
  toolKey: string;
  effect: ToolEffect;
  requiredAssurance: AssuranceLevel;
  inputMappings: Record<string, string>;
  outputMappings?: Record<string, string>;
}

export interface ProcedureInvocationContract {
  schemaVersion: 1;
  procedureKey: string;
  requiredAssurance: AssuranceLevel;
  requiredFacts: ProcedureFactRequirement[];
  targetDecisions: string[];
  completionCondition: string;
  permittedTools: ProcedureToolPermission[];
  starDefinitionId: string;
  starVersion?: number;
  humanReviewConditions?: string[];
}

export interface ProcedureManifest {
  schemaVersion: 1;
  procedureKey: string;
  residentLabel: string;
  residentDescription?: string;
  iconKey?: string;
  channels: ResidentChannel[];
  discoverable: boolean;
  featured: boolean;
  intentExamples: string[];
  exclusionExamples: string[];
  contract: ProcedureInvocationContract;
}

export function validateProcedureManifest(value: unknown): value is ProcedureManifest {
  if (!value || typeof value !== 'object') return false;
  const manifest = value as Partial<ProcedureManifest>;
  return manifest.schemaVersion === 1
    && typeof manifest.procedureKey === 'string'
    && typeof manifest.residentLabel === 'string'
    && Array.isArray(manifest.channels)
    && !!manifest.contract
    && manifest.contract.schemaVersion === 1
    && manifest.contract.procedureKey === manifest.procedureKey
    && typeof manifest.contract.starDefinitionId === 'string'
    && Array.isArray(manifest.contract.requiredFacts)
    && Array.isArray(manifest.contract.permittedTools);
}
