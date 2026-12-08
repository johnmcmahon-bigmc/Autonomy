#!/usr/bin/env python3
"""Apply final, deterministic Outcome Agent reconciliation fixes.

The current main branch already contains the substantial production-readiness
implementation. This script only closes the remaining trust-boundary, exact
release, schema and publication-UX gaps. It is intentionally idempotent.
"""
from __future__ import annotations

from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def write(path: str, content: str) -> None:
    target = ROOT / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding="utf-8")


def replace_once(path: str, old: str, new: str, marker: str | None = None) -> None:
    text = read(path)
    if marker and marker in text:
        return
    count = text.count(old)
    if count != 1:
        raise RuntimeError(f"{path}: expected one occurrence, found {count}: {old[:140]!r}")
    write(path, text.replace(old, new, 1))


def regex_once(path: str, pattern: str, replacement: str, marker: str | None = None) -> None:
    text = read(path)
    if marker and marker in text:
        return
    updated, count = re.subn(pattern, replacement, text, count=1, flags=re.DOTALL)
    if count != 1:
        raise RuntimeError(f"{path}: expected one regex match, found {count}: {pattern[:140]!r}")
    write(path, updated)


# ---------------------------------------------------------------------------
# Shared identity rule for client-facing functions: the authenticated JWT
# subject is authoritative. A body user_id is correlation data only and must
# match the JWT; it can never substitute for authentication.
# ---------------------------------------------------------------------------

replace_once(
    "supabase/functions/capability-registry/index.ts",
    """  const jwtSubject = decodeJwtSubject(req);
  const suppliedUserId = typeof body.user_id === 'string' ? body.user_id.trim() : '';
  const userId = jwtSubject ?? suppliedUserId;
  if (!userId) return errorResponse('unauthorized', 'A valid authenticated user is required.', 401);
  if (jwtSubject && suppliedUserId && jwtSubject !== suppliedUserId) {
    return errorResponse('identity_mismatch', 'The supplied user does not match the authenticated caller.', 401);
  }
""",
    """  const authenticatedUserId = decodeJwtSubject(req);
  const suppliedUserId = typeof body.user_id === 'string' ? body.user_id.trim() : '';
  if (!authenticatedUserId) return errorResponse('unauthorized', 'A valid authenticated user is required.', 401);
  if (suppliedUserId && authenticatedUserId !== suppliedUserId) {
    return errorResponse('identity_mismatch', 'The supplied user does not match the authenticated caller.', 403);
  }
  const userId = authenticatedUserId;
""",
    marker="const authenticatedUserId = decodeJwtSubject(req);",
)

replace_once(
    "supabase/functions/compile-agent-contract/index.ts",
    """  const caller = jwtSubject(req) ?? (typeof body.user_id === 'string' ? body.user_id : null);
  const organizationId = typeof body.organization_id === 'string' ? body.organization_id : '';
  if (!caller || !organizationId) return json({ error: { code: 'unauthorized', message: 'Authenticated user and organization_id are required.' } }, 401);
""",
    """  const caller = jwtSubject(req);
  const suppliedUserId = typeof body.user_id === 'string' ? body.user_id : null;
  const organizationId = typeof body.organization_id === 'string' ? body.organization_id : '';
  if (!caller || !organizationId) return json({ error: { code: 'unauthorized', message: 'Authenticated user and organization_id are required.' } }, 401);
  if (suppliedUserId && suppliedUserId !== caller) return json({ error: { code: 'identity_mismatch', message: 'The supplied user does not match the authenticated caller.' } }, 403);
""",
    marker="const suppliedUserId = typeof body.user_id === 'string' ? body.user_id : null;\n  const organizationId",
)

replace_once(
    "supabase/functions/simulate-outcome-agent/index.ts",
    """  const action=String(body.action??'');const org=String(body.organization_id??'');const userId=jwtSubject(req)??(typeof body.user_id==='string'?body.user_id:null);if(!org||!userId)return fail('unauthorized','Authenticated user and organization_id are required.',401);
""",
    """  const action=String(body.action??'');const org=String(body.organization_id??'');const userId=jwtSubject(req);const suppliedUserId=typeof body.user_id==='string'?body.user_id:null;if(!org||!userId)return fail('unauthorized','Authenticated user and organization_id are required.',401);if(suppliedUserId&&suppliedUserId!==userId)return fail('identity_mismatch','The supplied user does not match the authenticated caller.',403);
""",
    marker="const suppliedUserId=typeof body.user_id==='string'?body.user_id:null;if(!org||!userId)",
)

replace_once(
    "supabase/functions/agent-approval/index.ts",
    """  const action=String(body.action??'');const organizationId=String(body.organization_id??'');const userId=jwtSubject(req)??(typeof body.user_id==='string'?body.user_id:null);
  if(!userId||!organizationId)return fail('unauthorized','Authenticated user and organization_id are required.',401);
""",
    """  const action=String(body.action??'');const organizationId=String(body.organization_id??'');const userId=jwtSubject(req);const suppliedUserId=typeof body.user_id==='string'?body.user_id:null;
  if(!userId||!organizationId)return fail('unauthorized','Authenticated user and organization_id are required.',401);if(suppliedUserId&&suppliedUserId!==userId)return fail('identity_mismatch','The supplied user does not match the authenticated caller.',403);
""",
    marker="const suppliedUserId=typeof body.user_id==='string'?body.user_id:null;\n  if(!userId",
)

# Approval requests must bind the action to the loaded run, rather than update
# an arbitrary action ID supplied by the caller.
replace_once(
    "supabase/functions/agent-approval/index.ts",
    """      const{data:run,error:runError}=await admin.from('agent_runs').select('*').eq('organization_id',organizationId).eq('id',runId).maybeSingle();if(runError)throw runError;if(!run)return fail('run_not_found','Agent run not found.',404);
      const timeout=Math.min(604800,Math.max(300,Number(body.timeout_seconds??86400)));const resumeToken=crypto.randomUUID();const resumeTokenHash=await hashToken(resumeToken);
""",
    """      const[{data:run,error:runError},{data:agentAction,error:actionError}]=await Promise.all([admin.from('agent_runs').select('*').eq('organization_id',organizationId).eq('id',runId).maybeSingle(),admin.from('agent_actions').select('id,agent_run_id,organization_id').eq('organization_id',organizationId).eq('id',actionId).maybeSingle()]);if(runError)throw runError;if(actionError)throw actionError;if(!run)return fail('run_not_found','Agent run not found.',404);if(!agentAction||agentAction.agent_run_id!==runId)return fail('action_context_invalid','The approval action does not belong to this agent run.',422);
      const timeout=Math.min(604800,Math.max(300,Number(body.timeout_seconds??86400)));const resumeToken=crypto.randomUUID();const resumeTokenHash=await hashToken(resumeToken);
""",
    marker="action_context_invalid",
)

