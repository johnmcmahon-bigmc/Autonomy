import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import {
  MAXIMUM_REPORTING_JOBS,
  REPORTING_CORPUS_OPERATION,
  appointmentsOf,
  buildReportingCorpus,
  rawAppointmentId,
  rawAssetId,
  rawJobNumber,
  selectJobsForPeriod,
  type EvidenceOutcome,
  type RawRecord,
} from '../_shared/mri-reporting-corpus.ts';


const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(supabaseUrl, serviceRoleKey);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function b64ToBytes(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function decrypt(value: string) {
  const encodedKey = Deno.env.get('ENCRYPTION_KEY');
  if (!encodedKey) throw new Error('Secure credential storage is not configured.');
  const [ivEncoded, cipherEncoded] = value.split(':');
  if (!ivEncoded || !cipherEncoded) throw new Error('Stored MRI credential is not encrypted correctly.');
  const key = await crypto.subtle.importKey('raw', b64ToBytes(encodedKey), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBytes(ivEncoded) },
    key,
    b64ToBytes(cipherEncoded),
  );
  return new TextDecoder().decode(plain);
}

function required(inputs: Record<string, unknown>, key: string) {
  const value = inputs[key];
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new Error(`MRI capability requires ${key}.`);
  }
  return String(value);
}

function clean(value: unknown) {
  return value === undefined || value === null || value === '' ? undefined : value;
}

function canonicalJob(raw: Record<string, unknown>) {
  return {
    job_number: raw.AccuServJobNo ?? raw.JobNo ?? raw.JobNumber ?? raw.id ?? null,
    status: raw.Status ?? raw.JobStatus ?? null,
    contract: raw.ExternalContract ?? raw.Contract ?? null,
    priority: raw.Priority ?? null,
    asset_id: raw.AssetId ?? raw.AssetID ?? raw.PropertyId ?? null,
    description: raw.JobDescription ?? raw.Description ?? null,
    category: raw.JobCategory ?? raw.Category ?? null,
    trade: raw.PrincipleTrade ?? raw.PrincipalTrade ?? raw.Trade ?? null,
    logged_at: raw.RecordedDateTime ?? raw.LoggedDate ?? raw.ReportedDate ?? raw.CreatedDate ?? null,
    target_at: raw.TargetDateTime ?? null,
    completed_at: raw.CompletedDateTime ?? raw.CompletedDate ?? null,
    client: raw.Client ?? null,
    location: raw.JobLocation ?? null,
    booked_by: raw.BookedBy ?? null,
    appointments: Array.isArray(raw.Appointments) ? raw.Appointments : [],
  };
}

/** MRI writes 1753/01/01 as its null date sentinel. */
const NULL_DATE = /^1753[/-]01[/-]01/;

/** Plain numbered visits are investigations; every other action is follow-on work. */
function canonicalAppointment(job: ReturnType<typeof canonicalJob>, raw: Record<string, unknown>) {
  const action = String(raw.ActionRequired ?? raw.Action ?? '').trim();
  const isVisit = /^(first|second|third|fourth|fifth|sixth|\d+(?:st|nd|rd|th)?)\s+visit$/i.test(action);
  const slot = String(raw.Slot ?? raw.SlotName ?? raw.TimeSlot ?? [raw.AppointmentSlot, raw.SlotStart, raw.SlotEnd].filter(Boolean).join(' ')).trim();
  const operative = String(raw.Operative ?? raw.OperativeName ?? raw.AssignedName ?? '').trim();
  const status = String(raw.Status ?? raw.AppointmentStatus ?? '').trim().toLowerCase();
  const result = String(raw.ResultSummary ?? raw.Result ?? '').trim();
  const arrived = String(raw.ArrivedDateTime ?? '').trim();
  const date = String(raw.AppointmentDateTime ?? raw.AppointmentDate ?? raw.ScheduledStart ?? raw.date ?? '').slice(0, 10);

  const attended = Boolean(result) || (Boolean(arrived) && !NULL_DATE.test(arrived)) || status === 'complete';
  const unallocated = /^pending/i.test(slot) || /^10\.admin$/i.test(operative) || !operative;
  const availabilityState = attended
    ? 'attended'
    : status === 'open'
      ? (unallocated ? 'open_unallocated' : 'open_scheduled')
      : 'unknown';

  return {
    job_number: job.job_number,
    appointment_id: raw.JEK ?? raw.AppointmentId ?? raw.EventNo ?? null,
    status: raw.Status ?? raw.AppointmentStatus ?? null,
    slot: slot || null,
    appointment_at: raw.AppointmentDateTime ?? raw.AppointmentDate ?? raw.ScheduledStart ?? raw.date ?? null,
    action_required: action || null,
    classification: action ? (isVisit ? 'investigation' : 'follow_on_work') : 'unclassified',
    trade: raw.Trade ?? raw.PrincipleTrade ?? job.trade ?? null,
    operative: operative || null,
    problem_detail: raw.ProblemDetail ?? raw.Description ?? null,
    property_asset_id: job.asset_id,
    availability_state: availabilityState,
    is_future: Boolean(date) && date > new Date().toISOString().slice(0, 10),
    unallocated,
  };
}


