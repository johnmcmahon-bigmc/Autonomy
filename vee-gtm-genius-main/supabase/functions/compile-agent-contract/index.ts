import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const aiKey = Deno.env.get('LOVABLE_API_KEY') ?? '';

type ObjectValue = Record<string, unknown>;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

function isObject(value: unknown): value is ObjectValue {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function jwtSubject(req: Request): string | null {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  try {
    const encoded = token.split('.')[1];
    if (!encoded) return null;
    const normalised = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(normalised.padEnd(Math.ceil(normalised.length / 4) * 4, '=')));
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch { return null; }
}

function authorityFor(capability: ObjectValue): string {
  const certification = String(capability.certification ?? 'declared');
  const effect = String(capability.effect ?? 'read');
  const risk = String(capability.risk ?? 'medium');
  if (['suspended', 'deprecated', 'declared', 'connected', 'executable'].includes(certification)) return 'prohibited';
  if (effect === 'financial' || risk === 'critical') return 'approval_required';
  if (certification === 'read_ready' && effect === 'read') return 'inspect';
  if (certification === 'propose_ready' || certification === 'autonomous_ready') return 'propose';
  return 'prohibited';
}

const DELIVERABLE_FORMATS = new Set(['text', 'markdown', 'timeline', 'determination', 'json']);
const DECISION_AREAS = new Set([
  'upstream_context', 'external_writes', 'resident_communications', 'case_closure', 'compensation_decision',
]);

/**
 * Artefacts the agent must hand back. These are the contract's promise to the
 * rest of the Procedure: a downstream node references them by key, so the keys
 * are designer-declared and never invented by the model.
 */
function normaliseDeliverables(raw: unknown): ObjectValue[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.filter(isObject).flatMap((item) => {
    const key = String(item.key ?? '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
    if (!key || seen.has(key)) return [];
    seen.add(key);
    const format = DELIVERABLE_FORMATS.has(String(item.format)) ? String(item.format) : 'markdown';
    const areas = Array.isArray(item.decisionAreas)
      ? item.decisionAreas.filter((area) => typeof area === 'string' && DECISION_AREAS.has(area))
      : [];
    return [{
      key,
      label: String(item.label ?? key).slice(0, 120),
      description: String(item.description ?? '').slice(0, 600),
      format,
      required: item.required !== false,
      residentFacing: item.residentFacing === true,
      decisionAreas: areas,
    }];
  }).slice(0, 8);
}

function fallback(body: ObjectValue) {
  const capabilities = Array.isArray(body.available_capabilities) ? body.available_capabilities.filter(isObject) : [];
  const controls = Array.isArray(body.policy_controls) ? body.policy_controls.filter(isObject) : [];
  const objective = String(body.objective ?? '').trim();
  const deliverables = normaliseDeliverables(body.deliverables);
  const humanEscalationEnabled = body.human_escalation_enabled !== false;
  return {
    summary: objective,
    contract: {
      id: `draft-${crypto.randomUUID()}`,
      version: 1,
      status: 'draft',
      label: String(body.label ?? 'Outcome Agent'),
      objective,
      scope: {
        organisationId: body.organization_id,
        serviceAreaId: body.service_area_id,
        procedureReleaseId: body.procedure_release_id,
        caseBinding: 'current_case',
      },
      capabilities: capabilities.map((capability) => ({
        capabilityId: capability.id,
        capabilityVersion: capability.version,
        authority: authorityFor(capability),
      })),
      controls: controls.map((control) => ({ controlId: control.id, version: control.version, effect: control.effect })),
      boundaries: {
        may: ['Use explicitly approved capabilities inside this procedure and case scope.'],
        must: ['Respect policy controls, authentication requirements, authority and runtime limits.', 'Escalate when safe completion is not possible.'],
        mustNot: ['Use undeclared capabilities.', 'Expand scope.', 'Treat generated content as approval.'],
      },
      limits: { maxActions: 12, maxCapabilityCalls: 12, maxClarificationTurns: 5, maxWrites: 0, maxDurationSeconds: 600, maxCredits: 100, maxConsecutiveErrors: 2 },
      deliverables,
      completion: {
        criteria: [
          { id: 'outcome-evidenced', description: 'The outcome is completed with evidence or escalated with an explicit unresolved reason.', verification: { type: 'agent_completion_evaluator' }, mandatory: true, onFailure: 'escalate' },
          // Completion is evidence-gated in the runtime: it refuses to finish
          // while a required artefact is undrafted, so this criterion is
          // enforced rather than merely described.
          ...deliverables.filter((item) => item.required).map((item) => ({
            id: `deliverable-${item.key}`,
            description: `${item.label} has been drafted and grounded in observed evidence.`,
            verification: { type: 'agent_deliverable_present', deliverableKey: item.key },
            mandatory: true,
            onFailure: 'escalate',
          })),
        ],
        terminalStates: ['completed', 'escalated', 'blocked'],
      },
      escalation: {
        humanEscalationEnabled,
        conditions: [
          'A prohibited capability is required.',
          'Policy requires human judgement.',
          'Required evidence is unavailable.',
          'A required artefact cannot be drafted within the granted authority.',
          'Two consecutive errors occur.',
        ],
      },
      modelProfile: 'balanced',
      provenance: [{ sourceType: 'conversation', description: 'Compiled from the service designer briefing.' }],
    },
    capabilityRationale: Object.fromEntries(capabilities.map((capability) => [String(capability.id), `Maximum proposed authority: ${authorityFor(capability)}.`])),
    questions: objective ? [] : ['What clear service outcome should the agent achieve?'],
    warnings: capabilities.some((capability) => authorityFor(capability) === 'prohibited') ? ['Some capabilities are not certified and remain prohibited.'] : [],
  };
}

function stripCodeFence(value: string): string {
  return value.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
}

async function aiProposal(body: ObjectValue, baseline: ObjectValue): Promise<ObjectValue | null> {
  if (!aiKey) return null;
  const prompt = `You compile a plain-English service designer briefing into a proposed bounded Agent Contract.\n\nRules:\n- Return JSON only.\n- Never add capabilities not provided.\n- Never grant perform authority; maximum is propose.\n- Preserve exact immutable scope identifiers.\n- maxWrites must remain 0.\n- Do not weaken must/mustNot boundaries or policy controls.\n- Deliverables: keep every key exactly as given. You may sharpen a label or description so it reads as a specific instruction to the drafting agent, and nothing else.\n- Write British English.\n- Ask concise material questions where the briefing is ambiguous.\n\nInput:\n${JSON.stringify({ objective: body.objective, label: body.label, availableCapabilities: body.available_capabilities, policyControls: body.policy_controls, deliverables: body.deliverables, safeBaseline: baseline })}`;
  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${aiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'openai/gpt-5-mini', messages: [{ role: 'system', content: 'Return a conservative JSON Agent Contract proposal.' }, { role: 'user', content: prompt }] }),
  });
  if (!response.ok) return null;
  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') return null;
  try { const parsed = JSON.parse(stripCodeFence(content)); return isObject(parsed) ? parsed : null; } catch { return null; }
}