replace_once(
    "supabase/functions/agent-operations/index.ts",
    """  const action = String(body.action ?? '');
  const organizationId = String(body.organization_id ?? '');
  const userId = jwtSubject(req) ?? (typeof body.user_id === 'string' ? body.user_id : null);
  if (!organizationId || !userId) {
    return fail('unauthorized', 'Authenticated user and organization_id are required.', 401);
  }
""",
    """  const action = String(body.action ?? '');
  const organizationId = String(body.organization_id ?? '');
  const userId = jwtSubject(req);
  const suppliedUserId = typeof body.user_id === 'string' ? body.user_id : null;
  if (!organizationId || !userId) {
    return fail('unauthorized', 'Authenticated user and organization_id are required.', 401);
  }
  if (suppliedUserId && suppliedUserId !== userId) {
    return fail('identity_mismatch', 'The supplied user does not match the authenticated caller.', 403);
  }
""",
    marker="const suppliedUserId = typeof body.user_id === 'string' ? body.user_id : null;\n  if (!organizationId",
)

replace_once(
    "supabase/functions/export-agent-evidence/index.ts",
    """  const organizationId = String(body.organization_id ?? '');
  const runId = String(body.agent_run_id ?? '');
  const userId = jwtSubject(req) ?? (typeof body.user_id === 'string' ? body.user_id : null);
  const profile = ['standard', 'restricted', 'full_audit'].includes(String(body.redaction_profile)) ? String(body.redaction_profile) : 'standard';
""",
    """  const organizationId = String(body.organization_id ?? '');
  const runId = String(body.agent_run_id ?? '');
  const userId = jwtSubject(req);
  const suppliedUserId = typeof body.user_id === 'string' ? body.user_id : null;
  if (suppliedUserId && userId && suppliedUserId !== userId) return fail('identity_mismatch', 'The supplied user does not match the authenticated caller.', 403);
  const profile = ['standard', 'restricted', 'full_audit'].includes(String(body.redaction_profile)) ? String(body.redaction_profile) : 'standard';
""",
    marker="const suppliedUserId = typeof body.user_id === 'string' ? body.user_id : null;\n  if (suppliedUserId",
)


# ---------------------------------------------------------------------------
# Agent Contracts: JWT authority, validation without synthetic content
# versions, optimistic concurrency, exact simulation query, and idempotent
# publication of the already-published current version.
# ---------------------------------------------------------------------------
CONTRACTS = "supabase/functions/agent-contracts/index.ts"
replace_once(
    CONTRACTS,
    """  const action = String(body.action ?? '');
  const organizationId = String(body.organization_id ?? '');
  const userId = jwtSubject(req) ?? (typeof body.user_id === 'string' ? body.user_id : null);
  if (!organizationId || !userId) return fail('unauthorized', 'Authenticated user and organization_id are required.', 401);
""",
    """  const action = String(body.action ?? '');
  const organizationId = String(body.organization_id ?? '');
  const userId = jwtSubject(req);
  const suppliedUserId = typeof body.user_id === 'string' ? body.user_id : null;
  if (!organizationId || !userId) return fail('unauthorized', 'Authenticated user and organization_id are required.', 401);
  if (suppliedUserId && suppliedUserId !== userId) return fail('identity_mismatch', 'The supplied user does not match the authenticated caller.', 403);
""",
    marker="const suppliedUserId = typeof body.user_id === 'string' ? body.user_id : null;\n  if (!organizationId || !userId)",
)

regex_once(
    CONTRACTS,
    r"    if \(action === 'update' \|\| action === 'validate'\) \{.*?\n    \}\n    if \(action === 'publish'\) \{",
    """    if (action === 'validate') {
      const validation = await combinedValidation(organizationId, existing.contract);
      const { data, error } = await admin.from('agent_contracts').update({ validation_summary: validation, updated_by:userId }).eq('organization_id',organizationId).eq('id',existing.id).eq('current_version',existing.current_version).select('*').maybeSingle();
      if (error) throw error;
      if (!data) return fail('version_conflict','The Agent Contract changed while it was being validated.',409);
      await audit('agent_contract.validated',data.id,{organization_id:organizationId,version:data.current_version,valid:validation.valid});
      return json({ contract:data, validation });
    }
    if (action === 'update') {
      const contract = body.contract;
      if (!isObject(contract)) return fail('contract_required','contract is required.',422);
      const validation = await combinedValidation(organizationId, contract);
      const nextVersion = Number(existing.current_version)+1;
      const { data, error } = await admin.from('agent_contracts').update({ contract, label: body.label ?? existing.label, validation_summary: validation, current_version:nextVersion, status:'draft', updated_by:userId }).eq('organization_id',organizationId).eq('id',existing.id).eq('current_version',existing.current_version).select('*').maybeSingle();
      if (error) throw error;
      if (!data) return fail('version_conflict','The Agent Contract changed while it was being updated.',409);
      await writeVersion(data,'updated',userId,String(body.reason ?? '')); await audit('agent_contract.updated',data.id,{organization_id:organizationId,version:nextVersion,valid:validation.valid});
      return json({ contract:data, validation });
    }
    if (action === 'publish') {""",
    marker="if (action === 'validate') {\n      const validation = await combinedValidation",
)

