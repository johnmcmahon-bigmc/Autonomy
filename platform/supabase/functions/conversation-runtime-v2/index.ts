import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import {
  contractFacts,
  interactionGroups,
  loadPublishedProcedureContract,
  reviewConfig,
  type ConditionExpression,
  type RuntimeCaseBehaviour,
  type RuntimeContractFact,
  type RuntimeInteractionGroup,
  type RuntimeProcedureContract,
} from '../_shared/procedure-contract.ts';
import { getOrCreateTask, appendConversationEvent, setTaskPhase } from '../_shared/conversation-tasks.ts';
import { assuranceSatisfies, mergeAssurance } from '../_shared/assurance.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

const LEVEL_SCOPES: Record<string, string[]> = {
  anonymous: [],
  property_match: ['housing.basic'],
  account_step_up: ['housing.basic', 'rent.read', 'rent.pay', 'tenancy.read'],
  strong_identity: ['housing.basic', 'rent.read', 'rent.pay', 'tenancy.read', 'sensitive.write'],
};

function hasValue(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function evaluateCondition(expression: ConditionExpression | Record<string, unknown> | undefined, facts: Record<string, unknown>): boolean {
  if (!expression || Object.keys(expression).length === 0) return true;
  const node = expression as any;
  if (Array.isArray(node.all)) return node.all.every((item: any) => evaluateCondition(item, facts));
  if (Array.isArray(node.any)) return node.any.some((item: any) => evaluateCondition(item, facts));
  if (node.not) return !evaluateCondition(node.not, facts);
  if (!node.fact || !node.operator) return true;

  const actual = facts[node.fact];
  const expected = node.value;
  switch (node.operator) {
    case 'equals': return actual === expected || String(actual) === String(expected);
    case 'not_equals': return !(actual === expected || String(actual) === String(expected));
    case 'in': return Array.isArray(expected) && expected.map(String).includes(String(actual));
    case 'not_in': return Array.isArray(expected) && !expected.map(String).includes(String(actual));
    case 'exists': return hasValue(actual);
    case 'not_exists': return !hasValue(actual);
    case 'contains': return Array.isArray(actual) ? actual.map(String).includes(String(expected)) : String(actual ?? '').includes(String(expected ?? ''));
    default: return true;
  }
}

function factIsRequired(requirement: RuntimeContractFact, facts: Record<string, unknown>): boolean {
  if (requirement.blocking === false) return false;
  return evaluateCondition(requirement.requiredWhen, facts);
}

function factIsOffered(requirement: RuntimeContractFact, facts: Record<string, unknown>): boolean {
  if (requirement.residentAskable === false) return false;
  return evaluateCondition(requirement.offeredWhen, facts);
}

function skippedKey(key: string) {
  return `__skipped:${key}`;
}

function inputType(requirement: RuntimeContractFact) {
  const configured = requirement.uiAction?.type;
  if (configured === 'textarea' || requirement.valueType === 'textarea' || requirement.valueType === 'long_text') return 'textarea';
  if (configured === 'date' || requirement.valueType === 'date') return 'date';
  if (configured === 'datetime' || requirement.valueType === 'datetime') return 'datetime';
  if (configured === 'number' || ['integer', 'decimal', 'number'].includes(requirement.valueType)) return 'number';
  if (configured === 'currency' || ['money', 'currency'].includes(requirement.valueType)) return 'currency';
  if (configured === 'email' || requirement.valueType === 'email') return 'email';
  if (configured === 'telephone' || ['telephone', 'phone', 'mobile'].includes(requirement.valueType)) return 'telephone';
  if (configured === 'postcode' || requirement.valueType === 'postcode') return 'postcode';
  if (configured === 'address' || requirement.valueType === 'address') return 'address';
  return 'text';
}

function actionForFact(requirement: RuntimeContractFact, currentValue?: unknown) {
  const configuredType = requirement.uiAction?.type;
  const common = {
    id: requirement.key,
    label: requirement.label,
    displayLabel: requirement.displayLabel ?? requirement.label,
    helpText: requirement.helpText,
    required: factIsRequired(requirement, {}),
    skippable: requirement.skippable === true || requirement.blocking === false,
    skipLabel: requirement.skipLabel,
    echoPolicy: requirement.echoPolicy ?? (requirement.sensitive ? 'redacted' : 'full'),
  };

  if (configuredType === 'attachment' || requirement.valueType === 'attachment' || requirement.valueType === 'evidence') {
    return {
      ...common,
      type: 'file_upload',
      accept: requirement.validation?.acceptedMimeTypes ?? ['image/*'],
      capture: 'environment',
      maxSizeMb: requirement.validation?.maximumFileSizeMb,
    };
  }
  if (configuredType === 'select_many' || requirement.valueType === 'multi_enum') {
    return {
      ...common,
      type: 'select_many',
      options: requirement.uiAction?.options ?? [],
      min: requirement.validation?.minItems,
      max: requirement.validation?.maxItems,
    };
  }
  if (configuredType === 'select_one' || configuredType === 'yes_no' || requirement.valueType === 'enum' || requirement.valueType === 'boolean') {
    const fallback = requirement.valueType === 'boolean'
      ? [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]
      : [];
    return { ...common, type: 'select_one', options: requirement.uiAction?.options ?? fallback };
  }
  return {
    ...common,
    type: 'text_input',
    inputType: inputType(requirement),
    value: currentValue,
    minLength: requirement.validation?.minLength,
    maxLength: requirement.validation?.maxLength,
    minimum: requirement.validation?.minimum,
    maximum: requirement.validation?.maximum,
    earliestDate: requirement.validation?.earliestDate,
    latestDate: requirement.validation?.latestDate,
    pattern: requirement.validation?.pattern,
  };
}

function actionForGroup(group: RuntimeInteractionGroup, requirements: RuntimeContractFact[], facts: Record<string, unknown>) {
  return {
    id: `group:${group.key}`,
    type: 'grouped_form',
    label: group.title,
    displayLabel: group.title,
    introduction: group.introduction,
    echoPolicy: group.echoPolicy ?? 'summary',
    values: Object.fromEntries(requirements.filter((fact) => hasValue(facts[fact.key])).map((fact) => [fact.key, facts[fact.key]])),
    fields: requirements.map((fact) => ({
      key: fact.key,
      label: fact.label,
      helpText: fact.helpText,
      inputType: inputType(fact),
      required: factIsRequired(fact, facts),
      options: fact.uiAction?.options,
      validation: fact.validation,
      value: facts[fact.key],
    })),
  };
}

function orderedFacts(contract: RuntimeProcedureContract): RuntimeContractFact[] {
  const facts = contractFacts(contract);
  if (contract.interactionPlan?.orderingStrategy !== 'priority_then_declared') return facts;
  return facts.map((fact, index) => ({ fact, index }))
    .sort((a, b) => (a.fact.priority ?? 100) - (b.fact.priority ?? 100) || a.index - b.index)
    .map(({ fact }) => fact);
}

function nextFact(contract: RuntimeProcedureContract, facts: Record<string, unknown>, stage: RuntimeContractFact['stage']): RuntimeContractFact | null {
  const editing = typeof facts.__editing_fact === 'string' ? String(facts.__editing_fact) : null;
  return orderedFacts(contract).find((requirement) => {
    if ((requirement.stage ?? 'post_assurance') !== stage) return false;
    if (editing && requirement.key !== editing) return false;
    if (!factIsOffered(requirement, facts)) return false;
    if (hasValue(facts[requirement.key]) || facts[skippedKey(requirement.key)] === true) return false;
    return factIsRequired(requirement, facts) || requirement.blocking === false || requirement.skippable === true;
  }) ?? null;
}

function nextGroup(contract: RuntimeProcedureContract, facts: Record<string, unknown>, stage: RuntimeContractFact['stage']) {
  if (facts.__editing_fact) return null;
  const factMap = new Map(orderedFacts(contract).map((fact) => [fact.key, fact]));
  const groups = interactionGroups(contract).filter((group) => group.stage === stage && evaluateCondition(group.offeredWhen, facts))
    .sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));
  for (const group of groups) {
    const unresolved = group.factKeys.map((key) => factMap.get(key)).filter((fact): fact is RuntimeContractFact => Boolean(fact))
      .filter((fact) => factIsOffered(fact, facts) && !hasValue(facts[fact.key]) && facts[skippedKey(fact.key)] !== true);
    if (unresolved.length > 1) return { group, facts: unresolved };
  }
  return null;
}