function clamp(body: ObjectValue, baseline: any, candidate: any) {
  const available = new Map((Array.isArray(body.available_capabilities) ? body.available_capabilities : []).filter(isObject).map((capability) => [String(capability.id), capability]));
  const result = isObject(candidate) ? structuredClone(candidate) : structuredClone(baseline);
  if (!isObject(result.contract)) result.contract = structuredClone(baseline.contract);
  const contract = result.contract as ObjectValue;
  contract.id = baseline.contract.id;
  contract.version = baseline.contract.version;
  contract.status = 'draft';
  contract.scope = baseline.contract.scope;
  contract.controls = baseline.contract.controls;
  const limits = isObject(contract.limits) ? contract.limits : {};
  contract.limits = { ...baseline.contract.limits, ...limits, maxWrites: 0, maxActions: Math.min(25, Math.max(1, Number(limits.maxActions ?? 12))) };
  const proposed = Array.isArray(contract.capabilities) ? contract.capabilities.filter(isObject) : [];
  contract.capabilities = proposed.flatMap((grant) => {
    const capability = available.get(String(grant.capabilityId));
    if (!capability) return [];
    const maximum = authorityFor(capability);
    const requested = String(grant.authority ?? maximum);
    const order = ['prohibited', 'inspect', 'propose', 'approval_required', 'perform'];
    return [{ capabilityId: capability.id, capabilityVersion: capability.version, authority: order.indexOf(requested) > order.indexOf(maximum) ? maximum : requested }];
  });
  contract.boundaries = baseline.contract.boundaries;
  // Deliverable keys are the contract's interface to the rest of the DAG — a
  // downstream node templates them by name. The model may reword a label or a
  // description, but it may never add, drop or rename a key.
  const baselineDeliverables = Array.isArray(baseline.contract.deliverables) ? baseline.contract.deliverables : [];
  const proposedDeliverables = Array.isArray(contract.deliverables) ? contract.deliverables.filter(isObject) : [];
  contract.deliverables = baselineDeliverables.map((declared: ObjectValue) => {
    const match = proposedDeliverables.find((item) => String(item.key) === String(declared.key));
    return {
      ...declared,
      label: typeof match?.label === 'string' && match.label.trim() ? match.label.slice(0, 120) : declared.label,
      description: typeof match?.description === 'string' && match.description.trim()
        ? match.description.slice(0, 600)
        : declared.description,
    };
  });
  // Escalation availability and completion criteria are governance, not
  // authoring: restored from the baseline whatever the model returned.
  contract.escalation = baseline.contract.escalation;
  contract.completion = baseline.contract.completion;
  result.contract = contract;
  return result;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: { code: 'method_not_allowed', message: 'Use POST.' } }, 405);
  const body = await req.json().catch(() => null);
  if (!isObject(body)) return json({ error: { code: 'invalid_json', message: 'Request body must be an object.' } }, 400);
  // The application identity is the Clerk user id supplied by the caller. The
  // bearer token may be the Supabase publishable/anon JWT (whose `sub` is not an
  // application user), so it is only used when no explicit user id is supplied.
  const caller = (typeof body.user_id === 'string' && body.user_id.trim() ? body.user_id.trim() : null) ?? jwtSubject(req);
  const organizationId = typeof body.organization_id === 'string' ? body.organization_id : '';
  if (!caller || !organizationId) return json({ error: { code: 'unauthorized', message: 'Authenticated user and organization_id are required.' } }, 401);
  try { await admin.rpc('set_current_clerk_user_id', { user_id: caller }); } catch (_) {}
  const { data: allowed, error } = await admin.rpc('has_permission', { p_user_id: caller, p_permission_key: 'agent:xflow:create', p_organization_id: organizationId, p_team_id: null });
  if (error) return json({ error: { code: 'permission_check_failed', message: error.message } }, 500);
  if (!allowed) return json({ error: { code: 'forbidden', message: 'You cannot configure agents in this workspace.' } }, 403);
  if (!String(body.objective ?? '').trim()) return json({ error: { code: 'objective_required', message: 'Describe the outcome before compiling.' } }, 422);

  const safe = fallback(body);
  const proposed = await aiProposal(body, safe as unknown as ObjectValue);
  const result = clamp(body, safe, proposed ?? safe);
  return json({ proposal: result, generated_by: proposed ? 'ai_with_server_clamps' : 'deterministic_fallback' });
});