replace_once(
    CONTRACTS,
    """      // Publish the exact version that was validated and simulated. The content
      // version is never advanced here, so the published snapshot is byte-for-byte
      // the snapshot the simulation ran against.
      const validation = await combinedValidation(organizationId, existing.contract);
      if (!validation.valid) return fail('contract_invalid','Resolve validation issues before publishing.',422,validation.issues);
      if (existing.simulation_required !== false && existing.simulation_status !== 'passed') {
        return fail('simulation_required','A passing simulation for this exact contract version is required before publication.',422);
      }
      const version = Number(existing.current_version);
""",
    """      // Publish the exact version that was validated and simulated. The content
      // version is never advanced here, so the published snapshot is byte-for-byte
      // the snapshot the simulation ran against.
      const version = Number(existing.current_version);
      if (existing.status === 'published' && Number(existing.published_version) === version) return json({ contract: existing });
      const validation = await combinedValidation(organizationId, existing.contract);
      if (!validation.valid) return fail('contract_invalid','Resolve validation issues before publishing.',422,validation.issues);
      if (existing.simulation_required !== false) {
        if (existing.simulation_status !== 'passed' || !existing.last_simulation_run_id) {
          return fail('simulation_required','A passing simulation for this exact contract version is required before publication.',422);
        }
        const { data: simulation, error: simulationError } = await admin.from('agent_simulation_runs').select('id').eq('organization_id',organizationId).eq('id',existing.last_simulation_run_id).eq('agent_contract_id',existing.id).eq('contract_version',version).eq('status','passed').maybeSingle();
        if (simulationError) throw simulationError;
        if (!simulation) return fail('simulation_version_mismatch','The referenced simulation did not pass for the current Agent Contract version.',422);
      }
""",
    marker="simulation_version_mismatch",
)
replace_once(
    CONTRACTS,
    """      }).eq('id',existing.id).select('*').single();
      if (error) throw error;
      await releaseEvent(data,'published',existing.status,userId,String(body.reason ?? ''),validation);
""",
    """      }).eq('organization_id',organizationId).eq('id',existing.id).eq('current_version',version).select('*').maybeSingle();
      if (error) throw error;
      if (!data) return fail('version_conflict','The Agent Contract changed while it was being published.',409);
      await releaseEvent(data,'published',existing.status,userId,String(body.reason ?? ''),validation);
""",
    marker="changed while it was being published",
)


# ---------------------------------------------------------------------------
# Simulation completion is version-conditional. A concurrent edit cannot leave
# a passing status attached to a newer contract version.
# ---------------------------------------------------------------------------
SIM = "supabase/functions/simulate-outcome-agent/index.ts"
replace_once(
    SIM,
    """      const passed=results.filter((r)=>r.passed).length;const failed=results.length-passed;const status=failed===0?'passed':'failed';const completed=new Date().toISOString();
      await admin.from('agent_simulation_runs').update({status,passed_scenarios:passed,failed_scenarios:failed,completed_at:completed}).eq('id',run.id);
      await admin.from('agent_contracts').update({simulation_status:status,last_simulation_run_id:run.id,updated_by:userId}).eq('id',contractId);
""",
    """      const passed=results.filter((r)=>r.passed).length;const failed=results.length-passed;const status=failed===0?'passed':'failed';const completed=new Date().toISOString();
      const{data:updatedContract,error:contractUpdateError}=await admin.from('agent_contracts').update({simulation_status:status,last_simulation_run_id:run.id,updated_by:userId}).eq('organization_id',org).eq('id',contractId).eq('current_version',contractRow.current_version).select('id').maybeSingle();if(contractUpdateError)throw contractUpdateError;if(!updatedContract){await admin.from('agent_simulation_runs').update({status:'cancelled',passed_scenarios:passed,failed_scenarios:failed,completed_at:completed}).eq('id',run.id);return fail('contract_changed_during_simulation','The Agent Contract changed while the simulation was running. Run the simulation again.',409);}
      await admin.from('agent_simulation_runs').update({status,passed_scenarios:passed,failed_scenarios:failed,completed_at:completed}).eq('id',run.id);
""",
    marker="contract_changed_during_simulation",
)


# ---------------------------------------------------------------------------
# Trusted internal identity helper for execution functions. The exact service
# role bearer AND a named internal marker are required before body.user_id is
# accepted. Valid user JWTs remain supported for governed direct calls.
# ---------------------------------------------------------------------------

def patch_internal_auth(path: str, marker_name: str, auth_old: str, auth_new: str) -> None:
    text = read(path)
    if "function bearerToken(req: Request)" not in text:
        text = text.replace(
            "function jwtSubject(req:",
            "function bearerToken(req: Request): string { return (req.headers.get('authorization') ?? '').replace(/^Bearer\\s+/i,'').trim(); }\nfunction jwtSubject(req:",
            1,
        )
        write(path, text)
    replace_once(path, auth_old, auth_new, marker=f"trustedInternalMarker='{marker_name}'")

EXECUTE = "supabase/functions/execute-agent-capability/index.ts"
replace_once(
    EXECUTE,
    "const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};",
    "const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type, x-internal-invocation','Access-Control-Allow-Methods':'POST, OPTIONS'};",
    marker="x-internal-invocation",
)
patch_internal_auth(
    EXECUTE,
    "outcome-agent-runtime",
    """  const org=String(body.organization_id??'');const userId=jwtSubject(req)??(typeof body.user_id==='string'?body.user_id:null);const actionId=String(body.action_id??'');const idempotencyKey=String(body.idempotency_key??'');
  if(!org||!userId||!actionId||!idempotencyKey||!isObject(body.payload))return fail('required_fields','Organisation, authenticated user, action, idempotency key and payload are required.',422);
""",
    """  const org=String(body.organization_id??'');const suppliedUserId=typeof body.user_id==='string'?body.user_id:null;const authenticatedUserId=jwtSubject(req);const trustedInternalMarker='outcome-agent-runtime';const trustedInternal=bearerToken(req)===(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'')&&((req.headers.get('x-internal-invocation')??'')===trustedInternalMarker||body.internal_invocation===trustedInternalMarker);if(!trustedInternal&&suppliedUserId&&authenticatedUserId&&suppliedUserId!==authenticatedUserId)return fail('identity_mismatch','The supplied user does not match the authenticated caller.',403);const userId=trustedInternal?suppliedUserId:authenticatedUserId;const actionId=String(body.action_id??'');const idempotencyKey=String(body.idempotency_key??'');
  if(!org||!userId||!actionId||!idempotencyKey||!isObject(body.payload))return fail('required_fields','Organisation, authenticated user, action, idempotency key and payload are required.',422);
""",
)

