// Outcome Agent runtime — a bounded, governed, resumable agent loop.
//
// The loop is plan → gate → act → observe, repeated until the agent reaches a
// terminal decision or a budget stops it. Three properties are load-bearing:
//
//   • The planner reasons about real observed content, not just capability
//     names. Everything it sees is schema-projected and size-bounded first.
//   • Nothing reaches an adapter without passing `evaluateAction`, and that
//     decision is persisted on the action row.
//   • A run is a series of wall-clock slices against one durable run row, so a
//     long investigation is never cut off mid-flight by the platform's request
//     ceiling. The executor re-invokes while `status === 'continue'`.
//
// Deliverables are what make the node useful to the rest of the DAG: the agent
// drafts declared artefacts (a timeline, a determination, a Stage 1 response)
// which downstream nodes reference as ordinary runtime variables.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import {
  isObject,
  parseArguments,
  prepareObservation,
  redactForAudit,
  type Json,
} from '../_shared/agentObservation.ts';
import {
  areasForCapability,
  areasForDeliverable,
  decisionPolicy,
  evaluateAction,
  type Authority,
  type ControlDecision,
  type DecisionAreaId,
} from '../_shared/agentControls.ts';
import { callModel, modelForProfile, stripFence, type ModelUsage } from '../_shared/agentModel.ts';
import { resolveObjective } from '../_shared/agentObjective.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-internal-invocation',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const aiKey = Deno.env.get('LOVABLE_API_KEY') ?? '';

/** Marker the executor must send alongside the service-role key. */
const INTERNAL_MARKER = 'star-executor';

/**
 * Wall-clock budget for a single invocation. The platform severs a silent
 * request at roughly two minutes, so a slice must finish, persist and hand back
 * well inside that. Anything still to do continues in the next slice.
 */
const SLICE_BUDGET_MS = 70_000;
/** Headroom reserved so a slice can always finalise its bookkeeping. */
const SLICE_RESERVE_MS = 12_000;
const MAX_SLICES = 12;

