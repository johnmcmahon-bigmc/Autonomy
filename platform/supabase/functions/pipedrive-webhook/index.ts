import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Pipedrive webhook receiver (v1.1).
//
// Flow:
//   1. Pipedrive POSTs a delivery to this endpoint with HTTP Basic auth.
//   2. We decode the Basic auth → { username, password }.
//      * username = integration_id (we set this when registering the webhook)
//      * password = webhook_secret stored on integrations.connection_data.webhook_secret
//   3. Compare against the stored secret (constant-time) — reject on mismatch.
//   4. Log the delivery to pipedrive_webhook_events.
//   5. Upsert the changed row into the matching pipedrive_* table so downstream
//      chains (knowledge sync, deal attribution, etc.) see the latest state.
//   6. Update pipedrive_webhooks.last_delivery_* for the audit card.
//
// Pipedrive v1 webhook payload shape:
//   {
//     v: 1,
//     meta: { action, object, id, company_id, user_id, timestamp, host, ... },
//     current: {...full object...},
//     previous: {...full object or null...},
//     event: "updated.deal"
//   }
//
// Pipedrive v2 webhook payload shape (newer format Pipedrive is migrating to):
//   {
//     meta: { action, entity, id, ... },
//     data: {...},
//     previous: {...}
//   }
// We normalise both.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function parseBasicAuth(header: string | null): { user: string; pass: string } | null {
  if (!header || !header.toLowerCase().startsWith('basic ')) return null;
  try {
    const decoded = atob(header.slice(6).trim());
    const i = decoded.indexOf(':');
    if (i < 0) return null;
    return { user: decoded.slice(0, i), pass: decoded.slice(i + 1) };
  } catch {
    return null;
  }
}

// Constant-time string comparison to dodge timing attacks on the webhook secret.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function toIsoOrNull(v: any): string | null {
  if (!v) return null;
  try {
    const d = new Date(String(v).replace(' ', 'T') + (String(v).endsWith('Z') ? '' : 'Z'));
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  } catch {
    return null;
  }
}

// ── Upsert handlers per object type ──────────────────────────────────────
// Each handler maps a Pipedrive payload → our table row shape. We intentionally
// keep the mapping small and defensive: partial webhook payloads must not nuke
// rows that were populated by the full sync.

async function upsertDeal(supabase: any, integrationId: string, data: any) {
  if (!data?.id) return;
  await supabase.from('pipedrive_deals').upsert({
    integration_id: integrationId,
    pipedrive_deal_id: String(data.id),
    title: data.title ?? null,
    value: data.value != null ? Number(data.value) : null,
    currency: data.currency ?? null,
    status: data.status ?? null,
    pipeline_id: data.pipeline_id != null ? String(data.pipeline_id) : null,
    stage_id: data.stage_id != null ? String(data.stage_id) : null,
    person_id: data.person_id?.value != null
      ? String(data.person_id.value)
      : (data.person_id != null ? String(data.person_id) : null),
    org_id: data.org_id?.value != null
      ? String(data.org_id.value)
      : (data.org_id != null ? String(data.org_id) : null),
    owner_id: data.user_id?.id != null ? String(data.user_id.id) : null,
    owner_name: data.user_id?.name ?? null,
    add_time: toIsoOrNull(data.add_time),
    update_time: toIsoOrNull(data.update_time),
    close_time: toIsoOrNull(data.close_time),
    won_time: toIsoOrNull(data.won_time),
    lost_time: toIsoOrNull(data.lost_time),
    lost_reason: data.lost_reason ?? null,
    expected_close_date: data.expected_close_date ?? null,
    raw: data,
  }, { onConflict: 'integration_id,pipedrive_deal_id' });
}

async function upsertPerson(supabase: any, integrationId: string, data: any) {
  if (!data?.id) return;
  await supabase.from('pipedrive_persons').upsert({
    integration_id: integrationId,
    pipedrive_person_id: String(data.id),
    name: data.name ?? null,
    email: Array.isArray(data.email) ? data.email : null,
    phone: Array.isArray(data.phone) ? data.phone : null,
    org_id: data.org_id?.value != null
      ? String(data.org_id.value)
      : (data.org_id != null ? String(data.org_id) : null),
    owner_id: data.owner_id?.id != null
      ? String(data.owner_id.id)
      : (data.owner_id != null ? String(data.owner_id) : null),
    owner_name: data.owner_id?.name ?? null,
    add_time: toIsoOrNull(data.add_time),
    update_time: toIsoOrNull(data.update_time),
    raw: data,
  }, { onConflict: 'integration_id,pipedrive_person_id' });
}

