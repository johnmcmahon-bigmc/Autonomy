import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, serviceRoleKey);

type RuntimeScope = 'resident_experience' | 'procedure' | 'staff' | 'background' | 'reporting';
type AccessResult = 'allow' | 'allow_filtered' | 'step_up' | 'human_review' | 'deny';

type RequestBody = {
  conversation_session_id?: string;
  autonomy_service_id?: string;
  procedure_id?: string;
  capability_key?: string;
  connector_key?: string;
  dataset_key?: string;
  runtime_scope?: RuntimeScope;
  requested_input_fields?: string[];
  requested_output_fields?: string[];
  purpose?: string;
  correlation_id?: string;
};

type AccessPolicy = {
  id: string;
  organization_id: string;
  service_area_id: string | null;
  autonomy_service_id: string | null;
  procedure_id: string | null;
  connector_key: string | null;
  dataset_key: string | null;
  capability_key: string | null;
  version: number;
  runtime_scopes: string[];
  effect: 'allow' | 'deny' | 'allow_filtered' | 'human_only';
  minimum_identity_assurance: string;
  required_relationships: string[];
  required_resource_bindings: Array<{ resourceType?: string; resource_type?: string; resourceKey?: string; resource_key?: string; relationship?: string }>;
  accepted_proof_methods: string[];
  permitted_input_fields: string[];
  permitted_output_fields: string[];
  prohibited_output_fields: string[];
  action_confirmation_required: boolean;
  fallback: 'ask' | 'step_up' | 'human_review' | 'continue_without' | 'deny';
  purpose: string;
};

type AssuranceClaim = {
  claim_type: 'identity' | 'contact' | 'relationship' | 'resource_binding' | 'action_confirmation';
  claim_scope: string;
  resource_type: string | null;
  resource_key: string | null;
  method_key: string;
  strength: string;
  expires_at: string | null;
  revoked_at: string | null;
  metadata: Record<string, unknown> | null;
};

