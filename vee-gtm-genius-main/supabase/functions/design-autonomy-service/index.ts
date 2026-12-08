import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { buildRetrievalSeed, selectGovernedPassages, type SourceChunk } from './source-passages.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const gatewayApiKey = Deno.env.get('LOVABLE_API_KEY');

// Service Authoring v2 product decision: the Service Architect is a premium,
// pinned workflow. Do not make this environment-overridable and do not add a
// cheaper fallback without an explicit product decision.
const model = 'openai/gpt-5.6-sol' as const;
const modelProvider = 'openai' as const;
const promptVersion = 'autonomy-service-architect-v4';
const admin = createClient(supabaseUrl, serviceRoleKey);

type JsonObject = Record<string, unknown>;
type ReadinessIssue = { code: string; severity: 'blocking' | 'warning'; message: string };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function object(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as JsonObject
    : {};
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown, max = 4000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function stringArray(value: unknown, max = 50): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)))
    .slice(0, max);
}

function number(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function nonEmptyObject(value: unknown): JsonObject {
  const row = object(value);
  return Object.keys(row).length ? row : {};
}

function normaliseDecision(value: unknown, index: number) {
  const row = object(value);
  const key = text(row.key ?? row.decisionKey ?? row.decision_key, 200)
    || `organisational-decision-${index + 1}`;
  const recommendationValue = row.recommendation;
  const recommendation = typeof recommendationValue === 'string'
    ? { summary: text(recommendationValue, 1600) }
    : nonEmptyObject(recommendationValue);
  return {
    key,
    label: text(row.label ?? row.title, 300) || `Decision ${index + 1}`,
    question: text(row.question ?? row.businessQuestion, 700)
      || text(row.label ?? row.title, 300)
      || `Decision ${index + 1}`,
    rationale: text(row.rationale ?? row.why, 1600),
    recommendation,
    class: text(row.class ?? row.decisionClass, 100) || 'operational',
    confidence: Math.max(0, Math.min(1, number(row.confidence, 0.5))),
    sourceRefs: array(row.sourceRefs ?? row.source_refs).slice(0, 20),
    ownerRole: text(row.ownerRole ?? row.owner_role, 200),
  };
}

function normalisePlan(value: unknown) {
  const row = object(value);
  const resident = object(row.residentExperience ?? row.resident_experience);
  const readiness = object(row.readiness);
  return {
    summary: text(row.summary, 5000),
    scope: {
      included: stringArray(object(row.scope).included),
      excluded: stringArray(object(row.scope).excluded),
      audiences: stringArray(object(row.scope).audiences),
      entryPoints: stringArray(object(row.scope).entryPoints ?? object(row.scope).entry_points),
    },
    stages: array(row.stages).slice(0, 40),
    facts: array(row.facts).slice(0, 120),
    timers: array(row.timers).slice(0, 40),
    communications: array(row.communications).slice(0, 40),
    evidenceRequirements: array(row.evidenceRequirements ?? row.evidence_requirements).slice(0, 40),
    procedures: array(row.procedures).slice(0, 20),
    systemUses: array(row.systemUses ?? row.system_uses).slice(0, 80),
    policyChecks: array(row.policyChecks ?? row.policy_checks).slice(0, 80),
    humanReviewConditions: array(row.humanReviewConditions ?? row.human_review_conditions).slice(0, 60),
    residentExperience: {
      principles: stringArray(resident.principles),
      likelyQuestions: array(resident.likelyQuestions ?? resident.likely_questions).slice(0, 60),
      components: array(resident.components).slice(0, 60),
      authenticationMoments: array(resident.authenticationMoments ?? resident.authentication_moments).slice(0, 40),
      completion: object(resident.completion),
    },
    authenticationRecommendations: array(row.authenticationRecommendations ?? row.authentication_recommendations).slice(0, 60),
    decisions: array(row.decisions).map(normaliseDecision).slice(0, 80),
    explanations: object(row.explanations),
    readiness: {
      ready: readiness.ready === true,
      blocking: array(readiness.blocking).slice(0, 50),
      warnings: array(readiness.warnings).slice(0, 50),
      assumptions: array(readiness.assumptions).slice(0, 50),
    },
  };
}

function buildSystemPrompt(): string {
  return [
    'You are the Service Architect for Made Tech Autonomy, a governed public-service design platform.',
    'Design a complete, operationally credible service from its outcome, linked governing sources, selected connector capabilities and linked Procedure invocation contracts.',
    'Reason in this order: understand the outcome and governing sources; inspect every required Procedure input; choose how each input is acquired; design the minimum sufficient resident experience; design the operating model; surface uncertainty as an organisational decision or readiness finding.',
    'Use only supplied evidence. Never invent a legal duty, deadline, field, local policy, connector capability or Procedure requirement.',
    'The linked governingSources are the complete and exclusive policy basis for this Service design. Do not use other Service Area policies, previous service plans, remembered templates or sector-specific legislation unless it appears in those linked sources.',
    'The linkedProcedures are authoritative operational contracts. Every required input must be satisfied by retrieve, confirm, derive, ask, evidence, staff_capture or human_review. Never ask a resident for a staff-only value or for information a selected connector can safely retrieve solely to satisfy a Procedure input.',
    'A connector role describes available data and actions; it does not prove a legal duty, deadline, resident question or required service stage.',
    'Use every linked governing source and every listed system, or explicitly explain why it is not relevant.',
    'Autonomy is a real native system with case, task, timer, decision, human-review, evidence and audit capabilities. Treat it as available.',
    'System catalogue metadata is design context, not proof of a live external adapter. Preserve readiness gaps where a connection or operation is unverified.',
    'Write for public-service business users. Every object shown in a plan tile must include a plain-English label and description or purpose.',
    'Technical identifiers such as connector IDs and capability keys belong in connectorRef, capabilityRef or technical fields, never as the primary label.',
    'For each required fact include a stable key and acquisitionMethod using one of retrieve, confirm, derive, ask, evidence, staff_capture or human_review, plus sourceSystem where relevant.',
    'Minimise resident effort. Retrieve or derive information before asking and ask only what is proportionate and unavailable elsewhere.',
    'For a resident-facing service, create only the meaningful interactions needed to reach the outcome and satisfy the linked Procedure contract. There is no target component count.',
    'Include safety interruption, record confirmation, evidence upload, scheduling or vulnerability capture only when the supplied outcome, linked sources, Procedure contract or approved capabilities make that step relevant.',
    'Include a clear review-before-submission boundary for consequential resident submissions and a completion state that explains what happens next.',
    'Do not require authentication merely to report an issue. Separate contact verification, identity assurance, service relationship, record binding and confirmation of a consequential action.',
    'Never expose protected data before the verification required for that fact or action.',
    'Strong identity in one service never proves entitlement to another property, account, claim or case.',
    'Each humanReviewConditions item must contain condition and reason in plain English, plus ownerRole when known.',
    'Each systemUses item must contain systemName, connectorRef, purpose, used, notUsedReason where unused, and operations. Each operation contains purpose and capabilityRef.',
    'Each decision recommendation must contain a non-empty summary unless no safe recommendation is possible; in that case set needsGovernance true and explain why.',
    'Every timer or deadline must contain sourceRefs to the governing evidence that justifies it.',
    'Every material resident component should contain rationale or why, sourceRefs where policy-derived, and the semantic fact key it acquires or presents where applicable.',
    'Every material item should contain why, sourceRefs, systemRefs and confidence where applicable.',
    'Return an explanations object with one entry for stages, facts, timers, systemUses, evidenceRequirements, humanReviewConditions, residentInteractions and authenticationRecommendations. Each entry explains rationale, evidence, systems, assumptions and confidence.',
    'Return JSON only. The top-level object must contain summary, scope, stages, facts, timers, communications, evidenceRequirements, procedures, systemUses, policyChecks, humanReviewConditions, residentExperience, authenticationRecommendations, decisions, explanations and readiness.',
    'Resident experience components use plain-English types such as safety_interrupt, address_lookup, confirmation_card, multi_select, evidence_upload, appointment_picker, verification_step, account_binding, review, completion or human_support.',
    'Readiness contains ready, blocking, warnings and assumptions. Readiness findings must be concrete and actionable; unsupported inputs, unreadable sources, missing mappings or unavailable capabilities are blockers rather than silent empty states.',
  ].join(' ');
}

async function callModel(systemPrompt: string, userPrompt: string) {
  if (!gatewayApiKey) throw new Error('AI gateway key is not configured for Service Architect.');
  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${gatewayApiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(540_000),
    body: JSON.stringify({
      model,
      stream: true,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt.slice(0, 120_000) },
      ],
    }),
  });
  if (!response.ok) {
    const failure = await response.text();
    throw new Error(`Service Architect ${model} failed (${response.status}): ${failure.slice(0, 800)}`);
  }
  if (!response.body) throw new Error(`Service Architect ${model} returned no response stream.`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let content = '';
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';
    for (const event of events) {
      for (const line of event.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try {
          const chunk = JSON.parse(data);
          const delta = chunk?.choices?.[0]?.delta?.content;
          if (typeof delta === 'string') content += delta;
        } catch {
          // Ignore non-JSON keepalive events while preserving the model stream.
        }
      }
    }
    if (done) break;
  }
  if (typeof content !== 'string' || !content.trim()) throw new Error(`Service Architect ${model} returned no content.`);
  try {
    return { parsed: JSON.parse(content) as JsonObject, rawContent: content, systemPrompt, userPrompt };
  } catch {
    throw new Error(`Service Architect ${model} returned invalid JSON.`);
  }
}

