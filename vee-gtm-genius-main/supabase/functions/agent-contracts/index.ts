import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

type Obj = Record<string, unknown>;
function isObject(value: unknown): value is Obj { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function json(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }); }
function fail(code: string, message: string, status = 400, details?: unknown) { return json({ error: { code, message, details: details ?? null } }, status); }
function jwtSubject(req: Request): string | null {
  try {
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    const part = token.split('.')[1]; if (!part) return null;
    const normalised = part.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(normalised.padEnd(Math.ceil(normalised.length / 4) * 4, '=')));
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch { return null; }
}
async function permission(userId: string, key: string, organizationId: string) {
  try { await admin.rpc('set_current_clerk_user_id', { user_id: userId }); } catch (_) {}
  const { data, error } = await admin.rpc('has_permission', { p_user_id: userId, p_permission_key: key, p_organization_id: organizationId, p_team_id: null });
  if (error) return fail('permission_check_failed', error.message, 500);
  return data ? null : fail('forbidden', 'You do not have permission for this action.', 403);
}
async function audit(action: string, id: string | null, metadata: Obj) {
  try { await admin.rpc('log_audit_event', { p_action: action, p_resource_type: 'agent_contract', p_resource_id: id, p_metadata: metadata }); }
  catch (error) { console.error('[agent-contracts] audit failed', error); }
}
async function combinedValidation(organizationId: string, contract: Obj) {
  const [shape, capabilities] = await Promise.all([
    admin.rpc('validate_agent_contract_shape', { p_contract: contract }),
    admin.rpc('validate_agent_contract_capabilities', { p_organization_id: organizationId, p_contract: contract }),
  ]);
  if (shape.error) throw shape.error;
  if (capabilities.error) throw capabilities.error;
  const issues = [...(shape.data?.issues ?? []), ...(capabilities.data?.issues ?? [])];
  return { valid: issues.length === 0, issues };
}
async function writeVersion(row: any, changeType: string, userId: string, reason?: string) {
  const { error } = await admin.from('agent_contract_versions').insert({
    agent_contract_id: row.id, organization_id: row.organization_id, version: row.current_version,
    status: row.status, contract: row.contract, validation_summary: row.validation_summary,
    change_type: changeType, changed_by: userId, change_reason: reason ?? null,
  });
  if (error) throw error;
}
/** Immutable lifecycle record — no new content version is created. */
async function releaseEvent(row: any, eventType: string, previousStatus: string | null, userId: string, reason: string, validation: unknown) {
  const { error } = await admin.from('agent_contract_release_events').insert({
    organization_id: row.organization_id, agent_contract_id: row.id, contract_version: row.current_version,
    event_type: eventType, previous_status: previousStatus, new_status: row.status,
    simulation_run_id: row.last_simulation_run_id ?? null,
    validation_summary: validation ?? {}, reason: reason || null, actor_id: userId,
  });
  if (error) throw error;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return fail('method_not_allowed', 'Use POST.', 405);
  const body = await req.json().catch(() => null);
  if (!isObject(body)) return fail('invalid_json', 'Body must be an object.');
  const action = String(body.action ?? '');
  const organizationId = String(body.organization_id ?? '');
  const userId = jwtSubject(req) ?? (typeof body.user_id === 'string' ? body.user_id : null);
  if (!organizationId || !userId) return fail('unauthorized', 'Authenticated user and organization_id are required.', 401);
  const read = new Set(['list','get','versions','diff']);
  const publish = new Set(['publish','suspend','retire']);
  const denied = await permission(userId, read.has(action) ? 'agent:contract:view' : publish.has(action) ? 'agent:contract:publish' : 'agent:contract:manage', organizationId);
  if (denied) return denied;

  try {
    if (action === 'list') {
      const { data, error } = await admin.from('agent_contracts').select('*').eq('organization_id', organizationId).order('updated_at', { ascending: false });
      if (error) throw error; return json({ contracts: data ?? [] });
    }
    if (action === 'get') {
      const { data, error } = await admin.from('agent_contracts').select('*').eq('organization_id', organizationId).eq('id', body.id).maybeSingle();
      if (error) throw error; if (!data) return fail('not_found','Agent Contract not found.',404); return json({ contract: data });
    }
    if (action === 'versions') {
      const { data, error } = await admin.from('agent_contract_versions').select('*').eq('organization_id',organizationId).eq('agent_contract_id',body.id).order('version',{ascending:false});
      if (error) throw error; return json({ versions: data ?? [] });
    }
    if (action === 'diff') {
      const versions = Array.isArray(body.versions) ? body.versions.map(Number) : [];
      if (versions.length !== 2) return fail('versions_required','Provide exactly two versions.');
      const { data, error } = await admin.from('agent_contract_versions').select('version,contract,validation_summary').eq('organization_id',organizationId).eq('agent_contract_id',body.id).in('version',versions);
      if (error) throw error; return json({ versions: data ?? [] });
    }
    if (action === 'create') {
      if (!isObject(body.contract)) return fail('contract_required','contract is required.',422);
      const validation = await combinedValidation(organizationId, body.contract);
      const insert = {
        organization_id: organizationId, service_area_id: String(body.service_area_id ?? ''), procedure_release_id: String(body.procedure_release_id ?? ''),
        canvas_node_id: String(body.canvas_node_id ?? ''), label: String(body.label ?? body.contract.label ?? 'Outcome Agent'),
        status: 'draft', current_version: 1, contract: body.contract, validation_summary: validation,
        compiled_from: body.compiled_from ?? [], created_by: userId, updated_by: userId,
      };
      if (!insert.service_area_id || !insert.procedure_release_id || !insert.canvas_node_id) return fail('scope_required','Service area, procedure release and canvas node are required.',422);
      const { data, error } = await admin.from('agent_contracts').insert(insert).select('*').single();
      if (error) throw error; await writeVersion(data,'created',userId,String(body.reason ?? '')); await audit('agent_contract.created',data.id,{organization_id:organizationId,version:1});
      return json({ contract:data },201);
    }

    const { data: existing, error: existingError } = await admin.from('agent_contracts').select('*').eq('organization_id',organizationId).eq('id',body.id).maybeSingle();
    if (existingError) throw existingError; if (!existing) return fail('not_found','Agent Contract not found.',404);

    if (action === 'update' || action === 'validate') {
      const contract = action === 'update' ? body.contract : existing.contract;
      if (!isObject(contract)) return fail('contract_required','contract is required.',422);
      const validation = await combinedValidation(organizationId, contract);
      const nextVersion = Number(existing.current_version)+1;
      const { data, error } = await admin.from('agent_contracts').update({ contract, label: body.label ?? existing.label, validation_summary: validation, current_version:nextVersion, status:'draft', updated_by:userId }).eq('id',existing.id).select('*').single();
      if (error) throw error; await writeVersion(data,action === 'validate' ? 'validated':'updated',userId,String(body.reason ?? '')); await audit(`agent_contract.${action}`,data.id,{organization_id:organizationId,version:nextVersion,valid:validation.valid});
      return json({ contract:data, validation });
    }
    if (action === 'publish') {
      // Publish the exact version that was validated and simulated. The content
      // version is never advanced here, so the published snapshot is byte-for-byte
      // the snapshot the simulation ran against.
      const validation = await combinedValidation(organizationId, existing.contract);
      if (!validation.valid) return fail('contract_invalid','Resolve validation issues before publishing.',422,validation.issues);
      if (existing.simulation_required !== false && existing.simulation_status !== 'passed') {
        return fail('simulation_required','A passing simulation for this exact contract version is required before publication.',422);
      }
      const version = Number(existing.current_version);
      const now = new Date().toISOString();
      const { data, error } = await admin.from('agent_contracts').update({
        status:'published', published_version:version, validation_summary:validation,
        published_by:userId, published_at:now, updated_by:userId,
      }).eq('id',existing.id).select('*').single();
      if (error) throw error;
      await releaseEvent(data,'published',existing.status,userId,String(body.reason ?? ''),validation);
      await audit('agent_contract.published',data.id,{organization_id:organizationId,version,simulation_run_id:existing.last_simulation_run_id ?? null});
      return json({contract:data});
    }
    if (action === 'suspend' || action === 'retire') {
      // Lifecycle only: the immutable contract content and its version are untouched.
      const version = Number(existing.current_version);
      const update: Obj = { status: action === 'suspend' ? 'suspended':'retired', updated_by:userId };
      if (action === 'suspend') Object.assign(update,{suspended_by:userId,suspended_at:new Date().toISOString()});
      const { data, error } = await admin.from('agent_contracts').update(update).eq('id',existing.id).select('*').single();
      if (error) throw error;
      await releaseEvent(data,action === 'suspend' ? 'suspended':'retired',existing.status,userId,String(body.reason ?? ''),data.validation_summary);
      await audit(`agent_contract.${action}`,data.id,{organization_id:organizationId,version}); return json({contract:data});
    }
    return fail('unknown_action','Unknown action.');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return fail(/duplicate|unique/i.test(message) ? 'conflict':'operation_failed',message,/duplicate|unique/i.test(message)?409:500);
  }
});