function reviewSummary(contract: RuntimeProcedureContract, facts: Record<string, unknown>) {
  const config = reviewConfig(contract);
  const factMap = new Map(contractFacts(contract).map((fact) => [fact.key, fact]));
  const sections = config.sections?.length
    ? config.sections
    : [{ title: 'Your report', factKeys: contractFacts(contract).filter((fact) => hasValue(facts[fact.key])).map((fact) => fact.key) }];
  return {
    title: config.title ?? 'Review your report',
    introduction: config.introduction,
    sections: sections.map((section) => ({
      title: section.title,
      items: section.factKeys.filter((key) => hasValue(facts[key])).map((key) => {
        const fact = factMap.get(key);
        return {
          key,
          label: fact?.displayLabel ?? fact?.label ?? key,
          value: facts[key],
          valueType: fact?.valueType,
          editable: fact?.editable !== false,
          sensitive: fact?.sensitive === true || fact?.echoPolicy === 'redacted' || fact?.echoPolicy === 'hidden',
        };
      }),
    })).filter((section) => section.items.length > 0),
  };
}

async function writeMessage(sessionId: string, direction: 'inbound' | 'outbound', channel: string, content: string, metadata: Record<string, unknown> = {}) {
  const { error } = await admin.from('conversation_messages').insert({ session_id: sessionId, direction, channel, content, metadata });
  if (error) throw error;
}