async function loadConnection(organizationId: string) {
  const { data: connection, error } = await admin
    .from('public_sector_connector_connections')
    .select('id, connection_name, environment, connection_data, status')
    .eq('organization_id', organizationId)
    .eq('connector_id', 'mri_housing')
    .eq('is_default', true)
    .maybeSingle();
  if (error) throw error;
  if (!connection || connection.status !== 'connected') {
    throw new Error('MRI Housing is not configured for this organisation. Configure it from Connectors before running this procedure.');
  }
  const { data: rows, error: secretError } = await admin
    .from('public_sector_connector_secret_values')
    .select('secret_key, encrypted_value')
    .eq('connection_id', connection.id);
  if (secretError) throw secretError;
  const secrets: Record<string, string> = {};
  for (const row of rows ?? []) secrets[row.secret_key] = await decrypt(row.encrypted_value);
  if (!secrets.auth_key || !secrets.username || !secrets.password) {
    throw new Error('MRI Housing credentials are incomplete. Reconnect the integration.');
  }
  return {
    id: connection.id as string,
    name: connection.connection_name as string,
    environment: connection.environment as string,
    baseUrl: String((connection.connection_data as Record<string, unknown>)?.base_url ?? '').replace(/\/$/, ''),
    authKey: secrets.auth_key.replace(/^bearer\s+/i, ''),
    username: secrets.username,
    password: secrets.password,
  };
}

async function mriRequest(
  connection: Awaited<ReturnType<typeof loadConnection>>,
  path: string,
  method: 'GET' | 'POST',
  body?: unknown,
) {
  const transient = new Set([408, 425, 429, 500, 502, 503, 504]);
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    try {
      const response = await fetch(`${connection.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${connection.authKey}`,
          User: connection.username,
          Password: connection.password,
          'Content-Type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      let parsed: unknown = text;
      if (text) {
        try { parsed = JSON.parse(text); } catch { /* retain text */ }
      }
      if (response.ok) return { status: response.status, data: parsed };
      const detail = typeof parsed === 'string' ? parsed : JSON.stringify(parsed);
      const error = new Error(`MRI Housing returned HTTP ${response.status}${detail ? `: ${detail.slice(0, 500)}` : ''}`);
      if (!transient.has(response.status) || attempt === 2) throw error;
      lastError = error;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt === 2) throw lastError;
    } finally {
      clearTimeout(timeout);
    }
    await new Promise((resolve) => setTimeout(resolve, 300 * 2 ** attempt));
  }
  throw lastError ?? new Error('MRI Housing request failed.');
}

type QueryFilter = { field?: string; operator?: string; value?: unknown };
type ExecuteRequest = {
  organization_id?: string;
  direction?: 'read' | 'write';
  operation?: string;
  inputs?: Record<string, unknown>;
  execution_id?: string;
  node_id?: string;
};

function rowsFromPayload(payload: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(payload)) return payload as Array<Record<string, unknown>>;
  if (!payload || typeof payload !== 'object') return [];
  const value = payload as Record<string, unknown>;
  for (const key of ['Jobs', 'Items', 'Results', 'jobs', 'items', 'results']) {
    if (Array.isArray(value[key])) return value[key] as Array<Record<string, unknown>>;
  }
  return [];
}

function list(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => String(item).trim()).filter(Boolean)
    : String(value ?? '').split(',').map((item) => item.trim()).filter(Boolean);
}

