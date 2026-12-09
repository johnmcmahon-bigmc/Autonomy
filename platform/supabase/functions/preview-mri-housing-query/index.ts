import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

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

type Filter = {
  field?: string;
  fieldLabel?: string;
  operator?: string;
  value?: unknown;
};

type Query = {
  context?: string;
  primaryObject?: string;
  filters?: Filter[];
  include?: Array<{ key?: string; label?: string; type?: string; sensitive?: boolean }>;
  limit?: number;
  executionPlan?: Array<{
    capabilityId?: string;
    operation?: string;
    profileStatus?: string;
    inputMappings?: Record<string, { mode?: string; value?: unknown }>;
  }>;
};

function replaceTokens(value: unknown, previewValues: Record<string, unknown>): unknown {
  if (typeof value === 'string') {
    if (Object.prototype.hasOwnProperty.call(previewValues, value)) return previewValues[value];
    return value.replace(/\{\{[^}]+\}\}/g, (token) => String(previewValues[token] ?? token));
  }
  if (Array.isArray(value)) return value.map((item) => replaceTokens(item, previewValues));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, replaceTokens(item, previewValues)]));
  }
  return value;
}

function unresolved(value: unknown) {
  return Array.from(new Set(JSON.stringify(value).match(/\{\{[^}]+\}\}/g) ?? []));
}

async function organisationForUser(userId: string) {
  const { data, error } = await admin
    .from('team_members')
    .select('teams!inner(organization_id)')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const team = Array.isArray((data as any)?.teams) ? (data as any).teams[0] : (data as any)?.teams;
  return String(team?.organization_id ?? '');
}

function inputFromQuery(query: Query, previewValues: Record<string, unknown>) {
  const filters = replaceTokens(query.filters ?? [], previewValues) as Filter[];
  const inputs: Record<string, unknown> = {
    'repair.limit': Math.min(Number(query.limit ?? 10) || 10, 10),
    'repair.query_filters': filters,
    'repair.include': (query.include ?? []).map((item) => item.key).filter(Boolean),
  };

  for (const filter of filters) {
    const value = filter.value;
    if (filter.field === 'property.asset_id' || filter.field === 'property.uprn') inputs['property.asset_id'] = value;
    if (filter.field === 'repair.job_number') inputs['repair.job_number'] = value;
    if (filter.field === 'rent.account_reference') inputs['rent.account_reference'] = value;
    if (filter.field === 'property.postcode') inputs['property.postcode'] = value;
    if (filter.field === 'resident.surname') inputs['resident.surname'] = value;
  }

  const firstStep = query.executionPlan?.[0];
  for (const [key, mapping] of Object.entries(firstStep?.inputMappings ?? {})) {
    const value = replaceTokens(mapping.value, previewValues);
    if (mapping.mode !== 'query') inputs[key] = value;
  }
  return inputs;
}

function flattenJob(raw: Record<string, unknown>) {
  return {
    job_number: raw.job_number ?? raw.JobNo ?? raw.AccuServJobNo ?? null,
    description: raw.description ?? raw.JobDescription ?? raw.Description ?? null,
    status: raw.status ?? raw.Status ?? null,
    priority: raw.priority ?? raw.Priority ?? null,
    property: raw.asset_id ?? raw.AssetId ?? null,
    reported_at: raw.logged_at ?? raw.LoggedDate ?? null,
    next_appointment: Array.isArray(raw.appointments) && raw.appointments.length
      ? String((raw.appointments[0] as Record<string, unknown>)?.AppointmentDate ?? (raw.appointments[0] as Record<string, unknown>)?.date ?? '')
      : null,
  };
}

