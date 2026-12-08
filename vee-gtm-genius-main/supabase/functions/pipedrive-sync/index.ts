import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Pipedrive multi-phase sync runner.
//
// Architecture notes:
//   * Every API call is made against the per-company `api_domain` stored in
//     integrations.connection_data.api_domain (NOT a fixed host).
//   * Access tokens have a ~1 hour TTL (3599s). We refresh on-demand before
//     every run if the stored expiry is within 60s of now.
//   * `runSyncPhase` opens a pipedrive_sync_logs row with sync_source written
//     at INSERT time (never a post-sync UPDATE), and closes it with
//     `completed` or `failed` on exit.
//   * Custom field resolution: /dealFields, /personFields, /organizationFields
//     return 40-char hash keys + their human labels. We cache them in
//     pipedrive_field_mappings so we don't refetch on every record.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

// ── Encryption helpers (AES-GCM, shared key with HubSpot) ────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  return crypto.subtle.importKey('raw', b64ToBytes(keyB64), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null;
  const key = await getCryptoKeyOptional();
  if (!key) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain)));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}
async function decryptToken(data?: string | null): Promise<string | null> {
  if (!data) return null;
  if (!data.includes(':')) return data;
  const key = await getCryptoKeyOptional();
  if (!key) return null;
  try {
    const [ivB, ctB] = data.split(':');
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(ivB) }, key, b64ToBytes(ctB));
    return new TextDecoder().decode(plain);
  } catch { return null; }
}

// ── Sync phase runner ────────────────────────────────────────────────────
// Inserts a 'running' row at phase start with sync_source, updates to
// 'completed' or 'failed' at phase end. Mirrors the HubSpot pattern so the
// unified IntegrationSyncCard can render Pipedrive logs identically.
interface PhaseResult {
  records_processed?: number;
  records_created?: number;
  records_updated?: number;
  [extra: string]: any;
}

async function runSyncPhase(
  supabase: any,
  integrationId: string,
  syncType: string,
  syncSource: string,
  fn: () => Promise<PhaseResult>,
): Promise<PhaseResult> {
  const started_at = new Date().toISOString();
  const { data: logRow, error: insertErr } = await supabase
    .from('pipedrive_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type: syncType,
      status: 'running',
      sync_source: syncSource,
      started_at,
    })
    .select('id')
    .single();
  if (insertErr) {
    console.error(`Failed to open sync log for ${syncType}`, insertErr);
  }

  try {
    const result = await fn();
    if (logRow?.id) {
      await supabase.from('pipedrive_sync_logs').update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        records_processed: result.records_processed ?? 0,
        records_created: result.records_created ?? 0,
        records_updated: result.records_updated ?? 0,
      }).eq('id', logRow.id);
    }
    return result;
  } catch (err: any) {
    console.error(`Sync phase ${syncType} failed:`, err);
    if (logRow?.id) {
      await supabase.from('pipedrive_sync_logs').update({
        status: 'failed',
        completed_at: new Date().toISOString(),
        error_message: err?.message ?? String(err),
      }).eq('id', logRow.id);
    }
    throw err;
  }
}

