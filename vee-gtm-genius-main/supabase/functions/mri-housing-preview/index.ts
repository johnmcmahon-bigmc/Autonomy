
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
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(ivEncoded) }, key, b64ToBytes(cipherEncoded));
  return new TextDecoder().decode(plain);
}

async function assertMembership(organizationId: string, userId: string) {
  const { data: teams, error: teamsError } = await admin
    .from('teams')
    .select('id')
    .eq('organization_id', organizationId);
  if (teamsError) throw teamsError;
  const teamIds = (teams ?? []).map((team) => team.id);
  if (teamIds.length === 0) throw new Error('Organisation membership could not be verified.');
  const { data: membership, error: membershipError } = await admin
    .from('team_members')
    .select('team_id')
    .in('team_id', teamIds)
    .eq('user_id', userId)
    .limit(1);
  if (membershipError) throw membershipError;
  if (!membership?.length) throw new Error('You do not have access to preview this organisation’s connection.');
}

type Connection = {
  id: string;
  name: string;
  environment: string;
  baseUrl: string;
  authKey: string;
  username: string;
  password: string;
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
  if (!connection || connection.status !== 'connected') {
    throw new Error('MRI Housing is not connected for this organisation.');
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

async function mriGet(connection: Connection, path: string, timeoutMs = 20_000) {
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
    if (text) {
      try { parsed = JSON.parse(text); } catch { /* keep text */ }
    }
    return { status: response.status, ok: response.ok, data: parsed, duration_ms: Date.now() - started };
  } finally {
    clearTimeout(timeout);
  }
}

function asArray(payload: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(payload)) return payload as Array<Record<string, unknown>>;
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    for (const key of ['Jobs', 'jobs', 'Items', 'items', 'Results', 'results', 'Data', 'data', 'value']) {
      if (Array.isArray(record[key])) return record[key] as Array<Record<string, unknown>>;
    }
    return [record];
  }
  return [];
}