PROC = "supabase/functions/invoke-procedure-capability/index.ts"
replace_once(
    PROC,
    "  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',",
    "  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-internal-invocation',",
    marker="content-type, x-internal-invocation",
)
patch_internal_auth(
    PROC,
    "outcome-agent-runtime",
    """  const action = String(body.action ?? 'invoke');
  const organizationId = String(body.organization_id ?? '');
  const userId = jwtSubject(req) ?? (typeof body.user_id === 'string' ? body.user_id : null);
  if (!organizationId || !userId) return fail('unauthorized', 'Authenticated user and organization_id are required.', 401);
""",
    """  const action = String(body.action ?? 'invoke');
  const organizationId = String(body.organization_id ?? '');
  const suppliedUserId = typeof body.user_id === 'string' ? body.user_id : null;
  const authenticatedUserId = jwtSubject(req);
  const trustedInternalMarker='outcome-agent-runtime';
  const trustedInternal=bearerToken(req)===(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'')&&((req.headers.get('x-internal-invocation')??'')===trustedInternalMarker||body.internal_invocation===trustedInternalMarker);
  if (!trustedInternal && suppliedUserId && authenticatedUserId && suppliedUserId !== authenticatedUserId) return fail('identity_mismatch', 'The supplied user does not match the authenticated caller.', 403);
  const userId = trustedInternal ? suppliedUserId : authenticatedUserId;
  if (!organizationId || !userId) return fail('unauthorized', 'Authenticated user and organization_id are required.', 401);
""",
)

# Minimal deterministic JSON Schema enforcement for typed procedure boundaries.
if "function validateSchema" not in read(PROC):
    replace_once(
        PROC,
        """async function requirePermission(userId: string, organizationId: string) {""",
        """function validateSchema(schema: unknown, value: unknown, path = '$'): string[] {
  if (!isObject(schema)) return [];
  const type = typeof schema.type === 'string' ? schema.type : null;
  const matches = type === null
    || (type === 'object' && isObject(value))
    || (type === 'array' && Array.isArray(value))
    || (type === 'string' && typeof value === 'string')
    || (type === 'number' && typeof value === 'number' && Number.isFinite(value))
    || (type === 'integer' && typeof value === 'number' && Number.isInteger(value))
    || (type === 'boolean' && typeof value === 'boolean')
    || (type === 'null' && value === null);
  if (!matches) return [`${path} must be ${type}.`];
  const issues: string[] = [];
  if (type === 'object' && isObject(value)) {
    const required = Array.isArray(schema.required) ? schema.required.map(String) : [];
    for (const key of required) if (!(key in value)) issues.push(`${path}.${key} is required.`);
    const properties = isObject(schema.properties) ? schema.properties : {};
    for (const [key, child] of Object.entries(properties)) if (key in value) issues.push(...validateSchema(child, value[key], `${path}.${key}`));
  }
  if (type === 'array' && Array.isArray(value) && schema.items) value.forEach((item,index)=>issues.push(...validateSchema(schema.items,item,`${path}[${index}]`)));
  return issues;
}
async function requirePermission(userId: string, organizationId: string) {""",
    )

replace_once(
    PROC,
    """    if (!binding) return fail('binding_missing', 'No enabled published procedure binding exists.', 422);

    const depth = Number(parentRun.invocation_depth ?? 0) + 1;
""",
    """    if (!binding) return fail('binding_missing', 'No enabled published procedure binding exists.', 422);
    const inputIssues = validateSchema(binding.input_schema, input);
    if (inputIssues.length) return fail('procedure_input_invalid', 'Procedure capability input does not match its declared schema.', 422, inputIssues);

    const depth = Number(parentRun.invocation_depth ?? 0) + 1;
""",
    marker="procedure_input_invalid",
)
replace_once(
    PROC,
    """        star_id: binding.star_definition_id,
        user_id: userId,
        procedure_capability_invocation_id: invocation.id,
""",
    """        star_id: binding.star_definition_id,
        user_id: userId,
        internal_invocation: 'invoke-procedure-capability',
        procedure_release_id: binding.procedure_release_id,
        procedure_version: binding.procedure_version,
        procedure_capability_invocation_id: invocation.id,
""",
    marker="procedure_release_id: binding.procedure_release_id",
)

# Validate immediately-completed child output before accepting it.
replace_once(
    PROC,
    """    const childExecutionId = String(executorResult?.execution_id ?? '');
    const childStatus = String(executorResult?.status ?? 'running');
    const { data: updated, error: updateError } = await admin
""",
    """    const childExecutionId = String(executorResult?.execution_id ?? '');
    let childStatus = String(executorResult?.status ?? 'running');
    const immediateOutput = isObject(executorResult?.outputs) ? executorResult.outputs : {};
    const immediateOutputIssues = childStatus === 'completed' ? validateSchema(binding.output_schema, immediateOutput) : [];
    if (immediateOutputIssues.length) childStatus = 'failed';
    const { data: updated, error: updateError } = await admin
""",
    marker="immediateOutputIssues",
)
replace_once(
    PROC,
    """        status: childStatus === 'awaiting_approval' ? 'awaiting_approval' : childStatus === 'completed' ? 'completed' : 'running',
      })
""",
    """        status: childStatus === 'awaiting_approval' ? 'awaiting_approval' : childStatus === 'completed' ? 'completed' : childStatus === 'failed' ? 'failed' : 'running',
        output_snapshot: childStatus === 'completed' ? immediateOutput : null,
        error: immediateOutputIssues.length ? { code: 'procedure_output_invalid', message: 'Child procedure output does not match its declared schema.', issues: immediateOutputIssues } : null,
        completed_at: childStatus === 'completed' || childStatus === 'failed' ? new Date().toISOString() : null,
      })
""",
    marker="procedure_output_invalid",
)