function startDate(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const exact = value.match(/^\d{4}-\d{2}-\d{2}$/);
    if (exact) return value;
    const relative = value.match(/(?:last|previous)\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)/i);
    if (relative) value = { amount: Number(relative[1]), unit: relative[2] };
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const amount = Number(record.amount ?? 0);
    const unit = String(record.unit ?? 'days').toLowerCase();
    if (!amount) return null;
    const date = new Date();
    if (unit.startsWith('year')) date.setFullYear(date.getFullYear() - amount);
    else if (unit.startsWith('month')) date.setMonth(date.getMonth() - amount);
    else if (unit.startsWith('week')) date.setDate(date.getDate() - amount * 7);
    else date.setDate(date.getDate() - amount);
    return date.toISOString().slice(0, 10);
  }
  return null;
}

function matchesFilter(job: ReturnType<typeof canonicalJob>, filter: QueryFilter) {
  const operator = String(filter.operator ?? 'equals');
  let actual: unknown;
  switch (filter.field) {
    case 'property.asset_id':
    case 'property.uprn': actual = job.asset_id; break;
    case 'repair.job_number': actual = job.job_number; break;
    case 'repair.status': actual = job.status; break;
    case 'repair.priority': actual = job.priority; break;
    case 'repair.description': actual = `${job.description ?? ''} ${job.category ?? ''} ${job.trade ?? ''}`; break;
    case 'repair.reported_at': actual = job.logged_at; break;
    case 'repair.completed_at': actual = job.completed_at; break;
    default: return true;
  }

  const actualText = String(actual ?? '').toLowerCase();
  const values = list(filter.value).map((item) => item.toLowerCase());
  if (operator === 'equals') return actualText === String(filter.value ?? '').toLowerCase();
  if (operator === 'not_equals') return actualText !== String(filter.value ?? '').toLowerCase();
  if (operator === 'contains') return actualText.includes(String(filter.value ?? '').toLowerCase());
  if (operator === 'contains_any') return values.some((value) => actualText.includes(value));
  if (operator === 'in') return values.includes(actualText);
  if (operator === 'not_in') return !values.includes(actualText);
  if (operator === 'is_known') return Boolean(actualText);
  if (operator === 'is_unknown') return !actualText;
  if (operator === 'within_previous') {
    const since = startDate(filter.value);
    return !since || String(actual ?? '').slice(0, 10) >= since;
  }
  if (operator === 'after') return actualText >= String(filter.value ?? '').slice(0, 10);
  if (operator === 'before') return actualText <= String(filter.value ?? '').slice(0, 10);
  return true;
}

function matchesAppointmentFilter(appointment: ReturnType<typeof canonicalAppointment>, filter: QueryFilter) {
  const operator = String(filter.operator ?? 'equals');
  let actual: unknown;
  switch (filter.field) {
    case 'appointment.id': actual = appointment.appointment_id; break;
    case 'appointment.status': actual = appointment.status; break;
    case 'appointment.slot': actual = appointment.slot; break;
    case 'appointment.date': actual = appointment.appointment_at; break;
    case 'appointment.action_required': actual = appointment.action_required; break;
    case 'appointment.classification': actual = appointment.classification; break;
    case 'appointment.trade': actual = appointment.trade; break;
    case 'appointment.operative': actual = appointment.operative; break;
    case 'appointment.problem_detail': actual = appointment.problem_detail; break;
    case 'appointment.availability_state': actual = appointment.availability_state; break;
    case 'appointment.is_future': actual = appointment.is_future; break;
    case 'appointment.unallocated': actual = appointment.unallocated; break;
    default: return true;
  }

  const actualText = String(actual ?? '').toLowerCase();
  const values = list(filter.value).map((item) => item.toLowerCase());
  if (operator === 'equals') return actualText === String(filter.value ?? '').toLowerCase();
  if (operator === 'not_equals') return actualText !== String(filter.value ?? '').toLowerCase();
  if (operator === 'contains') return actualText.includes(String(filter.value ?? '').toLowerCase());
  if (operator === 'contains_any') return values.some((value) => actualText.includes(value));
  if (operator === 'in') return values.includes(actualText);
  if (operator === 'not_in') return !values.includes(actualText);
  if (operator === 'is_known') return Boolean(actualText);
  if (operator === 'is_unknown') return !actualText;
  if (operator === 'within_previous') {
    const since = startDate(filter.value);
    return !since || String(actual ?? '').slice(0, 10) >= since;
  }
  if (operator === 'after') return actualText >= String(filter.value ?? '').slice(0, 10);
  if (operator === 'before') return actualText <= String(filter.value ?? '').slice(0, 10);
  return true;
}

