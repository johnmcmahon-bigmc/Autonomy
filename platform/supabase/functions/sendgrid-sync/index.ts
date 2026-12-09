/**
 * SendGrid Sync — multi-phase runner.
 *
 * POST  { integration_id, sync_types: string[], sync_source: 'manual'|'initial'|'automated_nightly' }
 *
 * Phases:
 *   * templates — GET /v3/templates?generations=dynamic, then GET each template
 *                 to extract the active version's subject + html_content and
 *                 parse Handlebars {{variable}} tokens.
 *   * senders   — GET /v3/verified_senders + GET /v3/senders (legacy single
 *                 sender verification). Merged into sendgrid_senders with a
 *                 sender_type discriminator.
 *
 * Every call is routed to the region-aware base URL
 * (api.sendgrid.com vs api.eu.sendgrid.com) based on
 * integration.connection_data.data_region.
 *
 * Sync logs follow the insert-time pattern used by pipedrive-sync — a
 * 'running' row is inserted at phase start with sync_source, then updated to
 * 'completed' or 'failed' on exit. Never a post-sync time-window UPDATE.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Decryption helpers (AES-GCM, same key as twilio/elevenlabs) ──────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

async function getCryptoKey(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
}

async function decryptSecret(encrypted: string): Promise<string> {
  if (!encrypted.includes(':')) return encrypted; // plaintext passthrough
  const key = await getCryptoKey();
  if (!key) return encrypted;
  const [ivB64, cipherB64] = encrypted.split(':');
  const iv = b64ToBytes(ivB64);
  const cipher = b64ToBytes(cipherB64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

function getSendGridBaseUrl(region: string | null | undefined): string {
  return region === 'eu' ? 'https://api.eu.sendgrid.com' : 'https://api.sendgrid.com';
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ── Sync phase runner ────────────────────────────────────────────────────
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
    .from('sendgrid_sync_logs')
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
    console.error(`[sendgrid-sync] Failed to open sync log for ${syncType}`, insertErr);
  }

  try {
    const result = await fn();
    if (logRow?.id) {
      await supabase.from('sendgrid_sync_logs').update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        records_processed: result.records_processed ?? 0,
        records_created: result.records_created ?? 0,
        records_updated: result.records_updated ?? 0,
      }).eq('id', logRow.id);
    }
    return result;
  } catch (err: any) {
    console.error(`[sendgrid-sync] Phase ${syncType} failed:`, err);
    if (logRow?.id) {
      await supabase.from('sendgrid_sync_logs').update({
        status: 'failed',
        completed_at: new Date().toISOString(),
        error_message: err?.message ?? String(err),
      }).eq('id', logRow.id);
    }
    throw err;
  }
}

// ── Handlebars variable extraction ─────────────────────────────────────────
// Flat {{variable}} only. Block helpers like {{#each xs}} and paths with
// spaces are intentionally skipped in v1.0. Dotted paths like {{user.name}}
// are captured as the full dotted key.
function extractHandlebarsVariables(...inputs: (string | null | undefined)[]): string[] {
  const found = new Set<string>();
  const re = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;
  for (const text of inputs) {
    if (!text) continue;
    for (const m of String(text).matchAll(re)) {
      const key = m[1];
      if (!key) continue;
      // Skip Handlebars built-ins
      if (key === 'this' || key === 'else' || key.startsWith('@')) continue;
      found.add(key);
    }
  }
  return [...found];
}

// ── Phase: syncTemplates ───────────────────────────────────────────────────
async function syncTemplates(
  baseUrl: string,
  apiKey: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  const templates: any[] = [];
  let pageToken: string | null = null;

  // Paginate the templates index
  do {
    const url = new URL(`${baseUrl}/v3/templates`);
    url.searchParams.set('generations', 'dynamic');
    url.searchParams.set('page_size', '200');
    if (pageToken) url.searchParams.set('page_token', pageToken);

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`SendGrid /v3/templates error ${res.status}: ${text?.slice(0, 300)}`);
    }
    const body = await res.json();
    const page: any[] = Array.isArray(body?.result) ? body.result : [];
    templates.push(...page);

    // SendGrid's page_token flow: `_metadata.next` is a full URL we pluck the
    // page_token off, or null when we're done.
    const nextUrl = body?._metadata?.next;
    if (nextUrl && typeof nextUrl === 'string') {
      try {
        const parsed = new URL(nextUrl);
        pageToken = parsed.searchParams.get('page_token');
      } catch {
        pageToken = null;
      }
    } else {
      pageToken = null;
    }
  } while (pageToken);

  let created = 0;
  let updated = 0;

  for (const tmpl of templates) {
    const templateId = tmpl?.id;
    if (!templateId) continue;

    // Fetch full template to get versions + active version content
    let fullTmpl: any = tmpl;
    try {
      const detailRes = await fetch(`${baseUrl}/v3/templates/${templateId}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (detailRes.ok) {
        fullTmpl = await detailRes.json();
      }
    } catch (e) {
      console.warn(`[sendgrid-sync] Failed to fetch template detail ${templateId}:`, e);
    }

    const versions: any[] = Array.isArray(fullTmpl?.versions) ? fullTmpl.versions : [];
    const active = versions.find((v) => v?.active === 1) ?? versions[0] ?? null;
    const subject: string | null = active?.subject ?? null;
    const html: string | null = active?.html_content ?? null;
    const plain: string | null = active?.plain_content ?? null;
    const variables = extractHandlebarsVariables(subject, html, plain);

    const row = {
      integration_id: integrationId,
      sendgrid_template_id: String(templateId),
      name: fullTmpl?.name ?? tmpl?.name ?? 'Untitled',
      generation: fullTmpl?.generation ?? 'dynamic',
      active_version_id: active?.id ? String(active.id) : null,
      active_version_subject: subject,
      variables,
      updated_at_remote: fullTmpl?.updated_at ? new Date(fullTmpl.updated_at).toISOString() : null,
      raw: fullTmpl,
    };

    // We don't reliably know if this is an insert or update, so treat every
    // row as 'updated' for the records_updated counter and fall back to
    // checking if anything was returned.
    const { data: upsertRow, error: upsertErr } = await supabase
      .from('sendgrid_templates')
      .upsert(row, { onConflict: 'integration_id,sendgrid_template_id' })
      .select('id, created_at, updated_at')
      .single();
    if (upsertErr) {
      console.error(`[sendgrid-sync] Failed to upsert template ${templateId}:`, upsertErr);
      continue;
    }
    if (upsertRow?.created_at && upsertRow?.updated_at) {
      const c = new Date(upsertRow.created_at).getTime();
      const u = new Date(upsertRow.updated_at).getTime();
      if (Math.abs(u - c) < 2000) created++; else updated++;
    } else {
      updated++;
    }
  }

  return {
    records_processed: templates.length,
    records_created: created,
    records_updated: updated,
  };
}

// ── Phase: syncSenders ─────────────────────────────────────────────────────
async function syncSenders(
  baseUrl: string,
  apiKey: string,
  integrationId: string,
  supabase: any,
): Promise<PhaseResult> {
  const senders: Array<{
    sender_type: 'verified' | 'single';
    sendgrid_sender_id: string | null;
    from_email: string;
    from_name: string | null;
    verified: boolean;
    raw: any;
  }> = [];

  // Verified Senders (newer flow)
  try {
    const res = await fetch(`${baseUrl}/v3/verified_senders`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (res.ok) {
      const body = await res.json();
      const results: any[] = Array.isArray(body?.results) ? body.results : [];
      for (const s of results) {
        const email: string | null = s?.from_email ?? null;
        if (!email) continue;
        senders.push({
          sender_type: 'verified',
          sendgrid_sender_id: s?.id ? String(s.id) : null,
          from_email: email,
          from_name: s?.from_name ?? s?.nickname ?? null,
          verified: s?.verified === true,
          raw: s,
        });
      }
    } else {
      const text = await res.text().catch(() => '');
      console.warn(`[sendgrid-sync] /v3/verified_senders ${res.status}: ${text?.slice(0, 200)}`);
    }
  } catch (e) {
    console.warn('[sendgrid-sync] verified_senders fetch failed:', e);
  }

  // Legacy Single Sender verification
  try {
    const res = await fetch(`${baseUrl}/v3/senders`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (res.ok) {
      const body = await res.json();
      const results: any[] = Array.isArray(body) ? body : (Array.isArray(body?.senders) ? body.senders : []);
      for (const s of results) {
        const email: string | null = s?.from?.email ?? s?.from_email ?? null;
        if (!email) continue;
        senders.push({
          sender_type: 'single',
          sendgrid_sender_id: s?.id ? String(s.id) : null,
          from_email: email,
          from_name: s?.from?.name ?? s?.nickname ?? null,
          verified: s?.verified?.status === true || s?.verified === true,
          raw: s,
        });
      }
    } else {
      const text = await res.text().catch(() => '');
      console.warn(`[sendgrid-sync] /v3/senders ${res.status}: ${text?.slice(0, 200)}`);
    }
  } catch (e) {
    console.warn('[sendgrid-sync] senders fetch failed:', e);
  }

  // Dedupe by from_email (verified wins over single)
  const byEmail = new Map<string, typeof senders[number]>();
  for (const s of senders) {
    const prior = byEmail.get(s.from_email);
    if (!prior || (s.sender_type === 'verified' && prior.sender_type !== 'verified')) {
      byEmail.set(s.from_email, s);
    }
  }

  let created = 0;
  let updated = 0;

  for (const s of byEmail.values()) {
    const row = {
      integration_id: integrationId,
      sender_type: s.sender_type,
      sendgrid_sender_id: s.sendgrid_sender_id,
      from_email: s.from_email,
      from_name: s.from_name,
      verified: s.verified,
      raw: s.raw,
    };

    const { data: upsertRow, error: upsertErr } = await supabase
      .from('sendgrid_senders')
      .upsert(row, { onConflict: 'integration_id,from_email' })
      .select('id, created_at, updated_at')
      .single();
    if (upsertErr) {
      console.error(`[sendgrid-sync] Failed to upsert sender ${s.from_email}:`, upsertErr);
      continue;
    }
    if (upsertRow?.created_at && upsertRow?.updated_at) {
      const c = new Date(upsertRow.created_at).getTime();
      const u = new Date(upsertRow.updated_at).getTime();
      if (Math.abs(u - c) < 2000) created++; else updated++;
    } else {
      updated++;
    }
  }

  return {
    records_processed: byEmail.size,
    records_created: created,
    records_updated: updated,
  };
}

// ── Entry point ────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    const { integration_id, sync_types, sync_source } = await req.json();
    if (!integration_id) {
      return json({ error: 'integration_id is required' }, 400);
    }

    const types: string[] = Array.isArray(sync_types) && sync_types.length > 0
      ? sync_types
      : ['templates', 'senders'];
    const source: string = typeof sync_source === 'string' && sync_source
      ? sync_source
      : 'manual';

    // ── Load integration + decrypt API key ────────────────────────────
    const { data: integration, error: intErr } = await supabase
      .from('integrations')
      .select('id, connection_data, integration_type')
      .eq('id', integration_id)
      .eq('integration_type', 'sendgrid')
      .single();

    if (intErr || !integration) {
      return json({ error: 'SendGrid integration not found' }, 404);
    }

    const region = integration.connection_data?.data_region ?? 'us';
    const baseUrl = getSendGridBaseUrl(region);

    const { data: secret, error: secErr } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token')
      .eq('integration_id', integration_id)
      .single();
    if (secErr || !secret?.encrypted_access_token) {
      return json({ error: 'SendGrid API key not found. Please reconnect.' }, 404);
    }
    const apiKey = await decryptSecret(secret.encrypted_access_token);

    console.log(`[sendgrid-sync] Running phases ${JSON.stringify(types)} against ${baseUrl}`);

    const results: Record<string, PhaseResult> = {};

    for (const syncType of types) {
      results[syncType] = await runSyncPhase(supabase, integration_id, syncType, source, async () => {
        switch (syncType) {
          case 'templates':
            return syncTemplates(baseUrl, apiKey, integration_id, supabase);
          case 'senders':
            return syncSenders(baseUrl, apiKey, integration_id, supabase);
          default:
            throw new Error(`Unknown sync_type: ${syncType}`);
        }
      });
    }

    // Stamp last_synced_at on the integration row so the Connection card
    // shows a fresh timestamp without the React layer having to dig through
    // the sync log rows.
    await supabase
      .from('integrations')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('id', integration_id);

    return json({ success: true, results });
  } catch (err: any) {
    console.error('sendgrid-sync error:', err);
    return json({ error: err?.message ?? 'Internal error' }, 500);
  }
});