# Status polling also validates the persisted child output against the exact binding.
replace_once(
    PROC,
    """      const terminal = ['completed', 'failed', 'cancelled'].includes(child.status);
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
""",
    """      const { data: binding, error: bindingError } = await admin.from('procedure_capability_bindings').select('output_schema').eq('organization_id',organizationId).eq('id',invocation.binding_id).maybeSingle();
      if (bindingError) throw bindingError;
      if (!binding) return fail('binding_missing', 'The procedure binding no longer exists.', 422);
      const outputIssues = child.status === 'completed' ? validateSchema(binding.output_schema, isObject(child.outputs) ? child.outputs : {}) : [];
      const terminal = ['completed', 'failed', 'cancelled'].includes(child.status) || outputIssues.length > 0;
      const mappedStatus = outputIssues.length > 0
        ? 'failed'
        : child.status === 'completed'
          ? 'completed'
          : child.status === 'failed'
            ? 'failed'
            : child.status === 'awaiting_approval'
              ? 'awaiting_approval'
              : child.status === 'cancelled'
                ? 'cancelled'
                : 'running';

      if (mappedStatus !== invocation.status || terminal) {
""",
    marker="const outputIssues = child.status === 'completed'",
)
replace_once(
    PROC,
    """            error: child.status === 'failed' ? { code: 'child_procedure_failed', message: child.error_message ?? 'Child procedure failed.' } : null,
""",
    """            error: outputIssues.length ? { code: 'procedure_output_invalid', message: 'Child procedure output does not match its declared schema.', issues: outputIssues } : child.status === 'failed' ? { code: 'child_procedure_failed', message: child.error_message ?? 'Child procedure failed.' } : null,
""",
    marker="error: outputIssues.length ?",
)


# ---------------------------------------------------------------------------
# Runtime: exact published version, empty capability list, caller context never
# overriding persisted outputs, and verified nested-procedure lineage.
# ---------------------------------------------------------------------------
RUNTIME = "supabase/functions/outcome-agent-runtime/index.ts"
replace_once(
    RUNTIME,
    """  if (!contractRow) return fail('published_contract_required','A published Agent Contract is required.',422);
  const contract = contractRow.contract as Obj;
""",
    """  if (!contractRow) return fail('published_contract_required','A published Agent Contract is required.',422);
  if (Number(contractRow.published_version) !== Number(contractRow.current_version)) return fail('published_contract_version_invalid','The executable Agent Contract is not the exact current published version.',422);
  const contract = contractRow.contract as Obj;
""",
    marker="published_contract_version_invalid",
)
regex_once(
    RUNTIME,
    r"  const \{ data:definitions,error:defError \} = await admin\.from\('capability_definitions'\)\.select\('\*'\)\.eq\('organization_id',organizationId\)\.in\('id',grantedIds\)\.eq\('enabled',true\);\n  if \(defError\) return fail\('capability_load_failed',defError\.message,500\);\n  const capabilities = \(definitions \?\? \[\]\)\.flatMap",
    """  let definitions: any[] = [];
  if (grantedIds.length > 0) {
    const { data, error } = await admin.from('capability_definitions').select('*').eq('organization_id',organizationId).in('id',grantedIds).eq('enabled',true);
    if (error) return fail('capability_load_failed',error.message,500);
    definitions = data ?? [];
  }
  const capabilities = definitions.flatMap""",
    marker="let definitions: any[] = [];",
)
replace_once(
    RUNTIME,
    """  // Approved ancestor observations: persisted execution outputs, overlaid with
  // the supplied, scoped runtime context. Scope-bearing keys are stripped, so
  // the caller cannot alter organisation, contract, capability or authority.
  const observationInputs: Obj = {
    ...(isObject(execution.outputs) ? execution.outputs : {}),
    ...scopedRuntimeContext(body.runtime_context),
  };
""",
    """  // Approved ancestor observations. Caller context is filtered and may add
  // non-governance evidence, but persisted execution outputs are authoritative
  // on every collision.
  const suppliedContext = scopedRuntimeContext(body.runtime_context);
  const suppliedUpstream = isObject(suppliedContext.upstream) ? suppliedContext.upstream : {};
  delete suppliedContext.upstream;
  const observationInputs: Obj = {
    ...suppliedContext,
    ...suppliedUpstream,
    ...(isObject(execution.outputs) ? execution.outputs : {}),
  };
""",
    marker="const suppliedUpstream = isObject(suppliedContext.upstream)",
)

# Validate nested lineage before creating/upserting the agent run.
replace_once(
    RUNTIME,
    """  const started = Date.now();

  const { data:run,error:runError } = await admin.from('agent_runs').upsert({
""",
    """  const started = Date.now();
  const procedureInvocationId = typeof body.procedure_capability_invocation_id === 'string' ? body.procedure_capability_invocation_id : null;
  const parentAgentRunId = typeof body.parent_agent_run_id === 'string' ? body.parent_agent_run_id : null;
  let invocationDepth = 0;
  if (procedureInvocationId || parentAgentRunId) {
    if (!procedureInvocationId || !parentAgentRunId) return fail('procedure_lineage_incomplete','Nested procedure invocation and parent run identifiers must be supplied together.',422);
    const { data: invocation, error: invocationError } = await admin.from('procedure_capability_invocations').select('id,invocation_depth').eq('organization_id',organizationId).eq('id',procedureInvocationId).eq('parent_agent_run_id',parentAgentRunId).maybeSingle();
    if (invocationError) return fail('procedure_lineage_load_failed',invocationError.message,500);
    if (!invocation) return fail('procedure_lineage_invalid','Nested procedure lineage is invalid for this workspace.',422);
    invocationDepth = Number(invocation.invocation_depth ?? 0);
  }

  const { data:run,error:runError } = await admin.from('agent_runs').upsert({
""",
    marker="procedure_lineage_incomplete",
)
replace_once(
    RUNTIME,
    """    organization_id:organizationId,star_execution_id:starExecutionId,parent_node_id:parentNodeId,agent_contract_id:contractId,
    agent_contract_version:contractRow.published_version,objective:String(contract.objective ?? ''),scope_snapshot:scope,
""",
    """    organization_id:organizationId,star_execution_id:starExecutionId,parent_node_id:parentNodeId,agent_contract_id:contractId,
    agent_contract_version:contractRow.published_version,parent_agent_run_id:parentAgentRunId,procedure_capability_invocation_id:procedureInvocationId,invocation_depth:invocationDepth,objective:String(contract.objective ?? ''),scope_snapshot:scope,
""",
    marker="procedure_capability_invocation_id:procedureInvocationId",
)