async function upsertOrganization(supabase: any, integrationId: string, data: any) {
  if (!data?.id) return;
  await supabase.from('pipedrive_organizations').upsert({
    integration_id: integrationId,
    pipedrive_org_id: String(data.id),
    name: data.name ?? null,
    address: data.address ?? null,
    owner_id: data.owner_id?.id != null
      ? String(data.owner_id.id)
      : (data.owner_id != null ? String(data.owner_id) : null),
    owner_name: data.owner_id?.name ?? null,
    add_time: toIsoOrNull(data.add_time),
    update_time: toIsoOrNull(data.update_time),
    raw: data,
  }, { onConflict: 'integration_id,pipedrive_org_id' });
}

async function upsertActivity(supabase: any, integrationId: string, data: any) {
  if (!data?.id) return;
  await supabase.from('pipedrive_activities').upsert({
    integration_id: integrationId,
    pipedrive_activity_id: String(data.id),
    type: data.type ?? null,
    subject: data.subject ?? null,
    note: data.note ?? null,
    due_date: data.due_date ?? null,
    due_time: data.due_time ?? null,
    done: data.done ?? null,
    deal_id: data.deal_id != null ? String(data.deal_id) : null,
    person_id: data.person_id != null ? String(data.person_id) : null,
    org_id: data.org_id != null ? String(data.org_id) : null,
    owner_id: data.user_id != null ? String(data.user_id) : null,
    add_time: toIsoOrNull(data.add_time),
    update_time: toIsoOrNull(data.update_time),
    marked_as_done_time: toIsoOrNull(data.marked_as_done_time),
    raw: data,
  }, { onConflict: 'integration_id,pipedrive_activity_id' });
}

async function upsertNote(supabase: any, integrationId: string, data: any) {
  if (!data?.id) return;
  await supabase.from('pipedrive_notes').upsert({
    integration_id: integrationId,
    pipedrive_note_id: String(data.id),
    content: data.content ?? null,
    deal_id: data.deal_id != null ? String(data.deal_id) : null,
    person_id: data.person_id != null ? String(data.person_id) : null,
    org_id: data.org_id != null ? String(data.org_id) : null,
    user_id: data.user_id != null ? String(data.user_id) : null,
    add_time: toIsoOrNull(data.add_time),
    update_time: toIsoOrNull(data.update_time),
    raw: data,
  }, { onConflict: 'integration_id,pipedrive_note_id' });
}

async function upsertLead(supabase: any, integrationId: string, data: any) {
  if (!data?.id) return;
  await supabase.from('pipedrive_leads').upsert({
    integration_id: integrationId,
    pipedrive_lead_id: String(data.id),
    title: data.title ?? null,
    value_amount: data.value?.amount != null ? Number(data.value.amount) : null,
    value_currency: data.value?.currency ?? null,
    label_ids: Array.isArray(data.label_ids) ? data.label_ids : null,
    person_id: data.person_id != null ? String(data.person_id) : null,
    org_id: data.organization_id != null ? String(data.organization_id) : null,
    owner_id: data.owner_id != null ? String(data.owner_id) : null,
    source_name: data.source_name ?? null,
    was_seen: data.was_seen ?? null,
    add_time: toIsoOrNull(data.add_time),
    update_time: toIsoOrNull(data.update_time),
    expected_close_date: data.expected_close_date ?? null,
    raw: data,
  }, { onConflict: 'integration_id,pipedrive_lead_id' });
}

async function upsertProduct(supabase: any, integrationId: string, data: any) {
  if (!data?.id) return;
  await supabase.from('pipedrive_products').upsert({
    integration_id: integrationId,
    pipedrive_product_id: String(data.id),
    name: data.name ?? null,
    code: data.code ?? null,
    description: data.description ?? null,
    unit: data.unit ?? null,
    tax: data.tax != null ? Number(data.tax) : null,
    active_flag: data.active_flag ?? null,
    selectable: data.selectable ?? null,
    owner_id: data.owner_id != null ? String(data.owner_id) : null,
    prices: Array.isArray(data.prices) ? data.prices : null,
    add_time: toIsoOrNull(data.add_time),
    update_time: toIsoOrNull(data.update_time),
    raw: data,
  }, { onConflict: 'integration_id,pipedrive_product_id' });
}

// ── Delete handlers ──────────────────────────────────────────────────────
const deleteTableByObject: Record<string, { table: string; col: string }> = {
  deal:         { table: 'pipedrive_deals',         col: 'pipedrive_deal_id' },
  person:       { table: 'pipedrive_persons',       col: 'pipedrive_person_id' },
  organization: { table: 'pipedrive_organizations', col: 'pipedrive_org_id' },
  activity:     { table: 'pipedrive_activities',    col: 'pipedrive_activity_id' },
  note:         { table: 'pipedrive_notes',         col: 'pipedrive_note_id' },
  lead:         { table: 'pipedrive_leads',         col: 'pipedrive_lead_id' },
  product:      { table: 'pipedrive_products',      col: 'pipedrive_product_id' },
};