async function enrichJob(
  connection: Awaited<ReturnType<typeof loadConnection>>,
  job: ReturnType<typeof canonicalJob>,
  include: string[],
) {
  const jobNumber = String(job.job_number ?? '').trim();
  if (!jobNumber) return job;
  const enriched: Record<string, unknown> = { ...job };
  if (include.includes('repair.notes')) {
    try {
      enriched.notes = (await mriRequest(connection, `/JOBS/${encodeURIComponent(jobNumber)}/JOBNOTES`, 'GET')).data;
    } catch (error) {
      enriched.notes_error = error instanceof Error ? error.message : String(error);
    }
  }
  if (include.includes('repair.documents')) {
    const documents: Array<{ appointment_id: string; documents: unknown }> = [];
    for (const appointment of (job.appointments ?? []) as Array<Record<string, unknown>>) {
      const appointmentId = String(appointment.JEK ?? appointment.AppointmentId ?? appointment.id ?? '').trim();
      if (!appointmentId) continue;
      try {
        const response = await mriRequest(connection, `/JOBS/${encodeURIComponent(jobNumber)}/Appointments/${encodeURIComponent(appointmentId)}/Documents`, 'GET');
        documents.push({ appointment_id: appointmentId, documents: response.data });
      } catch (error) {
        documents.push({ appointment_id: appointmentId, documents: { error: error instanceof Error ? error.message : String(error) } });
      }
    }
    enriched.documents = documents;
  }
  return enriched;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (token !== serviceRoleKey) return json({ error: 'Server-to-server authentication required.' }, 401);

  try {
    const body = await req.json() as ExecuteRequest;
    const organizationId = body.organization_id?.trim();
    const operation = body.operation?.trim();
    const inputs = body.inputs ?? {};
    if (!organizationId || !operation || !body.direction) {
      return json({ error: 'organization_id, direction and operation are required.' }, 400);
    }

    const connection = await loadConnection(organizationId);
    let result: unknown;

    if (body.direction === 'read' && operation === 'repairs.search_jobs') {
      const filters = Array.isArray(inputs['repair.query_filters']) ? inputs['repair.query_filters'] as QueryFilter[] : [];
      const include = list(inputs['repair.include']);
      const limit = Math.min(Number(inputs['repair.limit'] ?? 50) || 50, 200);
      const assetId = String(inputs['property.asset_id'] ?? '').trim();
      const sinceFilter = filters.find((filter) => filter.field === 'repair.reported_at' && ['within_previous', 'after'].includes(String(filter.operator)));
      const since = sinceFilter ? (String(sinceFilter.operator) === 'within_previous' ? startDate(sinceFilter.value) : String(sinceFilter.value ?? '').slice(0, 10)) : null;
      const query = new URLSearchParams();
      if (assetId) query.set('AssetId', assetId);
      if (since) query.set('FromDate', since);
      const candidates = [query.toString() ? `/JOBS?${query}` : '/JOBS', '/JOBS'];
      let jobs: ReturnType<typeof canonicalJob>[] = [];
      let endpoint = '/JOBS';
      let serverSideFilter = false;
      let lastError: Error | null = null;
      for (const path of Array.from(new Set(candidates))) {
        try {
          const response = await mriRequest(connection, path, 'GET');
          endpoint = path;
          serverSideFilter = path !== '/JOBS';
          jobs = rowsFromPayload(response.data).map(canonicalJob);
          break;
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error));
        }
      }
      if (!jobs.length && lastError) throw lastError;
      const matched = jobs.filter((job) => filters.every((filter) => matchesFilter(job, filter)));
      const selected = matched.slice(0, limit);
      const enriched = include.includes('repair.notes') || include.includes('repair.documents')
        ? await Promise.all(selected.slice(0, 25).map((job) => enrichJob(connection, job, include)))
        : selected;
      result = {
        repair: { jobs: enriched, job_count: matched.length },
        endpoint,
        server_side_filter: serverSideFilter,
        raw: enriched,
      };
    } else if (body.direction === 'read' && operation === 'repairs.search_appointments') {
      const filters = Array.isArray(inputs['appointment.query_filters']) ? inputs['appointment.query_filters'] as QueryFilter[] : [];
      const limit = Math.min(Number(inputs['appointment.limit'] ?? 50) || 50, 200);
      const assetId = String(inputs['property.asset_id'] ?? '').trim();
      const jobNumber = String(inputs['repair.job_number'] ?? '').trim();
      let jobs: ReturnType<typeof canonicalJob>[] = [];
      let endpoint = '/JOBS';
      if (jobNumber) {
        endpoint = `/JOBS/${encodeURIComponent(jobNumber)}`;
        const response = await mriRequest(connection, endpoint, 'GET');
        jobs = [canonicalJob((response.data ?? {}) as Record<string, unknown>)];
      } else {
        const query = new URLSearchParams();
        if (assetId) query.set('AssetId', assetId);
        endpoint = query.toString() ? `/JOBS?${query}` : '/JOBS';
        let lastError: Error | null = null;
        for (const path of Array.from(new Set([endpoint, '/JOBS']))) {
          try {
            const response = await mriRequest(connection, path, 'GET');
            endpoint = path;
            jobs = rowsFromPayload(response.data).map(canonicalJob);
            break;
          } catch (error) {
            lastError = error instanceof Error ? error : new Error(String(error));
          }
        }
        if (!jobs.length && lastError) throw lastError;
      }
      const jobFilters = filters.filter((filter) => String(filter.field ?? '').startsWith('repair.') || String(filter.field ?? '').startsWith('property.'));
      const appointmentFilters = filters.filter((filter) => String(filter.field ?? '').startsWith('appointment.'));
      const matchedJobs = jobs.filter((job) => jobFilters.every((filter) => matchesFilter(job, filter)));
      const appointments = matchedJobs.flatMap((job) =>
        ((job.appointments ?? []) as Array<Record<string, unknown>>).map((raw) => canonicalAppointment(job, raw)),
      );
      const matched = appointments.filter((appointment) => appointmentFilters.every((filter) => matchesAppointmentFilter(appointment, filter)));
      result = {
        repair: { appointments: matched.slice(0, limit), appointment_count: matched.length },
        appointment: { count: matched.length },
        endpoint,
        server_side_filter: false,
        raw: matched.slice(0, limit),
      };
    } else if (body.direction === 'read' && operation === REPORTING_CORPUS_OPERATION) {
      // Read-only, redacted management reporting corpus.
      if (inputs['reporting.redact_for_analysis'] === false || String(inputs['reporting.redact_for_analysis'] ?? '') === 'false') {
        return json({ error: 'The reporting corpus is always redacted. reporting.redact_for_analysis cannot be disabled.' }, 400);
      }
      const startedAt = Date.now();
      const today = new Date().toISOString().slice(0, 10);
      const to = String(inputs['reporting.to'] ?? today).slice(0, 10);
      const from = String(
        inputs['reporting.from'] ?? new Date(Date.parse(`${to}T00:00:00Z`) - 29 * 86_400_000).toISOString().slice(0, 10),
      ).slice(0, 10);
      const allowHistoricalFallback = inputs['reporting.allow_historical_fallback'] === true
        || String(inputs['reporting.allow_historical_fallback'] ?? '') === 'true';
      const includeList = list(inputs['reporting.include']);
      const include = includeList.length ? includeList : ['appointments', 'notes', 'costs', 'evidence', 'property_context'];
      const maximumJobs = Math.max(1, Math.min(Number(inputs['repair.maximum_jobs'] ?? 50) || 50, MAXIMUM_REPORTING_JOBS));

      let attempted = 0;
      let failed = 0;
      const call = async (path: string) => {
        attempted += 1;
        try {
          return { data: (await mriRequest(connection, path, 'GET')).data as unknown, error: null as string | null };
        } catch (error) {
          failed += 1;
          return { data: null, error: error instanceof Error ? error.message : String(error) };
        }
      };

      // MRI ignores collection filters and pagination, so /JOBS is loaded once
      // and the reporting period is applied locally.
      const collection = await call('/JOBS');
      if (collection.error) throw new Error(collection.error);
      const allJobs = rowsFromPayload(collection.data) as RawRecord[];
      const selection = selectJobsForPeriod(allJobs, { from, to, allowHistoricalFallback, maximumJobs });

      const jobDetails: Record<string, RawRecord | null> = {};
      const notes: Record<string, unknown> = {};
      const noteErrors: Record<string, string> = {};
      const properties: Record<string, RawRecord | null> = {};
      const propertyErrors: Record<string, string> = {};
      const evidence: EvidenceOutcome[] = [];

      for (const rawJob of selection.selected) {
        const jobKey = rawJobNumber(rawJob);
        if (!jobKey) continue;
        const encoded = encodeURIComponent(jobKey);

        const detail = await call(`/JOBS/${encoded}`);
        jobDetails[jobKey] = (detail.data && typeof detail.data === 'object' && !Array.isArray(detail.data))
          ? detail.data as RawRecord
          : null;

        if (include.includes('notes')) {
          const response = await call(`/JOBS/${encoded}/JOBNOTES`);
          if (response.error) noteErrors[jobKey] = response.error;
          else notes[jobKey] = response.data;
        }

        const assetId = rawAssetId({ ...rawJob, ...(jobDetails[jobKey] ?? {}) });
        if (include.includes('property_context') && assetId && !(assetId in properties)) {
          const response = await call(`/PROPERTIES/${encodeURIComponent(assetId)}`);
          if (response.error) propertyErrors[assetId] = response.error;
          else properties[assetId] = (response.data && typeof response.data === 'object' && !Array.isArray(response.data))
            ? response.data as RawRecord
            : Array.isArray(response.data) ? (response.data[0] ?? null) as RawRecord | null : null;
        }

        if (include.includes('evidence')) {
          for (const appointment of appointmentsOf({ ...rawJob, ...(jobDetails[jobKey] ?? {}) })) {
            const appointmentKey = rawAppointmentId(appointment);
            if (!appointmentKey) continue;
            // Appointment document calls can return HTTP 400; stay partial-safe.
            const response = await call(`/JOBS/${encoded}/Appointments/${encodeURIComponent(appointmentKey)}/Documents`);
            evidence.push(response.error
              ? { jobKey, appointmentKey, error: response.error }
              : { jobKey, appointmentKey, documents: response.data });
          }
        }
      }

      // Raw payloads are never persisted or returned; redaction happens here.
      result = buildReportingCorpus({
        jobs: allJobs,
        jobDetails,
        notes,
        noteErrors,
        properties,
        propertyErrors,
        evidence,
        selection,
        include,
        requestedAt: new Date().toISOString(),
        retrieval: { requests_attempted: attempted, requests_failed: failed, duration_ms: Date.now() - startedAt },
      });
    } else if (body.direction === 'read' && operation === 'repairs.get_job') {

      const jobId = encodeURIComponent(required(inputs, 'repair.job_number'));
      const response = await mriRequest(connection, `/JOBS/${jobId}`, 'GET');
      const raw = (response.data ?? {}) as Record<string, unknown>;
      result = { repair: canonicalJob(raw), raw };
    } else if (body.direction === 'read' && operation === 'repairs.get_notes') {
      const jobId = encodeURIComponent(required(inputs, 'repair.job_number'));
      const response = await mriRequest(connection, `/JOBS/${jobId}/JOBNOTES`, 'GET');
      result = { repair: { job_number: decodeURIComponent(jobId), notes: response.data }, raw: response.data };
    } else if (body.direction === 'read' && operation === 'repairs.get_evidence') {
      const jobId = encodeURIComponent(required(inputs, 'repair.job_number'));
      const appointmentId = encodeURIComponent(required(inputs, 'repair.appointment_id'));
      const response = await mriRequest(connection, `/JOBS/${jobId}/Appointments/${appointmentId}/Documents`, 'GET');
      result = { repair: { job_number: decodeURIComponent(jobId), appointment_id: decodeURIComponent(appointmentId), documents: response.data }, raw: response.data };
    } else if (body.direction === 'read' && operation === 'repairs.get_complete_context') {
      const jobIdValue = required(inputs, 'repair.job_number');
      const jobId = encodeURIComponent(jobIdValue);
      const [jobResponse, notesResponse] = await Promise.all([
        mriRequest(connection, `/JOBS/${jobId}`, 'GET'),
        mriRequest(connection, `/JOBS/${jobId}/JOBNOTES`, 'GET'),
      ]);
      const rawJob = (jobResponse.data ?? {}) as Record<string, unknown>;
      const job = canonicalJob(rawJob);
      const evidence: Array<{ appointment_id: string; documents: unknown }> = [];
      for (const appointment of job.appointments as Array<Record<string, unknown>>) {
        const appointmentId = String(appointment.JEK ?? appointment.AppointmentId ?? '').trim();
        if (!appointmentId) continue;
        try {
          const docs = await mriRequest(connection, `/JOBS/${jobId}/Appointments/${encodeURIComponent(appointmentId)}/Documents`, 'GET');
          evidence.push({ appointment_id: appointmentId, documents: docs.data });
        } catch (error) {
          evidence.push({ appointment_id: appointmentId, documents: { error: error instanceof Error ? error.message : String(error) } });
        }
      }
      result = { repair: { ...job, notes: notesResponse.data, evidence }, raw: { job: rawJob, notes: notesResponse.data, evidence } };
    } else if (body.direction === 'read' && operation === 'repairs.list_jobs_by_day') {
      const day = required(inputs, 'repair.day').slice(0, 10);
      const limit = Math.min(Number(inputs['repair.limit'] ?? 50) || 50, 200);
      const candidates = [`/JOBS?FromDate=${day}&ToDate=${day}`, `/JOBS?LoggedDateFrom=${day}&LoggedDateTo=${day}`, '/JOBS'];
      let jobs: ReturnType<typeof canonicalJob>[] = [];
      let endpoint = '/JOBS';
      let serverFiltered = false;
      let lastError: Error | null = null;
      for (const path of candidates) {
        try {
          const response = await mriRequest(connection, path, 'GET');
          endpoint = path;
          serverFiltered = path !== '/JOBS';
          jobs = rowsFromPayload(response.data).map(canonicalJob)
            .filter((job) => String(job.logged_at ?? '').replace(/\//g, '-').slice(0, 10) === day);
          break;
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error));
        }
      }
      if (!jobs.length && lastError) throw lastError;
      result = { repair: { day, jobs: jobs.slice(0, limit), job_count: jobs.length }, endpoint, server_side_date_filter: serverFiltered, raw: jobs.slice(0, limit) };
    } else if (body.direction === 'write' && operation === 'repairs.create_job') {
      const payload = {
        ExternalJobNo: clean(inputs['case.reference']) ?? 'N/A',
        AssetId: required(inputs, 'property.asset_id'),
        ExternalContract: required(inputs, 'repair.contract'),
        Priority: required(inputs, 'repair.priority'),
        PrincipleTrade: required(inputs, 'repair.principal_trade'),
        JobCategory: required(inputs, 'repair.job_category'),
        TargetDateTime: required(inputs, 'repair.target_datetime'),
        JobDescription: clean(inputs['repair.description']),
        ReportedBy: clean(inputs['resident.full_name']),
        ContactNumber: clean(inputs['resident.phone']),
      };
      const response = await mriRequest(connection, '/JOBS', 'POST', payload);
      const raw = (response.data ?? {}) as Record<string, unknown>;
      result = { repair: canonicalJob(raw), request: payload, raw };
    } else if (body.direction === 'write' && operation === 'repairs.add_note') {
      const jobId = encodeURIComponent(required(inputs, 'repair.job_number'));
      const payload = { Text: required(inputs, 'repair.note') };
      const response = await mriRequest(connection, `/JOBS/${jobId}/JOBNOTES`, 'POST', payload);
      result = { repair: { job_number: decodeURIComponent(jobId), note_added: true }, request: payload, raw: response.data };
    } else {
      return json({
        error: `MRI capability ${operation} is not executable in the connected AccuServ API profile. The domain remains available in the authoring model, but its customer-specific endpoint must be validated before publication.`,
        code: 'MRI_CAPABILITY_PROFILE_REQUIRED',
      }, 409);
    }

    return json({ success: true, connector_id: 'mri_housing', operation, direction: body.direction, data: result, executed_at: new Date().toISOString() });
  } catch (error) {
    console.error('[mri-housing-execute]', error);
    return json({ error: error instanceof Error ? error.message : 'MRI Housing operation failed.' }, 500);
  }
});
