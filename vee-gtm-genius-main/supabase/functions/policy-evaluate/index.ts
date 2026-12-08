import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
const admin = createClient(supabaseUrl, serviceRoleKey);

type Decision = 'allow' | 'deny' | 'needs_review';

type CompiledRule = {
  ruleId?: string;
  name?: string;
  description?: string;
  statement?: string;
  statementType?: string;
  targetDecisions?: string[];
  conditions?: unknown[];
  must?: string[];
  mustNot?: string[];
  requiredFacts?: string[];
  result?: Record<string, unknown>;
  severity?: 'advisory' | 'blocking' | 'critical';
  onViolation?: 'halt' | 'human_review' | 'redact_and_continue';
  sourceRefs?: Array<Record<string, unknown>>;
};

type PolicyPackJoin = {
  id: string;
  pack_key: string;
  name: string;
  version: number;
  status: string;
  organization_id: string;
  service_area_id: string;
};

type DecisionModel = {
  id: string;
  model_key: string;
  name: string;
  version: number;
  status: string;
  validation_status: string;
  model_hash: string | null;
  organization_id: string;
  service_area_id: string;
  model: {
    rules?: CompiledRule[];
    decisions?: unknown[];
    humanReviewConditions?: unknown[];
  };
  policy_packs: PolicyPackJoin | PolicyPackJoin[] | null;
};

type ExecutionPin = {
  execution_id: string;
  policy_pack_id: string;
  policy_pack_name: string;
  policy_pack_version: number;
  decision_model_id: string;
  decision_model_name: string;
  decision_model_version: number;
  decision_model_hash: string | null;
  decision_model_status: string;
  pinned: boolean;
};

