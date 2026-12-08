import { supabase } from '@/integrations/supabase/client';
import type { CapabilityCertification, CapabilityDefinition } from '@/types/agentic';

export interface CapabilityRegistryRecord extends CapabilityDefinition {
  organizationId: string;
  capabilityKey: string;
  currentVersion: number;
  enabled: boolean;
  sourceReference: Record<string, unknown>;
  scopeTemplate: Record<string, unknown>;
  approvalDefaults: Record<string, unknown>;
  errorPolicy: Record<string, unknown>;
  metadata: Record<string, unknown>;
  createdBy: string;
  updatedBy: string;
  certifiedBy?: string | null;
  certifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CapabilityVersionRecord {
  id: string;
  capabilityDefinitionId: string;
  organizationId: string;
  version: number;
  snapshot: Record<string, unknown>;
  changeType: string;
  changeReason?: string | null;
  changedBy: string;
  createdAt: string;
}

type RegistryAction =
  | 'list'
  | 'get'
  | 'versions'
  | 'create'
  | 'update'
  | 'certify'
  | 'disable';

interface InvokeOptions {
  action: RegistryAction;
  organizationId: string;
  userId: string;
  [key: string]: unknown;
}

function mapCapability(row: Record<string, any>): CapabilityRegistryRecord {
  return {
    id: row.id,
    version: String(row.current_version),
    name: row.name,
    description: row.description,
    provider: { type: row.provider_type, id: row.provider_id },
    effect: row.effect,
    risk: row.risk,
    dataSensitivity: row.data_sensitivity,
    minimumAuthentication: row.minimum_authentication ?? undefined,
    defaultAuthority: row.default_authority ?? undefined,
    inputSchema: row.input_schema ?? {},
    outputSchema: row.output_schema ?? {},
    dryRunSupported: row.dry_run_supported,
    dryRunRequired: row.dry_run_required,
    idempotent: row.idempotent,
    reversible: row.reversible,
    rateLimit: row.rate_limit ?? undefined,
    timeoutSeconds: row.timeout_seconds,
    recoverableErrors: row.recoverable_errors ?? [],
    certification: row.certification,
    auditBehaviour: row.audit_behaviour,
    organizationId: row.organization_id,
    capabilityKey: row.capability_key,
    currentVersion: row.current_version,
    enabled: row.enabled,
    sourceReference: row.source_reference ?? {},
    scopeTemplate: row.scope_template ?? {},
    approvalDefaults: row.approval_defaults ?? {},
    errorPolicy: row.error_policy ?? {},
    metadata: row.metadata ?? {},
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    certifiedBy: row.certified_by,
    certifiedAt: row.certified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapVersion(row: Record<string, any>): CapabilityVersionRecord {
  return {
    id: row.id,
    capabilityDefinitionId: row.capability_definition_id,
    organizationId: row.organization_id,
    version: row.version,
    snapshot: row.snapshot ?? {},
    changeType: row.change_type,
    changeReason: row.change_reason,
    changedBy: row.changed_by,
    createdAt: row.created_at,
  };
}

async function invoke<T>({ action, organizationId, userId, ...payload }: InvokeOptions): Promise<T> {
  const { data, error } = await supabase.functions.invoke('capability-registry', {
    body: {
      action,
      organization_id: organizationId,
      user_id: userId,
      ...payload,
    },
  });

  if (error) throw new Error(error.message || 'Capability registry request failed.');
  if (data?.error) {
    const message = data.error.message ?? 'Capability registry request failed.';
    const registryError = new Error(message) as Error & { code?: string; details?: unknown };
    registryError.code = data.error.code;
    registryError.details = data.error.details;
    throw registryError;
  }
  return data as T;
}

export const capabilityRegistryService = {
  async list(input: { organizationId: string; userId: string; certification?: CapabilityCertification; enabled?: boolean }) {
    const result = await invoke<{ capabilities: Record<string, any>[] }>({
      action: 'list',
      organizationId: input.organizationId,
      userId: input.userId,
      certification: input.certification,
      enabled: input.enabled,
    });
    return result.capabilities.map(mapCapability);
  },

  async get(input: { organizationId: string; userId: string; id: string }) {
    const result = await invoke<{ capability: Record<string, any> }>({ action: 'get', ...input });
    return mapCapability(result.capability);
  },

  async versions(input: { organizationId: string; userId: string; id: string }) {
    const result = await invoke<{ versions: Record<string, any>[] }>({ action: 'versions', ...input });
    return result.versions.map(mapVersion);
  },

  async create(input: { organizationId: string; userId: string; definition: Record<string, unknown>; reason?: string }) {
    const result = await invoke<{ capability: Record<string, any> }>({ action: 'create', ...input });
    return mapCapability(result.capability);
  },

  async update(input: { organizationId: string; userId: string; id: string; patch: Record<string, unknown>; reason?: string }) {
    const result = await invoke<{ capability: Record<string, any> }>({ action: 'update', ...input });
    return mapCapability(result.capability);
  },

  async certify(input: { organizationId: string; userId: string; id: string; certification: CapabilityCertification; reason?: string }) {
    const result = await invoke<{ capability: Record<string, any> }>({ action: 'certify', ...input });
    return mapCapability(result.capability);
  },

  async disable(input: { organizationId: string; userId: string; id: string; reason?: string }) {
    const result = await invoke<{ capability: Record<string, any> }>({ action: 'disable', ...input });
    return mapCapability(result.capability);
  },
};