async function loadSourcePassages(sources: unknown[], retrievalSeed: string) {
  const result: Array<JsonObject> = [];
  for (const value of sources.slice(0, 20)) {
    const source = object(value);
    const id = text(source.id, 100);
    if (!id) continue;
    const { data, error } = await admin
      .from('internal_knowledge_chunks')
      .select('id,chunk_index,content,title,uri')
      .eq('knowledge_document_id', id)
      .order('chunk_index')
      .limit(56);
    if (error) throw error;
    const sourceNumber = result.length + 1;
    const selected = selectGovernedPassages((data ?? []) as SourceChunk[], retrievalSeed, {
      maxPassages: 10,
      maxSourceChars: 30_000,
    });
    const passages = selected.map((passage, index) => ({
      sourceRef: `S${sourceNumber}P${index + 1}`,
      chunkId: passage.chunkId,
      chunkIndex: passage.chunkIndex,
      segmentIndex: passage.segmentIndex,
      title: passage.title,
      uri: passage.uri,
      text: passage.text,
      retrievalScore: passage.score,
    }));
    result.push({
      id,
      sourceRefPrefix: `S${sourceNumber}P`,
      title: source.title,
      documentType: source.document_type,
      publisher: source.source_publisher,
      bindingStatus: source.binding_status,
      applicability: source.applicability,
      effectiveFrom: source.effective_from,
      effectiveTo: source.effective_to,
      passages,
    });
  }
  return result;
}