async function handleDelete(supabase: any, integrationId: string, object: string, objectId: string) {
  const t = deleteTableByObject[object];
  if (!t) return;
  await supabase
    .from(t.table)
    .delete()
    .eq('integration_id', integrationId)
    .eq(t.col, objectId);
}

// ── Main handler ─────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );

  // Parse + authenticate
  const auth = parseBasicAuth(req.headers.get('authorization'));
  if (!auth) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'WWW-Authenticate': 'Basic' },
    });
  }

  const integrationId = auth.user;
  const { data: integration } = await supabase
    .from('integrations')
    .select('id, connection_data')
    .eq('id', integrationId)
    .eq('integration_type', 'pipedrive')
    .maybeSingle();

  if (!integration) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const storedSecret: string | undefined = (integration.connection_data as any)?.webhook_secret;
  if (!storedSecret || !timingSafeEqual(storedSecret, auth.pass)) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Parse body
  let body: any;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'invalid json' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Normalise v1 (meta.action / meta.object / current) vs v2 (meta.action / meta.entity / data)
  const meta = body?.meta ?? {};
  const action: string = String(meta.action ?? meta.event_action ?? '').toLowerCase();
  const object: string = String(meta.object ?? meta.entity ?? '').toLowerCase();
  const objectId: string = String(meta.id ?? body?.data?.id ?? body?.current?.id ?? '');
  const payload: any = body?.current ?? body?.data ?? null;
  const pipedriveWebhookId: string | undefined =
    body?.meta?.webhook_id != null ? String(body.meta.webhook_id) : undefined;

  // Log the event (best-effort; never let logging failure reject the delivery)
  let eventRowId: string | null = null;
  try {
    const { data: logRow } = await supabase
      .from('pipedrive_webhook_events')
      .insert({
        integration_id: integrationId,
        pipedrive_webhook_id: pipedriveWebhookId ?? null,
        event_action: action || null,
        event_object: object || null,
        object_id: objectId || null,
        event_payload: body,
        processed: false,
      })
      .select('id')
      .single();
    eventRowId = logRow?.id ?? null;
  } catch (e) {
    console.warn('pipedrive webhook event log failed:', e);
  }

  // Dispatch
  let processingError: string | null = null;
  try {
    // Pipedrive v1 uses "added" | "updated" | "merged" | "deleted"
    // Pipedrive v2 uses "create" | "change" | "delete"
    const isDelete = action === 'deleted' || action === 'delete';
    const isCreateOrUpdate =
      action === 'added' || action === 'updated' || action === 'merged' ||
      action === 'create' || action === 'change';

    if (isDelete) {
      if (object && objectId) {
        await handleDelete(supabase, integrationId, object, objectId);
      }
    } else if (isCreateOrUpdate && payload) {
      switch (object) {
        case 'deal':         await upsertDeal(supabase, integrationId, payload); break;
        case 'person':       await upsertPerson(supabase, integrationId, payload); break;
        case 'organization': await upsertOrganization(supabase, integrationId, payload); break;
        case 'activity':     await upsertActivity(supabase, integrationId, payload); break;
        case 'note':         await upsertNote(supabase, integrationId, payload); break;
        case 'lead':         await upsertLead(supabase, integrationId, payload); break;
        case 'product':      await upsertProduct(supabase, integrationId, payload); break;
        default:
          // Unknown object type — still log, but don't treat as error.
          console.log('Unhandled Pipedrive webhook object:', object);
      }
    }
  } catch (e: any) {
    console.error('Pipedrive webhook processing failed:', e);
    processingError = e?.message ?? String(e);
  }

  // Finalise the event log row
  if (eventRowId) {
    await supabase
      .from('pipedrive_webhook_events')
      .update({
        processed: processingError == null,
        processing_error: processingError,
      })
      .eq('id', eventRowId);
  }

  // Update the subscription's last delivery metadata for the audit card
  if (pipedriveWebhookId) {
    await supabase
      .from('pipedrive_webhooks')
      .update({
        last_delivery_at: new Date().toISOString(),
        last_delivery_status: processingError ? 'failed' : 'ok',
        last_error_message: processingError,
      })
      .eq('integration_id', integrationId)
      .eq('pipedrive_webhook_id', pipedriveWebhookId);
  }

  // Always 200 to Pipedrive so it doesn't hammer us with retries on a transient
  // processing error — the error is captured in pipedrive_webhook_events for replay.
  return new Response(JSON.stringify({ success: true, processed: processingError == null }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