interface EvaluateRequest {
  organization_id?: string;
  execution_id?: string;
  policy_key?: string;
  context?: Record<string, unknown>;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function parsePackBinding(policyKey: string): { serviceAreaId: string; targetDecision: string } | null {
  const match = policyKey.match(/^pack::([0-9a-f-]{36})::(.+)$/i);
  if (!match) return null;
  try {
    return { serviceAreaId: match[1], targetDecision: decodeURIComponent(match[2]) };
  } catch {
    return { serviceAreaId: match[1], targetDecision: match[2] };
  }
}

function normalisePack(value: DecisionModel['policy_packs']): PolicyPackJoin | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

function strongestRule(rules: CompiledRule[]) {
  const weight = { advisory: 1, blocking: 2, critical: 3 } as const;
  return [...rules].sort((a, b) =>
    (weight[b.severity ?? 'blocking'] ?? 2) - (weight[a.severity ?? 'blocking'] ?? 2))[0];
}

function fallbackForRules(rules: CompiledRule[], reason: string): { decision: Decision; reason: string } {
  strongestRule(rules); // Preserve severity inspection for future deterministic fallbacks.
  return {
    decision: 'needs_review',
    reason: `${reason} Routed to human review because the published policy could not be evaluated safely.`,
  };
}

async function logDecision(
  organizationId: string,
  resourceId: string | null,
  policyKey: string,
  decision: Decision,
  reason: string,
  metadata: Record<string, unknown>,
) {
  try {
    await admin.rpc('log_audit_event', {
      p_actor_user_id: 'system:policy-evaluate',
      p_action: 'policy.evaluated',
      p_resource_type: 'service_decision_models',
      p_resource_id: resourceId,
      p_metadata: { organization_id: organizationId, policy_key: policyKey, decision, reason, ...metadata },
    });
  } catch (error) {
    console.error('[policy-evaluate] audit write failed (non-fatal):', error);
  }
}

async function loadPinnedModel(
  organizationId: string,
  serviceAreaId: string,
  executionId: string,
): Promise<{ model: DecisionModel | null; pin: ExecutionPin | null; error: string | null }> {
  const { data: pinData, error: pinError } = await admin
    .rpc('get_or_pin_execution_policy_model', {
      p_execution_id: executionId,
      p_organization_id: organizationId,
      p_service_area_id: serviceAreaId,
    })
    .single();

  if (pinError || !pinData) {
    return {
      model: null,
      pin: null,
      error: pinError?.message ?? 'The execution does not have a valid policy-model pin.',
    };
  }

  const pin = pinData as unknown as ExecutionPin;
  const { data, error } = await admin
    .from('service_decision_models')
    .select(`
      id, model_key, name, version, status, validation_status, model_hash,
      organization_id, service_area_id, model,
      policy_packs!inner(id, pack_key, name, version, status, organization_id, service_area_id)
    `)
    .eq('id', pin.decision_model_id)
    .eq('policy_pack_id', pin.policy_pack_id)
    .eq('organization_id', organizationId)
    .eq('service_area_id', serviceAreaId)
    .eq('validation_status', 'ready')
    .in('status', ['published', 'retired'])
    .maybeSingle();

  if (error || !data) {
    return {
      model: null,
      pin,
      error: error?.message ?? 'The pinned policy decision model could not be loaded.',
    };
  }

  const model = data as unknown as DecisionModel;
  if (pin.decision_model_hash && model.model_hash !== pin.decision_model_hash) {
    return { model: null, pin, error: 'The pinned decision-model hash no longer matches the stored model.' };
  }

  const pack = normalisePack(model.policy_packs);
  if (!pack || pack.id !== pin.policy_pack_id
      || pack.organization_id !== organizationId
      || pack.service_area_id !== serviceAreaId) {
    return { model: null, pin, error: 'The pinned policy pack does not belong to this execution scope.' };
  }

  return { model, pin, error: null };
}

async function loadActiveModel(
  organizationId: string,
  serviceAreaId: string,
): Promise<DecisionModel | null> {
  const { data, error } = await admin
    .from('service_decision_models')
    .select(`
      id, model_key, name, version, status, validation_status, model_hash,
      organization_id, service_area_id, model,
      policy_packs!inner(id, pack_key, name, version, status, organization_id, service_area_id, is_active)
    `)
    .eq('organization_id', organizationId)
    .eq('service_area_id', serviceAreaId)
    .eq('is_active', true)
    .eq('status', 'published')
    .eq('validation_status', 'ready')
    .eq('policy_packs.organization_id', organizationId)
    .eq('policy_packs.service_area_id', serviceAreaId)
    .eq('policy_packs.is_active', true)
    .eq('policy_packs.status', 'published')
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data ? data as unknown as DecisionModel : null;
}

async function evaluateCompiledModel(
  organizationId: string,
  policyKey: string,
  serviceAreaId: string,
  targetDecision: string,
  context: Record<string, unknown>,
  executionId?: string,
) {
  let activeModel: DecisionModel | null = null;
  let pin: ExecutionPin | null = null;
  let pinned = false;

  if (executionId) {
    const loaded = await loadPinnedModel(organizationId, serviceAreaId, executionId);
    activeModel = loaded.model;
    pin = loaded.pin;
    pinned = true;

    if (loaded.error || !activeModel) {
      const reason = loaded.error ?? 'The execution policy pin could not be resolved.';
      await logDecision(organizationId, pin?.decision_model_id ?? null, policyKey, 'needs_review', reason, {
        execution_id: executionId,
        service_area_id: serviceAreaId,
        target_decision: targetDecision,
        pinned: true,
      });
      return {
        decision: 'needs_review' as Decision,
        reason,
        execution_id: executionId,
        policy_key: policyKey,
        target_decision: targetDecision,
        policy_pack: pin ? {
          id: pin.policy_pack_id,
          name: pin.policy_pack_name,
          version: pin.policy_pack_version,
        } : null,
        decision_model: pin ? {
          id: pin.decision_model_id,
          name: pin.decision_model_name,
          version: pin.decision_model_version,
          hash: pin.decision_model_hash,
          status: pin.decision_model_status,
        } : null,
        rules_evaluated: [],
        source_refs: [],
        pinned: true,
      };
    }
  } else {
    // Compatibility path for callers outside STAR execution. Operational Policy
    // Gates pass execution_id and therefore never use this branch.
    activeModel = await loadActiveModel(organizationId, serviceAreaId);
  }

  if (!activeModel) {
    const reason = 'No validated published policy pack and executable model were found for this service area.';
    await logDecision(organizationId, null, policyKey, 'needs_review', reason, {
      execution_id: executionId ?? null,
      service_area_id: serviceAreaId,
      target_decision: targetDecision,
      pinned,
    });
    return {
      decision: 'needs_review' as Decision,
      reason,
      execution_id: executionId ?? null,
      policy_key: policyKey,
      target_decision: targetDecision,
      policy_pack: null,
      decision_model: null,
      rules_evaluated: [],
      source_refs: [],
      pinned,
    };
  }

  const pack = normalisePack(activeModel.policy_packs);
  const allRules = Array.isArray(activeModel.model?.rules) ? activeModel.model.rules : [];
  const relevantRules = allRules.filter((rule) => {
    const targets = Array.isArray(rule.targetDecisions) ? rule.targetDecisions : [];
    return targets.includes(targetDecision) || targets.includes('*');
  });

  if (relevantRules.length === 0) {
    const reason = `The published model does not expose rules for target decision "${targetDecision}".`;
    await logDecision(organizationId, activeModel.id, policyKey, 'needs_review', reason, {
      execution_id: executionId ?? null,
      service_area_id: serviceAreaId,
      target_decision: targetDecision,
      policy_pack_id: pack?.id,
      pinned,
    });
    return {
      decision: 'needs_review' as Decision,
      reason,
      execution_id: executionId ?? null,
      policy_key: policyKey,
      target_decision: targetDecision,
      policy_pack: pack,
      decision_model: {
        id: activeModel.id,
        key: activeModel.model_key,
        name: activeModel.name,
        version: activeModel.version,
        hash: activeModel.model_hash,
        status: activeModel.status,
      },
      rules_evaluated: [],
      source_refs: [],
      pinned,
    };
  }

  const sourceRefs = relevantRules.flatMap((rule) => Array.isArray(rule.sourceRefs) ? rule.sourceRefs : []);
  let result: {
    decision: Decision;
    reason: string;
    decision_outputs?: Record<string, unknown>;
    missing_facts?: string[];
  };

  if (!lovableApiKey) {
    result = fallbackForRules(relevantRules, 'The bounded policy evaluator is unavailable.');
  } else {
    const systemPrompt = [
      'You evaluate one target decision against a published, approved public-service decision model.',
      'Use only the supplied compiled rules and runtime facts. Do not create new policy.',
      'Return allow only where the facts demonstrate compliance.',
      'Return deny for a clear breach of a must-not rule or clear failure of a required must rule.',
      'Return needs_review where facts are missing, ambiguous, contradictory, or a rule requires human review.',
      'Respond with JSON only:',
      '{ "decision": "allow" | "deny" | "needs_review", "reason": string, "decision_outputs": object, "missing_facts": string[] }.',
    ].join(' ');

    const userPrompt = [
      `Target decision: ${targetDecision}`,
      `Published policy pack: ${pack?.name ?? 'Unknown'} v${pack?.version ?? '?'}`,
      `Decision model: ${activeModel.name} v${activeModel.version}`,
      `Execution pin: ${pinned ? `${executionId} / ${activeModel.model_hash ?? 'no hash'}` : 'preview only, not pinned'}`,
      `Applicable rules:\n${JSON.stringify(relevantRules, null, 2)}`,
      `Runtime facts:\n${JSON.stringify(context ?? {}, null, 2)}`,
    ].join('\n\n');

    try {
      const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${lovableApiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          temperature: 0,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!response.ok) {
        result = fallbackForRules(relevantRules, `The bounded evaluator returned HTTP ${response.status}.`);
      } else {
        const completion = await response.json();
        const parsed = JSON.parse(completion.choices?.[0]?.message?.content ?? '{}');
        const valid: Decision[] = ['allow', 'deny', 'needs_review'];
        result = {
          decision: valid.includes(parsed.decision) ? parsed.decision : 'needs_review',
          reason: typeof parsed.reason === 'string' && parsed.reason.trim()
            ? parsed.reason
            : 'The evaluator did not provide a reason; routed to review.',
          decision_outputs: parsed.decision_outputs && typeof parsed.decision_outputs === 'object'
            ? parsed.decision_outputs
            : {},
          missing_facts: Array.isArray(parsed.missing_facts) ? parsed.missing_facts : [],
        };
      }
    } catch (evaluationError) {
      console.error('[policy-evaluate] compiled model evaluation failed:', evaluationError);
      result = fallbackForRules(relevantRules, 'The bounded policy evaluation failed.');
    }
  }

  await logDecision(organizationId, activeModel.id, policyKey, result.decision, result.reason, {
    execution_id: executionId ?? null,
    service_area_id: serviceAreaId,
    target_decision: targetDecision,
    policy_pack_id: pack?.id,
    policy_pack_version: pack?.version,
    decision_model_version: activeModel.version,
    decision_model_hash: activeModel.model_hash,
    rule_ids: relevantRules.map((rule) => rule.ruleId ?? rule.name ?? 'unnamed-rule'),
    pinned,
  });

  return {
    ...result,
    execution_id: executionId ?? null,
    policy_key: policyKey,
    target_decision: targetDecision,
    policy_name: pack?.name ?? activeModel.name,
    policy_pack: pack,
    decision_model: {
      id: activeModel.id,
      key: activeModel.model_key,
      name: activeModel.name,
      version: activeModel.version,
      hash: activeModel.model_hash,
      status: activeModel.status,
    },
    rules_evaluated: relevantRules.map((rule) => ({
      rule_id: rule.ruleId ?? null,
      name: rule.name ?? rule.statement ?? null,
      severity: rule.severity ?? null,
      on_violation: rule.onViolation ?? null,
      target_decisions: rule.targetDecisions ?? [],
    })),
    source_refs: sourceRefs,
    pinned,
  };
}

async function evaluateLegacyPolicy(
  organizationId: string,
  policyKey: string,
  context: Record<string, unknown>,
) {
  const { data: policy, error } = await admin
    .from('policy_rules')
    .select('id, name, rules, severity, on_violation, source')
    .eq('organization_id', organizationId)
    .eq('policy_key', policyKey)
    .maybeSingle();
  if (error) throw error;
  if (!policy) {
    const reason = 'No published policy-pack binding or legacy policy rule was found; routed to review.';
    await logDecision(organizationId, null, policyKey, 'needs_review', reason, { legacy: true });
    return { decision: 'needs_review' as Decision, reason, policy_key: policyKey, policy_name: null, legacy: true };
  }

  if (!lovableApiKey) {
    const reason = 'Legacy policy evaluation is unavailable; routed to review.';
    await logDecision(organizationId, policy.id, policyKey, 'needs_review', reason, { legacy: true });
    return { decision: 'needs_review' as Decision, reason, policy_key: policyKey, policy_name: policy.name, legacy: true };
  }

  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${lovableApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: 'Compatibility-only evaluation of a legacy must/must-not policy. Be conservative and return JSON: {"decision":"allow"|"deny"|"needs_review","reason":string}.',
        },
        {
          role: 'user',
          content: `Legacy policy: ${policy.name}\nRules: ${JSON.stringify(policy.rules)}\nRuntime facts: ${JSON.stringify(context)}`,
        },
      ],
    }),
  });

  let decision: Decision = 'needs_review';
  let reason = 'Legacy evaluator failed; routed to review.';
  if (response.ok) {
    const completion = await response.json();
    const parsed = JSON.parse(completion.choices?.[0]?.message?.content ?? '{}');
    if (['allow', 'deny', 'needs_review'].includes(parsed.decision)) decision = parsed.decision;
    if (typeof parsed.reason === 'string') reason = parsed.reason;
  }

  await logDecision(organizationId, policy.id, policyKey, decision, reason, { legacy: true });
  return {
    decision,
    reason,
    policy_key: policyKey,
    policy_name: policy.name,
    legacy: true,
    source_refs: [{ sourceCitation: policy.source }],
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const body = await req.json() as EvaluateRequest;
    const organizationId = body.organization_id;
    const executionId = body.execution_id;
    const policyKey = body.policy_key;
    const context = body.context ?? {};
    if (!organizationId || !policyKey) {
      return json({ error: 'organization_id and policy_key are required' }, 400);
    }

    const binding = parsePackBinding(policyKey);
    const result = binding
      ? await evaluateCompiledModel(
          organizationId,
          policyKey,
          binding.serviceAreaId,
          binding.targetDecision,
          context,
          executionId,
        )
      : await evaluateLegacyPolicy(organizationId, policyKey, context);

    return json(result);
  } catch (error) {
    console.error('[policy-evaluate] error:', error);
    return json({ error: error instanceof Error ? error.message : 'Unknown error' }, 500);
  }
});