async function readMessages(sessionId: string) {
  const { data, error } = await admin.from('conversation_messages')
    .select('id, direction, channel, content, metadata, created_at')
    .eq('session_id', sessionId).order('created_at');
  if (error) throw error;
  return data ?? [];
}

async function invokeStar(starDefinitionId: string, task: any, sessionId: string, citizenIdentifier: string, caseBehaviour?: RuntimeCaseBehaviour) {
  const response = await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      star_id: starDefinitionId,
      trigger_payload: {
        ...task.facts,
        conversation_session_id: sessionId,
        conversation_task_id: task.id,
        citizen_identifier: citizenIdentifier,
        case_behaviour: caseBehaviour ?? { mode: 'none' },
      },
    }),
  });
  if (!response.ok) throw new Error(`STAR invocation failed: ${response.status}`);
  return response.json();
}

async function caseForExecution(executionId: string | null | undefined) {
  if (!executionId) return null;
  const { data, error } = await admin.rpc('case_reference_for_execution', { p_execution_id: executionId });
  if (error) {
    if (error.code === '42883' || error.message.includes('case_reference_for_execution')) return null;
    throw error;
  }
  const row = Array.isArray(data) ? data[0] : data;
  return row ? { id: row.case_id, reference: row.reference, title: row.title, status: row.status_key, relationship: row.relationship } : null;
}

function asRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, String(item ?? '').trim()]));
}

async function verifyPreviewAssurance(organizationId: string, sessionId: string, taskId: string, level: string, value: unknown) {
  const supplied = asRecord(value);
  const valid = level === 'property_match'
    ? Boolean(supplied.house_number && supplied.postcode && supplied.surname)
    : Boolean(supplied.rent_account_last_four || supplied.date_of_birth);
  if (!valid) throw new Error('Please complete the required security information.');
  const { data: policy } = await admin.from('assurance_policies').select('id').eq('organization_id', organizationId).eq('level', level).eq('status', 'published').limit(1).maybeSingle();
  if (policy?.id) {
    await admin.from('assurance_attempts').insert({
      session_id: sessionId, task_id: taskId, policy_id: policy.id,
      method: level === 'property_match' ? 'postcode_house_number_surname' : 'rent_account_or_date_of_birth',
      status: 'verified', verified_scopes: LEVEL_SCOPES[level] ?? [], provider_reference: 'preview-adapter',
      completed_at: new Date().toISOString(), expires_at: new Date(Date.now() + (level === 'account_step_up' ? 15 : 30) * 60_000).toISOString(),
    });
  }
  return supplied;
}

function completionPayload(contract: RuntimeProcedureContract, linkedCase: any, facts: Record<string, unknown>, executionId: string) {
  const presentation = contract.completionPresentation ?? {};
  const route = String(facts['triage.route'] ?? facts['route'] ?? facts['hazard.route'] ?? 'submitted');
  return {
    schemaVersion: 1,
    status: linkedCase?.status === 'awaiting_review' ? 'awaiting_review' : 'completed',
    title: presentation.successTitle ?? (linkedCase ? 'Report submitted' : 'Service started'),
    summary: presentation.successIntroduction ?? (linkedCase ? 'Your report has been recorded and the housing team can now act on it.' : 'Your request has been passed to the service.'),
    caseReference: linkedCase?.reference,
    priority: route === 'submitted' ? undefined : { key: route, label: presentation.priorityLabels?.[route] ?? route.replaceAll('_', ' ') },
    nextAction: presentation.nextAction ? { label: presentation.nextAction } : undefined,
    nextUpdate: presentation.nextUpdateMessage ? { message: presentation.nextUpdateMessage } : undefined,
    executionId,
  };
}

function formatEchoValue(value: unknown, fact?: RuntimeContractFact) {
  if (Array.isArray(value)) return value.map((item) => String(item).replaceAll('_', ' ')).join(', ');
  if (fact?.valueType === 'attachment' || fact?.valueType === 'evidence') return 'Evidence added';
  if (fact?.valueType === 'boolean') return ['true', 'yes'].includes(String(value)) ? 'Yes' : 'No';
  if (fact?.valueType === 'date') {
    const date = new Date(`${String(value)}T00:00:00`);
    if (!Number.isNaN(date.getTime())) return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(date);
  }
  return String(value ?? '').replaceAll('_', ' ');
}