# ---------------------------------------------------------------------------
# Exact procedure release execution: a binding points to one non-autosave
# star_versions row, and star-executor uses that immutable canvas snapshot.
# ---------------------------------------------------------------------------
STAR = "supabase/functions/star-executor/index.ts"
replace_once(
    STAR,
    """      procedure_capability_invocation_id,
      parent_agent_run_id,
      procedure_input,
""",
    """      procedure_capability_invocation_id,
      parent_agent_run_id,
      procedure_input,
      procedure_release_id,
      procedure_version,
""",
    marker="procedure_release_id,\n      procedure_version",
)
replace_once(
    STAR,
    """    if (starErr || !star) {
      return new Response(JSON.stringify({ error: "STAR not found", details: starErr?.message }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── 2. Insert or reuse execution record ───────────────────────────────
""",
    """    if (starErr || !star) {
      return new Response(JSON.stringify({ error: "STAR not found", details: starErr?.message }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (procedure_version !== undefined || procedure_release_id) {
      const exactVersion = Number(procedure_version);
      if (!Number.isInteger(exactVersion) || exactVersion < 1 || typeof procedure_release_id !== 'string' || !procedure_release_id) {
        return new Response(JSON.stringify({ error: "Exact procedure_release_id and positive procedure_version are required for nested procedure execution." }), { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { data: release, error: releaseError } = await supabase.from("star_versions").select("id,star_definition_id,version,canvas_data,name_snapshot,description_snapshot,action_chain_snapshot,is_autosave").eq("id", procedure_release_id).eq("star_definition_id", star_id).eq("version", exactVersion).eq("is_autosave", false).maybeSingle();
      if (releaseError || !release) {
        return new Response(JSON.stringify({ error: "The exact published procedure release is unavailable.", details: releaseError?.message }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      Object.assign(star, {
        canvas_data: release.canvas_data,
        name: release.name_snapshot ?? star.name,
        description: release.description_snapshot ?? star.description,
        action_chain: release.action_chain_snapshot ?? star.action_chain,
      });
    }

    // ── 2. Insert or reuse execution record ───────────────────────────────
""",
    marker="The exact published procedure release is unavailable.",
)
replace_once(
    STAR,
    """      invocation_id: (procedure_capability_invocation_id as string | null) ?? null,
      parent_agent_run_id: (parent_agent_run_id as string | null) ?? null,
      is_nested_invocation: Boolean(procedure_capability_invocation_id),
""",
    """      invocation_id: (procedure_capability_invocation_id as string | null) ?? null,
      parent_agent_run_id: (parent_agent_run_id as string | null) ?? null,
      procedure_release_id: (procedure_release_id as string | null) ?? null,
      procedure_version: procedure_version == null ? null : Number(procedure_version),
      is_nested_invocation: Boolean(procedure_capability_invocation_id),
""",
    marker="procedure_release_id: (procedure_release_id as string | null)",
)


# ---------------------------------------------------------------------------
# Capability scoping and modal lifecycle integrity.
# ---------------------------------------------------------------------------
SCOPE = "src/lib/agentic/capabilityScope.ts"
replace_once(
    SCOPE,
    """    const templateRelease = readReference(scopeTemplate, ['procedureReleaseId', 'procedure_release_id', 'procedure']);

    let provenance: ScopedCapability['provenance'] | null = null;
""",
    """    const templateRelease = readReference(scopeTemplate, ['procedureReleaseId', 'procedure_release_id', 'procedure']);
    const workspaceWide = scopeTemplate.workspaceWide === true
      || scopeTemplate.workspace_wide === true
      || scopeTemplate.scope === 'workspace'
      || scopeTemplate.availability === 'workspace';

    let provenance: ScopedCapability['provenance'] | null = null;
""",
    marker="const workspaceWide = scopeTemplate.workspaceWide",
)
replace_once(
    SCOPE,
    """    else if (procedureReleaseId && templateRelease === procedureReleaseId) provenance = 'scope_template';
""",
    """    else if (procedureReleaseId && templateRelease === procedureReleaseId) provenance = 'scope_template';
    else if (workspaceWide) provenance = 'scope_template';
""",
    marker="else if (workspaceWide) provenance",
)
replace_once(
    SCOPE,
    """    if (!capability.enabled) issue = 'This capability is disabled in the registry.';
    else if (capability.certification === 'declared' && capability.effect !== 'read') {
      issue = 'This capability is not certified for anything beyond inspection.';
    } else if (provenance === 'canvas_node' && ancestors && !ancestors.has(sourceNodeId)) {
""",
    """    if (!capability.enabled) issue = 'This capability is disabled in the registry.';
    else if (!['read_ready', 'propose_ready', 'autonomous_ready'].includes(capability.certification)) {
      issue = `This capability is ${capability.certification.replace('_', ' ')} and is not certified for agent use.`;
    } else if (provenance === 'canvas_node' && ancestors && !ancestors.has(sourceNodeId)) {
""",
    marker="is not certified for agent use",
)