function bearerToken(req: Request): string {
  return (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
}

function isTrustedInternal(req: Request, body: Json): boolean {
  if (!serviceRoleKey) return false;
  if (bearerToken(req) !== serviceRoleKey) return false;
  const headerMarker = (req.headers.get('x-internal-invocation') ?? '').trim();
  const bodyMarker = typeof body.internal_invocation === 'string' ? body.internal_invocation.trim() : '';
  return headerMarker === INTERNAL_MARKER || bodyMarker === INTERNAL_MARKER;
}

/** Keys a caller may never inject through runtime_context. */
const PROTECTED_CONTEXT_KEYS = new Set([
  'organization_id', 'organizationId', 'agent_contract_id', 'agentContractId', 'contract',
  'capabilities', 'capability_snapshot', 'capabilitySnapshot', 'authority', 'grants',
  'controls', 'control_snapshot', 'scope', 'user_id', 'userId', 'permissions',
]);

function scopedRuntimeContext(value: unknown): Json {
  if (!isObject(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([key]) => !PROTECTED_CONTEXT_KEYS.has(key)));
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}
function fail(code: string, message: string, status = 400, details?: unknown) {
  return json({ error: { code, message, details: details ?? null } }, status);
}
function jwtSubject(req: Request): string | null {
  try {
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    const part = token.split('.')[1];
    if (!part) return null;
    const normalised = part.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(normalised.padEnd(Math.ceil(normalised.length / 4) * 4, '=')));
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

// ── Event and action persistence ─────────────────────────────────────────────

async function appendEvent(
  organizationId: string,
  runId: string,
  type: string,
  payload: Json,
  actionId?: string,
  visibility = 'audit',
) {
  const { error } = await admin.from('agent_events').insert({
    organization_id: organizationId,
    agent_run_id: runId,
    action_id: actionId ?? null,
    event_type: type,
    payload,
    visibility,
  });
  // Telemetry must never take down a governed run. A failed event is logged and
  // the loop continues; the action ledger remains the authoritative record.
  if (error) console.error('[outcome-agent-runtime] event insert failed', type, error.message);
}

interface ActionInput {
  organizationId: string;
  runId: string;
  sequence: number;
  type: string;
  status: string;
  capabilityId?: string;
  capabilityVersion?: number;
  authority?: string;
  args?: Json;
  rationale?: string;
  observation?: Json;
  error?: Json;
  permission?: Json;
  controls?: ControlDecision[];
  usage?: ModelUsage;
}

async function addAction(input: ActionInput) {
  const terminal = ['completed', 'blocked', 'failed', 'denied'].includes(input.status);
  const { data, error } = await admin.from('agent_actions').insert({
    organization_id: input.organizationId,
    agent_run_id: input.runId,
    sequence_number: input.sequence,
    action_type: input.type,
    status: input.status,
    capability_definition_id: input.capabilityId ?? null,
    capability_version: input.capabilityVersion ?? null,
    authority: input.authority ?? null,
    proposed_arguments: input.args ?? null,
    redacted_argument_summary: input.args ? (redactForAudit(input.args) as Json) : null,
    permission_decision: input.permission ?? null,
    control_decisions: input.controls ?? [],
    rationale_summary: input.rationale ?? null,
    observation: input.observation ?? null,
    error: input.error ?? null,
    credits_used: input.usage?.credits ?? 0,
    cost_usd: input.usage?.costUsd ?? 0,
    started_at: new Date().toISOString(),
    completed_at: terminal ? new Date().toISOString() : null,
  }).select('*').single();
  if (error) throw error;
  return data;
}

// ── Capability adapters ──────────────────────────────────────────────────────

/**
 * Find an upstream node's output. Searched in the order the executor can supply
 * it: the live in-memory map it forwards under `upstream`, the persisted
 * execution outputs, then the namespaced containers used by specific node kinds.
 */
function runtimeOutput(inputs: Json, nodeId: string): unknown {
  if (nodeId in inputs) return inputs[nodeId];
  const upstream = inputs.upstream;
  if (isObject(upstream) && nodeId in upstream) return upstream[nodeId];
  for (const namespace of ['datasource', 'think', 'asset', 'aggregator', 'systemUpdate', 'agent', 'upstream']) {
    const container = inputs[namespace];
    if (isObject(container)) {
      if (nodeId in container) return container[nodeId];
      for (const nested of Object.values(container)) {
        if (isObject(nested) && nodeId in nested) return nested[nodeId];
      }
    }
  }
  return undefined;
}

interface Capability extends Json {
  id: string;
  name: string;
  effect: string;
  certification: string;
  current_version: number;
  provider_type: string;
  provider_id: string;
  source_reference: Json;
  output_schema: Json;
  grantAuthority: Authority;
}

function sourceLabel(capability: Capability): string {
  const source = isObject(capability.source_reference) ? capability.source_reference : {};
  return String(source.sourceLabel ?? source.source ?? capability.name);
}

function readSource(capability: Capability, inputs: Json, controls: unknown[]): unknown {
  const source = isObject(capability.source_reference) ? capability.source_reference : {};
  const mode = String(source.mode ?? '');
  const nodeId = String(source.nodeId ?? '');

  if (mode === 'ancestor_snapshot' || capability.provider_type === 'node') {
    const value = runtimeOutput(inputs, nodeId || capability.provider_id);
    if (value === undefined) {
      throw new Error(
        `No completed output is available for ${nodeId || capability.provider_id}. The node providing this capability has not produced a result in this run.`,
      );
    }
    return value;
  }
  if (/policy/i.test(String(capability.capability_key ?? '')) || source.policyId) {
    return { controls, policyVersion: String(source.policyVersion ?? '') };
  }
  throw new Error('This read capability has no executable adapter in the current runtime.');
}

// ── Planner ──────────────────────────────────────────────────────────────────

interface DeliverableSpec extends Json {
  key: string;
  label: string;
  description: string;
  format: string;
  required: boolean;
}

type Decision =
  | { type: 'capability'; capabilityId: string; arguments: Json; rationale: string }
  | { type: 'deliverable'; deliverableKey: string; rationale: string }
  | { type: 'complete'; outcome: string; evidence: string[]; rationale: string }
  | { type: 'escalate'; reason: string; rationale: string };

interface ObservationRecord {
  capabilityId: string;
  actionId: string;
  summary: string;
  disclosed: unknown;
  metrics: Json;
}

function deterministicDecision(input: {
  capabilities: Capability[];
  observations: ObservationRecord[];
  deliverables: DeliverableSpec[];
  produced: Set<string>;
  step: number;
}): Decision {
  const unused = input.capabilities.find(
    (capability) => !input.observations.some((item) => item.capabilityId === capability.id),
  );
  if (unused) {
    return {
      type: 'capability',
      capabilityId: unused.id,
      arguments: {},
      rationale: `Gather the next approved source before assessing the outcome.`,
    };
  }
  const outstanding = input.deliverables.find((item) => item.required && !input.produced.has(item.key));
  if (outstanding) {
    return { type: 'deliverable', deliverableKey: outstanding.key, rationale: `${outstanding.label} is required to complete.` };
  }
  if (input.observations.length > 0) {
    return {
      type: 'complete',
      outcome: 'Assessment completed from the approved sources available in this Procedure.',
      evidence: input.observations.map((item) => item.actionId),
      rationale: 'All approved sources have been observed and every required artefact is drafted.',
    };
  }
  return {
    type: 'escalate',
    reason: 'No executable read capability is available to this agent.',
    rationale: `The run cannot progress safely at step ${input.step}.`,
  };
}

const PLANNER_SYSTEM =
  'You select the single next action for a bounded, read-only public-service agent. Return JSON only, no prose. Write British English.';

function plannerPrompt(input: {
  objective: string;
  capabilities: Capability[];
  observations: ObservationRecord[];
  deliverables: DeliverableSpec[];
  produced: Set<string>;
  policy: Record<DecisionAreaId, Authority>;
  step: number;
  maxActions: number;
}): string {
  const shape = [
    '{"type":"capability","capabilityId":"...","arguments":{"path":"records","fields":["a","b"],"limit":20},"rationale":"..."}',
    '{"type":"deliverable","deliverableKey":"...","rationale":"..."}',
    '{"type":"complete","outcome":"...","evidence":["action-id"],"rationale":"..."}',
    '{"type":"escalate","reason":"...","rationale":"..."}',
  ].join('\n');

  return [
    `Objective: ${input.objective}`,
    '',
    'Allowed decisions (choose exactly one):',
    shape,
    '',
    'Rules:',
    '- Use only the capability ids listed below.',
    '- Never request a write, and never treat your own drafted content as an approved decision.',
    '- `arguments` narrow what you read: `path` selects a branch, `fields` an allow-list, `limit` a row cap. Ask only for what the objective needs.',
    '- Draft every required deliverable before completing.',
    '- Complete only when the observations genuinely support the objective. If evidence is missing or contradictory, escalate and say what is missing.',
    '- Base every statement on the observations. Never invent a date, a record or a policy reference.',
    '',
    `Step ${input.step} of ${input.maxActions}.`,
    '',
    JSON.stringify({
      capabilities: input.capabilities.map((capability) => ({
        id: capability.id,
        name: capability.name,
        source: sourceLabel(capability),
        effect: capability.effect,
        authority: capability.grantAuthority,
      })),
      deliverables: input.deliverables.map((item) => ({
        key: item.key,
        label: item.label,
        description: item.description,
        format: item.format,
        required: item.required,
        drafted: input.produced.has(item.key),
      })),
      decisionPolicy: input.policy,
      observations: input.observations.map((item) => ({
        actionId: item.actionId,
        capabilityId: item.capabilityId,
        summary: item.summary,
        metrics: item.metrics,
        data: item.disclosed,
      })),
    }),
  ].join('\n');
}

// ── Deliverable generation ───────────────────────────────────────────────────

const DELIVERABLE_SYSTEM = [
  'You draft one artefact for a UK public-service case worker to review.',
  'Write British English. Ground every factual statement in the supplied observations and cite the action id you took it from.',
  'If the observations do not support a conclusion, say so plainly rather than filling the gap.',
  'You are drafting a proposal for a person to check. Never assert that a decision has been made or that anything has been sent.',
].join(' ');

function deliverablePrompt(input: {
  objective: string;
  spec: DeliverableSpec;
  observations: ObservationRecord[];
}): string {
  const shape = input.spec.format === 'timeline'
    ? '{"summary":"...","events":[{"date":"YYYY-MM-DD","description":"...","source":"action-id","significance":"..."}],"gaps":["..."]}'
    : input.spec.format === 'determination'
      ? '{"determination":"upheld|partially_upheld|not_upheld|cannot_determine","reasoning":"...","evidence":["action-id"],"policyBasis":["..."],"remainingUncertainty":["..."]}'
      : '{"title":"...","body":"...","evidence":["action-id"],"remainingUncertainty":["..."]}';

  return [
    `Objective of the wider run: ${input.objective}`,
    '',
    `Artefact to draft: ${input.spec.label}`,
    `What it is for: ${input.spec.description}`,
    `Return JSON only, in this shape: ${shape}`,
    '',
    'Observations gathered so far:',
    JSON.stringify(
      input.observations.map((item) => ({
        actionId: item.actionId,
        source: item.summary,
        data: item.disclosed,
      })),
    ),
  ].join('\n');
}

// ── Handler ──────────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return fail('method_not_allowed', 'Use POST.', 405);
  const body = await req.json().catch(() => null);
  if (!isObject(body)) return fail('invalid_json', 'Body must be an object.');

  // Identity. Only an explicitly marked internal invocation presenting the exact
  // service-role key may supply the acting user; otherwise the JWT subject wins.
  const suppliedUserId = typeof body.user_id === 'string' && body.user_id.trim() ? body.user_id.trim() : null;
  const trustedInternal = isTrustedInternal(req, body);
  let userId: string | null;
  if (trustedInternal) {
    if (!suppliedUserId) return fail('acting_user_required', 'Internal invocations must supply the acting user_id.', 422);
    userId = suppliedUserId;
  } else {
    const subject = jwtSubject(req);
    if (!subject) return fail('unauthorized', 'A valid authenticated request is required.', 401);
    if (suppliedUserId && suppliedUserId !== subject) {
      return fail('identity_mismatch', 'The supplied user_id does not match the authenticated identity.', 403);
    }
    userId = subject;
  }

  const organizationId = String(body.organization_id ?? '');
  const starExecutionId = String(body.star_execution_id ?? '');
  const parentNodeId = String(body.parent_node_id ?? '');
  const contractId = String(body.agent_contract_id ?? '');
  if (!userId || !organizationId || !starExecutionId || !parentNodeId || !contractId) {
    return fail('required_fields', 'Authenticated user, organisation, execution, parent node and contract are required.', 422);
  }

  try { await admin.rpc('set_current_clerk_user_id', { user_id: userId }); } catch (_) { /* best effort */ }
  const { data: allowed, error: permissionError } = await admin.rpc('has_permission', {
    p_user_id: userId, p_permission_key: 'agent:xflow:create', p_organization_id: organizationId, p_team_id: null,
  });
  if (permissionError) return fail('permission_check_failed', permissionError.message, 500);
  if (!allowed) return fail('forbidden', 'You cannot execute agents in this workspace.', 403);

  const { data: contractRow, error: contractError } = await admin
    .from('agent_contracts').select('*')
    .eq('organization_id', organizationId).eq('id', contractId).eq('status', 'published').maybeSingle();
  if (contractError) return fail('contract_load_failed', contractError.message, 500);
  if (!contractRow) return fail('published_contract_required', 'A published Agent Contract is required.', 422);

  const contract = contractRow.contract as Json;
  const grants = Array.isArray(contract.capabilities) ? contract.capabilities.filter(isObject) : [];
  const controlList = Array.isArray(contract.controls) ? contract.controls : [];
  const policy = decisionPolicy(controlList);
  const grantedIds = grants
    .filter((grant) => ['inspect', 'propose', 'approval_required'].includes(String(grant.authority)))
    .map((grant) => String(grant.capabilityId));

  const { data: definitions, error: defError } = grantedIds.length
    ? await admin.from('capability_definitions').select('*')
        .eq('organization_id', organizationId).in('id', grantedIds).eq('enabled', true)
    : { data: [], error: null };
  if (defError) return fail('capability_load_failed', defError.message, 500);

  // Capability drift degrades the run instead of failing the Procedure. A
  // capability suspended after publication must not take down a live service.
  const capabilities: Capability[] = [];
  const drift: Json[] = [];
  for (const grantedId of grantedIds) {
    const definition = (definitions ?? []).find((item: Json) => item.id === grantedId);
    const grant = grants.find((item) => String(item.capabilityId) === grantedId);
    if (!definition) {
      drift.push({ capabilityId: grantedId, reason: 'The capability is disabled or no longer exists in this workspace.' });
      continue;
    }
    if (!['read_ready', 'propose_ready', 'autonomous_ready'].includes(String(definition.certification))) {
      drift.push({
        capabilityId: grantedId,
        name: definition.name,
        reason: `Certification is ${definition.certification}; agent execution requires read-ready or better.`,
      });
      continue;
    }
    if (definition.effect !== 'read') {
      drift.push({ capabilityId: grantedId, name: definition.name, reason: `Effect ${definition.effect} cannot execute in the read-only phase.` });
      continue;
    }
    capabilities.push({ ...(definition as Json), grantAuthority: String(grant?.authority ?? 'inspect') as Authority } as Capability);
  }

  const { data: execution, error: execError } = await admin
    .from('star_executions').select('id,outputs,budget_usd,total_cost_usd,status')
    .eq('id', starExecutionId).maybeSingle();
  if (execError || !execution) return fail('execution_not_found', execError?.message ?? 'Execution not found.', 404);

  const observationInputs: Json = {
    ...(isObject(execution.outputs) ? execution.outputs : {}),
    ...scopedRuntimeContext(body.runtime_context),
  };

  const scope = isObject(contract.scope) ? contract.scope : {};
  const limits = isObject(contract.limits) ? contract.limits : {};
  const maxActions = Math.min(25, Math.max(1, Number(limits.maxActions ?? 12)));
  const maxCalls = Math.min(maxActions, Math.max(1, Number(limits.maxCapabilityCalls ?? maxActions)));
  const maxConsecutiveErrors = Math.max(1, Number(limits.maxConsecutiveErrors ?? 2));
  const humanEscalationEnabled = isObject(contract.escalation)
    ? contract.escalation.humanEscalationEnabled !== false
    : true;
  const deliverables: DeliverableSpec[] = (Array.isArray(contract.deliverables) ? contract.deliverables : [])
    .filter(isObject)
    .map((item) => ({
      key: String(item.key ?? ''),
      label: String(item.label ?? item.key ?? 'Artefact'),
      description: String(item.description ?? ''),
      format: ['text', 'markdown', 'timeline', 'determination', 'json'].includes(String(item.format)) ? String(item.format) : 'markdown',
      required: item.required !== false,
      decisionAreas: Array.isArray(item.decisionAreas) ? item.decisionAreas : undefined,
      residentFacing: item.residentFacing === true,
    }) as DeliverableSpec)
    .filter((item) => item.key);

  const model = modelForProfile(String(contract.modelProfile ?? 'balanced'));
  const { text: resolvedObjective, unresolved } = resolveObjective(String(contract.objective ?? ''), observationInputs);

  // ── Run row ────────────────────────────────────────────────────────────────
  // A run row is unique per (execution, node), so the same row is reused when a
  // slice continues *and* when the executor re-runs the node after an approval
  // or a reset. Those are different intents, so the caller states which: only an
  // explicit continuation replays prior state.
  const wantsContinuation = body.continue_run === true;

  const { data: existingRun } = await admin.from('agent_runs').select('*')
    .eq('star_execution_id', starExecutionId).eq('parent_node_id', parentNodeId).maybeSingle();

  const snapshot = {
    agent_contract_id: contractId,
    agent_contract_version: contractRow.published_version,
    objective: String(contract.objective ?? ''),
    resolved_objective: resolvedObjective,
    scope_snapshot: scope,
    capability_snapshot: capabilities.map((item) => ({
      id: item.id, version: item.current_version, name: item.name,
      source: sourceLabel(item), effect: item.effect, authority: item.grantAuthority,
    })),
    control_snapshot: controlList,
    capability_drift: drift,
    model_profile: String(contract.modelProfile ?? 'balanced'),
    status: 'running',
  };

  const resuming = wantsContinuation && Boolean(existingRun);
  let run: Json;

  if (!existingRun) {
    const { data, error } = await admin.from('agent_runs').insert({
      organization_id: organizationId,
      star_execution_id: starExecutionId,
      parent_node_id: parentNodeId,
      ...snapshot,
      started_at: new Date().toISOString(),
    }).select('*').single();
    if (error) return fail('run_create_failed', error.message, 500);
    run = data as Json;
  } else if (resuming) {
    // Continuation: keep the clock, the counters and the ledger.
    const { data, error } = await admin.from('agent_runs').update({ ...snapshot }).eq('id', existingRun.id).select('*').single();
    if (error) return fail('run_update_failed', error.message, 500);
    run = data as Json;
  } else {
    // Fresh attempt on an existing row. Counters reset, but the earlier attempt's
    // actions are never deleted — the sequence simply carries on past them, so
    // the trail shows both attempts honestly.
    const { data: lastAction } = await admin.from('agent_actions').select('sequence_number')
      .eq('agent_run_id', existingRun.id).order('sequence_number', { ascending: false }).limit(1).maybeSingle();
    const resumeFrom = Number(lastAction?.sequence_number ?? 0) + 1;
    const { data, error } = await admin.from('agent_runs').update({
      ...snapshot,
      completion_result: null,
      completed_at: null,
      next_sequence: resumeFrom,
      slice_count: 0,
      action_count: 0,
      prompt_tokens: 0,
      completion_tokens: 0,
      model_calls: 0,
      credits_used: 0,
      cost_usd: 0,
      records_read: 0,
      systems_accessed: [],
      deliverable_count: 0,
      capability_call_count: 0,
      consecutive_error_count: 0,
      started_at: new Date().toISOString(),
    }).eq('id', existingRun.id).select('*').single();
    if (error) return fail('run_update_failed', error.message, 500);
    run = data as Json;
  }

  const sliceNumber = Number(run.slice_count ?? 0) + 1;
  // `sequence` only has to be unique per run, so a retry continues past the
  // previous attempt's rows. The action *budget* is separate and resets with the
  // attempt — otherwise retrying a run that already used its twelve actions
  // would find no budget left and escalate without taking a single step.
  let sequence = Math.max(1, Number(run.next_sequence ?? 1));
  const runId = String(run.id);

  if (!resuming) {
    await appendEvent(organizationId, runId, 'agent.run.started', {
      objective: run.objective,
      resolvedObjective,
      unresolvedTokens: unresolved,
      contractId,
      contractVersion: run.agent_contract_version,
      model,
      capabilityCount: capabilities.length,
      deliverableCount: deliverables.length,
      humanEscalationEnabled,
      decisionPolicy: policy,
    }, undefined, 'service');
    if (unresolved.length) {
      await appendEvent(organizationId, runId, 'agent.objective.unresolved', { tokens: unresolved });
    }
    for (const item of drift) {
      await appendEvent(organizationId, runId, 'agent.capability.unavailable', item);
    }
  } else {
    await appendEvent(organizationId, runId, 'agent.run.resumed', { slice: sliceNumber, fromSequence: sequence }, undefined, 'service');
  }

  // ── Rebuild state from the ledger so a resumed slice continues cleanly ─────
  const observations: ObservationRecord[] = [];
  const produced = new Map<string, Json>();
  /** Drafted artefacts a person has to approve before anything may use them. */
  const pendingApprovals: Array<{ actionId: string; deliverableKey: string; label: string }> = [];
  let calls = 0;

  if (resuming) {
    const { data: priorActions } = await admin.from('agent_actions').select('*')
      .eq('agent_run_id', runId).order('sequence_number');
    for (const action of priorActions ?? []) {
      if (action.action_type !== 'capability_call' || action.status !== 'completed') continue;
      calls += 1;
      const observation = isObject(action.observation) ? action.observation : {};
      const capability = capabilities.find((item) => item.id === action.capability_definition_id);

      // The ledger deliberately stores only the personal-data-redacted view, so
      // resuming re-reads the source to restore the model's working view. The
      // original narrowing arguments are replayed with it, otherwise a resumed
      // slice would silently see more than the audited action recorded.
      let disclosed: unknown = observation.auditable ?? null;
      let metrics: Json = isObject(observation.metrics) ? observation.metrics : {};
      if (capability) {
        try {
          const raw = readSource(capability, observationInputs, controlList);
          const prepared = prepareObservation({
            raw,
            args: parseArguments(action.proposed_arguments),
            outputSchema: capability.output_schema,
            sourceLabel: sourceLabel(capability),
          });
          disclosed = prepared.disclosed;
          metrics = prepared.metrics;
        } catch (_) { /* keep the ledger copy */ }
      }

      observations.push({
        capabilityId: String(action.capability_definition_id ?? ''),
        actionId: String(action.id),
        summary: String(observation.summary ?? 'Observed an approved source.'),
        disclosed,
        metrics,
      });
    }
    const { data: priorDeliverables } = await admin.from('agent_run_deliverables').select('*').eq('agent_run_id', runId);
    for (const item of priorDeliverables ?? []) produced.set(String(item.deliverable_key), item.content as Json);

    // Approvals raised in an earlier slice have to be carried forward, or a run
    // that drafted a resident-facing artefact in slice one and completed in slice
    // two would finish as `completed` and let the Procedure send an unapproved
    // draft. The ledger is what makes the slice boundary invisible.
    const { data: priorApprovals } = await admin.from('agent_approvals')
      .select('action_id,proposed_action').eq('agent_run_id', runId).eq('status', 'pending');
    for (const item of priorApprovals ?? []) {
      const proposed = isObject(item.proposed_action) ? item.proposed_action : {};
      pendingApprovals.push({
        actionId: String(item.action_id),
        deliverableKey: String(proposed.deliverableKey ?? ''),
        label: String(proposed.label ?? proposed.deliverableKey ?? 'A drafted artefact'),
      });
    }
  }

  // ── Telemetry accumulators ────────────────────────────────────────────────
  let promptTokens = Number(run.prompt_tokens ?? 0);
  let completionTokens = Number(run.completion_tokens ?? 0);
  let modelCalls = Number(run.model_calls ?? 0);
  let credits = Number(run.credits_used ?? 0);
  let cost = Number(run.cost_usd ?? 0);
  let recordsRead = Number(run.records_read ?? 0);
  const systems = new Set<string>(Array.isArray(run.systems_accessed) ? run.systems_accessed.map(String) : []);
  let consecutiveErrors = Number(run.consecutive_error_count ?? 0);
  let actionsUsed = resuming ? Number(run.action_count ?? 0) : 0;

  const account = (usage: ModelUsage) => {
    promptTokens += usage.promptTokens;
    completionTokens += usage.completionTokens;
    modelCalls += 1;
    credits += usage.credits;
    cost += usage.costUsd;
  };

  const telemetry = () => ({
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    model_calls: modelCalls,
    credits_used: credits,
    cost_usd: Number(cost.toFixed(6)),
    records_read: recordsRead,
    systems_accessed: [...systems],
    capability_call_count: calls,
    deliverable_count: produced.size,
    consecutive_error_count: consecutiveErrors,
    action_count: actionsUsed,
  });

  /** Push live totals so the XFlow header moves while the run is in flight. */
  const publishProgress = async (status: string) => {
    await admin.from('agent_runs').update({ ...telemetry(), status, next_sequence: sequence, slice_count: sliceNumber }).eq('id', runId);
  };

  const started = Date.now();
  const sliceExpired = () => Date.now() - started > SLICE_BUDGET_MS - SLICE_RESERVE_MS;

  let finalStatus: string | null = null;
  let completion: Json = { status: 'blocked', reason: 'No terminal decision was reached.' };

  // ── The loop ──────────────────────────────────────────────────────────────
  while (actionsUsed < maxActions) {
    if (sliceExpired()) break;

    const step = sequence;
    await appendEvent(organizationId, runId, 'agent.step.started', { step, observations: observations.length, deliverables: produced.size });

    // ── Plan ────────────────────────────────────────────────────────────────
    let decision: Decision;
    if (!aiKey) {
      decision = deterministicDecision({ capabilities, observations, deliverables, produced: new Set(produced.keys()), step });
      await appendEvent(organizationId, runId, 'agent.planner.returned', { step, source: 'deterministic', decision: decision.type });
    } else {
      const result = await callModel({
        apiKey: aiKey,
        model,
        system: PLANNER_SYSTEM,
        user: plannerPrompt({
          objective: resolvedObjective, capabilities, observations, deliverables,
          produced: new Set(produced.keys()), policy, step, maxActions,
        }),
        maxTokens: 1_200,
      });
      account(result.usage);
      let parsed: Decision | null = null;
      if (result.content) {
        try {
          const candidate = JSON.parse(stripFence(result.content));
          if (isObject(candidate)) {
            const type = String(candidate.type);
            if (type === 'capability' && capabilities.some((item) => item.id === candidate.capabilityId)) parsed = candidate as unknown as Decision;
            else if (type === 'deliverable' && deliverables.some((item) => item.key === candidate.deliverableKey)) parsed = candidate as unknown as Decision;
            else if (type === 'complete' || type === 'escalate') parsed = candidate as unknown as Decision;
          }
        } catch (_) { /* fall through to the deterministic path */ }
      }
      decision = parsed ?? deterministicDecision({ capabilities, observations, deliverables, produced: new Set(produced.keys()), step });
      await appendEvent(organizationId, runId, 'agent.planner.returned', {
        step,
        source: parsed ? 'model' : 'deterministic_fallback',
        decision: decision.type,
        model: result.usage.model,
        latencyMs: result.usage.latencyMs,
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
        error: result.error ?? null,
      });
    }

    // ── Capability call ─────────────────────────────────────────────────────
    if (decision.type === 'capability') {
      const capability = capabilities.find((item) => item.id === decision.capabilityId)!;
      const args = parseArguments(decision.arguments);
      const evaluation = evaluateAction({
        kind: 'capability_call',
        effect: capability.effect,
        areas: areasForCapability(capability.effect),
        grantedAuthority: capability.grantAuthority,
        label: capability.name,
      }, policy);

      await appendEvent(organizationId, runId, 'agent.control.evaluated', {
        step, subject: capability.name, outcome: evaluation.permission.outcome, controls: evaluation.controls,
      });

      if (evaluation.permission.outcome !== 'allowed') {
        const action = await addAction({
          organizationId, runId: runId, sequence, type: 'capability_call',
          status: evaluation.permission.outcome === 'blocked' ? 'denied' : 'blocked',
          capabilityId: capability.id, capabilityVersion: capability.current_version,
          authority: capability.grantAuthority, args: decision.arguments, rationale: decision.rationale,
          permission: evaluation.permission, controls: evaluation.controls,
          observation: { summary: `Not permitted: ${evaluation.permission.reason}` },
        });
        sequence += 1;
        actionsUsed += 1;
        await appendEvent(organizationId, runId, 'agent.capability.denied', {
          capabilityId: capability.id, reason: evaluation.permission.reason,
        }, action.id);
        // A denial is information the planner must see, not a dead end.
        observations.push({
          capabilityId: capability.id,
          actionId: String(action.id),
          summary: `Denied: ${evaluation.permission.reason}`,
          disclosed: { denied: true, reason: evaluation.permission.reason },
          metrics: {},
        });
        await publishProgress('running');
        continue;
      }

      if (calls >= maxCalls) {
        completion = { status: 'escalated', reason: 'The capability call budget for this contract was reached.' };
        finalStatus = 'escalated';
        break;
      }

      calls += 1;
      try {
        const raw = readSource(capability, observationInputs, controlList);
        const prepared = prepareObservation({
          raw, args, outputSchema: capability.output_schema, sourceLabel: sourceLabel(capability),
        });
        recordsRead += Number(prepared.metrics.recordCount ?? 0);
        systems.add(sourceLabel(capability));
        const action = await addAction({
          organizationId, runId: runId, sequence, type: 'capability_call', status: 'completed',
          capabilityId: capability.id, capabilityVersion: capability.current_version,
          authority: capability.grantAuthority, args: decision.arguments, rationale: decision.rationale,
          permission: evaluation.permission, controls: evaluation.controls,
          // Ledger keeps summary, metrics and the personal-data-redacted view.
          // The unredacted disclosure exists only in memory for this run.
          observation: {
            summary: prepared.summary,
            metrics: prepared.metrics,
            appliedArguments: prepared.applied,
            auditable: prepared.auditable,
            source: sourceLabel(capability),
          },
        });
        sequence += 1;
        actionsUsed += 1;
        observations.push({
          capabilityId: capability.id,
          actionId: String(action.id),
          summary: prepared.summary,
          disclosed: prepared.disclosed,
          metrics: prepared.metrics,
        });
        consecutiveErrors = 0;
        await appendEvent(organizationId, runId, 'agent.capability.completed', {
          capabilityId: capability.id, capabilityName: capability.name, source: sourceLabel(capability),
          summary: prepared.summary, metrics: prepared.metrics, appliedArguments: prepared.applied,
        }, action.id);
      } catch (cause) {
        const errorPayload: Json = {
          code: 'capability_failed',
          message: cause instanceof Error ? cause.message : String(cause),
          recoverable: true,
        };
        const action = await addAction({
          organizationId, runId: runId, sequence, type: 'capability_call', status: 'failed',
          capabilityId: capability.id, capabilityVersion: capability.current_version,
          authority: capability.grantAuthority, args: decision.arguments, rationale: decision.rationale,
          permission: evaluation.permission, controls: evaluation.controls, error: errorPayload,
        });
        sequence += 1;
        actionsUsed += 1;
        consecutiveErrors += 1;
        await appendEvent(organizationId, runId, 'agent.capability.failed', { capabilityId: capability.id, error: errorPayload }, action.id);
        observations.push({
          capabilityId: capability.id,
          actionId: String(action.id),
          summary: `Failed: ${errorPayload.message}`,
          disclosed: { failed: true, reason: errorPayload.message },
          metrics: {},
        });
        if (consecutiveErrors >= maxConsecutiveErrors) {
          completion = { status: 'escalated', reason: `Stopped after ${consecutiveErrors} consecutive capability errors. Last error: ${errorPayload.message}` };
          finalStatus = 'escalated';
          break;
        }
      }
      await publishProgress('running');
      continue;
    }

    // ── Deliverable ─────────────────────────────────────────────────────────
    if (decision.type === 'deliverable') {
      const spec = deliverables.find((item) => item.key === decision.deliverableKey)!;
      const evaluation = evaluateAction({
        kind: 'deliverable', areas: areasForDeliverable(spec), label: spec.label,
      }, policy);

      await appendEvent(organizationId, runId, 'agent.control.evaluated', {
        step, subject: spec.label, outcome: evaluation.permission.outcome, controls: evaluation.controls,
      });

      if (evaluation.permission.outcome === 'blocked') {
        const action = await addAction({
          organizationId, runId: runId, sequence, type: 'deliverable', status: 'denied',
          rationale: decision.rationale, permission: evaluation.permission, controls: evaluation.controls,
          observation: { summary: `Not permitted: ${evaluation.permission.reason}`, deliverableKey: spec.key },
        });
        sequence += 1;
        actionsUsed += 1;
        await appendEvent(organizationId, runId, 'agent.deliverable.denied', { deliverableKey: spec.key, reason: evaluation.permission.reason }, action.id);
        if (spec.required) {
          completion = {
            status: 'escalated',
            reason: `${spec.label} is required to complete this outcome but the governed decision areas prohibit the agent from drafting it. A person must take this on.`,
          };
          finalStatus = 'escalated';
          break;
        }
        observations.push({
          capabilityId: `deliverable.${spec.key}`,
          actionId: String(action.id),
          summary: `Denied: ${evaluation.permission.reason}`,
          disclosed: { denied: true, reason: evaluation.permission.reason },
          metrics: {},
        });
        await publishProgress('running');
        continue;
      }

      if (!aiKey) {
        const action = await addAction({
          organizationId, runId: runId, sequence, type: 'deliverable', status: 'blocked',
          rationale: decision.rationale, permission: evaluation.permission, controls: evaluation.controls,
          error: { code: 'model_unavailable', message: 'No model is configured, so no artefact can be drafted.' },
        });
        sequence += 1;
        actionsUsed += 1;
        completion = { status: 'escalated', reason: 'No model is configured for this workspace, so the agent cannot draft the required artefacts.' };
        finalStatus = 'escalated';
        await appendEvent(organizationId, runId, 'agent.deliverable.failed', { deliverableKey: spec.key }, action.id);
        break;
      }

      const result = await callModel({
        apiKey: aiKey, model,
        system: DELIVERABLE_SYSTEM,
        user: deliverablePrompt({ objective: resolvedObjective, spec, observations }),
        maxTokens: 4_000,
      });
      account(result.usage);

      let content: Json | null = null;
      if (result.content) {
        try {
          const parsed = JSON.parse(stripFence(result.content));
          if (isObject(parsed)) content = parsed;
        } catch (_) {
          content = { body: result.content };
        }
      }

      if (!content) {
        const action = await addAction({
          organizationId, runId: runId, sequence, type: 'deliverable', status: 'failed',
          rationale: decision.rationale, permission: evaluation.permission, controls: evaluation.controls,
          usage: result.usage,
          error: { code: 'deliverable_generation_failed', message: result.error ?? 'The model returned no usable content.' },
        });
        sequence += 1;
        actionsUsed += 1;
        consecutiveErrors += 1;
        await appendEvent(organizationId, runId, 'agent.deliverable.failed', { deliverableKey: spec.key, error: result.error ?? null }, action.id);
        if (consecutiveErrors >= maxConsecutiveErrors) {
          completion = { status: 'escalated', reason: `Could not draft ${spec.label}: ${result.error ?? 'the model returned no usable content.'}` };
          finalStatus = 'escalated';
          break;
        }
        await publishProgress('running');
        continue;
      }

      const action = await addAction({
        organizationId, runId: runId, sequence, type: 'deliverable', status: 'completed',
        rationale: decision.rationale, permission: evaluation.permission, controls: evaluation.controls,
        usage: result.usage,
        observation: {
          summary: `Drafted ${spec.label}${evaluation.permission.outcome === 'requires_approval' ? ' — awaiting human approval' : ''}`,
          deliverableKey: spec.key,
          format: spec.format,
          // Audit keeps a redacted copy; the full artefact lives in its own
          // table where sensitivity is declared and RLS can act on it.
          auditable: redactForAudit(content),
        },
      });
      sequence += 1;
      actionsUsed += 1;
      consecutiveErrors = 0;

      const { error: deliverableError } = await admin.from('agent_run_deliverables').insert({
        organization_id: organizationId,
        agent_run_id: runId,
        action_id: action.id,
        deliverable_key: spec.key,
        label: spec.label,
        format: spec.format,
        content,
        evidence_action_ids: observations.map((item) => item.actionId).filter((id) => /^[0-9a-f-]{36}$/i.test(id)),
        status: 'proposed',
        sensitivity: spec.residentFacing ? 'personal' : 'operational',
        revision: 1,
      });
      if (deliverableError) console.error('[outcome-agent-runtime] deliverable insert failed', deliverableError.message);

      produced.set(spec.key, content);

      // An artefact drafted under approval_required must not reach a downstream
      // node on the agent's word alone. Record a real approval request; the run
      // finishes as awaiting_approval, which suspends the Procedure before
      // anything can send it.
      if (evaluation.permission.outcome === 'requires_approval') {
        const { error: approvalError } = await admin.from('agent_approvals').insert({
          organization_id: organizationId,
          agent_run_id: runId,
          action_id: action.id,
          requested_authority: 'approval_required',
          proposed_action: { kind: 'deliverable', deliverableKey: spec.key, label: spec.label, format: spec.format },
          evidence_snapshot: observations.map((item) => ({ actionId: item.actionId, summary: item.summary })),
          control_snapshot: evaluation.controls,
          review_criteria: `Check ${spec.label} against the evidence before it is used or sent. ${evaluation.permission.reason}`,
          requested_by: userId,
        });
        if (approvalError) {
          console.error('[outcome-agent-runtime] approval insert failed', approvalError.message);
        }
        pendingApprovals.push({ actionId: String(action.id), deliverableKey: spec.key, label: spec.label });
        await appendEvent(organizationId, runId, 'agent.approval.requested', {
          deliverableKey: spec.key, label: spec.label, reason: evaluation.permission.reason,
        }, action.id, 'service');
      }

      observations.push({
        capabilityId: `deliverable.${spec.key}`,
        actionId: String(action.id),
        summary: `Drafted ${spec.label}`,
        disclosed: content,
        metrics: {},
      });
      await appendEvent(organizationId, runId, 'agent.deliverable.drafted', {
        deliverableKey: spec.key, label: spec.label, format: spec.format,
        requiresApproval: evaluation.permission.outcome === 'requires_approval',
        latencyMs: result.usage.latencyMs,
      }, action.id);
      await publishProgress('running');
      continue;
    }

    // ── Complete ────────────────────────────────────────────────────────────
    if (decision.type === 'complete') {
      const missing = deliverables.filter((item) => item.required && !produced.has(item.key));
      if (missing.length) {
        // Completion is evidence-gated: the agent cannot declare success while a
        // required artefact is undrafted. Record the refusal and keep going.
        const action = await addAction({
          organizationId, runId: runId, sequence, type: 'completion_check', status: 'blocked',
          rationale: decision.rationale,
          observation: { summary: `Completion refused — ${missing.map((item) => item.label).join(', ')} not yet drafted.` },
        });
        sequence += 1;
        actionsUsed += 1;
        await appendEvent(organizationId, runId, 'agent.completion.refused', {
          missing: missing.map((item) => item.key),
        }, action.id);
        observations.push({
          capabilityId: 'completion.check',
          actionId: String(action.id),
          summary: `Completion refused: still required — ${missing.map((item) => item.label).join(', ')}`,
          disclosed: { missingDeliverables: missing.map((item) => item.key) },
          metrics: {},
        });
        await publishProgress('running');
        continue;
      }
      const action = await addAction({
        organizationId, runId: runId, sequence, type: 'completion_check', status: 'completed',
        rationale: decision.rationale,
        observation: { summary: 'Completion criteria satisfied', outcome: decision.outcome, evidence: decision.evidence },
      });
      sequence += 1;
      actionsUsed += 1;

      // The agent did its work, but an artefact awaiting approval means the
      // Procedure must pause rather than proceed. The executor suspends on
      // awaiting_approval, so nothing downstream can act on an unapproved draft.
      if (pendingApprovals.length) {
        completion = {
          status: 'awaiting_approval',
          outcome: decision.outcome,
          evidence: decision.evidence,
          deliverables: [...produced.keys()],
          awaitingApproval: pendingApprovals,
          reason: `${pendingApprovals.map((item) => item.label).join(', ')} ${pendingApprovals.length === 1 ? 'needs' : 'need'} a person to approve before the Procedure continues.`,
        };
        finalStatus = 'awaiting_approval';
        await appendEvent(organizationId, runId, 'agent.run.awaiting_approval', completion, action.id, 'service');
        break;
      }

      completion = {
        status: 'completed',
        outcome: decision.outcome,
        evidence: decision.evidence,
        deliverables: [...produced.keys()],
        remainingUncertainty: [],
      };
      finalStatus = 'completed';
      await appendEvent(organizationId, runId, 'agent.run.completed', completion, action.id, 'service');
      break;
    }

    // ── Escalate ────────────────────────────────────────────────────────────
    const action = await addAction({
      organizationId, runId: runId, sequence, type: 'escalation',
      status: humanEscalationEnabled ? 'completed' : 'blocked',
      rationale: decision.rationale,
      observation: { summary: humanEscalationEnabled ? 'Escalated to a person' : 'Escalation is disabled on this contract', reason: decision.reason },
    });
    sequence += 1;
    actionsUsed += 1;
    completion = {
      status: humanEscalationEnabled ? 'escalated' : 'blocked',
      reason: decision.reason,
      evidence: observations.map((item) => item.actionId),
      deliverables: [...produced.keys()],
    };
    finalStatus = humanEscalationEnabled ? 'escalated' : 'blocked';
    await appendEvent(organizationId, runId, humanEscalationEnabled ? 'agent.run.escalated' : 'agent.run.blocked', completion, action.id, 'service');
    break;
  }

  // ── Slice handover, or finalise ───────────────────────────────────────────
  if (!finalStatus && actionsUsed < maxActions && sliceNumber < MAX_SLICES) {
    await admin.from('agent_runs').update({
      ...telemetry(), status: 'continuing', next_sequence: sequence, slice_count: sliceNumber,
    }).eq('id', runId);
    await appendEvent(organizationId, runId, 'agent.run.sliced', {
      slice: sliceNumber, nextSequence: sequence, elapsedMs: Date.now() - started,
    }, undefined, 'service');
    return json({
      status: 'continue',
      agentRunId: runId,
      slice: sliceNumber,
      nextSequence: sequence,
      actionsTaken: actionsUsed,
      capabilityCalls: calls,
      deliverables: Object.fromEntries(produced),
    });
  }

  if (!finalStatus) {
    const reason = actionsUsed >= maxActions
      ? `The action budget of ${maxActions} was exhausted before the outcome was reached.`
      : 'The agent could not reach a terminal decision within its slice allowance.';
    completion = { status: humanEscalationEnabled ? 'escalated' : 'blocked', reason, deliverables: [...produced.keys()] };
    finalStatus = humanEscalationEnabled ? 'escalated' : 'blocked';
    await appendEvent(organizationId, runId, 'agent.run.exhausted', completion, undefined, 'service');
  }

  const { error: updateError } = await admin.from('agent_runs').update({
    ...telemetry(),
    status: finalStatus,
    completion_result: completion,
    // The ledger is the source of truth for how many actions were taken.
    action_count: actionsUsed,
    write_count: 0,
    next_sequence: sequence,
    slice_count: sliceNumber,
    completed_at: new Date().toISOString(),
  }).eq('id', runId);
  if (updateError) return fail('run_finalize_failed', updateError.message, 500);

  return json({
    status: finalStatus,
    agentRunId: runId,
    outcome: completion,
    actionsTaken: actionsUsed,
    capabilityCalls: calls,
    writesPerformed: 0,
    recordsRead: recordsRead,
    systemsAccessed: [...systems],
    creditsUsed: credits,
    costUsd: Number(cost.toFixed(6)),
    deliverables: Object.fromEntries(produced),
    requiredDeliverablesMissing: deliverables.filter((item) => item.required && !produced.has(item.key)).map((item) => item.key),
    capabilityDrift: drift,
    evidenceActionIds: observations.map((item) => item.actionId),
  });
});
