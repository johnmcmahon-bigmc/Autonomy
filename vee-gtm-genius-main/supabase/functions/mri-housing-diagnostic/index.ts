// MRI Housing live diagnostic — STRICTLY READ-ONLY.
// Every outbound call is a GET. No POST/PUT/PATCH/DELETE against MRI exists in
// this file; jobs, notes, evidence and appointments are never created or changed.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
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
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(ivEncoded) }, key, b64ToBytes(cipherEncoded));
  return new TextDecoder().decode(plain);
}

async function assertMembership(organizationId: string, userId: string) {
  const { data: teams, error: teamsError } = await admin.from('teams').select('id').eq('organization_id', organizationId);
  if (teamsError) throw teamsError;
  const teamIds = (teams ?? []).map((team) => team.id);
  if (teamIds.length === 0) throw new Error('Organisation membership could not be verified.');
  const { data: membership, error: membershipError } = await admin
    .from('team_members').select('team_id').in('team_id', teamIds).eq('user_id', userId).limit(1);
  if (membershipError) throw membershipError;
  if (!membership?.length) throw new Error('You do not have access to this organisation’s connection.');
}

type Connection = {
  id: string; name: string; environment: string;
  baseUrl: string; authKey: string; username: string; password: string;
};

async function loadConnection(organizationId: string): Promise<Connection> {
  const { data: connection, error } = await admin
    .from('public_sector_connector_connections')
    .select('id, connection_name, environment, connection_data, status')
    .eq('organization_id', organizationId)
    .eq('connector_id', 'mri_housing')
    .eq('is_default', true)
    .maybeSingle();
  if (error) throw error;
  if (!connection || connection.status !== 'connected') throw new Error('MRI Housing is not connected for this organisation.');
  const { data: rows, error: secretError } = await admin
    .from('public_sector_connector_secret_values')
    .select('secret_key, encrypted_value')
    .eq('connection_id', connection.id);
  if (secretError) throw secretError;
  const secrets: Record<string, string> = {};
  for (const row of rows ?? []) secrets[row.secret_key] = await decrypt(row.encrypted_value);
  if (!secrets.auth_key || !secrets.username || !secrets.password) throw new Error('MRI Housing credentials are incomplete.');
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

const PAGING_HEADERS = [
  'x-total-count', 'x-total', 'x-pagination', 'x-page', 'x-page-size', 'x-count',
  'link', 'content-range', 'x-continuation-token', 'x-ms-continuation',
];

async function mriGet(connection: Connection, path: string, timeoutMs = 25_000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const response = await fetch(`${connection.baseUrl}${path}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${connection.authKey}`,
        User: connection.username,
        Password: connection.password,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
    });
    const text = await response.text();
    let parsed: unknown = text;
    if (text) { try { parsed = JSON.parse(text); } catch { /* keep raw text */ } }
    const headers: Record<string, string> = {};
    for (const key of PAGING_HEADERS) {
      const value = response.headers.get(key);
      if (value) headers[key] = value;
    }
    return {
      status: response.status, ok: response.ok, data: parsed,
      duration_ms: Date.now() - started, paging_headers: headers,
      body_is_text: typeof parsed === 'string',
    };
  } catch (error) {
    return {
      status: 0, ok: false, data: null, duration_ms: Date.now() - started,
      paging_headers: {} as Record<string, string>, body_is_text: false,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    clearTimeout(timeout);
  }
}

/** Retry with exponential backoff on transport failures and retryable statuses. */
async function mriGetResilient(connection: Connection, path: string, timeoutMs = 25_000, retries = 3) {
  let attempt = 0;
  // deno-lint-ignore no-explicit-any
  let last: any = null;
  while (attempt <= retries) {
    last = await mriGet(connection, path, timeoutMs);
    const retryable = last.status === 0 || last.status === 429 || last.status >= 500;
    if (!retryable) return { ...last, attempts: attempt + 1 };
    attempt += 1;
    if (attempt > retries) break;
    await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** (attempt - 1)));
  }
  return { ...last, attempts: attempt + 1 };
}

const ENVELOPE_KEYS = ['Jobs', 'jobs', 'Items', 'items', 'Results', 'results', 'Data', 'data', 'value', 'Records', 'records'];

