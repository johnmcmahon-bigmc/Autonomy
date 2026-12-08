import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function fail(code: string, message: string, status = 400) {
  return respond({ error: { code, message } }, status);
}

function jwtSubject(req: Request): string | null {
  try {
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    const encoded = token.split('.')[1];
    if (!encoded) return null;
    const normalised = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(normalised.padEnd(Math.ceil(normalised.length / 4) * 4, '=')));
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

async function requirePermission(userId: string, key: string, organizationId: string) {
  try {
    await admin.rpc('set_current_clerk_user_id', { user_id: userId });
  } catch (_) {
    // The permission RPC still receives the explicit user identifier.
  }

  const { data, error } = await admin.rpc('has_permission', {
    p_user_id: userId,
    p_permission_key: key,
    p_organization_id: organizationId,
    p_team_id: null,
  });

  if (error) return fail('permission_check_failed', error.message, 500);
  if (!data) return fail('forbidden', 'You do not have permission for this action.', 403);
  return null;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return fail('method_not_allowed', 'Use POST.', 405);

  const body = await req.json().catch(() => null);
  if (!isObject(body)) return fail('invalid_json', 'Body must be a JSON object.');

  const action = String(body.action ?? '');
  const organizationId = String(body.organization_id ?? '');
  const userId = jwtSubject(req) ?? (typeof body.user_id === 'string' ? body.user_id : null);
  if (!organizationId || !userId) {
    return fail('unauthorized', 'Authenticated user and organization_id are required.', 401);
  }

  const mutation = action === 'set_control' || action === 'cancel_run';
  const denied = await requirePermission(
    userId,
    mutation ? 'agent:operations:manage' : 'agent:operations:view',
    organizationId,
  );
  if (denied) return denied;

  try {
    if (action === 'controls') {
      const { data, error } = await admin
        .from('agent_runtime_controls')
        .select('*')
        .eq('organization_id', organizationId)
        .order('changed_at', { ascending: false });
      if (error) throw error;
      return respond({ controls: data ?? [] });
    }

    if (action === 'set_control') {
      const scopeType = String(body.scope_type ?? 'workspace');
      const scopeId = String(body.scope_id ?? (scopeType === 'workspace' ? organizationId : ''));
      if (!['workspace', 'contract', 'capability'].includes(scopeType) || !scopeId) {
        return fail('invalid_scope', 'Valid scope_type and scope_id are required.', 422);
      }

      const enabled = body.enabled !== false;
      const blockNewRuns = body.block_new_runs === true;
      const blockCapabilityExecution = body.block_capability_execution === true;
      const cancelActiveRuns = body.cancel_active_runs === true;
      const reason = String(body.reason ?? '').trim();
      if (enabled && (blockNewRuns || blockCapabilityExecution || cancelActiveRuns) && !reason) {
        return fail('reason_required', 'A reason is required when suspending agent activity.', 422);
      }

      const control = {
        organization_id: organizationId,
        scope_type: scopeType,
        scope_id: scopeId,
        enabled,
        block_new_runs: blockNewRuns,
        block_capability_execution: blockCapabilityExecution,
        cancel_active_runs: cancelActiveRuns,
        reason,
        changed_by: userId,
        changed_at: new Date().toISOString(),
        expires_at: typeof body.expires_at === 'string' ? body.expires_at : null,
      };

      const { data, error } = await admin
        .from('agent_runtime_controls')
        .upsert(control, { onConflict: 'organization_id,scope_type,scope_id' })
        .select('*')
        .single();
      if (error) throw error;

      try {
        await admin.rpc('log_audit_event', {
          p_action: 'agent_operations.control_changed',
          p_resource_type: 'agent_runtime_control',
          p_resource_id: data.id,
          p_metadata: { organization_id: organizationId, scope_type: scopeType, scope_id: scopeId, reason },
        });
      } catch (_) {
        // Control persistence is authoritative; audit failure is reported by platform telemetry.
      }
      return respond({ control: data });
    }

    if (action === 'cancel_run') {
      const runId = String(body.agent_run_id ?? '');
      const reason = String(body.reason ?? '').trim();
      if (!runId || !reason) return fail('reason_required', 'Run and cancellation reason are required.', 422);

      const { data, error } = await admin
        .from('agent_runs')
        .update({
          status: 'cancelled',
          completion_result: { status: 'cancelled', reason, cancelledBy: userId },
          completed_at: new Date().toISOString(),
        })
        .eq('organization_id', organizationId)
        .eq('id', runId)
        .in('status', ['pending', 'running', 'awaiting_input', 'awaiting_approval'])
        .select('*')
        .maybeSingle();
      if (error) throw error;
      if (!data) return fail('run_not_cancellable', 'Run was not found or is already terminal.', 409);

      await admin.from('agent_events').insert({
        organization_id: organizationId,
        agent_run_id: runId,
        event_type: 'agent.run.cancelled',
        payload: { reason, cancelledBy: userId },
        visibility: 'service',
      });
      return respond({ run: data });
    }

    if (action === 'metrics') {
      let query = admin
        .from('agent_operational_metrics')
        .select('*')
        .eq('organization_id', organizationId)
        .order('metric_day', { ascending: false });
      if (typeof body.agent_contract_id === 'string') query = query.eq('agent_contract_id', body.agent_contract_id);
      if (typeof body.from === 'string') query = query.gte('metric_day', body.from);
      if (typeof body.to === 'string') query = query.lte('metric_day', body.to);
      const { data, error } = await query;
      if (error) throw error;
      return respond({ metrics: data ?? [] });
    }

    if (action === 'active_runs') {
      const { data, error } = await admin
        .from('agent_runs')
        .select('*')
        .eq('organization_id', organizationId)
        .in('status', ['pending', 'running', 'awaiting_input', 'awaiting_approval'])
        .order('created_at', { ascending: false });
      if (error) throw error;
      return respond({ runs: data ?? [] });
    }

    return fail('unknown_action', 'Unknown action.');
  } catch (error) {
    return fail('operation_failed', error instanceof Error ? error.message : String(error), 500);
  }
});