function previewRows(operation: string, payload: any) {
  if (operation === 'repairs.build_reporting_corpus') {
    const jobs = payload?.data?.corpus?.jobs ?? [];
    return (Array.isArray(jobs) ? jobs : []).slice(0, 10).map((job) => {
      const record = job as Record<string, unknown>;
      return {
        job_ref: record.job_ref,
        property_ref: record.property_ref,
        status: record.status,
        trade: record.trade,
        logged_on: record.logged_on,
        completed_on: record.completed_on,
        days_to_completion: record.days_to_completion,
        appointment_count: record.appointment_count,
        evidence_count: record.evidence_count,
        cost_total: record.cost_total,
      };
    });
  }
  if (operation === 'repairs.search_appointments') {
    const appointments = payload?.data?.repair?.appointments ?? payload?.data?.raw ?? [];
    return (Array.isArray(appointments) ? appointments : []).slice(0, 10).map((appointment) => appointment as Record<string, unknown>);
  }
  if (operation === 'repairs.search_jobs' || operation === 'repairs.list_jobs_by_day') {
    const jobs = payload?.data?.repair?.jobs ?? payload?.data?.raw ?? [];
    return (Array.isArray(jobs) ? jobs : []).slice(0, 10).map((job) => flattenJob(job as Record<string, unknown>));
  }
  if (operation === 'repairs.get_job' || operation === 'repairs.get_complete_context') {
    const repair = payload?.data?.repair ?? payload?.data ?? {};
    return [flattenJob(repair as Record<string, unknown>)];
  }
  if (operation === 'repairs.get_notes') {
    const notes = payload?.data?.repair?.notes ?? [];
    return (Array.isArray(notes) ? notes : []).slice(0, 10).map((note, index) => ({ note: typeof note === 'string' ? note : JSON.stringify(note), sequence: index + 1 }));
  }
  if (operation === 'repairs.get_evidence') {
    const documents = payload?.data?.repair?.documents ?? [];
    return (Array.isArray(documents) ? documents : []).slice(0, 10).map((document, index) => ({ document: typeof document === 'string' ? document : JSON.stringify(document), sequence: index + 1 }));
  }
  return [];
}

/** Business-readable headline figures for the reporting corpus preview. */
function corpusHeadline(payload: any) {
  const data = payload?.data ?? {};
  const summary = data.summary ?? {};
  const quality = data.retrieval_quality ?? {};
  return {
    dataset_mode: data.dataset_mode ?? summary.dataset_mode ?? 'unknown',
    mandatory_warning: data.mandatory_warning ?? null,
    server_side_filter_applied: data.server_side_filter_applied ?? null,
    filter_applied_by_autonomy: data.filter_applied_by_autonomy ?? null,
    collection_completeness: data.collection_completeness ?? null,
    corpus_partial: Boolean(data.corpus_partial),
    requested_period: summary.requested_period ?? null,
    effective_period: summary.effective_period ?? null,
    jobs_in_period: summary.jobs_in_period ?? 0,
    jobs_selected: summary.jobs_selected ?? 0,
    jobs_enriched: summary.jobs_enriched ?? 0,
    appointment_count: summary.appointment_count ?? 0,
    evidence_document_count: summary.evidence_document_count ?? 0,
    evidence_unavailable_count: summary.evidence_unavailable_count ?? 0,
    cost_line_count: summary.cost_line_count ?? 0,
    total_value: summary.total_value ?? 0,
    retrieval_quality: {
      success_rate: quality.success_rate ?? null,
      requests_attempted: quality.requests_attempted ?? 0,
      requests_failed: quality.requests_failed ?? 0,
      partial: Boolean(quality.partial),
    },
    field_completeness: data.field_completeness ?? [],
  };
}