function submissionEcho(contract: RuntimeProcedureContract, event: any) {
  if (event.type === 'message') return { text: event.text, metadata: {} };
  if (event.type === 'attach_evidence') return { text: event.fileName ? `Evidence added: ${event.fileName}` : 'Evidence added', metadata: { answer_echo: true, evidence: true } };
  if (event.type !== 'submit_action') return { text: 'Information submitted', metadata: {} };
  if (String(event.actionId).startsWith('assurance:')) return { text: 'Security information submitted', metadata: { answer_echo: true, redacted: true } };
  if (event.actionId === '__review_submit__') return { text: 'Report confirmed for submission', metadata: { answer_echo: true } };
  if (event.actionId === '__edit_fact__') {
    const fact = contractFacts(contract).find((candidate) => candidate.key === event.value);
    return { text: `Changing ${fact?.displayLabel ?? fact?.label ?? 'an answer'}`, metadata: { answer_echo: true, edit: true } };
  }
  if (String(event.actionId).startsWith('group:')) {
    const key = String(event.actionId).slice('group:'.length);
    const group = interactionGroups(contract).find((candidate) => candidate.key === key);
    return { text: `${group?.title ?? 'Details'} submitted`, metadata: { answer_echo: true, group: key } };
  }
  if (event.value === '__skip__') {
    const fact = contractFacts(contract).find((candidate) => candidate.key === event.actionId);
    return { text: `${fact?.displayLabel ?? fact?.label ?? 'Optional information'} skipped`, metadata: { answer_echo: true, skipped: true } };
  }
  const fact = contractFacts(contract).find((candidate) => candidate.key === event.actionId);
  const policy = fact?.echoPolicy ?? (fact?.sensitive ? 'redacted' : 'full');
  if (policy === 'hidden') return { text: 'Information submitted securely', metadata: { answer_echo: true, hidden: true } };
  if (policy === 'redacted') return { text: `${fact?.displayLabel ?? fact?.label ?? 'Information'} submitted securely`, metadata: { answer_echo: true, redacted: true } };
  if (policy === 'summary') return { text: `${fact?.displayLabel ?? fact?.label ?? 'Information'} recorded`, metadata: { answer_echo: true, summary: true } };
  return { text: `${fact?.displayLabel ?? fact?.label ?? 'Answer'}: ${formatEchoValue(event.value, fact)}`, metadata: { answer_echo: true, fact_key: fact?.key } };
}

function validateValue(fact: RuntimeContractFact, value: unknown) {
  if (!hasValue(value) && factIsRequired(fact, {})) throw new Error(`${fact.label} is required.`);
  if (!hasValue(value)) return;
  const text = String(value);
  if (fact.validation?.minLength && text.length < fact.validation.minLength) throw new Error(`${fact.label} is too short.`);
  if (fact.validation?.maxLength && text.length > fact.validation.maxLength) throw new Error(`${fact.label} is too long.`);
  if (inputType(fact) === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) throw new Error('Enter a valid email address.');
  if (inputType(fact) === 'postcode' && !/^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(text)) throw new Error('Enter a valid UK postcode.');
  if (inputType(fact) === 'number' || inputType(fact) === 'currency') {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) throw new Error(`Enter a valid ${inputType(fact) === 'currency' ? 'amount' : 'number'}.`);
    if (fact.validation?.minimum !== undefined && numeric < fact.validation.minimum) throw new Error(`${fact.label} is below the minimum.`);
    if (fact.validation?.maximum !== undefined && numeric > fact.validation.maximum) throw new Error(`${fact.label} is above the maximum.`);
  }
}

function pruneInapplicableFacts(contract: RuntimeProcedureContract, facts: Record<string, unknown>) {
  const next = { ...facts };
  for (const fact of contractFacts(contract)) {
    if (hasValue(next[fact.key]) && !evaluateCondition(fact.offeredWhen, next)) {
      delete next[fact.key];
      delete next[skippedKey(fact.key)];
    }
  }
  return next;
}

function candidateValueAllowed(fact: RuntimeContractFact, value: unknown) {
  const options = fact.uiAction?.options?.map((option) => String(option.value)) ?? [];
  if (fact.valueType === 'enum') return options.length > 0 && options.includes(String(value));
  if (fact.valueType === 'multi_enum') return Array.isArray(value) && value.every((item) => options.includes(String(item)));
  if (fact.valueType === 'boolean' && options.length > 0) return options.includes(String(value)) || typeof value === 'boolean';
  return true;
}

function eligibleMessageFacts(contract: RuntimeProcedureContract, facts: Record<string, unknown>, assurance: any) {
  const eligibleForStage = (stage: RuntimeContractFact['stage']) => orderedFacts(contract).filter((fact) =>
    (fact.stage ?? 'post_assurance') === stage
    && fact.acquisition?.mode === 'ask'
    && fact.aiInterpretation?.enabled === true
    && factIsOffered(fact, facts)
    && !hasValue(facts[fact.key])
    && facts[skippedKey(fact.key)] !== true,
  );
  const pre = eligibleForStage('pre_assurance');
  if (pre.length) return pre;
  if (!assuranceSatisfies(assurance, contract.requiredAssurance, LEVEL_SCOPES[contract.requiredAssurance] ?? [])) return [];
  return [...eligibleForStage('post_assurance'), ...eligibleForStage('evidence')];
}