// ── Paginated GET helper (Pipedrive uses start + limit) ──────────────────
async function pipedriveGetAll<T = any>(
  apiDomain: string,
  accessToken: string,
  path: string,
  extraParams: Record<string, string> = {},
): Promise<T[]> {
  const results: T[] = [];
  let start = 0;
  const limit = 500; // Pipedrive max
  while (true) {
    const url = new URL(`${apiDomain}/api/v1${path}`);
    url.searchParams.set('start', String(start));
    url.searchParams.set('limit', String(limit));
    for (const [k, v] of Object.entries(extraParams)) {
      url.searchParams.set(k, v);
    }
    const res = await fetch(url.toString(), {
      headers: { 'Authorization': `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Pipedrive API ${path} error ${res.status}: ${text?.slice(0, 300) || 'no body'}`);
    }
    const body = await res.json();
    const page: T[] = Array.isArray(body?.data) ? body.data : (body?.data ? [body.data] : []);
    results.push(...page);
    const more = body?.additional_data?.pagination?.more_items_in_collection;
    const nextStart = body?.additional_data?.pagination?.next_start;
    if (!more || nextStart == null) break;
    start = Number(nextStart);
    if (!Number.isFinite(start)) break;
  }
  return results;
}

function toIsoOrNull(v: any): string | null {
  if (!v) return null;
  try {
    const d = new Date(String(v).replace(' ', 'T') + (String(v).endsWith('Z') ? '' : 'Z'));
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  } catch { return null; }
}

// ── Phase implementations ────────────────────────────────────────────────

async function syncFieldMappings(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  const objectTypes: Array<{ object_type: string; path: string }> = [
    { object_type: 'deal', path: '/dealFields' },
    { object_type: 'person', path: '/personFields' },
    { object_type: 'organization', path: '/organizationFields' },
  ];

  let processed = 0;
  let created = 0;
  let updated = 0;

  for (const { object_type, path } of objectTypes) {
    const fields = await pipedriveGetAll<any>(apiDomain, accessToken, path);
    for (const f of fields) {
      processed++;
      const row = {
        integration_id: integrationId,
        object_type,
        field_key: String(f.key),
        field_label: f.name ?? null,
        field_type: f.field_type ?? null,
        options: Array.isArray(f.options) ? f.options : null,
        last_refreshed_at: new Date().toISOString(),
      };
      const { error } = await supabase
        .from('pipedrive_field_mappings')
        .upsert(row, { onConflict: 'integration_id,object_type,field_key' });
      if (error) {
        console.error('field mapping upsert error', error, row);
      } else {
        created++;
      }
    }
  }

  return { records_processed: processed, records_created: created, records_updated: updated };
}

async function syncPipelinesAndStages(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult & { pipelineLabelMap: Record<string, string>; stageLabelMap: Record<string, string> }> {
  const pipelines = await pipedriveGetAll<any>(apiDomain, accessToken, '/pipelines');
  const stages = await pipedriveGetAll<any>(apiDomain, accessToken, '/stages');

  const pipelineLabelMap: Record<string, string> = {};
  const stageLabelMap: Record<string, string> = {};

  let processed = 0;
  let created = 0;

  for (const p of pipelines) {
    processed++;
    const pid = String(p.id);
    pipelineLabelMap[pid] = p.name ?? pid;
    const { error } = await supabase
      .from('pipedrive_pipelines')
      .upsert({
        integration_id: integrationId,
        pipedrive_pipeline_id: pid,
        name: p.name ?? null,
        active: p.active ?? true,
        order_nr: p.order_nr ?? null,
        raw: p,
      }, { onConflict: 'integration_id,pipedrive_pipeline_id' });
    if (!error) created++;
  }

  for (const s of stages) {
    processed++;
    const sid = String(s.id);
    stageLabelMap[sid] = s.name ?? sid;
    const { error } = await supabase
      .from('pipedrive_stages')
      .upsert({
        integration_id: integrationId,
        pipedrive_stage_id: sid,
        pipedrive_pipeline_id: s.pipeline_id != null ? String(s.pipeline_id) : null,
        name: s.name ?? null,
        order_nr: s.order_nr ?? null,
        deal_probability: s.deal_probability ?? null,
        raw: s,
      }, { onConflict: 'integration_id,pipedrive_stage_id' });
    if (!error) created++;
  }

  return {
    records_processed: processed,
    records_created: created,
    records_updated: 0,
    pipelineLabelMap,
    stageLabelMap,
  };
}

async function syncOrganizations(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  const orgs = await pipedriveGetAll<any>(apiDomain, accessToken, '/organizations');
  let created = 0;
  for (const o of orgs) {
    const { error } = await supabase
      .from('pipedrive_organizations')
      .upsert({
        integration_id: integrationId,
        pipedrive_org_id: String(o.id),
        name: o.name ?? null,
        address: o.address ?? null,
        owner_id: o.owner_id?.id != null ? String(o.owner_id.id) : (o.owner_id != null ? String(o.owner_id) : null),
        owner_name: o.owner_id?.name ?? null,
        add_time: toIsoOrNull(o.add_time),
        update_time: toIsoOrNull(o.update_time),
        custom_fields: null,
        raw: o,
      }, { onConflict: 'integration_id,pipedrive_org_id' });
    if (!error) created++;
  }
  return { records_processed: orgs.length, records_created: created, records_updated: 0 };
}

async function syncPersons(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  const persons = await pipedriveGetAll<any>(apiDomain, accessToken, '/persons');
  let created = 0;
  for (const p of persons) {
    const { error } = await supabase
      .from('pipedrive_persons')
      .upsert({
        integration_id: integrationId,
        pipedrive_person_id: String(p.id),
        name: p.name ?? null,
        email: Array.isArray(p.email) ? p.email : null,
        phone: Array.isArray(p.phone) ? p.phone : null,
        org_id: p.org_id?.value != null ? String(p.org_id.value) : (p.org_id != null ? String(p.org_id) : null),
        owner_id: p.owner_id?.id != null ? String(p.owner_id.id) : (p.owner_id != null ? String(p.owner_id) : null),
        owner_name: p.owner_id?.name ?? null,
        add_time: toIsoOrNull(p.add_time),
        update_time: toIsoOrNull(p.update_time),
        custom_fields: null,
        raw: p,
      }, { onConflict: 'integration_id,pipedrive_person_id' });
    if (!error) created++;
  }
  return { records_processed: persons.length, records_created: created, records_updated: 0 };
}

async function syncDeals(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
  pipelineLabelMap: Record<string, string>,
  stageLabelMap: Record<string, string>,
  selectedPipelines: string[],
): Promise<PhaseResult & { dealIds: string[] }> {
  // Fetch all deals. The Pipedrive /deals endpoint does not natively filter
  // by pipeline, so we fetch and filter in-process against selectedPipelines.
  const deals = await pipedriveGetAll<any>(apiDomain, accessToken, '/deals', { status: 'all_not_deleted' });

  const filtered = selectedPipelines.length > 0
    ? deals.filter((d) => selectedPipelines.includes(String(d.pipeline_id)))
    : deals;

  // Build a set of known custom field hashes so we can pluck them off the row.
  const { data: fieldRows } = await supabase
    .from('pipedrive_field_mappings')
    .select('field_key')
    .eq('integration_id', integrationId)
    .eq('object_type', 'deal');
  const dealFieldKeys = new Set<string>((fieldRows ?? []).map((r: any) => r.field_key));

  let created = 0;
  const dealIds: string[] = [];
  for (const d of filtered) {
    const pid = d.pipeline_id != null ? String(d.pipeline_id) : null;
    const sid = d.stage_id != null ? String(d.stage_id) : null;

    // Extract custom fields (hash → value) from the raw record.
    const customFields: Record<string, any> = {};
    for (const k of Object.keys(d)) {
      if (k.length === 40 && dealFieldKeys.has(k)) {
        customFields[k] = d[k];
      }
    }

    const row = {
      integration_id: integrationId,
      pipedrive_deal_id: String(d.id),
      title: d.title ?? null,
      value: d.value != null ? Number(d.value) : null,
      currency: d.currency ?? null,
      status: d.status ?? null,
      pipeline_id: pid,
      stage_id: sid,
      pipeline_label: pid ? (pipelineLabelMap[pid] ?? null) : null,
      stage_label: sid ? (stageLabelMap[sid] ?? null) : null,
      person_id: d.person_id?.value != null ? String(d.person_id.value) : (d.person_id != null ? String(d.person_id) : null),
      org_id: d.org_id?.value != null ? String(d.org_id.value) : (d.org_id != null ? String(d.org_id) : null),
      owner_id: d.user_id?.id != null ? String(d.user_id.id) : null,
      owner_name: d.user_id?.name ?? null,
      add_time: toIsoOrNull(d.add_time),
      update_time: toIsoOrNull(d.update_time),
      close_time: toIsoOrNull(d.close_time),
      won_time: toIsoOrNull(d.won_time),
      lost_time: toIsoOrNull(d.lost_time),
      lost_reason: d.lost_reason ?? null,
      expected_close_date: d.expected_close_date ?? null,
      custom_fields: Object.keys(customFields).length > 0 ? customFields : null,
      raw: d,
    };

    const { error } = await supabase
      .from('pipedrive_deals')
      .upsert(row, { onConflict: 'integration_id,pipedrive_deal_id' });
    if (!error) {
      created++;
      dealIds.push(String(d.id));
    }
  }

  return {
    records_processed: filtered.length,
    records_created: created,
    records_updated: 0,
    dealIds,
  };
}

async function syncActivities(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  const activities = await pipedriveGetAll<any>(apiDomain, accessToken, '/activities', { user_id: '0' });
  let created = 0;
  for (const a of activities) {
    const { error } = await supabase
      .from('pipedrive_activities')
      .upsert({
        integration_id: integrationId,
        pipedrive_activity_id: String(a.id),
        type: a.type ?? null,
        subject: a.subject ?? null,
        note: a.note ?? null,
        due_date: a.due_date ?? null,
        due_time: a.due_time ?? null,
        done: a.done ?? null,
        deal_id: a.deal_id != null ? String(a.deal_id) : null,
        person_id: a.person_id != null ? String(a.person_id) : null,
        org_id: a.org_id != null ? String(a.org_id) : null,
        owner_id: a.user_id != null ? String(a.user_id) : null,
        add_time: toIsoOrNull(a.add_time),
        update_time: toIsoOrNull(a.update_time),
        marked_as_done_time: toIsoOrNull(a.marked_as_done_time),
        raw: a,
      }, { onConflict: 'integration_id,pipedrive_activity_id' });
    if (!error) created++;
  }
  return { records_processed: activities.length, records_created: created, records_updated: 0 };
}

async function syncNotes(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  const notes = await pipedriveGetAll<any>(apiDomain, accessToken, '/notes');
  let created = 0;
  for (const n of notes) {
    const { error } = await supabase
      .from('pipedrive_notes')
      .upsert({
        integration_id: integrationId,
        pipedrive_note_id: String(n.id),
        content: n.content ?? null,
        deal_id: n.deal_id != null ? String(n.deal_id) : null,
        person_id: n.person_id != null ? String(n.person_id) : null,
        org_id: n.org_id != null ? String(n.org_id) : null,
        user_id: n.user_id != null ? String(n.user_id) : null,
        add_time: toIsoOrNull(n.add_time),
        update_time: toIsoOrNull(n.update_time),
        raw: n,
      }, { onConflict: 'integration_id,pipedrive_note_id' });
    if (!error) created++;
  }
  return { records_processed: notes.length, records_created: created, records_updated: 0 };
}

async function syncFilesMetadata(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  // Metadata only — we do NOT download file contents in v1.0.
  const files = await pipedriveGetAll<any>(apiDomain, accessToken, '/files');
  let created = 0;
  for (const f of files) {
    const { error } = await supabase
      .from('pipedrive_files')
      .upsert({
        integration_id: integrationId,
        pipedrive_file_id: String(f.id),
        file_name: f.name ?? f.file_name ?? null,
        file_size: f.file_size != null ? Number(f.file_size) : null,
        file_type: f.file_type ?? null,
        url: f.url ?? null,
        deal_id: f.deal_id != null ? String(f.deal_id) : null,
        person_id: f.person_id != null ? String(f.person_id) : null,
        org_id: f.org_id != null ? String(f.org_id) : null,
        add_time: toIsoOrNull(f.add_time),
        update_time: toIsoOrNull(f.update_time),
        raw: f,
      }, { onConflict: 'integration_id,pipedrive_file_id' });
    if (!error) created++;
  }
  return { records_processed: files.length, records_created: created, records_updated: 0 };
}

async function syncLeads(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  // Pipedrive's Leads API shape is slightly different from deals:
  //   value: { amount, currency }
  //   organization_id (not org_id)
  const leads = await pipedriveGetAll<any>(apiDomain, accessToken, '/leads');
  let created = 0;
  for (const l of leads) {
    const { error } = await supabase
      .from('pipedrive_leads')
      .upsert({
        integration_id: integrationId,
        pipedrive_lead_id: String(l.id),
        title: l.title ?? null,
        value_amount: l.value?.amount != null ? Number(l.value.amount) : null,
        value_currency: l.value?.currency ?? null,
        label_ids: Array.isArray(l.label_ids) ? l.label_ids : null,
        person_id: l.person_id != null ? String(l.person_id) : null,
        org_id: l.organization_id != null ? String(l.organization_id) : null,
        owner_id: l.owner_id != null ? String(l.owner_id) : null,
        source_name: l.source_name ?? null,
        was_seen: l.was_seen ?? null,
        add_time: toIsoOrNull(l.add_time),
        update_time: toIsoOrNull(l.update_time),
        expected_close_date: l.expected_close_date ?? null,
        raw: l,
      }, { onConflict: 'integration_id,pipedrive_lead_id' });
    if (!error) created++;
  }
  return { records_processed: leads.length, records_created: created, records_updated: 0 };
}

async function syncProducts(
  apiDomain: string,
  accessToken: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  const products = await pipedriveGetAll<any>(apiDomain, accessToken, '/products');
  let created = 0;
  for (const p of products) {
    const { error } = await supabase
      .from('pipedrive_products')
      .upsert({
        integration_id: integrationId,
        pipedrive_product_id: String(p.id),
        name: p.name ?? null,
        code: p.code ?? null,
        description: p.description ?? null,
        unit: p.unit ?? null,
        tax: p.tax != null ? Number(p.tax) : null,
        active_flag: p.active_flag ?? null,
        selectable: p.selectable ?? null,
        owner_id: p.owner_id != null ? String(p.owner_id) : null,
        prices: Array.isArray(p.prices) ? p.prices : null,
        add_time: toIsoOrNull(p.add_time),
        update_time: toIsoOrNull(p.update_time),
        raw: p,
      }, { onConflict: 'integration_id,pipedrive_product_id' });
    if (!error) created++;
  }
  return { records_processed: products.length, records_created: created, records_updated: 0 };
}

// ── Main handler ─────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const body = await req.json();
    const {
      integration_id,
      action,
      sync_types = [
        'field_mappings',
        'pipelines',
        'persons',
        'organizations',
        'deals',
        'activities',
        'notes',
        'files_metadata',
        'leads',
        'products',
      ],
      sync_source = 'manual',
    } = body;

    if (!integration_id) {
      throw new Error('Integration ID is required');
    }

    // ── Action: save selected pipelines (used by PipedrivePipelineSettings) ──
    if (action === 'save_selected_pipelines') {
      const { selected_pipelines } = body;
      const { data: intRow } = await supabase
        .from('integrations')
        .select('connection_data')
        .eq('id', integration_id)
        .single();
      const existing = (intRow?.connection_data as Record<string, any>) || {};
      await supabase
        .from('integrations')
        .update({
          connection_data: { ...existing, selected_pipelines: selected_pipelines ?? [] },
        })
        .eq('id', integration_id);
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Load the integration row
    const { data: integration, error: intErr } = await supabase
      .from('integrations')
      .select('*')
      .eq('id', integration_id)
      .eq('integration_type', 'pipedrive')
      .single();
    if (intErr || !integration) {
      throw new Error(`Integration not found: ${intErr?.message ?? 'unknown'}`);
    }

    const apiDomain: string | undefined = (integration.connection_data as any)?.api_domain;
    if (!apiDomain) {
      throw new Error('Missing Pipedrive api_domain on integration — please reconnect');
    }

    // Load + decrypt tokens
    const { data: secretRow } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token, encrypted_refresh_token')
      .eq('integration_id', integration_id)
      .maybeSingle();

    let accessToken = await decryptToken(secretRow?.encrypted_access_token);
    let refreshToken = await decryptToken(secretRow?.encrypted_refresh_token);

    if (!accessToken && !refreshToken) {
      throw new Error('No Pipedrive access token — please reconnect');
    }

    // Refresh on-expiry. Pipedrive access tokens last ~1 hour. Refresh if
    // expires_at is within 60 seconds of now, or if we currently hold only
    // a refresh token.
    const expiresAt = integration.token_expires_at ? new Date(integration.token_expires_at).getTime() : 0;
    const needsRefresh = !accessToken || expiresAt - Date.now() < 60_000;
    if (needsRefresh && refreshToken) {
      const clientId = Deno.env.get('PIPEDRIVE_CLIENT_ID');
      const clientSecret = Deno.env.get('PIPEDRIVE_CLIENT_SECRET');
      if (clientId && clientSecret) {
        try {
          const refreshRes = await fetch('https://oauth.pipedrive.com/oauth/token', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              'Authorization': 'Basic ' + btoa(`${clientId}:${clientSecret}`),
            },
            body: new URLSearchParams({
              grant_type: 'refresh_token',
              refresh_token: refreshToken,
            }),
          });
          if (refreshRes.ok) {
            const refreshData = await refreshRes.json();
            accessToken = refreshData.access_token;
            const newRefresh = refreshData.refresh_token || refreshToken;
            await supabase.from('integration_secrets').upsert({
              integration_id,
              encrypted_access_token: await encryptToken(accessToken!),
              encrypted_refresh_token: await encryptToken(newRefresh),
              key_id: 'v1',
            }, { onConflict: 'integration_id' });
            await supabase.from('integrations').update({
              token_expires_at: new Date(Date.now() + (refreshData.expires_in ?? 3599) * 1000).toISOString(),
            }).eq('id', integration_id);
            console.log('Pipedrive token refreshed');
          } else {
            const txt = await refreshRes.text();
            console.warn('Pipedrive token refresh failed:', txt);
          }
        } catch (e) {
          console.warn('Pipedrive token refresh error:', e);
        }
      }
    }

    if (!accessToken) {
      throw new Error('No Pipedrive access token — please reconnect');
    }

    const selectedPipelines: string[] = (integration.connection_data as any)?.selected_pipelines || [];

    // Run phases in order. Pipelines/field_mappings must run before deals so
    // label resolution + custom field extraction work on first sync.
    let pipelineLabelMap: Record<string, string> = {};
    let stageLabelMap: Record<string, string> = {};
    let dealIds: string[] = [];
    const results: Array<{ type: string; processed: number }> = [];

    if (sync_types.includes('field_mappings')) {
      const r = await runSyncPhase(supabase, integration_id, 'field_mappings', sync_source, async () =>
        syncFieldMappings(apiDomain, accessToken!, integration_id, supabase));
      results.push({ type: 'field_mappings', processed: r.records_processed ?? 0 });
    }

    if (sync_types.includes('pipelines')) {
      const r = await runSyncPhase(supabase, integration_id, 'pipelines', sync_source, async () =>
        syncPipelinesAndStages(apiDomain, accessToken!, integration_id, supabase));
      pipelineLabelMap = (r as any).pipelineLabelMap ?? {};
      stageLabelMap = (r as any).stageLabelMap ?? {};
      results.push({ type: 'pipelines', processed: r.records_processed ?? 0 });
    }

    if (sync_types.includes('persons')) {
      const r = await runSyncPhase(supabase, integration_id, 'persons', sync_source, async () =>
        syncPersons(apiDomain, accessToken!, integration_id, supabase));
      results.push({ type: 'persons', processed: r.records_processed ?? 0 });
    }

    if (sync_types.includes('organizations')) {
      const r = await runSyncPhase(supabase, integration_id, 'organizations', sync_source, async () =>
        syncOrganizations(apiDomain, accessToken!, integration_id, supabase));
      results.push({ type: 'organizations', processed: r.records_processed ?? 0 });
    }

    if (sync_types.includes('deals')) {
      const r = await runSyncPhase(supabase, integration_id, 'deals', sync_source, async () =>
        syncDeals(apiDomain, accessToken!, integration_id, supabase, pipelineLabelMap, stageLabelMap, selectedPipelines));
      dealIds = (r as any).dealIds ?? [];
      results.push({ type: 'deals', processed: r.records_processed ?? 0 });
    }

    if (sync_types.includes('activities')) {
      const r = await runSyncPhase(supabase, integration_id, 'activities', sync_source, async () =>
        syncActivities(apiDomain, accessToken!, integration_id, supabase));
      results.push({ type: 'activities', processed: r.records_processed ?? 0 });
    }

    if (sync_types.includes('notes')) {
      const r = await runSyncPhase(supabase, integration_id, 'notes', sync_source, async () =>
        syncNotes(apiDomain, accessToken!, integration_id, supabase));
      results.push({ type: 'notes', processed: r.records_processed ?? 0 });
    }

    if (sync_types.includes('files_metadata')) {
      const r = await runSyncPhase(supabase, integration_id, 'files_metadata', sync_source, async () =>
        syncFilesMetadata(apiDomain, accessToken!, integration_id, supabase));
      results.push({ type: 'files_metadata', processed: r.records_processed ?? 0 });
    }

    if (sync_types.includes('leads')) {
      const r = await runSyncPhase(supabase, integration_id, 'leads', sync_source, async () =>
        syncLeads(apiDomain, accessToken!, integration_id, supabase));
      results.push({ type: 'leads', processed: r.records_processed ?? 0 });
    }

    if (sync_types.includes('products')) {
      const r = await runSyncPhase(supabase, integration_id, 'products', sync_source, async () =>
        syncProducts(apiDomain, accessToken!, integration_id, supabase));
      results.push({ type: 'products', processed: r.records_processed ?? 0 });
    }

    // Update last_synced_at
    await supabase
      .from('integrations')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('id', integration_id);

    // Trigger downstream chains (fire-and-forget)
    try {
      const { error: knowledgeErr } = await supabase.functions.invoke('pipedrive-knowledge-sync', {
        body: { integration_id },
      });
      if (knowledgeErr) console.error('pipedrive-knowledge-sync failed:', knowledgeErr);
    } catch (e) {
      console.error('pipedrive-knowledge-sync invoke error:', e);
    }

    if (sync_types.includes('deals') && dealIds.length > 0) {
      try {
        const { error: attrErr } = await supabase.functions.invoke('pipedrive-deal-attribution', {
          body: { integration_id, deal_ids: dealIds },
        });
        if (attrErr) console.error('pipedrive-deal-attribution failed:', attrErr);
      } catch (e) {
        console.error('pipedrive-deal-attribution invoke error:', e);
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('Pipedrive sync error:', error);
    return new Response(JSON.stringify({ error: error.message ?? 'Unexpected error' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