function columnsForRows(rows: Array<Record<string, unknown>>) {
  const labels: Record<string, string> = {
    job_number: 'Repair', description: 'Description', status: 'Status', priority: 'Priority',
    property: 'Property', reported_at: 'Reported', next_appointment: 'Next appointment',
    note: 'Note', document: 'Document', sequence: '#',
    appointment_id: 'Appointment (JEK)', slot: 'Slot', appointment_at: 'Appointment',
    action_required: 'Action required', classification: 'Type', trade: 'Trade',
    operative: 'Operative', problem_detail: 'Problem detail', property_asset_id: 'Property',
  };
  const keys = rows.length ? Object.keys(rows[0]) : [];
  return keys.map((key) => ({ key, label: labels[key] ?? key.replace(/_/g, ' ') }));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const userId = String(body.user_id ?? '').trim();
    const query = body.query as Query;
    const previewValues = body.preview_values && typeof body.preview_values === 'object'
      ? body.preview_values as Record<string, unknown>
      : {};
    if (!userId) return json({ error: 'A signed-in user is required to preview MRI data.' }, 401);
    if (!query?.executionPlan?.length) return json({ error: 'Generate and validate the MRI query before previewing it.' }, 400);

    const unresolvedTokens = unresolved(replaceTokens(query, previewValues));
    if (unresolvedTokens.length) {
      return json({ error: `Add preview values for ${unresolvedTokens.join(', ')}.` }, 422);
    }

    const organizationId = await organisationForUser(userId);
    if (!organizationId) return json({ error: 'The user is not a member of an organisation with MRI Housing access.' }, 403);

    const step = query.executionPlan[0];
    if (step.profileStatus === 'profile_required') {
      return json({ error: 'This MRI connection does not yet have the required API profile enabled. Ask an administrator to configure this area in Connectors.' }, 409);
    }

    const operation = String(step.operation ?? '').trim();
    const inputs = inputFromQuery(query, previewValues);
    if (operation === 'repairs.build_reporting_corpus') {
      // Keep previews light; the published Procedure uses the authored maximum.
      inputs['repair.maximum_jobs'] = Math.min(Number(inputs['repair.maximum_jobs'] ?? 10) || 10, 10);
      inputs['reporting.redact_for_analysis'] = true;
      delete inputs['repair.limit'];
      delete inputs['repair.query_filters'];
      delete inputs['repair.include'];
    }
    const response = await fetch(`${supabaseUrl}/functions/v1/mri-housing-execute`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organization_id: organizationId,
        direction: 'read',
        operation,
        inputs,
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload?.error) {
      return json({ error: payload?.error ?? 'MRI Housing could not execute this preview.' }, response.status || 502);
    }

    const rows = previewRows(operation, payload);
    const warnings: string[] = [];
    if (payload?.data?.server_side_filter === false || payload?.data?.server_side_date_filter === false || payload?.data?.server_side_filter_applied === false) {
      warnings.push('Some filters were applied by Autonomy after MRI returned the records.');
    }

    if (operation === 'repairs.build_reporting_corpus') {
      const headline = corpusHeadline(payload);
      const corpusWarnings = Array.isArray(payload?.data?.data_quality_warnings) ? payload.data.data_quality_warnings as string[] : [];
      if (headline.mandatory_warning) warnings.push(String(headline.mandatory_warning));
      if (headline.corpus_partial) {
        warnings.push('The reporting corpus is partial because records were capped or one or more enrichment calls failed.');
      }
      if (headline.dataset_mode === 'historic_fallback') {
        warnings.push('Dataset mode is HISTORIC FALLBACK. These figures are not current performance.');
      }
      warnings.push(...corpusWarnings);
      return json({
        status: headline.corpus_partial || headline.retrieval_quality.partial || headline.dataset_mode !== 'current_period' ? 'partial' : 'passed',
        columns: columnsForRows(rows),
        rows,
        resultCount: rows.length,
        totalCount: headline.jobs_selected,
        summary: headline,
        message: `Dataset mode ${headline.dataset_mode}. ${headline.jobs_in_period} jobs in period, ${headline.jobs_selected} selected, ${headline.jobs_enriched} enriched, ${headline.appointment_count} appointments, ${headline.cost_line_count} cost lines totalling £${headline.total_value}, ${headline.evidence_document_count} evidence documents (${headline.evidence_unavailable_count} unavailable). Retrieval success ${headline.retrieval_quality.success_rate}%.`,
        warnings,
        executedAt: new Date().toISOString(),
      });
    }

    const totalCount = Number(payload?.data?.repair?.appointment_count ?? payload?.data?.repair?.job_count ?? rows.length) || rows.length;
    return json({
      status: warnings.length ? 'partial' : 'passed',
      columns: columnsForRows(rows),
      rows,
      resultCount: rows.length,
      totalCount,
      message: rows.length ? 'Read-only data retrieved from the connected MRI Housing environment.' : 'The query ran successfully but returned no matching records.',
      warnings,
      executedAt: new Date().toISOString(),
    });

  } catch (error) {
    console.error('[preview-mri-housing-query]', error);
    return json({ error: error instanceof Error ? error.message : 'MRI Housing data could not be previewed.' }, 500);
  }
});