function isoDay(value: unknown): string {
  const text = String(value ?? '').trim();
  if (!text) return '';
  const normalised = text.replace(/\//g, '-');
  const match = normalised.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  const uk = normalised.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (uk) return `${uk[3]}-${uk[2]}-${uk[1]}`;
  return '';
}

function jobRow(raw: Record<string, unknown>) {
  return {
    job_number: raw.AccuServJobNo ?? raw.JobNo ?? raw.JobNumber ?? raw.id ?? null,
    status: raw.Status ?? raw.JobStatus ?? null,
    priority: raw.Priority ?? null,
    contract: raw.ExternalContract ?? raw.Contract ?? null,
    asset_id: raw.AssetId ?? raw.PropertyRef ?? null,
    description: raw.JobDescription ?? raw.Description ?? null,
    logged_at: raw.RecordedDateTime ?? raw.DateRaised ?? raw.LoggedDate ?? raw.RaisedDate ?? null,
    target_at: raw.TargetDateTime ?? null,
    completed_at: raw.CompletedDateTime ?? null,
    client: raw.Client ?? null,
    location: raw.JobLocation ?? null,
    booked_by: raw.BookedBy ?? null,
    appointments: Array.isArray(raw.Appointments) ? raw.Appointments.length : 0,
  };
}

function composeAddress(raw: Record<string, unknown>) {
  const parts = [raw.Number, raw.AddressLine1, raw.AddressLine2, raw.Town]
    .map((part) => String(part ?? '').trim())
    .filter(Boolean);
  return parts.length ? parts.join(', ') : (raw.Address ?? raw.FullAddress ?? null);
}

function tenantName(raw: Record<string, unknown>) {
  const parts = [raw.TenantTitle, raw.TenantFirstName, raw.TenantSurname]
    .map((part) => String(part ?? '').trim())
    .filter(Boolean);
  return parts.length ? parts.join(' ') : null;
}

function propertyRow(raw: Record<string, unknown>) {
  return {
    property_ref: raw.URN ?? raw.PropertyRef ?? raw.AssetId ?? raw.PropertyId ?? raw.Id ?? null,
    address: composeAddress(raw),
    postcode: raw.Postcode ?? raw.PostCode ?? raw.ZipCode ?? null,
    property_type: raw.PropertyTypeCode ?? raw.PropertyClass ?? raw.PropertyType ?? raw.AssetType ?? null,
    tenant: tenantName(raw),
    tenant_contact: raw.TenantEmail ?? raw.TenantMobTel ?? raw.TenantHomeTel ?? null,
    active: typeof raw.Active === 'boolean' ? raw.Active : null,
    contract: raw.ResponsiveContract ?? raw.ExternalContract ?? raw.Contract ?? null,
  };
}

async function lookupProperty(connection: Connection, reference: string) {
  const trimmed = reference.trim();
  const bare = trimmed.replace(/^0+/, '');
  const attempts: Array<{ path: string; http_status: number }> = [];
  const candidates = [
    `/PROPERTIES?URN=${encodeURIComponent(trimmed)}`,
    `/PROPERTIES?URN=${encodeURIComponent(bare)}`,
    `/PROPERTIES/${encodeURIComponent(trimmed)}`,
    `/PROPERTIES?PropertyRef=${encodeURIComponent(trimmed)}`,
    '/PROPERTIES',
  ];
  for (const path of candidates) {
    const response = await mriGet(connection, path, 12_000);
    attempts.push({ path, http_status: response.status });
    if (!response.ok) continue;
    const rows = asArray(response.data).filter((row) => Object.keys(row).length > 0);
    const match = rows.find((row) => String(row.URN ?? '').replace(/^0+/, '') === bare);
    if (match) return { match, endpoint: path, attempts };
  }
  return { match: null as Record<string, unknown> | null, endpoint: null as string | null, attempts };
}



/** MRI writes 1753/01/01 as its null date sentinel. */
const NULL_DATE = /^1753[/-]01[/-]01/;

/**
 * Availability semantics derived from live LBBDS probing: an appointment is only
 * "available shaped" when it is still Open, has no result, and was never attended.
 */
export function appointmentAvailability(raw: Record<string, unknown>, today = new Date().toISOString().slice(0, 10)) {
  const status = String(raw.Status ?? '').trim().toLowerCase();
  const result = String(raw.ResultSummary ?? '').trim();
  const arrived = String(raw.ArrivedDateTime ?? '').trim();
  const slot = [raw.AppointmentSlot, raw.SlotStart, raw.SlotEnd].filter(Boolean).join(' ').trim();
  const operative = String(raw.AssignedName ?? raw.AssignedOperative ?? '').trim();
  const date = String(raw.AppointmentDateTime ?? '').slice(0, 10);

  const attended = Boolean(result) || (Boolean(arrived) && !NULL_DATE.test(arrived)) || status === 'complete';
  const unallocated = /^pending/i.test(slot) || /^10\.admin$/i.test(operative) || !operative;
  const isFuture = Boolean(date) && date > today;

  let state: 'attended' | 'open_unallocated' | 'open_scheduled' | 'unknown';
  if (attended) state = 'attended';
  else if (status === 'open' && unallocated) state = 'open_unallocated';
  else if (status === 'open') state = 'open_scheduled';
  else state = 'unknown';

  return { availability_state: state, is_future: isFuture, unallocated, appointment_date: date || null };
}

function appointmentRow(raw: Record<string, unknown>) {
  const availability = appointmentAvailability(raw);
  return {
    event_no: raw.EventNo ?? null,
    status: raw.Status ?? null,
    trade: raw.PrincipalTrade ?? raw.ProblemSummary ?? null,
    operative: raw.AssignedName ?? raw.AssignedOperative ?? null,
    action: raw.ActionRequired ?? null,
    slot: [raw.AppointmentSlot, raw.SlotStart, raw.SlotEnd].filter(Boolean).join(' '),
    appointment_at: raw.AppointmentDateTime ?? null,
    notified_at: raw.NotifiedDateTime ?? null,
    arrived_at: raw.ArrivedDateTime ?? null,
    finished_at: raw.FinishedDateTime ?? null,
    result: raw.ResultSummary ?? null,
    sub_result: raw.SubResult ?? null,
    problem_detail: raw.ProblemDetail ?? null,
    access_details: raw.AccessDetails ?? null,
    availability_state: availability.availability_state,
    is_future: availability.is_future,
    unallocated: availability.unallocated,
  };
}


function costItemRows(appointments: Array<Record<string, unknown>>) {
  const rows: Array<Record<string, unknown>> = [];
  for (const appointment of appointments) {
    const items = Array.isArray(appointment.Items) ? appointment.Items as Array<Record<string, unknown>> : [];
    for (const item of items) {
      rows.push({
        event_no: appointment.EventNo ?? null,
        item_no: item.ItemNo ?? null,
        description: item.Description ?? null,
        account_code: item.AccountCode ?? null,
        location: item.Location ?? null,
        chargeable: item.Chargeable ?? null,
        price: item.Price ?? null,
        quantity: item.Qty ?? null,
      });
    }
  }
  return rows;
}


function ukDate(day: string) {
  const [y, m, d] = day.split('-');
  return y && m && d ? `${d}/${m}/${y}` : day;
}

function dateRangeVariants(from: string, to: string) {
  return [
    `/JOBS?FromDate=${from}&ToDate=${to}`,
    `/JOBS?fromDate=${from}&toDate=${to}`,
    `/JOBS?LoggedDateFrom=${from}&LoggedDateTo=${to}`,
    `/JOBS?DateRaisedFrom=${from}&DateRaisedTo=${to}`,
    `/JOBS?FromDate=${encodeURIComponent(ukDate(from))}&ToDate=${encodeURIComponent(ukDate(to))}`,
    `/JOBS?$filter=${encodeURIComponent(`LoggedDate ge ${from} and LoggedDate le ${to}`)}`,
  ];
}

function postcodeVariants(postcode: string) {
  const encoded = encodeURIComponent(postcode);
  const compact = encodeURIComponent(postcode.replace(/\s+/g, ''));
  return [
    `/PROPERTIES?Postcode=${encoded}`,
    `/PROPERTIES?postcode=${compact}`,
    `/PROPERTIES?PostCode=${encoded}`,
    `/PROPERTIES?$filter=${encodeURIComponent(`Postcode eq '${postcode}'`)}`,
    `/ASSETS?Postcode=${encoded}`,
    `/PROPERTIES`,
    `/ASSETS`,
  ];
}

function dateVariants(day: string) {
  return dateRangeVariants(day, day);
}


const DISCOVERY_PATHS = [
  '/JOBS',
  '/JOBS?PageSize=5&PageNumber=1',
  '/JOBS?pageSize=5&page=1',
  '/JOBS?Status=Open',
  '/PROPERTIES',
  '/ASSETS',
  '/TENANCIES',
  '/CUSTOMERS',
  '/RENTACCOUNTS',
  '/APPOINTMENTS',
  '/CONTRACTS',
  '/TRADES',
  '/swagger/v1/swagger.json',
  '/help',
  '/$metadata',
];

function classify(status: number) {
  if (status >= 200 && status < 300) return 'reachable';
  if (status === 401 || status === 403) return 'unauthorised';
  if (status === 404) return 'not_in_package';
  if (status === 405) return 'method_not_allowed';
  return 'error';
}

type PreviewRequest = {
  organization_id?: string;
  user_id?: string;
  operation?: 'jobs.list' | 'jobs.by_day' | 'repairs.get_job' | 'property.get' | 'discovery.probe' | 'query.run' | 'appointments.search';
  inputs?: Record<string, unknown>;
};

type StructuredQuery = {
  entity: 'jobs' | 'properties';
  from: string | null;
  to: string | null;
  postcode: string | null;
  status: string | null;
  priority: string | null;
  contract: string | null;
  limit: number;
};

function readQuery(inputs: Record<string, unknown>): StructuredQuery {
  const raw = (inputs.query ?? inputs) as Record<string, unknown>;
  const str = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);
  return {
    entity: raw.entity === 'properties' ? 'properties' : 'jobs',
    from: str(raw.from),
    to: str(raw.to),
    postcode: str(raw.postcode),
    status: str(raw.status),
    priority: str(raw.priority),
    contract: str(raw.contract),
    limit: Math.min(Number(raw.limit ?? 25) || 25, 50),
  };
}

