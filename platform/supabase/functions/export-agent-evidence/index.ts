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
function respond(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }); }
function fail(code: string, message: string, status = 400) { return respond({ error: { code, message } }, status); }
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
  if (error) throw new Error(error.message);
  return Boolean(data);
}
async function hash(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    if (/token|secret|password|resume_token|authorization/i.test(key)) return [key, '[redacted]'];
    return [key, redact(item)];
  }));
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return fail('method_not_allowed', 'Use POST.', 405);
  const body = await req.json().catch(() => null);
  if (!isObject(body)) return fail('invalid_json', 'Body must be a JSON object.');

  const organizationId = String(body.organization_id ?? '');
  const runId = String(body.agent_run_id ?? '');
  const userId = jwtSubject(req) ?? (typeof body.user_id === 'string' ? body.user_id : null);
  const profile = ['standard', 'restricted', 'full_audit'].includes(String(body.redaction_profile)) ? String(body.redaction_profile) : 'standard';
  const format = body.format === 'case_evidence' ? 'case_evidence' : 'json';
  if (!organizationId || !runId || !userId) return fail('required_fields', 'Authenticated user, organization_id and agent_run_id are required.', 422);

  try {
    if (!(await permission(userId, 'agent:evidence:export', organizationId))) return fail('forbidden', 'You cannot export agent evidence.', 403);
    if (profile === 'full_audit' && !(await permission(userId, 'agent:operations:manage', organizationId))) {
      return fail('full_audit_forbidden', 'Full audit exports require operations-management permission.', 403);
    }

    const { data: run, error: runError } = await admin.from('agent_runs').select('*').eq('organization_id', organizationId).eq('id', runId).maybeSingle();
    if (runError) throw runError;
    if (!run) return fail('run_not_found', 'Agent run not found.', 404);

    const [contract, actions, events, facts, approvals, executions] = await Promise.all([
      admin.from('agent_contract_versions').select('*').eq('organization_id', organizationId).eq('agent_contract_id', run.agent_contract_id).eq('version', run.agent_contract_version).maybeSingle(),
      admin.from('agent_actions').select('*').eq('organization_id', organizationId).eq('agent_run_id', runId).order('sequence_number'),
      admin.from('agent_events').select('*').eq('organization_id', organizationId).eq('agent_run_id', runId).order('id'),
      admin.from('agent_facts').select('*').eq('organization_id', organizationId).eq('agent_run_id', runId).order('created_at'),
      admin.from('agent_approvals').select('*').eq('organization_id', organizationId).eq('agent_run_id', runId).order('requested_at'),
      admin.from('agent_capability_executions').select('*').eq('organization_id', organizationId).eq('agent_run_id', runId).order('created_at'),
    ]);
    for (const result of [contract, actions, events, facts, approvals, executions]) if (result.error) throw result.error;

    const visibleEvents = (events.data ?? []).filter((event: any) => profile === 'full_audit' || event.visibility !== 'restricted');
    const visibleFacts = (facts.data ?? []).filter((fact: any) => profile === 'full_audit' || fact.sensitivity !== 'special_category');
    const snapshot = redact({
      schemaVersion: '1.0',
      generatedAt: new Date().toISOString(),
      format,
      redactionProfile: profile,
      run,
      contract: contract.data,
      actions: actions.data ?? [],
      events: visibleEvents,
      facts: visibleFacts,
      approvals: approvals.data ?? [],
      capabilityExecutions: executions.data ?? [],
      integrity: {
        actionCount: (actions.data ?? []).length,
        eventCount: visibleEvents.length,
        excludedRestrictedEvents: (events.data ?? []).length - visibleEvents.length,
        excludedSpecialCategoryFacts: (facts.data ?? []).length - visibleFacts.length,
      },
    });
    const snapshotHash = await hash(snapshot);

    const { data: exportRow, error: exportError } = await admin.from('agent_evidence_exports').upsert({
      organization_id: organizationId,
      agent_run_id: runId,
      format,
      evidence_snapshot: snapshot,
      snapshot_hash: snapshotHash,
      redaction_profile: profile,
      generated_by: userId,
      generated_at: new Date().toISOString(),
    }, { onConflict: 'agent_run_id,format,redaction_profile,snapshot_hash' }).select('*').single();
    if (exportError) throw exportError;

    try {
      await admin.rpc('log_audit_event', {
        p_action: 'agent_evidence.exported',
        p_resource_type: 'agent_run',
        p_resource_id: runId,
        p_metadata: { organization_id: organizationId, export_id: exportRow.id, format, profile, snapshot_hash: snapshotHash },
      });
    } catch (_) {}

    return respond({ export: { id: exportRow.id, snapshotHash, format, profile, generatedAt: exportRow.generated_at }, evidence: snapshot });
  } catch (error) {
    return fail('export_failed', error instanceof Error ? error.message : String(error), 500);
  }
});