const CONNECTOR_NAMES: Record<string, string> = {
  autonomy_cases: 'Autonomy',
  mri_housing: 'MRI Housing',
  govuk_notify: 'GOV.UK Notify',
  gov_uk_notify: 'GOV.UK Notify',
};

function connectorName(connectorId: string): string {
  return CONNECTOR_NAMES[connectorId] ?? connectorId
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function systemsForDesign(values: unknown[]) {
  const selected = values.map((value) => {
    const row = object(value);
    const connectorId = text(row.connector_id ?? row.connectorId, 200);
    return {
      systemName: connectorName(connectorId),
      connectorRef: connectorId,
      roleDescription: row.role_description,
      datasets: row.datasets,
      approvedCapabilities: row.required_capabilities,
      residentRuntimeEnabled: row.resident_runtime_enabled,
      procedureRuntimeEnabled: row.procedure_runtime_enabled,
      staffRuntimeEnabled: row.staff_runtime_enabled,
      mappingStatus: row.mapping_status,
    };
  });
  return [{
    systemName: 'Autonomy',
    connectorRef: 'autonomy_cases',
    roleDescription: 'Native case, task, timer, decision, human-review, evidence and audit capability for the service.',
    datasets: ['case', 'task', 'decision', 'timer', 'evidence', 'audit event'],
    approvedCapabilities: [
      'Create and manage a service case',
      'Track statutory and operational deadlines',
      'Create tasks and escalations',
      'Record governed decisions and human review',
      'Maintain the evidence and audit trail',
    ],
    residentRuntimeEnabled: true,
    procedureRuntimeEnabled: true,
    staffRuntimeEnabled: true,
    mappingStatus: 'ready',
  }, ...selected.filter((system) => system.connectorRef && system.connectorRef !== 'autonomy_cases')];
}

function proceduresForDesign(values: unknown[]) {
  return values.map((value) => {
    const row = object(value);
    const invocation = object(row.invocation_contract ?? row.invocationContract);
    const contract = object(invocation.contract);
    return {
      id: row.id,
      procedureKey: row.procedure_key,
      name: row.name,
      description: row.description,
      purpose: row.purpose,
      isPrimary: row.is_primary,
      status: row.status,
      invocationContract: Object.keys(contract).length ? {
        id: invocation.id,
        version: invocation.version,
        status: invocation.status,
        checksum: invocation.checksum,
        requiredFacts: array(contract.requiredFacts),
        interactionPlan: object(contract.interactionPlan),
        targetDecisions: array(contract.targetDecisions),
        completionCondition: contract.completionCondition,
        permittedTools: array(contract.permittedTools),
        caseBehaviour: object(contract.caseBehaviour),
        requiredAssurance: contract.requiredAssurance,
        fullContract: contract,
      } : null,
    };
  });
}

function isResidentFacing(service: JsonObject): boolean {
  const audience = text(service.audience, 1000).toLowerCase();
  return !/staff only|internal only|back office only/.test(audience);
}

function semanticKey(value: unknown): string {
  const row = object(value);
  return text(row.key ?? row.factKey ?? row.fact_key ?? row.semanticKey ?? row.semantic_key ?? row.id, 240).toLowerCase();
}

function acquisitionMethod(value: unknown): string {
  const row = object(value);
  return text(row.acquisitionMethod ?? row.acquisition_method ?? row.howObtained ?? row.how_obtained ?? object(row.acquisition).mode, 100).toLowerCase();
}

function requiredProcedureFacts(procedures: ReturnType<typeof proceduresForDesign>) {
  return procedures.flatMap((procedure) => {
    const invocation = procedure.invocationContract;
    if (!invocation) return [];
    const interactionFacts = array(object(invocation.interactionPlan).facts);
    const facts = interactionFacts.length ? interactionFacts : array(invocation.requiredFacts);
    return facts.map((value) => ({ procedure, fact: object(value) }));
  });
}

function assessPlan(
  plan: ReturnType<typeof normalisePlan>,
  sources: JsonObject[],
  systems: ReturnType<typeof systemsForDesign>,
  procedures: ReturnType<typeof proceduresForDesign>,
  service: JsonObject,
) {
  const issues: ReadinessIssue[] = [];
  const serialised = JSON.stringify(plan).toLowerCase();
  const add = (code: string, severity: ReadinessIssue['severity'], message: string) => {
    if (!issues.some((issue) => issue.code === code && issue.message === message)) issues.push({ code, severity, message });
  };

  const planFacts = new Map<string, JsonObject[]>();
  for (const value of plan.facts) {
    const key = semanticKey(value);
    if (!key) continue;
    planFacts.set(key, [...(planFacts.get(key) ?? []), object(value)]);
  }
  for (const [key, values] of planFacts) {
    if (values.length > 1) add('duplicate_fact_key', 'blocking', `The semantic fact key “${key}” is defined more than once. Consolidate it before publication.`);
  }

  if (procedures.length === 0) {
    add('procedure_missing', 'blocking', 'Link a Procedure before generating the final Service design so required operational inputs can be mapped.');
  }
  for (const procedure of procedures) {
    if (!procedure.invocationContract) {
      add('procedure_contract_missing', 'blocking', `The Procedure “${String(procedure.name ?? procedure.procedureKey ?? 'Untitled Procedure')}” has no invocation contract. Publish or review its contract before publication.`);
    }
  }

  for (const { procedure, fact } of requiredProcedureFacts(procedures)) {
    const key = semanticKey(fact);
    if (!key) {
      add('procedure_input_without_key', 'blocking', `A required input in “${String(procedure.name ?? procedure.procedureKey ?? 'Procedure')}” has no stable semantic key.`);
      continue;
    }
    const proposed = planFacts.get(key)?.[0];
    if (!proposed) {
      add('procedure_input_unmapped', 'blocking', `Required Procedure input “${text(fact.label, 300) || key}” is not represented in the Service information plan.`);
      continue;
    }
    const method = acquisitionMethod(proposed);
    if (!method) add('procedure_input_acquisition_missing', 'blocking', `Required Procedure input “${text(fact.label, 300) || key}” has no acquisition method.`);
    if (method === 'ask' && fact.residentAskable === false) {
      add('staff_fact_asked_of_resident', 'blocking', `“${text(fact.label, 300) || key}” is marked staff-only by the Procedure contract but the proposed journey asks the resident for it.`);
    }
    if (method === 'retrieve' && !text(proposed.sourceSystem ?? proposed.source_system, 200)) {
      add('retrieval_source_missing', 'blocking', `“${text(fact.label, 300) || key}” is marked retrieve but no source system is named.`);
    }
  }

  const sourceCoverage = sources.map((source) => {
    const prefix = text(source.sourceRefPrefix, 50).toLowerCase();
    const title = text(source.title, 500);
    const readable = array(source.passages).length > 0;
    const covered = Boolean(prefix && serialised.includes(prefix));
    if (!readable) add('source_unreadable', 'blocking', `The linked governing source “${title || 'Untitled source'}” has no readable indexed passages.`);
    if (readable && !covered) add('source_not_used', 'blocking', `The governing source “${title || 'Untitled source'}” is not referenced in the proposed design.`);
    return { sourceId: source.id, sourceTitle: title, readable, covered, reason: !readable ? 'No readable indexed passages.' : covered ? 'Referenced by one or more design items.' : 'No source reference was found in the final design.' };
  });

  const allowedConnectors = new Set(systems.map((system) => String(system.connectorRef ?? '').toLowerCase()).filter(Boolean));
  const systemCoverage = systems.map((system) => {
    const connectorRef = String(system.connectorRef ?? '');
    const systemName = String(system.systemName ?? connectorRef);
    const covered = serialised.includes(connectorRef.toLowerCase()) || serialised.includes(systemName.toLowerCase());
    if (!covered) add('system_not_considered', 'blocking', `${systemName} is included in the Service but is not used or explicitly ruled out.`);
    return { connectorRef, systemName, covered, reason: covered ? 'Used or explicitly considered in the design.' : 'No use or not-used explanation was found.' };
  });
  for (const value of plan.systemUses) {
    const use = object(value);
    const connectorRef = text(use.connectorRef ?? use.connector_ref, 200).toLowerCase();
    if (connectorRef && !allowedConnectors.has(connectorRef)) {
      add('connector_not_in_service', 'blocking', `The design references connector “${connectorRef}”, but it is not included in this Service.`);
    }
  }

  for (const value of plan.facts) {
    const fact = object(value);
    const key = semanticKey(fact) || text(fact.label, 200) || 'Unnamed fact';
    if (!acquisitionMethod(fact)) add('fact_acquisition_missing', 'blocking', `“${key}” does not say whether it is retrieved, confirmed, derived, asked, evidenced, staff-supplied or human-reviewed.`);
  }

  for (const value of plan.timers) {
    const timer = object(value);
    if (array(timer.sourceRefs ?? timer.source_refs).length === 0) {
      add('deadline_source_missing', 'blocking', `The timer or deadline “${text(timer.label ?? timer.name, 240) || 'Untitled deadline'}” has no governing source reference.`);
    }
  }

  const components = plan.residentExperience.components.map(object);
  for (const component of components) {
    if (!text(component.rationale ?? component.why ?? component.purpose, 600)) {
      add('component_rationale_missing', 'warning', `Resident component “${text(component.label ?? component.title ?? component.type, 240) || 'Untitled component'}” needs a plain-English rationale.`);
    }
  }

  if (isResidentFacing(service)) {
    const componentTypes = components.map((component) => text(component.type, 100).toLowerCase());
    if (!componentTypes.some((type) => type === 'review' || type === 'review_before_submit')) {
      add('review_boundary_missing', 'blocking', 'Add a review-before-submission step so the resident can verify consequential information before it is sent.');
    }
    if (Object.keys(plan.residentExperience.completion).length === 0 && !componentTypes.includes('completion')) {
      add('completion_state_missing', 'blocking', 'Add a completion state that acknowledges submission and explains what happens next.');
    }

    const verificationIndex = components.findIndex((component) => ['verification_step', 'account_binding'].includes(text(component.type, 100).toLowerCase()));
    components.forEach((component, index) => {
      const protectedValue = component.protected === true || component.sensitive === true || component.requiresVerification === true || component.requires_verification === true;
      if (protectedValue && (verificationIndex < 0 || index < verificationIndex)) {
        add('protected_value_before_verification', 'blocking', `Protected resident component “${text(component.label ?? component.title ?? component.type, 240) || 'Protected value'}” appears before a verification step.`);
      }
    });
  }

  const emptyRecommendations = plan.decisions.filter((decision) => Object.keys(object(decision.recommendation)).length === 0).length;
  if (emptyRecommendations) add('empty_recommendations', 'warning', `${emptyRecommendations} organisational decision recommendation(s) are empty; resolve them explicitly or send them for governance.`);

  return {
    issues,
    blockingCount: issues.filter((issue) => issue.severity === 'blocking').length,
    warningCount: issues.filter((issue) => issue.severity === 'warning').length,
    sourceCoverage,
    systemCoverage,
  };
}

async function designRun(runId: string, context: JsonObject, instructions: string) {
  try {
    const service = object(context.service);
    const area = object(context.service_area);
    const systems = systemsForDesign(array(context.systems));
    const procedures = proceduresForDesign(array(context.procedures));
    const retrievalSeed = buildRetrievalSeed({ service, procedures: procedures as unknown as Array<Record<string, unknown>>, instructions });
    const sources = await loadSourcePassages(array(context.sources), retrievalSeed);
    const input = {
      service: {
        id: service.id,
        name: service.name,
        outcome: service.outcome,
        description: service.description,
        audience: service.audience,
        channels: service.channels,
        ownerRole: service.owner_role,
      },
      serviceArea: {
        id: area.id,
        name: area.name,
        domain: area.domain,
        organisation: area.organisation_label,
      },
      governingSources: sources,
      availableSystems: systems,
      linkedProcedures: procedures,
      existingDecisions: context.decisions,
      userInstructions: instructions || undefined,
    };

    const systemPrompt = buildSystemPrompt();
    const firstUserPrompt = JSON.stringify({
      task: 'Create the complete governed Service design. Map every required linked Procedure input to an explicit acquisition method, design only the minimum sufficient resident journey, use only linked governingSources as policy evidence, and return concrete readiness blockers rather than arbitrary completeness scores.',
      sourceBoundary: {
        linkedSourceIds: sources.map((source) => source.id),
        exclusive: true,
        excludeOtherServiceAreaPolicies: true,
        excludePreviousServicePlans: true,
      },
      procedureBoundary: {
        linkedProcedureIds: procedures.map((procedure) => procedure.id),
        invocationContractVersions: procedures.map((procedure) => procedure.invocationContract?.version ?? null),
      },
      input,
    }, null, 2);
    const first = await callModel(systemPrompt, firstUserPrompt);
    const firstPlan = normalisePlan(first.parsed);
    const firstAssessment = assessPlan(firstPlan, sources, systems, procedures, service);

    let final = first;
    let plan = firstPlan;
    let assessment = firstAssessment;
    let revisionCount = 0;
    if (firstAssessment.issues.length > 0) {
      const revisionPrompt = JSON.stringify({
        task: 'Correct the proposed Service design against every deterministic readiness finding. Return the complete replacement design, not a patch.',
        originalInput: input,
        firstPlan: first.parsed,
        readinessFindings: firstAssessment.issues,
        mandatoryCorrections: [
          'Use every readable linked governing source with sourceRefs and no unlinked source or previous Service-plan content.',
          'Map every required Procedure input to one explicit acquisition method without asking residents for staff-only or safely retrievable data.',
          'Remove any legal duty, deadline, resident question or operational stage that is unsupported by linked sources, the outcome, linked Procedure contracts or approved connector capabilities.',
          'Use or explicitly rule out Autonomy and every selected connector; do not reference an unselected connector.',
          'Create the minimum sufficient resident journey. Do not add filler interactions to satisfy a component count.',
          'Include a review-before-submission boundary and a clear completion state for resident-facing consequential submissions.',
          'Give every deadline a governing source reference and every material resident component a rationale.',
          'Do not return empty decision recommendations or raw technical identifiers as user-facing labels.',
        ],
      }, null, 2);
      final = await callModel(systemPrompt, revisionPrompt);
      plan = normalisePlan(final.parsed);
      assessment = assessPlan(plan, sources, systems, procedures, service);
      revisionCount = 1;
    }

    const existingBlocking = array(plan.readiness.blocking);
    const deterministicBlocking = assessment.issues
      .filter((issue) => issue.severity === 'blocking')
      .map((issue) => ({ code: issue.code, message: issue.message }));
    plan.readiness.blocking = [...existingBlocking, ...deterministicBlocking].slice(0, 50);
    plan.readiness.warnings = [
      ...array(plan.readiness.warnings),
      ...assessment.issues.filter((issue) => issue.severity === 'warning').map((issue) => ({ code: issue.code, message: issue.message })),
    ].slice(0, 50);
    plan.readiness.ready = plan.readiness.blocking.length === 0;

    const generationExplanation = {
      summary: assessment.blockingCount
        ? `${assessment.blockingCount} publication blocker${assessment.blockingCount === 1 ? '' : 's'} remain${revisionCount ? ' after one corrective review' : ''}.`
        : `No deterministic Service Architect blockers remain${revisionCount ? ' after one corrective review' : ''}.`,
      sections: plan.explanations,
      model: { provider: modelProvider, name: model, promptVersion },
      revised: revisionCount > 0,
      revisionCount,
      readinessFindings: assessment.issues,
      sourceCoverage: assessment.sourceCoverage,
      systemCoverage: assessment.systemCoverage,
      procedureContracts: procedures.map((procedure) => ({
        procedureId: procedure.id,
        procedureKey: procedure.procedureKey,
        status: procedure.status,
        contractId: procedure.invocationContract?.id ?? null,
        contractVersion: procedure.invocationContract?.version ?? null,
        contractStatus: procedure.invocationContract?.status ?? null,
      })),
    };
    const warnings = array(plan.readiness.warnings);

    const { error: completionError } = await admin.rpc('complete_autonomy_service_design', {
      p_run_id: runId,
      p_service_plan: plan,
      p_proposed_changes: [],
      p_warnings: warnings,
      p_decisions: plan.decisions,
      p_model_provider: modelProvider,
      p_model_name: model,
      p_prompt_version: promptVersion,
    });
    if (completionError) throw completionError;

    const { error: evidenceError } = await admin
      .from('autonomy_service_generation_runs')
      .update({
        system_prompt: final.systemPrompt,
        user_prompt: final.userPrompt,
        raw_response: final.parsed,
        generation_explanation: generationExplanation,
        // Retained column for backwards compatibility. Service Authoring v2 no
        // longer treats a heuristic percentage as a quality or readiness gate.
        quality_score: null,
        quality_issues: assessment.issues,
        source_coverage: assessment.sourceCoverage,
        system_coverage: assessment.systemCoverage,
        revision_count: revisionCount,
      })
      .eq('id', runId);
    if (evidenceError) throw evidenceError;
    return { status: 'completed' as const };
  } catch (error) {
    console.error('[design-autonomy-service] design failed', runId, error);
    const raw = error instanceof Error ? error.message : 'Service design failed.';
    const message = /credit_limit_reached|credit limit/i.test(raw)
      ? 'The AI workspace credit limit has been reached, so the Service Architect could not run. Ask the workspace owner to raise the limit and try again.'
      : raw;
    try {
      const { error: failureError } = await admin.rpc('fail_autonomy_service_design', {
        p_run_id: runId,
        p_error_message: message.slice(0, 2000),
      });
      if (failureError) console.error('[design-autonomy-service] failure persistence failed', failureError);
    } catch (failure) {
      console.error('[design-autonomy-service] failure persistence threw', failure);
    }
    return { status: 'failed' as const, error: message };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const body = await req.json();
    const serviceId = text(body.service_id, 100);
    const userId = text(body.user_id, 300);
    const instructions = text(body.instructions, 5000);
    if (!serviceId || !userId) return json({ error: 'service_id and user_id are required' }, 400);

    const { data: context, error: contextError } = await admin.rpc('get_autonomy_service_builder_context', {
      p_service_id: serviceId,
      p_user_id: userId,
    });
    if (contextError) return json({ error: contextError.message, code: contextError.code }, contextError.code === '42501' ? 403 : 400);

    const procedures = proceduresForDesign(array(object(context).procedures));
    const manifest = {
      serviceId,
      sourceIds: array(object(context).sources).map((value) => object(value).id),
      connectorIds: ['autonomy_cases', ...array(object(context).systems).map((value) => text(object(value).connector_id, 200)).filter(Boolean)],
      procedureContracts: procedures.map((procedure) => ({
        procedureId: procedure.id,
        procedureKey: procedure.procedureKey,
        contractId: procedure.invocationContract?.id ?? null,
        contractVersion: procedure.invocationContract?.version ?? null,
        contractStatus: procedure.invocationContract?.status ?? null,
      })),
      model,
      instructions: instructions || null,
      requestedAt: new Date().toISOString(),
      promptVersion,
    };
    const { data: runId, error: startError } = await admin.rpc('start_autonomy_service_design', {
      p_service_id: serviceId,
      p_input_manifest: manifest,
      p_user_id: userId,
    });
    if (startError) return json({ error: startError.message, code: startError.code }, 409);

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const heartbeat = setInterval(() => controller.enqueue(encoder.encode(' ')), 10_000);
        try {
          const result = await designRun(String(runId), object(context), instructions);
          controller.enqueue(encoder.encode(JSON.stringify({ run_id: runId, ...result, prompt_version: promptVersion, model })));
          controller.close();
        } catch (error) {
          controller.error(error);
        } finally {
          clearInterval(heartbeat);
        }
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[design-autonomy-service] request failed', error);
    return json({ error: error instanceof Error ? error.message : 'Service design could not be started.' }, 500);
  }
});