MODAL = "src/components/stars/canvas/OutcomeAgentNodeModal.tsx"
replace_once(
    MODAL,
    """  const { data: registryCapabilities } = useCapabilityRegistryList(organizationId, { enabled: true });
""",
    """  const { data: registryCapabilities } = useCapabilityRegistryList(organizationId);
""",
    marker="useCapabilityRegistryList(organizationId);",
)
replace_once(
    MODAL,
    """        contractStatus: row.status === 'published' ? 'published' : validation.valid ? 'valid' : 'blocked',
        validationIssueCount: validation.issues?.length ?? 0,
""",
    """        contractStatus: row.status === 'published' ? 'published' : validation.valid ? 'valid' : 'blocked',
        simulationStatus: (row.simulation_status as OutcomeAgentNodeData['simulationStatus']) ?? 'not_run',
        lastSimulationRunId: row.last_simulation_run_id ?? undefined,
        validationIssueCount: validation.issues?.length ?? 0,
""",
    marker="lastSimulationRunId: row.last_simulation_run_id",
)
replace_once(
    MODAL,
    """  const update = (patch: Partial<OutcomeAgentNodeData>) => setDraft((current) => current ? { ...current, ...patch } : current);
""",
    """  const update = (patch: Partial<OutcomeAgentNodeData>) => setDraft((current) => current ? { ...current, ...patch } : current);
  const updateContractInput = (patch: Partial<OutcomeAgentNodeData>) => {
    setDraft((current) => current ? {
      ...current,
      ...patch,
      contractStatus: current.contractId ? 'draft' : current.contractStatus,
      simulationStatus: current.contractId ? 'stale' : current.simulationStatus,
      lastSimulationRunId: current.contractId ? undefined : current.lastSimulationRunId,
    } : current);
    if (draft?.contractId) setSimulation(null);
  };
""",
    marker="const updateContractInput =",
)
replace_once(MODAL, "onChange={(event) => update({ label: event.target.value })}", "onChange={(event) => updateContractInput({ label: event.target.value })}", marker="updateContractInput({ label")
replace_once(MODAL, "onChange={(event) => update({ objective: event.target.value })}", "onChange={(event) => updateContractInput({ objective: event.target.value })}", marker="updateContractInput({ objective")
replace_once(MODAL, "onCheckedChange={(checked) => update({ humanEscalationEnabled: checked })}", "onCheckedChange={(checked) => updateContractInput({ humanEscalationEnabled: checked })}", marker="updateContractInput({ humanEscalationEnabled")
replace_once(MODAL, "onChange={(event) => update({ maximumActions: Math.max(1, Math.min(50, Number(event.target.value) || 1)) })}", "onChange={(event) => updateContractInput({ maximumActions: Math.max(1, Math.min(50, Number(event.target.value) || 1)) })}", marker="updateContractInput({ maximumActions")
replace_once(
    MODAL,
    """      simulationStatus: 'stale',
    });
""",
    """      simulationStatus: 'stale',
      lastSimulationRunId: undefined,
    });
""",
    marker="simulationStatus: 'stale',\n      lastSimulationRunId: undefined",
)
replace_once(
    MODAL,
    """      simulationStatus: outcome.status === 'passed' ? 'passed' : 'failed',
    });
""",
    """      simulationStatus: outcome.status === 'passed' ? 'passed' : 'failed',
      lastSimulationRunId: outcome.runId,
    });
""",
    marker="lastSimulationRunId: outcome.runId",
)
replace_once(
    MODAL,
    """  const canPublish = Boolean(draft.contractId) && issues.length === 0 && simulation?.status === 'passed';
""",
    """  const canPublish = Boolean(draft.contractId) && issues.length === 0 && capabilityIssues.length === 0 && draft.simulationStatus === 'passed' && simulation?.status === 'passed';
""",
    marker="capabilityIssues.length === 0",
)
replace_once(
    MODAL,
    """      simulationStatus: 'passed',
      validationIssueCount: 0,
""",
    """      simulationStatus: 'passed',
      lastSimulationRunId: row.last_simulation_run_id ?? draft.lastSimulationRunId,
      validationIssueCount: 0,
""",
    marker="lastSimulationRunId: row.last_simulation_run_id",
)
replace_once(
    MODAL,
    """      simulationStatus: draft.simulationStatus ?? (simulation?.status === 'passed' ? 'passed' : 'not_run'),
      validationIssueCount: draft.objective.trim() ? issues.length : 1,
""",
    """      simulationStatus: draft.simulationStatus ?? (simulation?.status === 'passed' ? 'passed' : 'not_run'),
      lastSimulationRunId: draft.lastSimulationRunId,
      validationIssueCount: draft.objective.trim() ? issues.length + capabilityIssues.length : 1,
""",
    marker="lastSimulationRunId: draft.lastSimulationRunId",
)

TYPES = "src/types/outcomeAgentNode.ts"
replace_once(
    TYPES,
    """  /** Last known server simulation state for the current version. */
  simulationStatus?: 'not_run' | 'passed' | 'failed' | 'stale';
  draftContract?: AgentContract;
""",
    """  /** Last known server simulation state for the current version. */
  simulationStatus?: 'not_run' | 'passed' | 'failed' | 'stale';
  /** Exact simulation run supporting the current lifecycle state. */
  lastSimulationRunId?: string;
  draftContract?: AgentContract;
""",
    marker="lastSimulationRunId?: string",
)


# ---------------------------------------------------------------------------
# Database enforcement: a procedure binding must resolve to one exact,
# deliberate (non-autosave) star_versions release in the same workspace.
# ---------------------------------------------------------------------------
write(
    "supabase/migrations/20260803162000_procedure_capability_release_enforcement.sql",
    """-- Outcome Agent final reconciliation — enforce exact published procedure releases.\n\nCREATE OR REPLACE FUNCTION public.validate_procedure_capability_binding()\nRETURNS trigger\nLANGUAGE plpgsql\nSECURITY DEFINER\nSET search_path = public\nAS $$\nDECLARE\n  definition record;\n  release record;\nBEGIN\n  SELECT * INTO definition\n  FROM public.capability_definitions\n  WHERE id = NEW.capability_definition_id\n    AND organization_id = NEW.organization_id;\n\n  IF NOT FOUND THEN\n    RAISE EXCEPTION 'Procedure capability definition is not available in this workspace';\n  END IF;\n  IF definition.provider_type <> 'procedure' THEN\n    RAISE EXCEPTION 'Procedure binding requires provider_type=procedure';\n  END IF;\n  IF definition.provider_id <> NEW.procedure_release_id THEN\n    RAISE EXCEPTION 'Procedure capability provider must identify the exact bound procedure release';\n  END IF;\n  IF definition.current_version <> NEW.capability_version THEN\n    RAISE EXCEPTION 'Procedure capability binding must use the current capability version';\n  END IF;\n\n  SELECT sv.id, sv.star_definition_id, sv.version, sv.is_autosave, sd.organization_id\n  INTO release\n  FROM public.star_versions sv\n  JOIN public.star_definitions sd ON sd.id = sv.star_definition_id\n  WHERE sv.id::text = NEW.procedure_release_id\n    AND sv.star_definition_id = NEW.star_definition_id\n    AND sv.version = NEW.procedure_version\n    AND sv.is_autosave = false\n    AND sd.organization_id = NEW.organization_id;\n\n  IF NOT FOUND THEN\n    RAISE EXCEPTION 'Procedure binding must reference an exact non-autosave procedure release in this workspace';\n  END IF;\n  IF NEW.enabled AND definition.certification NOT IN ('propose_ready','autonomous_ready') THEN\n    RAISE EXCEPTION 'Enabled procedure capability requires propose-ready or autonomous-ready certification';\n  END IF;\n  IF NEW.enabled AND NOT definition.enabled THEN\n    RAISE EXCEPTION 'Disabled capability definition cannot have an enabled procedure binding';\n  END IF;\n  RETURN NEW;\nEND;\n$$;\n\nDROP TRIGGER IF EXISTS trg_validate_procedure_capability_binding ON public.procedure_capability_bindings;\nCREATE TRIGGER trg_validate_procedure_capability_binding\nBEFORE INSERT OR UPDATE ON public.procedure_capability_bindings\nFOR EACH ROW EXECUTE FUNCTION public.validate_procedure_capability_binding();\n\nCOMMENT ON FUNCTION public.validate_procedure_capability_binding() IS\n  'Requires an exact non-autosave star_versions release, matching capability version and workspace, before a procedure capability binding can be enabled.';\n""",
)


