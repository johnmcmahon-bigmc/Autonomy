import type { CapabilityDefinition, JsonSchema } from '@/types/agentic';

export interface PublishedProcedureRelease {
  starDefinitionId: string;
  procedureReleaseId: string;
  procedureVersion: number;
  name: string;
  description?: string;
  organizationId: string;
  status: 'published';
  inputSchema: JsonSchema;
  outputSchema: JsonSchema;
  maximumNestedDepth?: number;
  timeoutSeconds?: number;
  dataSensitivity?: CapabilityDefinition['dataSensitivity'];
  minimumAuthentication?: CapabilityDefinition['minimumAuthentication'];
}

export interface DraftProcedureCapability extends CapabilityDefinition {
  capabilityKey: string;
  sourceReference: {
    starDefinitionId: string;
    procedureReleaseId: string;
    procedureVersion: number;
  };
  bindingDefaults: {
    maximumNestedDepth: number;
    timeoutSeconds: number;
    enabled: false;
  };
}

function slug(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function requireObjectSchema(schema: JsonSchema, field: string): JsonSchema {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    throw new Error(`${field} must be a JSON Schema object.`);
  }
  if (schema.type !== 'object') {
    throw new Error(`${field} must declare type=object.`);
  }
  return structuredClone(schema);
}

export function publishedProcedureToDraftCapability(
  release: PublishedProcedureRelease,
): DraftProcedureCapability {
  if (release.status !== 'published') {
    throw new Error('Only a published procedure release can become a capability.');
  }
  if (!Number.isInteger(release.procedureVersion) || release.procedureVersion < 1) {
    throw new Error('procedureVersion must be a positive integer.');
  }

  const maximumNestedDepth = release.maximumNestedDepth ?? 3;
  if (!Number.isInteger(maximumNestedDepth) || maximumNestedDepth < 1 || maximumNestedDepth > 5) {
    throw new Error('maximumNestedDepth must be between 1 and 5.');
  }
  const timeoutSeconds = release.timeoutSeconds ?? 900;
  if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 30 || timeoutSeconds > 3600) {
    throw new Error('timeoutSeconds must be between 30 and 3600.');
  }

  const capabilityKey = `procedure.${slug(release.procedureReleaseId)}.v${release.procedureVersion}`;
  return {
    id: capabilityKey,
    version: '1',
    capabilityKey,
    name: `Run procedure: ${release.name}`,
    description: release.description?.trim() || `Invoke the exact published ${release.name} procedure release as a governed nested capability.`,
    provider: { type: 'procedure', id: release.procedureReleaseId },
    effect: 'write',
    risk: 'medium',
    dataSensitivity: release.dataSensitivity ?? 'personal',
    minimumAuthentication: release.minimumAuthentication,
    defaultAuthority: 'propose',
    inputSchema: requireObjectSchema(release.inputSchema, 'inputSchema'),
    outputSchema: requireObjectSchema(release.outputSchema, 'outputSchema'),
    dryRunSupported: true,
    dryRunRequired: true,
    idempotent: true,
    reversible: false,
    timeoutSeconds,
    recoverableErrors: ['child_procedure_transient_failure', 'child_procedure_timeout'],
    certification: 'declared',
    auditBehaviour: 'Record the exact procedure release, nested depth, child execution, inputs, terminal state, output and evidence references.',
    sourceReference: {
      starDefinitionId: release.starDefinitionId,
      procedureReleaseId: release.procedureReleaseId,
      procedureVersion: release.procedureVersion,
    },
    bindingDefaults: {
      maximumNestedDepth,
      timeoutSeconds,
      enabled: false,
    },
  };
}