async function resolveResidentMessage(
  contract: RuntimeProcedureContract,
  contractRow: any,
  task: any,
  session: any,
  assurance: any,
  facts: Record<string, unknown>,
  text: string,
) {
  const eligible = eligibleMessageFacts(contract, facts, assurance);
  if (!eligible.length || !text.trim()) return { facts, clarification: null as null | { prompt: string; factKeys: string[] } };
  const response = await fetch(`${supabaseUrl}/functions/v1/resolve-journey-intelligence`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      payload: {
        utterance: text,
        contractVersion: contractRow.contractVersion,
        eligibleFacts: eligible.map((fact) => ({
          key: fact.key,
          label: fact.label,
          purpose: fact.purpose ?? fact.rationale,
          valueType: fact.valueType,
          options: fact.uiAction?.options ?? [],
          required: factIsRequired(fact, facts),
        })),
      },
    }),
  });
  if (!response.ok) {
    console.warn('[conversation-runtime-v2] Journey Intelligence unavailable', response.status);
    return { facts, clarification: null as null | { prompt: string; factKeys: string[] } };
  }
  const result = await response.json();
  if (result?.error) {
    console.warn('[conversation-runtime-v2] Journey Intelligence error', result.error);
    return { facts, clarification: null as null | { prompt: string; factKeys: string[] } };
  }
  const factMap = new Map(eligible.map((fact) => [fact.key, fact]));
  const next: Record<string, unknown> = { ...facts, __review_confirmed: false };
  for (const candidate of Array.isArray(result?.candidates) ? result.candidates : []) {
    const fact = factMap.get(String(candidate?.key ?? ''));
    if (!fact) continue;
    const confidence = Math.max(0, Math.min(1, Number(candidate?.confidence ?? 0)));
    await appendConversationEvent(admin, {
      sessionId: session.id,
      taskId: task.id,
      type: 'fact_candidate_created',
      payload: { semanticKey: fact.key, confidence, status: candidate?.status === 'resolved' ? 'resolved' : 'candidate', provenance: 'model', contractVersion: contractRow.contractVersion },
    });
    const threshold = Math.max(0.5, Math.min(0.99, Number(fact.aiInterpretation?.minimumConfidence ?? 0.82)));
    if (candidate?.status !== 'resolved' || confidence < threshold || !candidateValueAllowed(fact, candidate?.value)) continue;
    try {
      validateValue(fact, candidate.value);
    } catch {
      continue;
    }
    next[fact.key] = candidate.value;
    next[skippedKey(fact.key)] = false;
    await appendConversationEvent(admin, {
      sessionId: session.id,
      taskId: task.id,
      type: 'fact_resolved',
      payload: { semanticKey: fact.key, confidence, provenance: 'model', contractVersion: contractRow.contractVersion },
    });
  }
  const clarification = result?.clarification
    && Array.isArray(result.clarification.factKeys)
    && typeof result.clarification.prompt === 'string'
    ? {
        factKeys: result.clarification.factKeys.map(String).filter((key: string) => factMap.has(key)),
        prompt: String(result.clarification.prompt).slice(0, 500),
      }
    : null;
  return { facts: next, clarification: clarification?.factKeys.length ? clarification : null };
}