function matchesFilters(row: Record<string, unknown>, mapped: Record<string, unknown>, query: StructuredQuery) {
  const has = (value: unknown, needle: string) => String(value ?? '').toLowerCase().includes(needle.toLowerCase());
  if (query.status && !has(mapped.status, query.status)) return false;
  if (query.priority && !has(mapped.priority, query.priority)) return false;
  if (query.contract && !has(mapped.contract, query.contract)) return false;
  if (query.postcode) {
    const needle = query.postcode.replace(/\s+/g, '').toLowerCase();
    const haystack = JSON.stringify(row).replace(/\s+/g, '').toLowerCase();
    if (!haystack.includes(needle)) return false;
  }
  if (query.entity === 'jobs' && (query.from || query.to)) {
    const logged = isoDay(mapped.logged_at);
    if (!logged) return false;
    if (query.from && logged < query.from) return false;
    if (query.to && logged > query.to) return false;
  }
  return true;
}


serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const body = await req.json() as PreviewRequest;
    const organizationId = body.organization_id?.trim();
    const userId = body.user_id?.trim();
    const operation = body.operation ?? 'jobs.list';
    const inputs = body.inputs ?? {};
    if (!organizationId || !userId) return json({ error: 'organization_id and user_id are required.' }, 400);

    await assertMembership(organizationId, userId);
    const connection = await loadConnection(organizationId);
    const limit = Math.min(Number(inputs.limit ?? 25) || 25, 50);

    if (operation === 'discovery.probe') {
      const day = typeof inputs.day === 'string' && inputs.day ? inputs.day : new Date().toISOString().slice(0, 10);
      const paths = [...DISCOVERY_PATHS, ...dateVariants(day)];
      const probes: Array<Record<string, unknown>> = [];
      for (const path of paths) {
        try {
          const response = await mriGet(connection, path, 12_000);
          const rows = response.ok ? asArray(response.data) : [];
          probes.push({
            path,
            http_status: response.status,
            outcome: classify(response.status),
            row_count: response.ok ? rows.length : null,
            sample_keys: rows[0] && typeof rows[0] === 'object' ? Object.keys(rows[0]).slice(0, 12) : [],
            duration_ms: response.duration_ms,
          });
        } catch (error) {
          probes.push({ path, http_status: null, outcome: 'error', error: error instanceof Error ? error.message : String(error) });
        }
      }
      return json({
        success: true,
        operation,
        connection: { name: connection.name, environment: connection.environment, base_url: connection.baseUrl },
        probes,
        probed_at: new Date().toISOString(),
      });
    }

    if (operation === 'query.run') {
      const query = readQuery(inputs);
      const candidates = query.entity === 'properties'
        ? postcodeVariants(query.postcode ?? '')
        : query.from
          ? [...dateRangeVariants(query.from, query.to ?? query.from), '/JOBS']
          : ['/JOBS'];
      const attempts: Array<{ path: string; http_status: number }> = [];
      let last: { path: string; status: number; data: unknown } | null = null;

      for (const path of candidates) {
        const response = await mriGet(connection, path);
        attempts.push({ path, http_status: response.status });
        last = { path, status: response.status, data: response.data };
        if (!response.ok) continue;

        const raw = asArray(response.data);
        const mapper = query.entity === 'properties' ? propertyRow : jobRow;
        const mappedAll = raw.map((row) => ({ row, mapped: mapper(row) as Record<string, unknown> }));
        const kept = mappedAll.filter(({ row, mapped }) => matchesFilters(row, mapped, query));
        const bareEndpoint = query.entity === 'properties' ? '/PROPERTIES' : '/JOBS';
        let serverSideFiltered = false;
        if (path.includes('?')) {
          // MRI silently ignores unsupported filter parameters on this tenant, so compare
          // against the unfiltered endpoint before claiming the server did the filtering.
          const baseline = await mriGet(connection, bareEndpoint, 12_000);
          const baselineCount = baseline.ok ? asArray(baseline.data).length : null;
          serverSideFiltered = baselineCount !== null && mappedAll.length < baselineCount;
        }

        return json({
          success: true,
          operation,
          entity: query.entity,
          query,
          endpoint: path,
          attempts,
          http_status: response.status,
          duration_ms: response.duration_ms,
          total: mappedAll.length,
          matched: kept.length,
          returned: Math.min(kept.length, query.limit),
          truncated: kept.length > query.limit,
          server_side_filtered: serverSideFiltered,
          columns: Object.keys(mapper({} as Record<string, unknown>)),
          rows: kept.slice(0, query.limit).map((item) => item.mapped),
          sample_raw: kept[0]?.row ?? raw[0] ?? null,
        });
      }

      return json({
        error: `MRI Housing returned HTTP ${last?.status ?? 0} for ${last?.path ?? 'the requested endpoint'}. This tenant may not have that API package enabled.`,
        endpoint: last?.path,
        http_status: last?.status,
        attempts,
        detail: typeof last?.data === 'string' ? last?.data.slice(0, 500) : JSON.stringify(last?.data ?? {}).slice(0, 500),
      }, 502);
    }

    if (operation === 'appointments.search') {
      const today = new Date().toISOString().slice(0, 10);
      const wanted = String(inputs.availability_state ?? '').trim();
      const futureOnly = inputs.future_only === true;
      const jobsResponse = await mriGet(connection, '/JOBS');
      if (!jobsResponse.ok) {
        return json({
          error: `MRI Housing returned HTTP ${jobsResponse.status} for /JOBS.`,
          http_status: jobsResponse.status,
        }, 502);
      }
      const jobs = asArray(jobsResponse.data);
      const flattened: Array<Record<string, unknown>> = [];
      for (const job of jobs) {
        const mapped = jobRow(job) as Record<string, unknown>;
        const children = Array.isArray(job.Appointments) ? job.Appointments as Array<Record<string, unknown>> : [];
        for (const child of children) {
          flattened.push({
            job_number: mapped.job_number,
            asset_id: mapped.asset_id,
            contract: mapped.contract,
            priority: mapped.priority,
            target_at: mapped.target_at,
            ...appointmentRow(child),
          });
        }
      }
      const counts = flattened.reduce<Record<string, number>>((acc, row) => {
        const key = String(row.availability_state);
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      }, {});
      const futureCount = flattened.filter((row) => row.is_future === true).length;
      const dates = flattened.map((row) => String(row.appointment_at ?? '').slice(0, 10)).filter(Boolean).sort();
      const matched = flattened.filter((row) => {
        if (wanted && row.availability_state !== wanted) return false;
        if (futureOnly && row.is_future !== true) return false;
        return true;
      });

      return json({
        success: true,
        operation,
        endpoint: '/JOBS',
        http_status: jobsResponse.status,
        duration_ms: jobsResponse.duration_ms,
        total: flattened.length,
        matched: matched.length,
        returned: Math.min(matched.length, limit),
        truncated: matched.length > limit,
        counts,
        future_count: futureCount,
        latest_appointment_at: dates.length ? dates[dates.length - 1] : null,
        no_future_appointments: futureCount === 0,
        today,
        rows: matched.slice(0, limit),
        sample_raw: jobs[0] ?? null,
      });
    }

    if (operation === 'jobs.list' || operation === 'jobs.by_day') {

      const day = typeof inputs.day === 'string' ? inputs.day.trim() : '';
      const candidates = operation === 'jobs.by_day' && day ? dateVariants(day) : ['/JOBS'];
      let last: { path: string; status: number; data: unknown; duration_ms: number } | null = null;
      for (const path of candidates) {
        const response = await mriGet(connection, path);
        last = { path, status: response.status, data: response.data, duration_ms: response.duration_ms };
        if (response.ok) {
          let rows = asArray(response.data);
          const total = rows.length;
          let filteredClientSide = false;
          if (operation === 'jobs.by_day' && day) {
            const matches = rows.filter((row) => String(jobRow(row).logged_at ?? '').slice(0, 10) === day);
            if (matches.length !== rows.length) { rows = matches; filteredClientSide = true; }
          }
          return json({
            success: true,
            operation,
            endpoint: path,
            http_status: response.status,
            duration_ms: response.duration_ms,
            total,
            returned: Math.min(rows.length, limit),
            truncated: rows.length > limit,
            server_side_date_filter: operation === 'jobs.by_day' ? !filteredClientSide && path !== '/JOBS' : null,
            rows: rows.slice(0, limit).map(jobRow),
            sample_raw: rows[0] ?? null,
          });
        }
      }
      return json({
        error: `MRI Housing returned HTTP ${last?.status ?? 0} for ${last?.path ?? '/JOBS'}.`,
        endpoint: last?.path,
        http_status: last?.status,
        detail: typeof last?.data === 'string' ? last?.data.slice(0, 500) : JSON.stringify(last?.data ?? {}).slice(0, 500),
      }, 502);
    }

    if (operation === 'repairs.get_job' || operation === 'property.get') {
      if (operation === 'property.get') {
        const reference = String(inputs.property_ref ?? inputs.asset_id ?? '').trim();
        if (!reference) return json({ error: 'A property reference is required.' }, 400);
        const lookup = await lookupProperty(connection, reference);
        if (!lookup.match) {
          return json({
            error: `No property record was returned by MRI for reference ${reference}.`,
            attempts: lookup.attempts,
          }, 404);
        }
        return json({
          success: true,
          operation,
          endpoint: lookup.endpoint,
          attempts: lookup.attempts,
          http_status: 200,
          total: 1,
          returned: 1,
          truncated: false,
          rows: [propertyRow(lookup.match)],
          sample_raw: lookup.match,
        });
      }


      const jobNumber = String(inputs['repair.job_number'] ?? inputs.job_number ?? '').trim();
      if (!jobNumber) return json({ error: 'A job number is required.' }, 400);
      const encoded = encodeURIComponent(jobNumber);
      const jobResponse = await mriGet(connection, `/JOBS/${encoded}`);
      if (!jobResponse.ok) {
        return json({
          error: `MRI Housing returned HTTP ${jobResponse.status} for job ${jobNumber}.`,
          http_status: jobResponse.status,
          detail: typeof jobResponse.data === 'string' ? jobResponse.data.slice(0, 500) : JSON.stringify(jobResponse.data ?? {}).slice(0, 500),
        }, 502);
      }
      const raw = (jobResponse.data ?? {}) as Record<string, unknown>;
      const appointmentsRaw = Array.isArray(raw.Appointments) ? raw.Appointments as Array<Record<string, unknown>> : [];

      let notes: Array<Record<string, unknown>> = [];
      let notesStatus: number | null = null;
      try {
        const notesResponse = await mriGet(connection, `/JOBS/${encoded}/JOBNOTES`);
        notesStatus = notesResponse.status;
        if (notesResponse.ok) notes = asArray(notesResponse.data).filter((note) => Object.keys(note).length > 0);
      } catch { /* notes optional */ }

      let property: Record<string, unknown> | null = null;
      let propertyRaw: Record<string, unknown> | null = null;
      const assetId = String(raw.AssetId ?? '').trim();
      let propertyAttempts: Array<{ path: string; http_status: number }> = [];
      if (assetId) {
        try {
          const lookup = await lookupProperty(connection, assetId);
          propertyAttempts = lookup.attempts;
          if (lookup.match) {
            propertyRaw = lookup.match;
            property = propertyRow(lookup.match) as Record<string, unknown>;
          }
        } catch { /* property context optional */ }
      }


      return json({
        success: true,
        operation,
        endpoint: `/JOBS/${encoded}`,
        http_status: jobResponse.status,
        duration_ms: jobResponse.duration_ms,
        total: 1,
        returned: 1,
        truncated: false,
        rows: [jobRow(raw)],
        appointments: appointmentsRaw.map(appointmentRow),
        appointment_count: appointmentsRaw.length,
        items: costItemRows(appointmentsRaw),
        notes,
        notes_status: notesStatus,
        notes_available: notes.length > 0,
        property,
        property_raw: propertyRaw,
        property_attempts: propertyAttempts,
        sample_raw: raw,
      });
    }

    return json({ error: `Preview operation ${operation} is not supported.` }, 400);
  } catch (error) {
    console.error('[mri-housing-preview]', error);
    return json({ error: error instanceof Error ? error.message : 'MRI Housing preview failed.' }, 500);
  }
});
