import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// ── Encryption helpers (shared with productboard-oauth) ──────────────────────

const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const tryB64ToBytes = (value: string): Uint8Array | null => {
  try { return b64ToBytes(value); } catch { return null; }
};
const isValidAesKeyLength = (bytes: Uint8Array) => [16, 24, 32].includes(bytes.byteLength);
const bytesEqual = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

async function getCryptoKeysOptional(usages: KeyUsage[]): Promise<CryptoKey[]> {
  const envKey = Deno.env.get('ENCRYPTION_KEY');
  if (!envKey) return [];

  const candidates: Uint8Array[] = [];
  const maybeBase64Bytes = tryB64ToBytes(envKey);
  if (maybeBase64Bytes && isValidAesKeyLength(maybeBase64Bytes)) candidates.push(maybeBase64Bytes);
  const utf8Bytes = new TextEncoder().encode(envKey);
  if (isValidAesKeyLength(utf8Bytes) && !candidates.some(c => bytesEqual(c, utf8Bytes))) candidates.push(utf8Bytes);

  const keys: CryptoKey[] = [];
  for (const raw of candidates) {
    try {
      keys.push(await crypto.subtle.importKey('raw', raw.buffer as ArrayBuffer, 'AES-GCM', false, usages));
    } catch { /* skip */ }
  }
  return keys;
}

async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null;
  const keys = await getCryptoKeysOptional(['encrypt']);
  if (!keys.length) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, keys[0], encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

async function decryptToken(data?: string | null): Promise<string | null> {
  if (!data) return null;
  if (!data.includes(':')) return data;
  const [ivB64, ctB64] = data.split(':');
  const iv = ivB64 ? tryB64ToBytes(ivB64) : null;
  const ct = ctB64 ? tryB64ToBytes(ctB64) : null;
  if (!iv || !ct) return null;

  const keys = await getCryptoKeysOptional(['decrypt']);
  for (const key of keys) {
    try {
      const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
        key,
        (ct as Uint8Array).buffer as ArrayBuffer,
      );
      return new TextDecoder().decode(plain);
    } catch { /* try next */ }
  }
  return null;
}

// ── Rate-limited API fetch with exponential backoff ─────────────────────────

const PB_BASE = 'https://api.productboard.com';
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 5;