function envelopeInfo(payload: unknown) {
  if (Array.isArray(payload)) return { shape: 'bare_array', array_key: null as string | null, rows: payload as Array<Record<string, unknown>>, meta_keys: [] as string[] };
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    for (const key of ENVELOPE_KEYS) {
      if (Array.isArray(record[key])) {
        return { shape: 'object_envelope', array_key: key, rows: record[key] as Array<Record<string, unknown>>, meta_keys: Object.keys(record).filter((k) => k !== key) };
      }
    }
    return { shape: 'single_object', array_key: null, rows: [record], meta_keys: Object.keys(record) };
  }
  return { shape: 'non_object', array_key: null, rows: [] as Array<Record<string, unknown>>, meta_keys: [] };
}

function jobNumberOf(row: Record<string, unknown>) {
  return String(row.AccuServJobNo ?? row.JobNo ?? row.JobNumber ?? row.id ?? '').trim();
}

const NULL_DATE = /^1753[/-]01[/-]01/;

function parseMriDate(value: unknown): string | null {
  const text = String(value ?? '').trim();
  if (!text || NULL_DATE.test(text)) return null;
  const normalised = text.replace(/\//g, '-');
  let m = normalised.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}T${m[4] ?? '00'}:${m[5] ?? '00'}:${m[6] ?? '00'}`;
  m = normalised.match(/^(\d{2})-(\d{2})-(\d{4})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}T${m[4] ?? '00'}:${m[5] ?? '00'}:${m[6] ?? '00'}`;
  return null;
}

function recordedAt(row: Record<string, unknown>) {
  return parseMriDate(row.RecordedDateTime ?? row.DateRaised ?? row.LoggedDate ?? row.RaisedDate);
}

function ukDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

