import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, serviceRoleKey);

const EFFECTS = new Set(['read', 'transform', 'communicate', 'write', 'financial', 'human_request']);
const RISKS = new Set(['low', 'medium', 'high', 'critical']);
const SENSITIVITIES = new Set(['operational', 'personal', 'special_category']);
const PROVIDER_TYPES = new Set(['connector', 'node', 'platform', 'procedure']);
const AUTHORITIES = new Set(['inspect', 'propose', 'perform', 'approval_required', 'prohibited']);
const CERTIFICATIONS = new Set(['declared', 'connected', 'executable', 'read_ready', 'propose_ready', 'autonomous_ready', 'suspended', 'deprecated']);

type JsonObject = Record<string, unknown>;

type CapabilityRow = JsonObject & {
  id: string;
  organization_id: string;
  capability_key: string;
  current_version: number;
  certification: string;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function errorResponse(code: string, message: string, status = 400, details?: unknown) {
  return json({ error: { code, message, details: details ?? null } }, status);
}

function decodeJwtSubject(req: Request): string | null {
  const header = req.headers.get('authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return null;
    const normalised = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalised.padEnd(Math.ceil(normalised.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded));
    return typeof payload?.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

async function requirePermission(userId: string, permission: string, organizationId: string) {
  try { await admin.rpc('set_current_clerk_user_id', { user_id: userId }); } catch (_) {}
  const { data, error } = await admin.rpc('has_permission', {
    p_user_id: userId,
    p_permission_key: permission,
    p_organization_id: organizationId,
    p_team_id: null,
  });
  if (error) return errorResponse('permission_check_failed', error.message, 500);
  if (!data) return errorResponse('forbidden', 'You do not have permission to perform this action.', 403);
  return null;
}

function isObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${field} is required`);
  return value.trim();
}

function validateDefinition(input: JsonObject, partial = false): JsonObject {
  const copy: JsonObject = { ...input };
  if (!partial || 'name' in copy) copy.name = requiredString(copy.name, 'name');
  if (!partial || 'capability_key' in copy) copy.capability_key = requiredString(copy.capability_key, 'capability_key');
  if (!partial || 'provider_type' in copy) {
    const value = requiredString(copy.provider_type, 'provider_type');
    if (!PROVIDER_TYPES.has(value)) throw new Error('provider_type is invalid');
    copy.provider_type = value;
  }
  if (!partial || 'provider_id' in copy) copy.provider_id = requiredString(copy.provider_id, 'provider_id');
  if (!partial || 'effect' in copy) {
    const value = requiredString(copy.effect, 'effect');
    if (!EFFECTS.has(value)) throw new Error('effect is invalid');
    copy.effect = value;
  }
  if (!partial || 'risk' in copy) {
    const value = requiredString(copy.risk, 'risk');
    if (!RISKS.has(value)) throw new Error('risk is invalid');
    copy.risk = value;
  }
  if (!partial || 'data_sensitivity' in copy) {
    const value = requiredString(copy.data_sensitivity, 'data_sensitivity');
    if (!SENSITIVITIES.has(value)) throw new Error('data_sensitivity is invalid');
    copy.data_sensitivity = value;
  }
  if ('default_authority' in copy && copy.default_authority != null && !AUTHORITIES.has(String(copy.default_authority))) {
    throw new Error('default_authority is invalid');
  }
  if ('certification' in copy && !CERTIFICATIONS.has(String(copy.certification))) {
    throw new Error('certification is invalid');
  }
  if ('input_schema' in copy && !isObject(copy.input_schema)) throw new Error('input_schema must be an object');
  if ('output_schema' in copy && !isObject(copy.output_schema)) throw new Error('output_schema must be an object');
  if ('timeout_seconds' in copy) {
    const timeout = Number(copy.timeout_seconds);
    if (!Number.isInteger(timeout) || timeout < 1 || timeout > 900) throw new Error('timeout_seconds must be between 1 and 900');
    copy.timeout_seconds = timeout;
  }
  return copy;
}

function assertCertificationSafety(row: JsonObject, certification: string) {
  if (!CERTIFICATIONS.has(certification)) throw new Error('certification is invalid');
  if (['read_ready', 'propose_ready', 'autonomous_ready'].includes(certification)) {
    if (!isObject(row.input_schema) || !isObject(row.output_schema)) throw new Error('ready capabilities require input and output schemas');
    if (typeof row.audit_behaviour !== 'string' || row.audit_behaviour.trim() === '') throw new Error('ready capabilities require audit behaviour');
  }
  if (certification === 'autonomous_ready') {
    if (row.risk === 'high' || row.risk === 'critical') throw new Error('high and critical risk capabilities cannot be autonomous-ready');
    if (row.effect === 'financial') throw new Error('financial capabilities must require approval');
    if ((row.effect === 'write' || row.effect === 'financial') && row.idempotent !== true) throw new Error('autonomous writes must be idempotent');
    if (!['inspect', 'propose', 'perform'].includes(String(row.default_authority ?? ''))) throw new Error('autonomous-ready capabilities require an executable default authority');
    if (row.dry_run_required === true && row.dry_run_supported !== true) throw new Error('dry-run-required capabilities must support dry run');
  }
}

function rowSnapshot(row: JsonObject): JsonObject {
  const { created_at: _createdAt, updated_at: _updatedAt, ...snapshot } = row;
  return snapshot;
}

async function writeVersion(row: CapabilityRow, changeType: string, changedBy: string, changeReason?: string) {
  const { error } = await admin.from('capability_definition_versions').insert({
    capability_definition_id: row.id,
    organization_id: row.organization_id,
    version: row.current_version,
    snapshot: rowSnapshot(row),
    change_type: changeType,
    change_reason: changeReason ?? null,
    changed_by: changedBy,
  });
  if (error) throw new Error(`Could not write capability version: ${error.message}`);
}

async function audit(action: string, resourceId: string | null, metadata: JsonObject) {
  try {
    await admin.rpc('log_audit_event', {
      p_action: action,
      p_resource_type: 'capability_definition',
      p_resource_id: resourceId,
      p_metadata: metadata,
    });
  } catch (err) {
    console.error('[capability-registry] audit write failed', err);
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return errorResponse('method_not_allowed', 'Use POST.', 405);

  const body = await req.json().catch(() => null);
  if (!isObject(body)) return errorResponse('invalid_json', 'Request body must be a JSON object.');
  if ('service_role' in body || 'is_service_role' in body || 'bypass_rls' in body) {
    return errorResponse('forbidden_claim', 'Caller-supplied privilege claims are not accepted.', 403);
  }

  const jwtSubject = decodeJwtSubject(req);
  const suppliedUserId = typeof body.user_id === 'string' ? body.user_id.trim() : '';
  const userId = jwtSubject ?? suppliedUserId;
  if (!userId) return errorResponse('unauthorized', 'A valid authenticated user is required.', 401);
  if (jwtSubject && suppliedUserId && jwtSubject !== suppliedUserId) {
    return errorResponse('identity_mismatch', 'The supplied user does not match the authenticated caller.', 401);
  }

  const action = typeof body.action === 'string' ? body.action : '';
  const organizationId = typeof body.organization_id === 'string' ? body.organization_id : '';
  if (!organizationId) return errorResponse('organization_required', 'organization_id is required.');

  const readActions = new Set(['list', 'get', 'versions']);
  const permission = readActions.has(action) ? 'agent:capability:view' : 'agent:capability:manage';
  const denied = await requirePermission(userId, permission, organizationId);
  if (denied) return denied;

  try {
    // ── sync_procedure_nodes ─────────────────────────────────────────────────
    // Registers the read capabilities implied by a Procedure's own canvas: a
    // data source node, a policy gate, or any node explicitly exposed to the
    // agent. Without this the registry only ever holds hand-authored rows, so
    // the Outcome Agent modal offered nothing a designer could actually grant.
    //
    // These are certified `read_ready` on registration, and that is defensible
    // in a way a connector capability would not be: they disclose an output the
    // Procedure has already produced inside its own execution scope. No new
    // egress, no new credential, no new system reached. The scope is pinned to
    // the procedure release and the canvas node, so a row can never be reused
    // by another Procedure.
    if (action === 'sync_procedure_nodes') {
      const procedureReleaseId = typeof body.procedure_release_id === 'string' ? body.procedure_release_id : '';
      if (!procedureReleaseId) return errorResponse('procedure_release_required', 'procedure_release_id is required.');
      const proposed = Array.isArray(body.capabilities) ? body.capabilities.filter(isObject) : [];
      if (proposed.length > 60) return errorResponse('too_many_capabilities', 'A Procedure may register at most 60 node capabilities.');

      const synced: JsonObject[] = [];
      const rejected: JsonObject[] = [];

      for (const candidate of proposed) {
        try {
          const definition = validateDefinition({
            name: candidate.name,
            capability_key: candidate.capability_key,
            description: candidate.description ?? '',
            provider_type: 'node',
            provider_id: String(candidate.provider_id ?? ''),
            effect: 'read',
            risk: 'low',
            data_sensitivity: SENSITIVITIES.has(String(candidate.data_sensitivity))
              ? String(candidate.data_sensitivity)
              : 'personal',
            default_authority: 'inspect',
          });

          const row: JsonObject = {
            ...definition,
            organization_id: organizationId,
            source_reference: {
              ...(isObject(candidate.source_reference) ? candidate.source_reference : {}),
              procedureReleaseId,
            },
            scope_template: { procedureReleaseId },
            input_schema: isObject(candidate.input_schema)
              ? candidate.input_schema
              : { type: 'object', properties: { path: { type: 'string' }, fields: { type: 'array', items: { type: 'string' } }, limit: { type: 'integer' } } },
            output_schema: isObject(candidate.output_schema) ? candidate.output_schema : { type: 'object', properties: {} },
            audit_behaviour: typeof candidate.audit_behaviour === 'string' && candidate.audit_behaviour.trim()
              ? candidate.audit_behaviour
              : 'Record the source node, the narrowing arguments applied, the record count and a personal-data-redacted field summary.',
            dry_run_supported: true,
            idempotent: true,
            reversible: true,
            timeout_seconds: 30,
            certification: 'read_ready',
            enabled: true,
            metadata: {
              registered_by: 'procedure_node_sync',
              procedure_release_id: procedureReleaseId,
              canvas_node_id: String(candidate.provider_id ?? ''),
            },
            created_by: userId,
            updated_by: userId,
            certified_by: userId,
            certified_at: new Date().toISOString(),
          };
          assertCertificationSafety(row, 'read_ready');

          // Upsert on the registry's natural key so re-opening the modal after
          // renaming a node updates the row instead of duplicating it.
          const { data: existing } = await admin.from('capability_definitions').select('*')
            .eq('organization_id', organizationId).eq('capability_key', row.capability_key).maybeSingle();

          if (existing) {
            // Never silently re-certify something an administrator suspended or
            // deprecated. Drift is reported, not overwritten.
            if (['suspended', 'deprecated'].includes(String(existing.certification))) {
              rejected.push({ capability_key: row.capability_key, reason: `Left as ${existing.certification}; an administrator changed this capability deliberately.` });
              continue;
            }
            const nextVersion = Number(existing.current_version ?? 1) + 1;
            const { data, error } = await admin.from('capability_definitions').update({
              name: row.name,
              description: row.description,
              provider_id: row.provider_id,
              source_reference: row.source_reference,
              scope_template: row.scope_template,
              input_schema: row.input_schema,
              output_schema: row.output_schema,
              audit_behaviour: row.audit_behaviour,
              data_sensitivity: row.data_sensitivity,
              certification: 'read_ready',
              enabled: true,
              metadata: row.metadata,
              current_version: nextVersion,
              updated_by: userId,
              certified_by: userId,
              certified_at: new Date().toISOString(),
            }).eq('id', existing.id).select('*').single();
            if (error) throw error;
            await writeVersion(data as CapabilityRow, 'certified', userId, 'Re-synced from the Procedure canvas.');
            synced.push(data as JsonObject);
          } else {
            const { data, error } = await admin.from('capability_definitions')
              .insert({ ...row, current_version: 1 }).select('*').single();
            if (error) throw error;
            await writeVersion(data as CapabilityRow, 'created', userId, 'Registered from the Procedure canvas.');
            synced.push(data as JsonObject);
          }
        } catch (cause) {
          rejected.push({
            capability_key: String(candidate.capability_key ?? 'unknown'),
            reason: cause instanceof Error ? cause.message : String(cause),
          });
        }
      }

      await audit('capability.procedure_nodes_synced', null, {
        organization_id: organizationId,
        procedure_release_id: procedureReleaseId,
        synced: synced.length,
        rejected: rejected.length,
      });
      return json({ synced, rejected });
    }

    if (action === 'list') {
      let query = admin.from('capability_definitions').select('*').eq('organization_id', organizationId).order('name');
      if (typeof body.certification === 'string') query = query.eq('certification', body.certification);
      if (typeof body.enabled === 'boolean') query = query.eq('enabled', body.enabled);
      const { data, error } = await query;
      if (error) throw error;
      return json({ capabilities: data ?? [] });
    }

    if (action === 'get') {
      const id = requiredString(body.id, 'id');
      const { data, error } = await admin.from('capability_definitions').select('*').eq('organization_id', organizationId).eq('id', id).maybeSingle();
      if (error) throw error;
      if (!data) return errorResponse('not_found', 'Capability not found.', 404);
      return json({ capability: data });
    }

    if (action === 'versions') {
      const id = requiredString(body.id, 'id');
      const { data, error } = await admin.from('capability_definition_versions').select('*').eq('organization_id', organizationId).eq('capability_definition_id', id).order('version', { ascending: false });
      if (error) throw error;
      return json({ versions: data ?? [] });
    }

    if (action === 'create') {
      const definition = validateDefinition(isObject(body.definition) ? body.definition : {});
      const insert = {
        ...definition,
        organization_id: organizationId,
        current_version: 1,
        certification: definition.certification ?? 'declared',
        enabled: definition.enabled ?? true,
        description: definition.description ?? '',
        source_reference: definition.source_reference ?? {},
        input_schema: definition.input_schema ?? { type: 'object', properties: {} },
        output_schema: definition.output_schema ?? { type: 'object', properties: {} },
        created_by: userId,
        updated_by: userId,
      };
      assertCertificationSafety(insert, String(insert.certification));
      const { data, error } = await admin.from('capability_definitions').insert(insert).select('*').single();
      if (error) throw error;
      await writeVersion(data as CapabilityRow, 'created', userId, typeof body.reason === 'string' ? body.reason : undefined);
      await audit('capability.created', data.id, { organization_id: organizationId, capability_key: data.capability_key });
      return json({ capability: data }, 201);
    }

    const id = requiredString(body.id, 'id');
    const { data: existing, error: fetchError } = await admin.from('capability_definitions').select('*').eq('organization_id', organizationId).eq('id', id).maybeSingle();
    if (fetchError) throw fetchError;
    if (!existing) return errorResponse('not_found', 'Capability not found.', 404);

    if (action === 'update') {
      const patch = validateDefinition(isObject(body.patch) ? body.patch : {}, true);
      delete patch.id;
      delete patch.organization_id;
      delete patch.created_by;
      delete patch.created_at;
      delete patch.current_version;
      const candidate = { ...existing, ...patch };
      assertCertificationSafety(candidate, String(candidate.certification));
      const { data, error } = await admin.from('capability_definitions').update({ ...patch, current_version: Number(existing.current_version) + 1, updated_by: userId }).eq('id', id).eq('organization_id', organizationId).select('*').single();
      if (error) throw error;
      await writeVersion(data as CapabilityRow, 'updated', userId, typeof body.reason === 'string' ? body.reason : undefined);
      await audit('capability.updated', id, { organization_id: organizationId, version: data.current_version });
      return json({ capability: data });
    }

    if (action === 'certify') {
      const certification = requiredString(body.certification, 'certification');
      assertCertificationSafety(existing, certification);
      const { data, error } = await admin.from('capability_definitions').update({
        certification,
        current_version: Number(existing.current_version) + 1,
        updated_by: userId,
        certified_by: userId,
        certified_at: new Date().toISOString(),
      }).eq('id', id).eq('organization_id', organizationId).select('*').single();
      if (error) throw error;
      const changeType = certification === 'suspended' ? 'suspended' : certification === 'deprecated' ? 'deprecated' : 'certified';
      await writeVersion(data as CapabilityRow, changeType, userId, typeof body.reason === 'string' ? body.reason : undefined);
      await audit('capability.certified', id, { organization_id: organizationId, certification, version: data.current_version });
      return json({ capability: data });
    }

    if (action === 'disable') {
      const { data, error } = await admin.from('capability_definitions').update({
        enabled: false,
        certification: existing.certification === 'deprecated' ? 'deprecated' : 'suspended',
        current_version: Number(existing.current_version) + 1,
        updated_by: userId,
      }).eq('id', id).eq('organization_id', organizationId).select('*').single();
      if (error) throw error;
      await writeVersion(data as CapabilityRow, 'disabled', userId, typeof body.reason === 'string' ? body.reason : undefined);
      await audit('capability.disabled', id, { organization_id: organizationId, version: data.current_version });
      return json({ capability: data });
    }

    return errorResponse('unknown_action', 'Unknown capability registry action.');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const conflict = /duplicate key|unique constraint/i.test(message);
    const safety = /requires|cannot|must|invalid/i.test(message);
    console.error('[capability-registry]', action, message);
    return errorResponse(conflict ? 'conflict' : safety ? 'validation_failed' : 'operation_failed', message, conflict ? 409 : safety ? 422 : 500);
  }
});