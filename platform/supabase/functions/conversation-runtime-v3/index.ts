import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import {
  contractFacts,
  loadPublishedProcedureContract,
  type RuntimeContractFact,
} from '../_shared/procedure-contract.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, serviceKey);

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers });
}

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function text(value: unknown) {
  return value === undefined || value === null ? '' : String(value).trim();
}

function firstValue(source: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }
  return undefined;
}

async function appendRuntimeEvent(sessionId: string, taskId: string, type: string, payload: Record<string, unknown>) {
  const { error } = await admin.from('conversation_events').insert({
    session_id: sessionId,
    task_id: taskId,
    event_type: type,
    payload,
  });
  if (error) console.warn('[conversation-runtime-v3] event write failed', type, error.message);
}

async function callRuntimeV2(body: Record<string, unknown>) {
  const response = await fetch(`${supabaseUrl}/functions/v1/conversation-runtime-v2`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({ error: `conversation-runtime-v2 returned HTTP ${response.status}` }));
  return { response, payload };
}

async function callMriRepairSearch(organizationId: string, facts: Record<string, unknown>) {
  const propertyReference = firstValue(facts, [
    'property.asset_id',
    'property.reference',
    'property.property_ref',
    'property.uprn',
  ]);
  if (!propertyReference) {
    throw new Error('A property reference must be resolved before MRI repair records can be retrieved.');
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/mri-housing-execute`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      organization_id: organizationId,
      direction: 'read',
      operation: 'repairs.search_jobs',
      inputs: {
        'property.asset_id': propertyReference,
        'repair.limit': 20,
      },
    }),
  });
  const payload = await response.json().catch(() => ({ error: `MRI Housing returned HTTP ${response.status}` }));
  if (!response.ok || payload?.error) throw new Error(payload?.error ?? `MRI Housing returned HTTP ${response.status}`);
  const jobs = object(object(payload?.data).repair).jobs;
  return Array.isArray(jobs) ? jobs.map((job) => object(job)) : [];
}

function repairOption(job: Record<string, unknown>) {
  const jobNumber = text(job.job_number);
  if (!jobNumber) return null;
  const description = text(job.description);
  const status = text(job.status);
  const target = text(job.target_at);
  const labelParts = [jobNumber ? `Repair ${jobNumber}` : '', description].filter(Boolean);
  const detailParts = [status, target ? `Target ${target.slice(0, 10)}` : ''].filter(Boolean);
  return {
    value: jobNumber,
    label: labelParts.join(' · ').slice(0, 180),
    description: detailParts.join(' · ').slice(0, 180) || undefined,
  };
}

function fallbackAllowed(fact: RuntimeContractFact) {
  return fact.acquisition?.fallback === 'ask';
}

async function connectorActionForFact(args: {
  organizationId: string;
  sessionId: string;
  taskId: string;
  facts: Record<string, unknown>;
  fact: RuntimeContractFact;
  originalAction: Record<string, unknown>;
  contractVersion?: number;
}) {
  const { organizationId, sessionId, taskId, facts, fact, originalAction, contractVersion } = args;
  const capabilityId = fact.acquisition?.capabilityId;
  if (!capabilityId) return originalAction;

  // Explicit allow-list. A capability is not executable in a resident journey
  // merely because it exists in the authoring catalogue.
  if (capabilityId !== 'mri.repairs.search' || fact.componentKey !== 'record_confirmation') return originalAction;

  await appendRuntimeEvent(sessionId, taskId, 'connector_interaction_started', {
    semanticKey: fact.key,
    capabilityId,
    contractVersion,
  });

  try {
    const jobs = await callMriRepairSearch(organizationId, facts);
    const options = jobs.map(repairOption).filter((option): option is NonNullable<ReturnType<typeof repairOption>> => Boolean(option));
    if (!options.length) {
      await appendRuntimeEvent(sessionId, taskId, 'connector_interaction_succeeded', {
        semanticKey: fact.key,
        capabilityId,
        resultCount: 0,
        contractVersion,
      });
      if (fallbackAllowed(fact)) return originalAction;
      throw new Error('No matching MRI repair records were returned for the resolved property.');
    }

    await appendRuntimeEvent(sessionId, taskId, 'connector_interaction_succeeded', {
      semanticKey: fact.key,
      capabilityId,
      resultCount: options.length,
      contractVersion,
    });

    return {
      ...originalAction,
      type: 'select_one',
      label: fact.label || 'Which repair is this about?',
      helpText: fact.helpText || 'Choose the repair that this request relates to.',
      options,
      connector: { id: 'mri_housing', capabilityId },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The connector interaction failed.';
    await appendRuntimeEvent(sessionId, taskId, 'connector_interaction_failed', {
      semanticKey: fact.key,
      capabilityId,
      reasonCode: 'connector_read_failed',
      contractVersion,
    });
    if (fallbackAllowed(fact)) return originalAction;
    throw new Error(message);
  }
}

async function persistTransformedActions(sessionId: string, taskId: string, actions: unknown[]) {
  const { data: row, error } = await admin
    .from('conversation_messages')
    .select('id, metadata')
    .eq('session_id', sessionId)
    .eq('direction', 'outbound')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !row?.id) return;
  const metadata = object(row.metadata);
  if (metadata.task_id && String(metadata.task_id) !== taskId) return;
  await admin.from('conversation_messages').update({ metadata: { ...metadata, ui_actions: actions } }).eq('id', row.id);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const body = await req.json() as Record<string, unknown>;
    const organizationId = text(body.organization_id);
    const serviceAreaSlug = text(body.service_area_slug);
    if (!organizationId || !serviceAreaSlug) return json({ error: 'organization_id and service_area_slug are required' }, 400);

    const { response, payload } = await callRuntimeV2(body);
    if (!response.ok || payload?.error) return json(payload, response.status);

    const actions = Array.isArray(payload?.ui_actions) ? payload.ui_actions : [];
    const sessionId = text(payload?.session_id);
    const taskId = text(payload?.task_id);
    const procedureKey = text(payload?.state?.procedure_key);
    if (!actions.length || !sessionId || !taskId || !procedureKey) return json(payload);

    const { data: area, error: areaError } = await admin
      .from('service_areas')
      .select('id')
      .eq('organization_id', organizationId)
      .eq('slug', serviceAreaSlug)
      .maybeSingle();
    if (areaError) throw areaError;
    if (!area?.id) return json(payload);

    const contractRow = await loadPublishedProcedureContract(admin, area.id, procedureKey);
    if (!contractRow) return json(payload);
    const factMap = new Map(contractFacts(contractRow.contract).map((fact) => [fact.key, fact]));

    const { data: task, error: taskError } = await admin
      .from('conversation_tasks')
      .select('facts')
      .eq('id', taskId)
      .maybeSingle();
    if (taskError) throw taskError;
    const facts = object(task?.facts);

    const transformed = [];
    for (const rawAction of actions) {
      const action = object(rawAction);
      const fact = factMap.get(text(action.id));
      transformed.push(fact
        ? await connectorActionForFact({
            organizationId,
            sessionId,
            taskId,
            facts,
            fact,
            originalAction: action,
            contractVersion: contractRow.contractVersion,
          })
        : action);
    }

    payload.ui_actions = transformed;
    await persistTransformedActions(sessionId, taskId, transformed);
    return json(payload);
  } catch (error) {
    console.error('[conversation-runtime-v3]', error);
    return json({ error: error instanceof Error ? error.message : 'Unexpected resident connector runtime error' }, 500);
  }
});