const assuranceRank: Record<string, number> = {
  I0: 0,
  I1: 1,
  I2: 2,
  I3: 3,
  I4: 4,
  anonymous: 0,
  context_established: 1,
  matched_person: 2,
  verified_person: 3,
  strongly_verified: 4,
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function authorisedInternalCall(req: Request): boolean {
  const authorization = req.headers.get('authorization') ?? '';
  return authorization === `Bearer ${serviceRoleKey}`;
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
}

function matchingPolicy(
  policies: AccessPolicy[],
  context: {
    serviceAreaId: string;
    serviceId?: string;
    procedureId?: string;
    connectorKey?: string;
    datasetKey?: string;
    capabilityKey: string;
  },
): AccessPolicy | null {
  const candidates = policies.filter((policy) => {
    if (policy.service_area_id && policy.service_area_id !== context.serviceAreaId) return false;
    if (policy.autonomy_service_id && policy.autonomy_service_id !== context.serviceId) return false;
    if (policy.procedure_id && policy.procedure_id !== context.procedureId) return false;
    if (policy.connector_key && policy.connector_key !== context.connectorKey) return false;
    if (policy.dataset_key && policy.dataset_key !== context.datasetKey) return false;
    if (policy.capability_key && policy.capability_key !== context.capabilityKey) return false;
    return true;
  });

  const specificity = (policy: AccessPolicy) =>
    (policy.procedure_id ? 128 : 0)
    + (policy.autonomy_service_id ? 64 : 0)
    + (policy.capability_key ? 32 : 0)
    + (policy.dataset_key ? 16 : 0)
    + (policy.connector_key ? 8 : 0)
    + (policy.service_area_id ? 4 : 0)
    + Math.min(policy.version, 3);

  return candidates.sort((a, b) => specificity(b) - specificity(a) || b.version - a.version)[0] ?? null;
}

function activeClaims(claims: AssuranceClaim[]) {
  const now = Date.now();
  return claims.filter((claim) => {
    if (claim.revoked_at) return false;
    if (claim.expires_at && Date.parse(claim.expires_at) <= now) return false;
    return true;
  });
}

function strongestIdentity(claims: AssuranceClaim[]): number {
  return claims
    .filter((claim) => claim.claim_type === 'identity')
    .reduce((strongest, claim) => Math.max(strongest, assuranceRank[claim.strength] ?? 0), 0);
}

function hasRelationship(claims: AssuranceClaim[], relationship: string): boolean {
  return claims.some((claim) => {
    if (claim.claim_type !== 'relationship') return false;
    if (claim.claim_scope === relationship) return true;
    return claim.metadata?.relationship === relationship;
  });
}

function hasResourceBinding(
  claims: AssuranceClaim[],
  requirement: AccessPolicy['required_resource_bindings'][number],
): boolean {
  const resourceType = requirement.resourceType ?? requirement.resource_type;
  const resourceKey = requirement.resourceKey ?? requirement.resource_key;
  if (!resourceType) return false;
  return claims.some((claim) => {
    if (claim.claim_type !== 'resource_binding') return false;
    if (claim.resource_type !== resourceType) return false;
    if (resourceKey && claim.resource_key !== resourceKey) return false;
    if (requirement.relationship && claim.claim_scope !== requirement.relationship && claim.metadata?.relationship !== requirement.relationship) return false;
    return true;
  });
}

function hasActionConfirmation(claims: AssuranceClaim[], capabilityKey: string): boolean {
  return claims.some((claim) => {
    if (claim.claim_type !== 'action_confirmation') return false;
    if (claim.claim_scope === capabilityKey || claim.claim_scope === '*') return true;
    return claim.metadata?.capabilityKey === capabilityKey || claim.metadata?.capability_key === capabilityKey;
  });
}

function resultForMissing(policy: AccessPolicy): AccessResult {
  if (policy.effect === 'human_only' || policy.fallback === 'human_review') return 'human_review';
  if (policy.fallback === 'ask' || policy.fallback === 'step_up') return 'step_up';
  return 'deny';
}

async function audit(input: {
  organizationId: string;
  serviceAreaId: string;
  serviceId?: string;
  procedureId?: string;
  sessionId: string;
  request: RequestBody;
  policy: AccessPolicy | null;
  result: AccessResult;
  permittedOutputFields: string[];
  filteredOutputFields: string[];
  missingRequirements: Array<Record<string, unknown>>;
}) {
  const { error } = await admin.from('runtime_capability_access_audit').insert({
    organization_id: input.organizationId,
    service_area_id: input.serviceAreaId,
    autonomy_service_id: input.serviceId ?? null,
    procedure_id: input.procedureId ?? null,
    session_id: input.sessionId,
    runtime_scope: input.request.runtime_scope,
    connector_key: input.request.connector_key ?? null,
    capability_key: input.request.capability_key,
    requested_input_fields: strings(input.request.requested_input_fields),
    requested_output_fields: strings(input.request.requested_output_fields),
    permitted_output_fields: input.permittedOutputFields,
    filtered_output_fields: input.filteredOutputFields,
    result: input.result,
    missing_requirements: input.missingRequirements,
    policy_id: input.policy?.id ?? null,
    policy_version: input.policy?.version ?? null,
    purpose: input.request.purpose ?? null,
    correlation_id: input.request.correlation_id ?? null,
  });
  if (error) console.error('[runtime-capability-authorize] audit write failed', error);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  if (!authorisedInternalCall(req)) return json({ error: 'Internal service-role authorisation required' }, 401);

  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Request body must be valid JSON' }, 400);
  }

  const sessionId = body.conversation_session_id?.trim();
  const capabilityKey = body.capability_key?.trim();
  const runtimeScope = body.runtime_scope;
  if (!sessionId || !capabilityKey || !runtimeScope) {
    return json({ error: 'conversation_session_id, capability_key and runtime_scope are required' }, 400);
  }

  const { data: session, error: sessionError } = await admin
    .from('conversation_sessions')
    .select('id, organization_id, service_area_id, status')
    .eq('id', sessionId)
    .maybeSingle();
  if (sessionError) return json({ error: sessionError.message }, 500);
  if (!session) return json({ error: 'Conversation session not found' }, 404);
  if (session.status === 'closed') return json({ error: 'Conversation session is closed' }, 409);

  let serviceId = body.autonomy_service_id?.trim() || undefined;
  let procedureId = body.procedure_id?.trim() || undefined;

  if (procedureId) {
    const { data: procedure, error: procedureError } = await admin
      .from('service_area_procedures')
      .select('id, service_area_id')
      .eq('id', procedureId)
      .maybeSingle();
    if (procedureError) return json({ error: procedureError.message }, 500);
    if (!procedure || procedure.service_area_id !== session.service_area_id) {
      return json({ error: 'Procedure does not belong to the conversation Service Area' }, 400);
    }

    const { data: link, error: linkError } = await admin
      .from('autonomy_service_procedures')
      .select('service_id')
      .eq('procedure_id', procedureId)
      .maybeSingle();
    if (linkError) return json({ error: linkError.message }, 500);
    if (!link) return json({ error: 'Procedure is not linked to a canonical Service' }, 409);
    if (serviceId && link.service_id !== serviceId) return json({ error: 'Procedure does not belong to the supplied Service' }, 400);
    serviceId = link.service_id;
  }

  if (serviceId) {
    const { data: service, error: serviceError } = await admin
      .from('autonomy_services')
      .select('id, organization_id, service_area_id')
      .eq('id', serviceId)
      .maybeSingle();
    if (serviceError) return json({ error: serviceError.message }, 500);
    if (!service || service.organization_id !== session.organization_id || service.service_area_id !== session.service_area_id) {
      return json({ error: 'Service does not belong to the conversation organisation and Service Area' }, 400);
    }
  }

  const { data: policyRows, error: policyError } = await admin
    .from('runtime_capability_access_policies')
    .select('*')
    .eq('organization_id', session.organization_id)
    .eq('status', 'published');
  if (policyError) return json({ error: policyError.message }, 500);

  const policy = matchingPolicy((policyRows ?? []) as AccessPolicy[], {
    serviceAreaId: session.service_area_id,
    serviceId,
    procedureId,
    connectorKey: body.connector_key,
    datasetKey: body.dataset_key,
    capabilityKey,
  });

  const requestedOutputFields = strings(body.requested_output_fields);
  if (!policy) {
    const missing = [{ type: 'policy', key: capabilityKey, label: 'No published runtime access policy applies.' }];
    await audit({
      organizationId: session.organization_id,
      serviceAreaId: session.service_area_id,
      serviceId,
      procedureId,
      sessionId,
      request: body,
      policy: null,
      result: 'deny',
      permittedOutputFields: [],
      filteredOutputFields: requestedOutputFields,
      missingRequirements: missing,
    });
    return json({
      result: 'deny',
      capability_key: capabilityKey,
      autonomy_service_id: serviceId ?? null,
      procedure_id: procedureId ?? null,
      permitted_output_fields: [],
      filtered_output_fields: requestedOutputFields,
      missing_requirements: missing,
      accepted_proof_methods: [],
      fallback: 'deny',
      rationale: 'Access is denied by default because no matching published policy was resolved.',
    });
  }

  if (policy.effect === 'deny') {
    await audit({
      organizationId: session.organization_id,
      serviceAreaId: session.service_area_id,
      serviceId,
      procedureId,
      sessionId,
      request: body,
      policy,
      result: 'deny',
      permittedOutputFields: [],
      filteredOutputFields: requestedOutputFields,
      missingRequirements: [],
    });
    return json({
      result: 'deny',
      capability_key: capabilityKey,
      autonomy_service_id: serviceId ?? null,
      procedure_id: procedureId ?? null,
      policy_id: policy.id,
      policy_version: policy.version,
      permitted_output_fields: [],
      filtered_output_fields: requestedOutputFields,
      missing_requirements: [],
      accepted_proof_methods: [],
      fallback: policy.fallback,
      rationale: 'The governing policy explicitly denies this capability.',
    });
  }

  const { data: claimRows, error: claimError } = await admin
    .from('session_assurance_claims')
    .select('claim_type, claim_scope, resource_type, resource_key, method_key, strength, expires_at, revoked_at, metadata')
    .eq('organization_id', session.organization_id)
    .eq('session_id', sessionId);
  if (claimError) return json({ error: claimError.message }, 500);
  const claims = activeClaims((claimRows ?? []) as AssuranceClaim[]);

  const missing: Array<Record<string, unknown>> = [];
  if (!policy.runtime_scopes.includes(runtimeScope)) {
    missing.push({ type: 'runtime_scope', key: runtimeScope, label: `Not available to the ${runtimeScope.replace(/_/g, ' ')} runtime.` });
  }
  if (strongestIdentity(claims) < (assuranceRank[policy.minimum_identity_assurance] ?? 0)) {
    missing.push({ type: 'identity', key: policy.minimum_identity_assurance, label: `Identity assurance ${policy.minimum_identity_assurance} is required.` });
  }
  for (const relationship of policy.required_relationships ?? []) {
    if (!hasRelationship(claims, relationship)) {
      missing.push({ type: 'relationship', key: relationship, label: `${relationship.replace(/[_-]/g, ' ')} relationship must be verified.` });
    }
  }
  for (const binding of policy.required_resource_bindings ?? []) {
    if (!hasResourceBinding(claims, binding)) {
      const resourceType = binding.resourceType ?? binding.resource_type ?? 'resource';
      const resourceKey = binding.resourceKey ?? binding.resource_key;
      missing.push({
        type: 'resource_binding',
        key: [resourceType, resourceKey].filter(Boolean).join(':'),
        label: `${resourceType.replace(/[_-]/g, ' ')} must be linked to this session.`,
      });
    }
  }
  if (policy.action_confirmation_required && !hasActionConfirmation(claims, capabilityKey)) {
    missing.push({
      type: 'action_confirmation',
      key: capabilityKey,
      label: 'The resident must explicitly confirm this consequential action.',
    });
  }

  if (missing.length > 0) {
    const result = resultForMissing(policy);
    await audit({
      organizationId: session.organization_id,
      serviceAreaId: session.service_area_id,
      serviceId,
      procedureId,
      sessionId,
      request: body,
      policy,
      result,
      permittedOutputFields: [],
      filteredOutputFields: requestedOutputFields,
      missingRequirements: missing,
    });
    return json({
      result,
      capability_key: capabilityKey,
      autonomy_service_id: serviceId ?? null,
      procedure_id: procedureId ?? null,
      policy_id: policy.id,
      policy_version: policy.version,
      permitted_output_fields: [],
      filtered_output_fields: requestedOutputFields,
      missing_requirements: missing,
      accepted_proof_methods: policy.accepted_proof_methods ?? [],
      fallback: policy.fallback,
      rationale: 'The capability cannot run until the missing scoped assurance requirements are resolved.',
    });
  }

  const prohibited = new Set(policy.prohibited_output_fields ?? []);
  const allowList = new Set(policy.permitted_output_fields ?? []);
  const useAllowList = allowList.size > 0;
  const permittedOutputFields = requestedOutputFields.filter((field) => !prohibited.has(field) && (!useAllowList || allowList.has(field)));
  const filteredOutputFields = requestedOutputFields.filter((field) => !permittedOutputFields.includes(field));
  const result: AccessResult = filteredOutputFields.length > 0 || policy.effect === 'allow_filtered'
    ? 'allow_filtered'
    : 'allow';

  await audit({
    organizationId: session.organization_id,
    serviceAreaId: session.service_area_id,
    serviceId,
    procedureId,
    sessionId,
    request: body,
    policy,
    result,
    permittedOutputFields,
    filteredOutputFields,
    missingRequirements: [],
  });

  return json({
    result,
    capability_key: capabilityKey,
    autonomy_service_id: serviceId ?? null,
    procedure_id: procedureId ?? null,
    policy_id: policy.id,
    policy_version: policy.version,
    permitted_output_fields: permittedOutputFields,
    filtered_output_fields: filteredOutputFields,
    missing_requirements: [],
    accepted_proof_methods: policy.accepted_proof_methods ?? [],
    fallback: policy.fallback,
    rationale: filteredOutputFields.length
      ? 'The capability is allowed with server-side field filtering.'
      : 'All capability, assurance and field-exposure requirements are satisfied.',
  });
});