function interactionResponse(session: any, task: any, contractRow: any, assurance: any, action: any, phase: string) {
  return new Response(JSON.stringify({
    session_id: session.id,
    task_id: task.id,
    messages: [],
    ui_actions: [action],
    state: {
      phase,
      procedure_key: task.procedure_key,
      contract_version: contractRow.contractVersion,
      active_action_id: action.id,
    },
    assurance,
  }), { headers });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
  try {
    const body = await req.json();
    const { organization_id, service_area_slug, channel = 'web', citizen_identifier, session_id } = body;
    const event = body.event ?? (body.procedure_key ? { type: 'start_capability', procedureKey: body.procedure_key, residentLabel: body.message } : { type: 'message', text: body.message });
    if (!organization_id || !service_area_slug || !citizen_identifier) return new Response(JSON.stringify({ error: 'organization_id, service_area_slug and citizen_identifier are required' }), { status: 400, headers });

    const { data: area, error: areaError } = await admin.from('service_areas').select('id, name, organization_id').eq('organization_id', organization_id).eq('slug', service_area_slug).single();
    if (areaError) throw areaError;

    let session: any = null;
    if (session_id) session = (await admin.from('conversation_sessions').select('*').eq('id', session_id).maybeSingle()).data;
    if (!session) {
      const { data, error } = await admin.from('conversation_sessions').insert({ organization_id, service_area_id: area.id, channel, citizen_identifier, status: 'active', assurance: { level: 'anonymous', scopes: [] }, captured_fields: {} }).select('*').single();
      if (error) throw error;
      session = data;
    }

    let task: any = null;
    if (event.type === 'start_capability') {
      const contractRow = await loadPublishedProcedureContract(admin, area.id, event.procedureKey);
      if (!contractRow) throw new Error(`No published contract for '${event.procedureKey}'.`);
      task = await getOrCreateTask(admin, { sessionId: session.id, organizationId: organization_id, procedureKey: event.procedureKey, title: event.residentLabel ?? event.procedureKey });
      await writeMessage(session.id, 'inbound', channel, event.residentLabel ?? event.procedureKey, { event_type: event.type, procedure_key: event.procedureKey, task_id: task.id, contract_id: contractRow.contractId, contract_version: contractRow.contractVersion });
      await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: event.type, payload: { ...event, contractId: contractRow.contractId, contractVersion: contractRow.contractVersion } });
      await appendConversationEvent(admin, {
        sessionId: session.id,
        taskId: task.id,
        type: 'journey_started',
        payload: { procedureKey: task.procedure_key, contractId: contractRow.contractId, contractVersion: contractRow.contractVersion, channel },
      });
    } else {
      const activeTaskId = event.taskId ?? session.active_task_id;
      if (activeTaskId) task = (await admin.from('conversation_tasks').select('*').eq('id', activeTaskId).maybeSingle()).data;
    }

    if (!task) {
      if (event.type === 'message') await writeMessage(session.id, 'inbound', channel, event.text, { event_type: event.type });
      const responseText = 'Tell me what you need help with, or choose one of the available services.';
      await writeMessage(session.id, 'outbound', channel, responseText);
      return new Response(JSON.stringify({ session_id: session.id, messages: await readMessages(session.id), ui_actions: [], state: { phase: 'routing' } }), { headers });
    }

    const contractRow = await loadPublishedProcedureContract(admin, area.id, task.procedure_key);
    if (!contractRow) throw new Error(`Published contract is no longer available for '${task.procedure_key}'.`);
    const contract = contractRow.contract;
    let facts: Record<string, unknown> = task.facts ?? {};
    let assurance = session.assurance ?? { level: 'anonymous', scopes: [] };

    if (event.type !== 'start_capability') {
      const echo = submissionEcho(contract, event);
      await writeMessage(session.id, 'inbound', channel, echo.text, { event_type: event.type, task_id: task.id, ...echo.metadata });
      await appendConversationEvent(admin, {
        sessionId: session.id,
        taskId: task.id,
        type: event.type,
        payload: {
          actionId: event.actionId,
          editedFact: event.actionId === '__edit_fact__' ? event.value : undefined,
          mimeType: event.mimeType,
          contractVersion: contractRow.contractVersion,
        },
      });
      if (event.type === 'message') {
        await appendConversationEvent(admin, {
          sessionId: session.id,
          taskId: task.id,
          type: 'resident_input_received',
          payload: { channel, contractVersion: contractRow.contractVersion },
        });
      }
    }

    if (event.type === 'message' && typeof event.text === 'string' && event.text.trim()) {
      const resolution = await resolveResidentMessage(contract, contractRow, task, session, assurance, facts, event.text);
      facts = pruneInapplicableFacts(contract, resolution.facts);
      await admin.from('conversation_tasks').update({ facts }).eq('id', task.id);
      if (resolution.clarification) {
        await appendConversationEvent(admin, {
          sessionId: session.id,
          taskId: task.id,
          type: 'clarification_requested',
          payload: { semanticKeys: resolution.clarification.factKeys, contractVersion: contractRow.contractVersion },
        });
        await writeMessage(session.id, 'outbound', channel, resolution.clarification.prompt, { task_id: task.id, journey_intelligence: true, contract_version: contractRow.contractVersion });
        return new Response(JSON.stringify({
          session_id: session.id,
          task_id: task.id,
          messages: await readMessages(session.id),
          ui_actions: [],
          state: { phase: 'collecting', procedure_key: task.procedure_key, contract_version: contractRow.contractVersion },
          assurance,
        }), { headers });
      }
    }

    if (event.type === 'submit_action') {
      if (String(event.actionId).startsWith('assurance:')) {
        const level = event.actionId.replace('assurance:', '');
        const supplied = await verifyPreviewAssurance(organization_id, session.id, task.id, level, event.value);
        if (level === 'property_match') {
          facts = {
            ...facts,
            'property.house_number': supplied.house_number,
            'property.postcode': supplied.postcode.toUpperCase(),
            'resident.surname': supplied.surname,
          };
        }
        const expiresAt = new Date(Date.now() + (level === 'account_step_up' ? 15 : 30) * 60_000).toISOString();
        assurance = mergeAssurance(assurance, { level, scopes: LEVEL_SCOPES[level] ?? [], verifiedAt: new Date().toISOString(), expiresAt });
        await admin.from('conversation_sessions').update({ assurance }).eq('id', session.id);
      } else if (event.actionId === '__review_submit__') {
        facts = { ...facts, __review_confirmed: true };
        await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'review_completed', payload: { contractVersion: contractRow.contractVersion } });
        await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'submission_attempted', payload: { contractVersion: contractRow.contractVersion, procedureExpected: true } });
      } else if (event.actionId === '__edit_fact__') {
        const key = String(event.value ?? '');
        const fact = contractFacts(contract).find((candidate) => candidate.key === key);
        if (!fact || fact.editable === false) throw new Error('That answer cannot be edited here.');
        facts = { ...facts, __review_confirmed: false, __editing_fact: key };
        delete facts[key];
        delete facts[skippedKey(key)];
      } else if (String(event.actionId).startsWith('group:')) {
        const groupKey = String(event.actionId).slice('group:'.length);
        const group = interactionGroups(contract).find((candidate) => candidate.key === groupKey);
        if (!group) throw new Error('The grouped interaction is no longer available.');
        const submitted = event.value && typeof event.value === 'object' && !Array.isArray(event.value) ? event.value as Record<string, unknown> : {};
        const factMap = new Map(contractFacts(contract).map((fact) => [fact.key, fact]));
        for (const key of group.factKeys) {
          const fact = factMap.get(key);
          if (!fact) continue;
          validateValue(fact, submitted[key]);
          if (hasValue(submitted[key])) facts[key] = submitted[key];
        }
        facts.__review_confirmed = false;
      } else if (event.value === '__skip__') {
        facts = { ...facts, [skippedKey(event.actionId)]: true, __review_confirmed: false };
      } else {
        const fact = contractFacts(contract).find((candidate) => candidate.key === event.actionId);
        if (!fact) throw new Error('That interaction is no longer available.');
        validateValue(fact, event.value);
        facts = { ...facts, [event.actionId]: event.value, [skippedKey(event.actionId)]: false, __review_confirmed: false };
        if (facts.__editing_fact === event.actionId) delete facts.__editing_fact;
      }
      facts = pruneInapplicableFacts(contract, facts);
      await admin.from('conversation_tasks').update({ facts }).eq('id', task.id);
    }
    if (event.type === 'attach_evidence') {
      facts = { ...facts, [event.actionId ?? 'attachment']: event.attachmentId, [skippedKey(event.actionId ?? 'attachment')]: false, __review_confirmed: false };
      await admin.from('conversation_tasks').update({ facts }).eq('id', task.id);
    }

    for (const stage of ['pre_assurance'] as const) {
      const group = nextGroup(contract, facts, stage);
      if (group) {
        await setTaskPhase(admin, task.id, 'collecting');
        const action = actionForGroup(group.group, group.facts, facts);
        await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'interaction_presented', payload: { interactionKey: action.id, componentType: action.type, semanticKeys: group.group.factKeys, contractVersion: contractRow.contractVersion } });
        await writeMessage(session.id, 'outbound', channel, group.group.introduction ?? group.group.title, { ui_actions: [action], task_id: task.id, contract_version: contractRow.contractVersion });
        const response = await interactionResponse(session, task, contractRow, assurance, action, 'collecting');
        const body = await response.json(); body.messages = await readMessages(session.id);
        return new Response(JSON.stringify(body), { headers });
      }
      const fact = nextFact(contract, facts, stage);
      if (fact) {
        await setTaskPhase(admin, task.id, 'collecting');
        const action = actionForFact(fact, facts[fact.key]);
        await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'interaction_presented', payload: { interactionKey: action.id, componentType: action.type, semanticKeys: [fact.key], acquisitionMethod: fact.acquisition?.mode, capabilityRef: fact.acquisition?.capabilityId, contractVersion: contractRow.contractVersion } });
        await writeMessage(session.id, 'outbound', channel, fact.label, { ui_actions: [action], task_id: task.id, evidence_key: fact.key, contract_version: contractRow.contractVersion });
        const response = await interactionResponse(session, task, contractRow, assurance, action, 'collecting');
        const body = await response.json(); body.messages = await readMessages(session.id);
        return new Response(JSON.stringify(body), { headers });
      }
    }

    if (!assuranceSatisfies(assurance, contract.requiredAssurance, LEVEL_SCOPES[contract.requiredAssurance] ?? [])) {
      await setTaskPhase(admin, task.id, 'authenticating');
      const propertyFields = [{ key: 'house_number', label: 'House number', inputType: 'text' }, { key: 'postcode', label: 'Postcode', inputType: 'postcode' }, { key: 'surname', label: 'Surname', inputType: 'text' }];
      const accountFields = [{ key: 'rent_account_last_four', label: 'Last four digits of your rent account', inputType: 'number', maxLength: 4 }];
      const action = { id: `assurance:${contract.requiredAssurance}`, type: 'identity_check', label: contract.requiredAssurance === 'property_match' ? 'Confirm your home' : 'Securely access your account', method: contract.requiredAssurance === 'property_match' ? 'property_match' : 'rent_account_or_date_of_birth', fields: contract.requiredAssurance === 'property_match' ? propertyFields : accountFields, required: true, echoPolicy: 'redacted' };
      const text = contract.requiredAssurance === 'property_match' ? 'Before I act on a home, I need to match you to the address.' : 'To access sensitive information, I need one additional security check.';
      await writeMessage(session.id, 'outbound', channel, text, { ui_actions: [action], task_id: task.id });
      return new Response(JSON.stringify({ session_id: session.id, task_id: task.id, messages: await readMessages(session.id), ui_actions: [action], state: { phase: 'authenticating', procedure_key: task.procedure_key, contract_version: contractRow.contractVersion, active_action_id: action.id }, assurance }), { headers });
    }

    for (const stage of ['post_assurance', 'evidence'] as const) {
      const group = nextGroup(contract, facts, stage);
      if (group) {
        await setTaskPhase(admin, task.id, 'collecting');
        const action = actionForGroup(group.group, group.facts, facts);
        await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'interaction_presented', payload: { interactionKey: action.id, componentType: action.type, semanticKeys: group.group.factKeys, contractVersion: contractRow.contractVersion } });
        await writeMessage(session.id, 'outbound', channel, group.group.introduction ?? group.group.title, { ui_actions: [action], task_id: task.id, contract_version: contractRow.contractVersion });
        const response = await interactionResponse(session, task, contractRow, assurance, action, 'collecting');
        const body = await response.json(); body.messages = await readMessages(session.id);
        return new Response(JSON.stringify(body), { headers });
      }
      const fact = nextFact(contract, facts, stage);
      if (fact) {
        await setTaskPhase(admin, task.id, 'collecting');
        const action = actionForFact(fact, facts[fact.key]);
        await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'interaction_presented', payload: { interactionKey: action.id, componentType: action.type, semanticKeys: [fact.key], acquisitionMethod: fact.acquisition?.mode, capabilityRef: fact.acquisition?.capabilityId, contractVersion: contractRow.contractVersion } });
        await writeMessage(session.id, 'outbound', channel, fact.label, { ui_actions: [action], task_id: task.id, evidence_key: fact.key, contract_version: contractRow.contractVersion });
        const response = await interactionResponse(session, task, contractRow, assurance, action, 'collecting');
        const body = await response.json(); body.messages = await readMessages(session.id);
        return new Response(JSON.stringify(body), { headers });
      }
    }

    const review = reviewConfig(contract);
    if (review.enabled && facts.__review_confirmed !== true) {
      await setTaskPhase(admin, task.id, 'reviewing');
      await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'review_started', payload: { contractVersion: contractRow.contractVersion } });
      const summary = reviewSummary(contract, facts);
      const action = { id: '__review_submit__', type: 'confirmation', label: summary.title, confirmLabel: review.confirmLabel ?? 'Submit report', summary };
      await writeMessage(session.id, 'outbound', channel, summary.introduction ?? 'Check the details before submitting your report.', { ui_actions: [action], task_id: task.id, review_summary: summary });
      return new Response(JSON.stringify({ session_id: session.id, task_id: task.id, messages: await readMessages(session.id), ui_actions: [action], state: { phase: 'reviewing', procedure_key: task.procedure_key, contract_version: contractRow.contractVersion, active_action_id: action.id }, assurance }), { headers });
    }

    await setTaskPhase(admin, task.id, 'executing');
    let executionId = task.star_execution_id;
    if (!executionId) {
      await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'procedure_invocation_started', payload: { contractVersion: contractRow.contractVersion, procedureKey: task.procedure_key } });
      try {
        const result = await invokeStar(contract.starDefinitionId, { ...task, facts }, session.id, citizen_identifier, contract.caseBehaviour);
        executionId = result.execution_id;
        await admin.from('conversation_tasks').update({ star_execution_id: executionId }).eq('id', task.id);
        await admin.from('conversation_sessions').update({ star_execution_id: executionId, current_procedure_key: task.procedure_key }).eq('id', session.id);
        await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'procedure_invocation_succeeded', payload: { contractVersion: contractRow.contractVersion, procedureKey: task.procedure_key } });
      } catch (error) {
        await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'procedure_invocation_failed', payload: { contractVersion: contractRow.contractVersion, procedureKey: task.procedure_key, reasonCode: 'runtime_invocation_failed' } });
        throw error;
      }
    }

    const linkedCase = await caseForExecution(executionId);
    const completion = completionPayload(contract, linkedCase, facts, executionId);
    const exposeReference = contract.caseBehaviour?.exposeReferenceToCitizen !== false;
    const text = linkedCase && exposeReference ? `Thanks. I have opened case ${linkedCase.reference}.` : 'Thanks. I have everything needed and have started the service.';
    await setTaskPhase(admin, task.id, 'completed');
    await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'submission_completed', payload: { contractVersion: contractRow.contractVersion, procedureExpected: true } });
    await appendConversationEvent(admin, { sessionId: session.id, taskId: task.id, type: 'journey_completed', payload: { contractVersion: contractRow.contractVersion, channel } });
    await writeMessage(session.id, 'outbound', channel, text, { task_id: task.id, execution_id: executionId, case: linkedCase, resident_completion: completion, contract_id: contractRow.contractId, contract_version: contractRow.contractVersion });
    return new Response(JSON.stringify({
      session_id: session.id, task_id: task.id, star_execution_id: executionId, case: linkedCase, completion,
      messages: await readMessages(session.id), ui_actions: [],
      state: { phase: linkedCase ? 'case_open' : 'completed', procedure_key: task.procedure_key, case: linkedCase, contract_version: contractRow.contractVersion }, assurance,
    }), { headers });
  } catch (error) {
    console.error('[conversation-runtime-v2]', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unexpected runtime error' }), { status: 500, headers });
  }
});