async function pool<T, R>(items: T[], size: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(size, items.length || 1) }, async () => {
    for (;;) {
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}

function appointmentIdOf(appointment: Record<string, unknown>) {
  const candidate = appointment.JEK ?? appointment.Jek ?? appointment.AppointmentId ?? appointment.EventNo ?? appointment.EventNumber;
  const text = String(candidate ?? '').trim();
  return text || null;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const body = await req.json() as { organization_id?: string; user_id?: string; operation?: string; inputs?: Record<string, unknown> };
    const organizationId = body.organization_id?.trim();
    const userId = body.user_id?.trim();
    const operation = body.operation ?? 'probe.collection';
    const inputs = body.inputs ?? {};
    if (!organizationId || !userId) return json({ error: 'organization_id and user_id are required.' }, 400);

    await assertMembership(organizationId, userId);
    const connection = await loadConnection(organizationId);
    const host = (() => { try { return new URL(connection.baseUrl).host; } catch { return 'unknown'; } })();

    // ---------------------------------------------------------------- Phase 1
    if (operation === 'probe.collection') {
      const response = await mriGetResilient(connection, '/JOBS');
      const info = envelopeInfo(response.data);
      const ids = info.rows.map(jobNumberOf).filter(Boolean);
      const dates = info.rows.map(recordedAt).filter(Boolean) as string[];
      dates.sort();
      return json({
        success: true,
        operation,
        connection: { name: connection.name, environment: connection.environment, host, status: 'connected' },
        started_at: new Date().toISOString(),
        endpoint: '/JOBS',
        http_status: response.status,
        latency_ms: response.duration_ms,
        paging_headers: response.paging_headers,
        envelope_shape: info.shape,
        array_key: info.array_key,
        envelope_meta_keys: info.meta_keys,
        record_count: info.rows.length,
        unique_job_ids: new Set(ids).size,
        oldest_recorded_at: dates[0] ?? null,
        newest_recorded_at: dates[dates.length - 1] ?? null,
        unparseable_recorded_dates: info.rows.length - dates.length,
        top_level_keys: info.rows[0] ? Object.keys(info.rows[0]) : [],
        job_ids: ids,
      });
    }

    // ---------------------------------------------------------------- Phase 2
    if (operation === 'probe.pagination') {
      const base = await mriGetResilient(connection, '/JOBS');
      const baseIds = envelopeInfo(base.data).rows.map(jobNumberOf).filter(Boolean);
      const variants = [
        '/JOBS?Page=2&PageSize=5', '/JOBS?PageNumber=2&PageSize=5',
        '/JOBS?offset=5&limit=5', '/JOBS?skip=5&take=5', '/JOBS?$skip=5&$top=5',
        '/JOBS?PageSize=5', '/JOBS?limit=5',
      ];
      const probes: Array<Record<string, unknown>> = [];
      for (const path of variants) {
        const response = await mriGetResilient(connection, path, 20_000, 1);
        const rows = envelopeInfo(response.data).rows;
        const ids = rows.map(jobNumberOf).filter(Boolean);
        const overlap = ids.filter((id) => baseIds.includes(id));
        probes.push({
          path, http_status: response.status, latency_ms: response.duration_ms,
          returned: ids.length, first_id: ids[0] ?? null, last_id: ids[ids.length - 1] ?? null,
          overlap_with_unparameterised: overlap.length,
          new_records: ids.filter((id) => !baseIds.includes(id)).length,
          identical_to_unparameterised: ids.length === baseIds.length && overlap.length === ids.length,
          paging_headers: response.paging_headers,
        });
      }
      return json({ success: true, operation, baseline_count: baseIds.length, baseline_ids: baseIds, probes });
    }

    // ---------------------------------------------------------------- Phase 3
    if (operation === 'probe.date_filter') {
      const from = String(inputs.from ?? '').slice(0, 10);
      const to = String(inputs.to ?? '').slice(0, 10);
      const base = await mriGetResilient(connection, '/JOBS');
      const baseRows = envelopeInfo(base.data).rows;
      const baseIds = baseRows.map(jobNumberOf).filter(Boolean);
      const variants = [
        `/JOBS?FromDate=${from}&ToDate=${to}`,
        `/JOBS?LoggedDateFrom=${from}&LoggedDateTo=${to}`,
        `/JOBS?FromDate=${encodeURIComponent(ukDate(from))}&ToDate=${encodeURIComponent(ukDate(to))}`,
        `/JOBS?$filter=${encodeURIComponent(`RecordedDateTime ge ${from} and RecordedDateTime le ${to}`)}`,
      ];
      const probes: Array<Record<string, unknown>> = [];
      for (const path of variants) {
        const response = await mriGetResilient(connection, path, 20_000, 1);
        const rows = envelopeInfo(response.data).rows;
        const ids = rows.map(jobNumberOf).filter(Boolean);
        const dates = rows.map(recordedAt);
        const inside = dates.filter((d) => d && d.slice(0, 10) >= from && d.slice(0, 10) <= to).length;
        const parsed = dates.filter(Boolean) as string[];
        parsed.sort();
        const identical = ids.length === baseIds.length && ids.every((id) => baseIds.includes(id));
        let classification: string;
        if (!response.ok) classification = 'cannot_determine';
        else if (identical) classification = 'ignored_by_mri';
        else if (inside === ids.length && ids.length > 0) classification = 'server_side_confirmed';
        else classification = 'server_side_partially_effective';
        probes.push({
          path, http_status: response.status, latency_ms: response.duration_ms,
          returned: ids.length, unique_ids: new Set(ids).size,
          min_recorded_at: parsed[0] ?? null, max_recorded_at: parsed[parsed.length - 1] ?? null,
          inside_requested_period: inside, outside_requested_period: ids.length - inside,
          identical_to_unfiltered: identical, classification,
        });
      }
      return json({ success: true, operation, from, to, unfiltered_count: baseIds.length, probes });
    }

    // ------------------------------------------------------ Phases 4/5/6/7/8
    if (operation === 'corpus.fetch') {
      const jobNumbers = Array.isArray(inputs.job_numbers) ? (inputs.job_numbers as unknown[]).map(String) : [];
      const withEvidence = inputs.evidence !== false;
      const jobs = await pool(jobNumbers, 5, async (jobNumber) => {
        const detail = await mriGetResilient(connection, `/JOBS/${encodeURIComponent(jobNumber)}`);
        const detailRows = envelopeInfo(detail.data).rows;
        const raw = detail.ok ? (detailRows[0] ?? null) : null;
        const notes = await mriGetResilient(connection, `/JOBS/${encodeURIComponent(jobNumber)}/JOBNOTES`, 20_000, 2);
        const noteRows = notes.ok ? envelopeInfo(notes.data).rows.filter((r) => Object.keys(r).length) : [];
        const appointments = raw && Array.isArray(raw.Appointments) ? raw.Appointments as Array<Record<string, unknown>> : [];
        let evidence: Array<Record<string, unknown>> = [];
        if (withEvidence && appointments.length) {
          const targets = appointments.map(appointmentIdOf).filter(Boolean) as string[];
          evidence = await pool(targets, 3, async (appointmentId) => {
            const response = await mriGetResilient(
              connection,
              `/JOBS/${encodeURIComponent(jobNumber)}/Appointments/${encodeURIComponent(appointmentId)}/Documents`,
              20_000, 2,
            );
            const rows = response.ok ? envelopeInfo(response.data).rows.filter((r) => Object.keys(r).length) : [];
            const serialised = response.ok ? JSON.stringify(response.data ?? '') : '';
            const binary = /"(FileContent|Content|Base64|Data)"\s*:\s*"[A-Za-z0-9+/]{200,}/.test(serialised);
            return {
              appointment_id: appointmentId,
              http_status: response.status,
              endpoint_status: response.ok ? (rows.length ? 'success' : 'empty') : (response.status === 404 ? 'not_found' : 'error'),
              document_count: rows.length,
              contains_binary_payload: binary,
              // Binary/base64 payloads are stripped; only metadata is retained.
              documents: rows.map((row) => {
                const meta: Record<string, unknown> = {};
                for (const [key, value] of Object.entries(row)) {
                  if (typeof value === 'string' && value.length > 300) continue;
                  meta[key] = value;
                }
                return meta;
              }),
              latency_ms: response.duration_ms,
            };
          });
        }
        return {
          job_number: jobNumber,
          job_detail_status: detail.ok ? 'success' : 'error',
          job_detail_http: detail.status,
          job_detail_latency_ms: detail.duration_ms,
          job_raw: raw,
          notes_status: notes.ok ? (noteRows.length ? 'success' : 'empty') : 'error',
          notes_http: notes.status,
          notes_raw: noteRows,
          evidence,
        };
      });
      return json({ success: true, operation, requested: jobNumbers.length, jobs });
    }

    if (operation === 'properties.all') {
      const response = await mriGetResilient(connection, '/PROPERTIES');
      const rows = response.ok ? envelopeInfo(response.data).rows : [];
      return json({ success: true, operation, http_status: response.status, latency_ms: response.duration_ms, count: rows.length, rows });
    }

    if (operation === 'properties.by_urn') {
      const urns = (Array.isArray(inputs.urns) ? inputs.urns : []).map((u: unknown) => String(u));
      const rows: Array<Record<string, unknown>> = [];
      for (const urn of urns) {
        const response = await mriGetResilient(connection, `/PROPERTIES/${encodeURIComponent(urn)}`);
        const found = response.ok ? envelopeInfo(response.data).rows : [];
        rows.push({ urn, http_status: response.status, latency_ms: response.duration_ms, property: found[0] ?? null });
      }
      return json({ success: true, operation, rows });
    }

    if (operation === 'probe.paths') {

      const paths = (Array.isArray(inputs.paths) ? inputs.paths : []).map((p: unknown) => String(p)).filter((p: string) => p.startsWith('/'));
      const results = [];
      for (const path of paths) {
        const response = await mriGetResilient(connection, path);
        const info = response.ok ? envelopeInfo(response.data) : { rows: [] as Record<string, unknown>[] };
        results.push({
          path,
          http_status: response.status,
          latency_ms: response.duration_ms,
          row_count: response.ok ? info.rows.length : null,
          sample_keys: info.rows.length ? Object.keys(info.rows[0]).slice(0, 25) : [],
          sample_ids: info.rows.slice(0, 12).map((r) => r.URN ?? r.AccuServJobNo ?? r.Id ?? null),
        });
      }
      return json({ success: true, operation, results });
    }



    return json({ error: `Unknown operation: ${operation}` }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'MRI diagnostic failed.' }, 500);
  }
});