async function pbFetch(url: string, apiKey: string): Promise<Response> {
  let delay = 1000;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'X-Version': '1',
        },
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (res.status === 429) {
        const retryAfter = parseInt(res.headers.get('Retry-After') ?? '', 10);
        const waitMs = retryAfter > 0 ? retryAfter * 1000 : delay;
        console.warn(`Rate limited (429) on ${url}, retrying in ${waitMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
        await new Promise(r => setTimeout(r, waitMs));
        delay = Math.min(delay * 2, 30_000);
        continue;
      }

      return res;
    } catch (err) {
      clearTimeout(timer);
      if (attempt === MAX_RETRIES) throw err;
      console.warn(`Request failed for ${url}: ${(err as Error).message}, retrying in ${delay}ms`);
      await new Promise(r => setTimeout(r, delay));
      delay = Math.min(delay * 2, 30_000);
    }
  }

  throw new Error(`Exhausted retries for ${url}`);
}

/**
 * Paginated fetch from Productboard API.
 * Handles both v1 `links.next` and v2 `pagingToken` cursor pagination.
 */
async function fetchAllPB(path: string, apiKey: string): Promise<any[]> {
  const allData: any[] = [];
  let nextUrl: string | null = path.startsWith('http') ? path : `${PB_BASE}${path}`;

  while (nextUrl) {
    console.log(`  → Fetching: ${nextUrl}`);
    const response = await pbFetch(nextUrl, apiKey);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`ProductBoard API error ${response.status}:`, errorText);
      throw new Error(`ProductBoard API ${response.status}: ${errorText.slice(0, 300)}`);
    }

    const data = await response.json();
    const items = data.data ?? [];
    allData.push(...items);
    console.log(`  ← ${items.length} items (total: ${allData.length})`);

    // v1 uses links.next URL; v2 may use pagingToken
    nextUrl = data.links?.next ?? null;
    if (!nextUrl && data.pagingToken) {
      const sep = path.includes('?') ? '&' : '?';
      nextUrl = `${PB_BASE}${path}${sep}pagingToken=${data.pagingToken}`;
    }
  }

  return allData;
}

// ── Batch upsert helper ─────────────────────────────────────────────────────

interface UpsertResult { processed: number; created: number; updated: number; }

async function batchUpsert(
  supabase: any,
  table: string,
  records: Record<string, unknown>[],
  conflictKey: string,
  integrationId: string,
): Promise<UpsertResult> {
  if (!records.length) return { processed: 0, created: 0, updated: 0 };

  // Count existing records to determine created vs updated
  const pbIds = records.map(r => r.productboard_id as string);
  const { data: existingRows } = await supabase
    .from(table)
    .select('productboard_id')
    .eq('integration_id', integrationId)
    .in('productboard_id', pbIds);
  const existingSet = new Set((existingRows ?? []).map((r: any) => r.productboard_id));

  let totalUpserted = 0;
  const CHUNK = 100;

  for (let i = 0; i < records.length; i += CHUNK) {
    const chunk = records.slice(i, i + CHUNK);
    const { data: upsertData, error } = await supabase
      .from(table)
      .upsert(chunk, { onConflict: conflictKey })
      .select('id');

    if (error) {
      console.error(`Upsert error on ${table}:`, error);
      throw new Error(`${table} upsert failed: ${error.message}`);
    }

    const count = (upsertData ?? []).length;
    if (count === 0 && chunk.length > 0) {
      throw new Error(`${table} upsert silently wrote 0/${chunk.length} rows — check RLS policies`);
    }
    totalUpserted += count;
  }

  const created = records.filter(r => !existingSet.has(r.productboard_id as string)).length;
  const updated = totalUpserted - created;

  return { processed: records.length, created: Math.max(created, 0), updated: Math.max(updated, 0) };
}

// ── Entity sync functions ───────────────────────────────────────────────────

async function syncComponents(supabase: any, integrationId: string, apiKey: string): Promise<UpsertResult> {
  const raw = await fetchAllPB('/components', apiKey);
  const records = raw.map(c => ({
    integration_id: integrationId,
    productboard_id: c.id,
    name: c.name || 'Unnamed Component',
    description: c.description || null,
    parent_id: c.parent?.component?.id || null,
    hierarchy_level: c.hierarchy_level ?? 0,
  }));
  return batchUpsert(supabase, 'productboard_components', records, 'integration_id,productboard_id', integrationId);
}

async function syncReleases(supabase: any, integrationId: string, apiKey: string): Promise<UpsertResult> {
  const raw = await fetchAllPB('/releases', apiKey);
  const records = raw.map(r => ({
    integration_id: integrationId,
    productboard_id: r.id,
    name: r.name || 'Unnamed Release',
    description: r.description || null,
    status: r.state || r.status?.name || null,
    start_date: r.timeframe?.startDate !== 'none' ? r.timeframe?.startDate : null,
    release_date: r.timeframe?.endDate !== 'none' ? r.timeframe?.endDate : null,
    shipped_at: r.shippedAt || null,
    url: r.links?.html || null,
    productboard_created_at: r.createdAt || null,
    productboard_updated_at: r.updatedAt || null,
  }));
  return batchUpsert(supabase, 'productboard_releases', records, 'integration_id,productboard_id', integrationId);
}

async function syncFeatures(supabase: any, integrationId: string, apiKey: string): Promise<UpsertResult> {
  const raw = await fetchAllPB('/features', apiKey);
  const records = raw.map(f => ({
    integration_id: integrationId,
    productboard_id: f.id,
    name: f.name || 'Unnamed Feature',
    description: f.description || null,
    status: f.status?.name || null,
    priority: f.priority ?? null,
    release_id: null, // populated by syncFeatureReleaseAssignments
    component_id: f.parent?.component?.id || null,
    owner_email: f.owner?.email || null,
    owner_name: f.owner?.name || null,
    url: f.links?.html || null,
    productboard_created_at: f.createdAt || null,
    productboard_updated_at: f.updatedAt || null,
    // v2 expanded columns
    feature_type: f.type || (f.parent?.feature ? 'subfeature' : 'feature'),
    parent_feature_id: f.parent?.feature?.id || null,
    tags: f.tags ?? [],
    custom_fields: f.customFields ?? {},
    score: f.score ?? null,
    effort: f.effort?.value ?? null,
    timeframe_start: f.timeframe?.startDate !== 'none' ? f.timeframe?.startDate : null,
    timeframe_end: f.timeframe?.endDate !== 'none' ? f.timeframe?.endDate : null,
  }));
  return batchUpsert(supabase, 'productboard_features', records, 'integration_id,productboard_id', integrationId);
}

async function syncNotes(supabase: any, integrationId: string, apiKey: string): Promise<UpsertResult> {
  const raw = await fetchAllPB('/notes', apiKey);
  const records = raw.map(n => ({
    integration_id: integrationId,
    productboard_id: n.id,
    title: n.title || null,
    content: n.content || null,
    source_origin: n.source?.system || n.source?.origin || null,
    tags: n.tags ?? [],
    sentiment: n.sentiment || null,
    feature_id: n.feature?.id || null,
    company_id: n.company?.id || null,
    user_email: n.user?.email || n.createdBy?.email || null,
    url: n.links?.html || null,
    productboard_created_at: n.createdAt || null,
    productboard_updated_at: n.updatedAt || null,
  }));
  return batchUpsert(supabase, 'productboard_notes', records, 'integration_id,productboard_id', integrationId);
}

async function syncObjectives(supabase: any, integrationId: string, apiKey: string): Promise<UpsertResult> {
  const raw = await fetchAllPB('/objectives', apiKey);
  const records = raw.map(o => ({
    integration_id: integrationId,
    productboard_id: o.id,
    name: o.name || 'Unnamed Objective',
    description: o.description || null,
    status: o.state || o.status?.name || null,
    owner_email: o.owner?.email || null,
    owner_name: o.owner?.name || null,
    progress: o.progress ?? null,
    timeframe_start: o.timeframe?.startDate !== 'none' ? o.timeframe?.startDate : null,
    timeframe_end: o.timeframe?.endDate !== 'none' ? o.timeframe?.endDate : null,
    parent_objective_id: o.parent?.objective?.id || null,
    url: o.links?.html || null,
    productboard_created_at: o.createdAt || null,
    productboard_updated_at: o.updatedAt || null,
  }));
  return batchUpsert(supabase, 'productboard_objectives', records, 'integration_id,productboard_id', integrationId);
}

async function syncInitiatives(supabase: any, integrationId: string, apiKey: string): Promise<UpsertResult> {
  const raw = await fetchAllPB('/initiatives', apiKey);
  const records = raw.map(i => ({
    integration_id: integrationId,
    productboard_id: i.id,
    name: i.name || 'Unnamed Initiative',
    description: i.description || null,
    status: i.state || i.status?.name || null,
    owner_email: i.owner?.email || null,
    timeframe_start: i.timeframe?.startDate !== 'none' ? i.timeframe?.startDate : null,
    timeframe_end: i.timeframe?.endDate !== 'none' ? i.timeframe?.endDate : null,
    timeframe_granularity: i.timeframe?.granularity || null,
    objective_ids: i.objectives?.map((o: any) => o.id) ?? [],
    url: i.links?.html || null,
    productboard_created_at: i.createdAt || null,
    productboard_updated_at: i.updatedAt || null,
  }));
  return batchUpsert(supabase, 'productboard_initiatives', records, 'integration_id,productboard_id', integrationId);
}

async function syncFeatureReleaseAssignments(supabase: any, integrationId: string, apiKey: string): Promise<{ updated: number }> {
  const assignments = await fetchAllPB('/feature-release-assignments', apiKey);
  let updated = 0;

  // Build a map: featureId → releaseId (take latest if duplicates)
  const assignMap = new Map<string, string>();
  for (const a of assignments) {
    const fId = a.feature?.id;
    const rId = a.release?.id;
    if (fId && rId) assignMap.set(fId, rId);
  }

  // Batch-update in chunks
  const entries = [...assignMap.entries()];
  for (let i = 0; i < entries.length; i += 50) {
    const chunk = entries.slice(i, i + 50);
    for (const [featureId, releaseId] of chunk) {
      const { error } = await supabase
        .from('productboard_features')
        .update({ release_id: releaseId })
        .eq('integration_id', integrationId)
        .eq('productboard_id', featureId);
      if (!error) updated++;
    }
  }

  return { updated };
}

// ── Main handler ────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const { integration_id, sync_source = 'manual' } = await req.json();
    if (!integration_id) {
      return new Response(JSON.stringify({ error: 'Missing integration_id' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    console.log('Starting Productboard v2 sync for integration:', integration_id);

    // ── Load integration + tokens ──────────────────────────────────────────
    const { data: integration, error: intErr } = await supabase
      .from('integrations').select('*').eq('id', integration_id).single();
    if (intErr || !integration) {
      return new Response(JSON.stringify({ error: 'Integration not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { data: secretRow } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token, encrypted_refresh_token')
      .eq('integration_id', integration_id)
      .maybeSingle();

    let apiKey = await decryptToken(secretRow?.encrypted_access_token);
    const refreshToken = await decryptToken(secretRow?.encrypted_refresh_token);

    // Fall back to token on the integrations row (legacy)
    if (!apiKey) apiKey = integration.access_token ?? (integration.connection_data as any)?.api_key ?? null;

    // If access token is expired or missing but we have a refresh token, refresh it
    const tokenExpired = integration.token_expires_at && new Date(integration.token_expires_at) <= new Date();
    if ((!apiKey || tokenExpired) && refreshToken) {
      console.log('Access token expired or missing, refreshing...');
      const clientId = Deno.env.get('PRODUCTBOARD_CLIENT_ID') ?? '';
      const clientSecret = Deno.env.get('PRODUCTBOARD_CLIENT_SECRET') ?? '';

      const tokenResponse = await fetch('https://app.productboard.com/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
        }),
      });

      if (!tokenResponse.ok) {
        const errText = await tokenResponse.text();
        console.error('Token refresh failed:', tokenResponse.status, errText);
        return new Response(
          JSON.stringify({ error: 'OAuth token expired — please reconnect your ProductBoard account' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const tokenData = await tokenResponse.json();
      apiKey = tokenData.access_token;
      console.log('Token refreshed successfully');

      // Persist refreshed tokens
      const expiresAt = tokenData.expires_in
        ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
        : null;

      await supabase
        .from('integrations')
        .update({ token_expires_at: expiresAt, updated_at: new Date().toISOString() })
        .eq('id', integration_id);

      const encAccess = await encryptToken(tokenData.access_token);
      const encRefresh = await encryptToken(tokenData.refresh_token || refreshToken);
      await supabase.from('integration_secrets').upsert({
        integration_id: integration_id,
        encrypted_access_token: encAccess,
        encrypted_refresh_token: encRefresh,
        key_id: 'v1',
      }, { onConflict: 'integration_id' });
    }

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'No access token found — please reconnect your ProductBoard account' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ── Create sync log ─────────────────────────────────────────────────────
    const { data: syncLog, error: logErr } = await supabase
      .from('productboard_sync_logs')
      .insert({ integration_id, sync_type: 'full_sync', status: 'running', sync_source })
      .select().single();
    if (logErr) {
      return new Response(JSON.stringify({ error: 'Failed to create sync log' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    let totalProcessed = 0, totalCreated = 0, totalUpdated = 0;
    const details: Record<string, UpsertResult> = {};

    try {
      // ── Sync in dependency order ──────────────────────────────────────────
      const steps: [string, () => Promise<UpsertResult>][] = [
        ['components',  () => syncComponents(supabase, integration_id, apiKey!)],
        ['releases',    () => syncReleases(supabase, integration_id, apiKey!)],
        ['features',    () => syncFeatures(supabase, integration_id, apiKey!)],
        ['notes',       () => syncNotes(supabase, integration_id, apiKey!)],
        ['objectives',  () => syncObjectives(supabase, integration_id, apiKey!)],
        ['initiatives', () => syncInitiatives(supabase, integration_id, apiKey!)],
      ];

      const skipped: string[] = [];
      for (const [name, fn] of steps) {
        console.log(`Syncing ${name}...`);
        try {
          const result = await fn();
          details[name] = result;
          totalProcessed += result.processed;
          totalCreated += result.created;
          totalUpdated += result.updated;
          console.log(`  ${name}: ${result.processed} processed (${result.created} new, ${result.updated} updated)`);
        } catch (stepErr) {
          const msg = (stepErr as Error).message ?? '';
          // If the entity type doesn't exist in this Productboard plan, skip it
          if (msg.includes('EntityModelNotFound') || msg.includes('404') || msg.includes('not found')) {
            console.warn(`  ${name}: skipped (not available in this Productboard plan)`);
            skipped.push(name);
          } else {
            // Re-throw real errors (upsert failures, auth issues, etc.)
            throw stepErr;
          }
        }
      }

      // Feature-release assignments (not tracked as a normal entity)
      console.log('Syncing feature-release assignments...');
      try {
        const assignResult = await syncFeatureReleaseAssignments(supabase, integration_id, apiKey!);
        console.log(`  assignments: ${assignResult.updated} updated`);
      } catch (assignErr) {
        const msg = (assignErr as Error).message ?? '';
        if (msg.includes('EntityModelNotFound') || msg.includes('404')) {
          console.warn('  feature-release assignments: skipped (not available)');
          skipped.push('feature-release-assignments');
        } else {
          throw assignErr;
        }
      }

      // ── Update integration timestamp ──────────────────────────────────────
      await supabase
        .from('integrations')
        .update({ last_synced_at: new Date().toISOString() })
        .eq('id', integration_id);

      // ── Mark sync log complete ────────────────────────────────────────────
      await supabase
        .from('productboard_sync_logs')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          records_processed: totalProcessed,
          records_created: totalCreated,
          records_updated: totalUpdated,
          details,
        })
        .eq('id', syncLog.id);

      if (skipped.length) console.log(`Skipped entity types: ${skipped.join(', ')}`);
      console.log(`Productboard sync completed: ${totalProcessed} records (${totalCreated} new, ${totalUpdated} updated)`);

      // ── Trigger knowledge sync ────────────────────────────────────────────
      try {
        await supabase.functions.invoke('productboard-knowledge-sync', {
          body: { integration_id },
        });
        console.log('Knowledge sync triggered');
      } catch (e) {
        console.error('Knowledge sync trigger failed:', e);
      }

      return new Response(JSON.stringify({
        success: true,
        records_processed: totalProcessed,
        records_created: totalCreated,
        records_updated: totalUpdated,
        details,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    } catch (syncError) {
      console.error('Sync error:', syncError);
      await supabase
        .from('productboard_sync_logs')
        .update({
          status: 'error',
          completed_at: new Date().toISOString(),
          error_message: (syncError as Error).message,
          records_processed: totalProcessed,
          records_created: totalCreated,
          records_updated: totalUpdated,
          details,
        })
        .eq('id', syncLog.id);

      return new Response(JSON.stringify({ error: (syncError as Error).message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
  } catch (error) {
    console.error('Error in Productboard sync:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
