import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
type JsonObject = Record<string, unknown>;
function isObject(value: unknown): value is JsonObject { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function respond(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }); }
function fail(code: string, message: string, status = 400, details?: unknown) { return respond({ error: { code, message, details: details ?? null } }, status); }
function jwtSubject(req: Request): string | null {
  try {
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    const part = token.split('.')[1];
    if (!part) return null;
    const normalised = part.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(normalised.padEnd(Math.ceil(normalised.length / 4) * 4, '=')));
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch { return null; }
}
async function requirePermission(userId: string, organizationId: string) {
  try { await admin.rpc('set_current_clerk_user_id', { user_id: userId }); } catch (_) {}
  const { data, error } = await admin.rpc('has_permission', {
    p_user_id: userId,
    p_permission_key: 'agent:xflow:create',
    p_organization_id: organizationId,
    p_team_id: null,
  });
  if (error) return fail('permission_check_failed', error.message, 500);
  return data ? null : fail('forbidden', 'You cannot invoke agent capabilities in this workspace.', 403);
}
async function appendEvent(organizationId: string, runId: string, actionId: string, type: string, payload: JsonObject, visibility = 'audit') {
  const { error } = await admin.from('agent_events').insert({
    organization_id: organizationId,
    agent_run_id: runId,
    action_id: actionId,
    event_type: type,
    payload,
    visibility,
  });
  if (error) throw error;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return fail('method_not_allowed', 'Use POST.', 405);
  const body = await req.json().catch(() => null);
  if (!isObject(body)) return fail('invalid_json', 'Body must be a JSON object.');

  const action = String(body.action ?? 'invoke');
  const organizationId = String(body.organization_id ?? '');
  const userId = jwtSubject(req) ?? (typeof body.user_id === 'string' ? body.user_id : null);
  if (!organizationId || !userId) return fail('unauthorized', 'Authenticated user and organization_id are required.', 401);
  const denied = await requirePermission(userId, organizationId);
  if (denied) return denied;

  try {
    if (action === 'status') {
      const invocationId = String(body.invocation_id ?? '');
      const { data: invocation, error } = await admin
        .from('procedure_capability_invocations')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('id', invocationId)
        .maybeSingle();
      if (error) throw error;
      if (!invocation) return fail('invocation_not_found', 'Procedure capability invocation not found.', 404);
      if (!invocation.child_star_execution_id) return respond({ invocation });

      const { data: child, error: childError } = await admin
        .from('star_executions')
        .select('id,status,outputs,error_message,started_at,completed_at,total_cost_usd,total_credits')
        .eq('id', invocation.child_star_execution_id)
        .maybeSingle();
      if (childError) throw childError;
      if (!child) return respond({ invocation });

      const terminal = ['completed', 'failed', 'cancelled'].includes(child.status);
      const mappedStatus = child.status === 'completed'
        ? 'completed'
        : child.status === 'failed'
          ? 'failed'
          : child.status === 'awaiting_approval'
            ? 'awaiting_approval'
            : child.status === 'cancelled'
              ? 'cancelled'
              : 'running';

      if (mappedStatus !== invocation.status || terminal) {
        const { data: updated, error: updateError } = await admin
          .from('procedure_capability_invocations')
          .update({
            status: mappedStatus,
            output_snapshot: terminal ? (child.outputs ?? {}) : invocation.output_snapshot,
            error: child.status === 'failed' ? { code: 'child_procedure_failed', message: child.error_message ?? 'Child procedure failed.' } : null,
            completed_at: terminal ? (child.completed_at ?? new Date().toISOString()) : null,
          })
          .eq('id', invocation.id)
          .select('*')
          .single();
        if (updateError) throw updateError;
        return respond({ invocation: updated, childExecution: child });
      }
      return respond({ invocation, childExecution: child });
    }

    if (action !== 'invoke') return fail('unknown_action', 'Unknown action.');

    const parentRunId = String(body.parent_agent_run_id ?? '');
    const parentActionId = String(body.parent_action_id ?? '');
    const capabilityId = String(body.capability_definition_id ?? '');
    const idempotencyKey = String(body.idempotency_key ?? '');
    const input = isObject(body.input) ? body.input : {};
    if (!parentRunId || !parentActionId || !capabilityId || !idempotencyKey) {
      return fail('required_fields', 'Parent run, action, capability and idempotency key are required.', 422);
    }

    const [{ data: parentRun, error: runError }, { data: parentAction, error: actionError }] = await Promise.all([
      admin.from('agent_runs').select('*').eq('organization_id', organizationId).eq('id', parentRunId).maybeSingle(),
      admin.from('agent_actions').select('*').eq('organization_id', organizationId).eq('id', parentActionId).maybeSingle(),
    ]);
    if (runError) throw runError;
    if (actionError) throw actionError;
    if (!parentRun || !parentAction || parentAction.agent_run_id !== parentRun.id) {
      return fail('parent_context_invalid', 'Parent run and action do not form a valid execution context.', 422);
    }

    const { data: contract, error: contractError } = await admin
      .from('agent_contracts')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('id', parentRun.agent_contract_id)
      .eq('status', 'published')
      .maybeSingle();
    if (contractError) throw contractError;
    if (!contract) return fail('published_contract_required', 'Published parent Agent Contract is required.', 422);
    const grants = Array.isArray(contract.contract?.capabilities) ? contract.contract.capabilities : [];
    const grant = grants.find((item: any) => item.capabilityId === capabilityId);
    if (!grant || !['propose', 'perform'].includes(String(grant.authority))) {
      return fail('capability_not_granted', 'Procedure capability is not granted by the parent contract.', 403);
    }

    const { data: capability, error: capabilityError } = await admin
      .from('capability_definitions')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('id', capabilityId)
      .eq('enabled', true)
      .eq('provider_type', 'procedure')
      .maybeSingle();
    if (capabilityError) throw capabilityError;
    if (!capability) return fail('capability_not_found', 'Procedure capability is not enabled.', 404);
    if (String(grant.capabilityVersion) !== String(capability.current_version)) {
      return fail('capability_version_stale', 'Parent contract does not reference the current procedure capability version.', 422);
    }

    const { data: binding, error: bindingError } = await admin
      .from('procedure_capability_bindings')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('capability_definition_id', capabilityId)
      .eq('capability_version', capability.current_version)
      .eq('enabled', true)
      .maybeSingle();
    if (bindingError) throw bindingError;
    if (!binding) return fail('binding_missing', 'No enabled published procedure binding exists.', 422);

    const depth = Number(parentRun.invocation_depth ?? 0) + 1;
    if (depth > Number(binding.maximum_nested_depth)) {
      return fail('maximum_depth_exceeded', 'Maximum nested procedure depth would be exceeded.', 422);
    }
    const { data: cycle, error: cycleError } = await admin.rpc('procedure_capability_cycle_exists', {
      p_parent_agent_run_id: parentRun.id,
      p_star_definition_id: binding.star_definition_id,
    });
    if (cycleError) throw cycleError;
    if (cycle) return fail('procedure_cycle_detected', 'This procedure already appears in the agent ancestry.', 422);

    const { data: existing, error: existingError } = await admin
      .from('procedure_capability_invocations')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('capability_definition_id', capabilityId)
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) return respond({ invocation: existing, duplicate: true });

    const { data: invocation, error: createError } = await admin
      .from('procedure_capability_invocations')
      .insert({
        organization_id: organizationId,
        parent_agent_run_id: parentRun.id,
        parent_action_id: parentAction.id,
        binding_id: binding.id,
        capability_definition_id: capability.id,
        capability_version: capability.current_version,
        invocation_depth: depth,
        idempotency_key: idempotencyKey,
        input_snapshot: input,
        status: 'pending',
        started_at: new Date().toISOString(),
      })
      .select('*')
      .single();
    if (createError) throw createError;

    await appendEvent(organizationId, parentRun.id, parentAction.id, 'agent.procedure.requested', {
      invocationId: invocation.id,
      capabilityId: capability.id,
      procedureReleaseId: binding.procedure_release_id,
      procedureVersion: binding.procedure_version,
      depth,
    });

    const { data: executorResult, error: executorError } = await admin.functions.invoke('star-executor', {
      body: {
        star_id: binding.star_definition_id,
        user_id: userId,
        procedure_capability_invocation_id: invocation.id,
        parent_agent_run_id: parentRun.id,
        procedure_input: input,
      },
    });
    if (executorError || executorResult?.error) {
      const message = executorError?.message ?? executorResult?.error ?? 'Child procedure could not start.';
      await admin.from('procedure_capability_invocations').update({
        status: 'failed',
        error: { code: 'child_start_failed', message },
        completed_at: new Date().toISOString(),
      }).eq('id', invocation.id);
      await appendEvent(organizationId, parentRun.id, parentAction.id, 'agent.procedure.failed', { invocationId: invocation.id, message });
      return fail('child_start_failed', message, 502);
    }

    const childExecutionId = String(executorResult?.execution_id ?? '');
    const childStatus = String(executorResult?.status ?? 'running');
    const { data: updated, error: updateError } = await admin
      .from('procedure_capability_invocations')
      .update({
        child_star_execution_id: childExecutionId || null,
        status: childStatus === 'awaiting_approval' ? 'awaiting_approval' : childStatus === 'completed' ? 'completed' : 'running',
      })
      .eq('id', invocation.id)
      .select('*')
      .single();
    if (updateError) throw updateError;

    await appendEvent(organizationId, parentRun.id, parentAction.id, 'agent.procedure.started', {
      invocationId: invocation.id,
      childExecutionId: childExecutionId || null,
      childStatus,
    }, 'service');
    return respond({ invocation: updated, childExecution: executorResult, duplicate: false }, 201);
  } catch (error) {
    return fail('operation_failed', error instanceof Error ? error.message : String(error), 500);
  }
});