# ---------------------------------------------------------------------------
# Focused capability-scope tests.
# ---------------------------------------------------------------------------
write(
    "src/lib/agentic/capabilityScope.test.ts",
    """import { describe, expect, it } from 'vitest';\nimport { ancestorNodeIds, scopeCapabilitiesToProcedure } from './capabilityScope';\nimport type { CapabilityRegistryRecord } from '@/services/capabilityRegistryService';\n\nfunction capability(overrides: Partial<CapabilityRegistryRecord> = {}): CapabilityRegistryRecord {\n  return {\n    id: 'cap-1', version: '1', name: 'Read repair', description: '',\n    provider: { type: 'node', id: 'source-a' }, effect: 'read', risk: 'low',\n    dataSensitivity: 'operational', inputSchema: {}, outputSchema: {},\n    certification: 'read_ready', organizationId: 'org-1', capabilityKey: 'read.repair',\n    currentVersion: 1, enabled: true, sourceReference: { nodeId: 'source-a', mode: 'ancestor_snapshot' },\n    scopeTemplate: {}, approvalDefaults: {}, errorPolicy: {}, metadata: {},\n    createdBy: 'user', updatedBy: 'user', createdAt: '', updatedAt: '',\n    ...overrides,\n  };\n}\n\ndescribe('capability scope', () => {\n  it('calculates the full upstream ancestry', () => {\n    expect(ancestorNodeIds('agent', [\n      { source: 'source-a', target: 'middle' },\n      { source: 'middle', target: 'agent' },\n      { source: 'unrelated', target: 'other' },\n    ])).toEqual(expect.arrayContaining(['source-a', 'middle']));\n  });\n\n  it('offers only certified upstream capabilities as usable', () => {\n    const result = scopeCapabilitiesToProcedure({\n      capabilities: [capability()], procedureReleaseId: 'release-1',\n      nodeIds: ['source-a', 'agent'], ancestorNodeIds: ['source-a'],\n    });\n    expect(result).toHaveLength(1);\n    expect(result[0].issue).toBeUndefined();\n  });\n\n  it('surfaces disabled and uncertified capabilities as issues', () => {\n    const result = scopeCapabilitiesToProcedure({\n      capabilities: [\n        capability({ id: 'disabled', enabled: false }),\n        capability({ id: 'declared', certification: 'declared' }),\n      ],\n      procedureReleaseId: 'release-1', nodeIds: ['source-a', 'agent'], ancestorNodeIds: ['source-a'],\n    });\n    expect(result).toHaveLength(2);\n    expect(result.every((item) => Boolean(item.issue))).toBe(true);\n  });\n\n  it('supports an explicit workspace-wide scope template', () => {\n    const result = scopeCapabilitiesToProcedure({\n      capabilities: [capability({ sourceReference: {}, scopeTemplate: { workspaceWide: true } })],\n      procedureReleaseId: 'release-1', nodeIds: ['agent'], ancestorNodeIds: [],\n    });\n    expect(result).toHaveLength(1);\n    expect(result[0].provenance).toBe('scope_template');\n    expect(result[0].issue).toBeUndefined();\n  });\n});\n""",
)


# ---------------------------------------------------------------------------
# Deployment documentation corrections and the additional release-enforcement
# migration.
# ---------------------------------------------------------------------------
LEDGER = "docs/prds/agentic-execution/DEPLOYMENT_LEDGER.md"
replace_once(LEDGER, "`capability_definitions`, `capability_versions`, certification model", "`capability_definitions`, `capability_definition_versions`, certification model", marker="`capability_definition_versions`, certification model")
replace_once(LEDGER, "`agent_runs`, `agent_run_events`", "`agent_runs`, `agent_actions`, `agent_events`, `agent_facts`", marker="`agent_actions`, `agent_events`, `agent_facts`")
replace_once(
    LEDGER,
    """| 9 | `20260803161000_agent_contract_release_alignment.sql` | `agent_contract_release_events`; publish guard bound to the exact tested version | 2, 5, 8 |

Migration 9 must run after 8.""",
    """| 9 | `20260803161000_agent_contract_release_alignment.sql` | `agent_contract_release_events`; publish guard bound to the exact tested version | 2, 5, 8 |
| 10 | `20260803162000_procedure_capability_release_enforcement.sql` | exact non-autosave `star_versions` release enforcement for procedure bindings | 8, 9 |

Migrations 9 and 10 must run after 8.""",
    marker="20260803162000_procedure_capability_release_enforcement.sql",
)
replace_once(LEDGER, "1. Migrations 1–9 in order.", "1. Migrations 1–10 in order.", marker="Migrations 1–10 in order")
replace_once(LEDGER, "certification = 'autonomous'", "certification = 'autonomous_ready'", marker="certification = 'autonomous_ready'")
replace_once(LEDGER, "'autonomous';` should be `0`", "'autonomous_ready';` should be `0`", marker="'autonomous_ready';` should be `0`")

PR15 = "docs/prds/agentic-execution/implementation/PR15_PROCEDURE_CAPABILITIES_AND_HOST_INTEGRATION.md"
if "Final reconciliation" not in read(PR15):
    write(PR15, read(PR15) + """\n\n## Final reconciliation\n\n- Client-facing agent functions require the authenticated JWT subject and reject a mismatched body identity.\n- Internal capability execution accepts an acting user only with the exact service-role bearer and the named `outcome-agent-runtime` marker.\n- Procedure bindings and execution are pinned to one exact, non-autosave `star_versions` release.\n- Procedure inputs and completed outputs are checked against the binding schemas.\n- Contract validation no longer creates a synthetic content version; updates and publication use optimistic version checks.\n- A simulation cannot attach a passed state to a contract that changed while the suite was running.\n- Persisted STAR outputs override caller-supplied runtime context, and nested run lineage is verified before persistence.\n""")

print("Final Outcome Agent reconciliation applied.")
