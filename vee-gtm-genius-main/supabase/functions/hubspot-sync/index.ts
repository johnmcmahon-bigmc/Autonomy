import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { listCustomObjectTypes, syncCustomObjectRecords } from './customObjects.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

interface HubSpotContact {
  id: string;
  properties: {
    email?: string;
    firstname?: string;
    lastname?: string;
    company?: string;
    jobtitle?: string;
    phone?: string;
    lifecyclestage?: string;
    hs_lead_status?: string;
    hubspot_owner_id?: string;
    createdate?: string;
    lastmodifieddate?: string;
    // UTM and tracking parameters
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_term?: string;
    utm_content?: string;
    first_page_seen?: string;
    original_referrer?: string;
    hs_analytics_first_url?: string;
    hs_analytics_source?: string;
    hs_analytics_source_data_1?: string;
    hs_analytics_source_data_2?: string;
    [key: string]: any;
  };
}

interface HubSpotDeal {
  id: string;
  properties: {
    dealname?: string;
    dealstage?: string;
    pipeline?: string;
    amount?: string;
    closedate?: string;
    hubspot_owner_id?: string;
    dealtype?: string;
    hs_lead_source?: string;
    createdate?: string;
    lastmodifieddate?: string;
    // UTM and tracking parameters
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    utm_term?: string;
    utm_content?: string;
    first_page_seen?: string;
    original_referrer?: string;
    hs_analytics_first_url?: string;
    hs_analytics_source?: string;
    hs_analytics_source_data_1?: string;
    hs_analytics_source_data_2?: string;
    [key: string]: any;
  };
  associations?: {
    companies?: { results: Array<{ id: string }> };
  };
}

interface HubSpotCompany {
  id: string;
  properties: {
    name?: string;
    domain?: string;
    industry?: string;
    city?: string;
    state?: string;
    country?: string;
    numberofemployees?: string;
    annualrevenue?: string;
    website?: string;
    phone?: string;
    hubspot_owner_id?: string;
    createdate?: string;
    lastmodifieddate?: string;
    [key: string]: any;
  };
}

// ── Owner map helper (fetch once per sync) ───────────────────────────────────
async function fetchOwnerMap(accessToken: string): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  try {
    const res = await fetch('https://api.hubapi.com/crm/v3/owners?limit=250', {
      headers: { Authorization: `Bearer ${accessToken}` }
    })
    if (res.ok) {
      for (const o of ((await res.json()).results ?? [])) {
        const name = [o.firstName, o.lastName].filter(Boolean).join(' ') || o.email || String(o.id)
        map.set(String(o.id), name)
      }
    }
  } catch (e) { console.warn('fetchOwnerMap failed (non-blocking):', e) }
  return map
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const body = await req.json();
    const { integration_id, sync_types = ['contacts', 'deals', 'companies'], action, sync_source = 'manual' } = body;

    if (!integration_id) {
      throw new Error('Integration ID is required');
    }

    // ── LIST PIPELINES ACTION ──────────────────────────────────────
    if (action === 'list_pipelines') {
      // Get integration to retrieve access token
      const { data: intRow, error: intErr } = await supabase
        .from('integrations')
        .select('*')
        .eq('id', integration_id)
        .eq('integration_type', 'hubspot')
        .single();
      if (intErr || !intRow) throw new Error('Integration not found');

      // Resolve access token (same helpers defined below)
      const b64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
      async function getKey(): Promise<CryptoKey | null> {
        const k = Deno.env.get('ENCRYPTION_KEY');
        if (!k) return null;
        return crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
      }
      async function dec(data?: string | null): Promise<string | null> {
        if (!data) return null;
        if (!data.includes(':')) return data;
        const key = await getKey();
        if (!key) return null;
        try {
          const [ivB, ctB] = data.split(':');
          const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(ivB) }, key, b64(ctB));
          return new TextDecoder().decode(plain);
        } catch { return null; }
      }
      const { data: secRow } = await supabase
        .from('integration_secrets')
        .select('encrypted_access_token')
        .eq('integration_id', integration_id)
        .maybeSingle();
      let token = await dec(secRow?.encrypted_access_token);
      if (!token) token = intRow.access_token ?? null;
      if (!token) throw new Error('No access token — please reconnect HubSpot');

      const res = await fetch('https://api.hubapi.com/crm/v3/pipelines/deals', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (!res.ok) {
        // Surface HubSpot's actual error body so the client / logs can see
        // whether it's a scope problem, a bad token, or something else.
        const bodyText = await res.text().catch(() => '');
        console.error('HubSpot deal pipelines API error', {
          status: res.status,
          body: bodyText?.slice(0, 1000),
        });
        throw new Error(
          `HubSpot deal pipelines API error ${res.status}: ${bodyText?.slice(0, 300) || 'no response body'}`
        );
      }
      const pipelinesData = await res.json();

      return new Response(JSON.stringify({
        pipelines: (pipelinesData.results || []).map((p: any) => ({
          id: p.pipelineId ?? p.id,
          label: p.label,
          stages: (p.stages || []).map((s: any) => ({ id: s.stageId ?? s.id, label: s.label })),
        })),
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ── SAVE SELECTED PIPELINES ACTION ─────────────────────────────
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
        .update({ connection_data: { ...existing, selected_pipelines: selected_pipelines || [] } })
        .eq('id', integration_id);
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ── LIST TICKET (SERVICE) PIPELINES ACTION ─────────────────────
    if (action === 'list_ticket_pipelines') {
      const { data: intRow, error: intErr } = await supabase
        .from('integrations')
        .select('*')
        .eq('id', integration_id)
        .eq('integration_type', 'hubspot')
        .single();
      if (intErr || !intRow) throw new Error('Integration not found');

      const b64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
      async function getKey(): Promise<CryptoKey | null> {
        const k = Deno.env.get('ENCRYPTION_KEY');
        if (!k) return null;
        return crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
      }
      async function dec(data?: string | null): Promise<string | null> {
        if (!data) return null;
        if (!data.includes(':')) return data;
        const key = await getKey();
        if (!key) return null;
        try {
          const [ivB, ctB] = data.split(':');
          const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(ivB) }, key, b64(ctB));
          return new TextDecoder().decode(plain);
        } catch { return null; }
      }
      const { data: secRow } = await supabase
        .from('integration_secrets')
        .select('encrypted_access_token')
        .eq('integration_id', integration_id)
        .maybeSingle();
      let token = await dec(secRow?.encrypted_access_token);
      if (!token) token = intRow.access_token ?? null;
      if (!token) throw new Error('No access token — please reconnect HubSpot');

      const res = await fetch('https://api.hubapi.com/crm/v3/pipelines/tickets', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (!res.ok) {
        const bodyText = await res.text().catch(() => '');
        console.error('HubSpot ticket pipelines API error', {
          status: res.status,
          body: bodyText?.slice(0, 1000),
        });
        throw new Error(
          `HubSpot ticket pipelines API error ${res.status}: ${bodyText?.slice(0, 300) || 'no response body'}`
        );
      }
      const pipelinesData = await res.json();

      return new Response(JSON.stringify({
        pipelines: (pipelinesData.results || []).map((p: any) => ({
          id: p.pipelineId ?? p.id,
          label: p.label,
          stages: (p.stages || []).map((s: any) => ({ id: s.stageId ?? s.id, label: s.label })),
        })),
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ── SAVE SELECTED TICKET PIPELINES ACTION ──────────────────────
    if (action === 'save_selected_ticket_pipelines') {
      const { selected_ticket_pipelines } = body;
      const { data: intRow } = await supabase
        .from('integrations')
        .select('connection_data')
        .eq('id', integration_id)
        .single();
      const existing = (intRow?.connection_data as Record<string, any>) || {};
      await supabase
        .from('integrations')
        .update({
          connection_data: { ...existing, selected_ticket_pipelines: selected_ticket_pipelines || [] },
        })
        .eq('id', integration_id);
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ── LIST CUSTOM OBJECTS ACTION ─────────────────────────────────
    if (action === 'list_custom_objects') {
      const { data: intRow, error: intErr } = await supabase
        .from('integrations')
        .select('*')
        .eq('id', integration_id)
        .eq('integration_type', 'hubspot')
        .single();
      if (intErr || !intRow) throw new Error('Integration not found');

      const b64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
      async function getKey(): Promise<CryptoKey | null> {
        const k = Deno.env.get('ENCRYPTION_KEY');
        if (!k) return null;
        return crypto.subtle.importKey('raw', b64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
      }
      async function dec(data?: string | null): Promise<string | null> {
        if (!data) return null;
        if (!data.includes(':')) return data;
        const key = await getKey();
        if (!key) return null;
        try {
          const [ivB, ctB] = data.split(':');
          const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(ivB) }, key, b64(ctB));
          return new TextDecoder().decode(plain);
        } catch { return null; }
      }
      const { data: secRow } = await supabase
        .from('integration_secrets')
        .select('encrypted_access_token')
        .eq('integration_id', integration_id)
        .maybeSingle();
      let token = await dec(secRow?.encrypted_access_token);
      if (!token) token = intRow.access_token ?? null;
      if (!token) throw new Error('No access token — please reconnect HubSpot');

      const objectTypes = await listCustomObjectTypes(token);
      return new Response(JSON.stringify({ objectTypes }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ── SAVE SELECTED CUSTOM OBJECTS ACTION ────────────────────────
    if (action === 'save_selected_custom_objects') {
      const { selected_custom_objects } = body;
      const { data: intRow } = await supabase
        .from('integrations')
        .select('connection_data')
        .eq('id', integration_id)
        .single();
      const existing = (intRow?.connection_data as Record<string, any>) || {};
      await supabase
        .from('integrations')
        .update({
          connection_data: { ...existing, selected_custom_objects: selected_custom_objects || [] },
        })
        .eq('id', integration_id);
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log('Starting HubSpot sync for integration:', integration_id, 'types:', sync_types);

    // Get integration details
    const { data: integration, error: integrationError } = await supabase
      .from('integrations')
      .select('*')
      .eq('id', integration_id)
      .eq('integration_type', 'hubspot')
      .single();

    if (integrationError || !integration) {
      throw new Error('Integration not found');
    }

    // Token helpers
    const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
      const keyB64 = Deno.env.get('ENCRYPTION_KEY');
      if (!keyB64) return null;
      const raw = b64ToBytes(keyB64);
      return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    }
    async function decryptToken(data?: string | null): Promise<string | null> {
      if (!data) return null;
      if (!data.includes(':')) return data; // plaintext (legacy or no ENCRYPTION_KEY)
      const key = await getCryptoKeyOptional();
      if (!key) {
        // No key — can't decrypt; treat as unreadable (caller will fall back)
        console.warn('ENCRYPTION_KEY not set; cannot decrypt stored token');
        return null;
      }
      try {
        const [ivB64, ctB64] = data.split(':');
        const iv = b64ToBytes(ivB64);
        const ct = b64ToBytes(ctB64);
        const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
        return new TextDecoder().decode(plain);
      } catch (e) {
        // Wrong key or corrupted ciphertext — treat as unreadable, caller will fall back
        console.warn('Token decryption failed (key mismatch or corrupt data):', e);
        return null;
      }
    }
    async function encryptToken(plain: string): Promise<string> {
      const key = await getCryptoKeyOptional();
      if (!key) return plain;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encoded = new TextEncoder().encode(plain);
      const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
      return `${btoa(String.fromCharCode(...iv))}:${btoa(String.fromCharCode(...cipher))}`;
    }

    // Fetch token — prefer integration_secrets, fall back to integrations.access_token
    const { data: secretRow } = await supabase
      .from('integration_secrets')
      .select('encrypted_access_token, encrypted_refresh_token')
      .eq('integration_id', integration_id)
      .maybeSingle();

    let accessToken = await decryptToken(secretRow?.encrypted_access_token);
    let refreshToken = await decryptToken(secretRow?.encrypted_refresh_token);

    // Fall back to token stored directly on the integrations row (legacy OAuth flow
    // or when decryption fails due to key mismatch)
    if (!accessToken) accessToken = integration.access_token ?? null;
    if (!refreshToken) refreshToken = integration.refresh_token ?? null;

    if (!accessToken && !refreshToken) {
      throw new Error('No access token found — please reconnect your HubSpot account');
    }

    // Attempt token refresh if we have a refresh token (HubSpot tokens expire after 30 min)
    if (refreshToken) {
      const clientId = Deno.env.get('HUBSPOT_CLIENT_ID');
      const clientSecret = Deno.env.get('HUBSPOT_CLIENT_SECRET');
      if (clientId && clientSecret) {
        try {
          const refreshRes = await fetch('https://api.hubapi.com/oauth/v1/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              grant_type: 'refresh_token',
              client_id: clientId,
              client_secret: clientSecret,
              refresh_token: refreshToken,
            }),
          });
          if (refreshRes.ok) {
            const refreshData = await refreshRes.json();
            accessToken = refreshData.access_token;
            const newRefresh = refreshData.refresh_token || refreshToken;
            // Persist refreshed tokens
            await supabase.from('integration_secrets').upsert({
              integration_id,
              encrypted_access_token: await encryptToken(accessToken!),
              encrypted_refresh_token: await encryptToken(newRefresh),
              key_id: 'v1',
            }, { onConflict: 'integration_id' });
            // Also update expiry on main row
            await supabase.from('integrations').update({
              token_expires_at: new Date(Date.now() + (refreshData.expires_in ?? 1800) * 1000).toISOString(),
            }).eq('id', integration_id);
            console.log('Token refreshed successfully');
          } else {
            const errText = await refreshRes.text();
            console.warn('Token refresh failed:', errText);
            // Continue with existing token — will fail at API call if truly expired
          }
        } catch (refreshErr) {
          console.warn('Token refresh error:', refreshErr);
        }
      }
    }

    if (!accessToken) {
      throw new Error('No access token found — please reconnect your HubSpot account');
    }

    const results = [];

    // Determine if this is a delta sync by checking last sync time
    const { data: lastSync } = await supabase
      .from('integrations')
      .select('last_synced_at')
      .eq('id', integration_id)
      .single();

    // Always do a full sync — delta mode caused incomplete data because the
    // 2-hour recency check fired on nearly every run (manual + nightly back-to-back)
    // and the date filter then only returned records modified in the last hour.
    const deltaSync = false;

    console.log('Sync mode:', deltaSync ? 'Delta' : 'Initial');

    // Fetch owner map once — used by all sync functions
    const ownerMap = await fetchOwnerMap(accessToken);
    console.log(`Owner map loaded: ${ownerMap.size} owners`);

    // Read selected pipelines from connection_data (optional pipeline filter)
    const selectedPipelines: string[] = (integration.connection_data as any)?.selected_pipelines || [];
    const selectedTicketPipelines: string[] = (integration.connection_data as any)?.selected_ticket_pipelines || [];
    const selectedCustomObjects: Array<{ objectTypeId: string; name: string }> =
      (integration.connection_data as any)?.selected_custom_objects || [];

    // Sync pipelines + stages first — provides label resolution for deals + tickets
    let pipelineMap: Record<string, { label: string; stages: Record<string, string> }> = {};
    if (sync_types.includes('pipelines')) {
      console.log('Syncing pipelines & stages...');
      const pipelinesResult = await syncPipelinesAndStages(supabase, integration_id, accessToken, sync_source);
      pipelineMap = pipelinesResult.pipelineMap;
      results.push({ type: 'pipelines', processed: pipelinesResult.processed, pipelineCount: Object.keys(pipelineMap).length });
    }

    // Sync companies before deals (deals reference company names)
    if (sync_types.includes('companies')) {
      console.log('Syncing companies...');
      const companiesResult = await syncCompanies(supabase, integration_id, accessToken, deltaSync, ownerMap, sync_source);
      results.push(companiesResult);
    }

    // Sync deals — captures owner_name + churn columns
    let relevantDealIds: string[] = [];
    if (sync_types.includes('deals')) {
      console.log('Syncing deals...', selectedPipelines.length ? `Pipelines: ${selectedPipelines.join(', ')}` : 'All pipelines');
      const dealsResult = await syncDeals(supabase, integration_id, accessToken, deltaSync, ownerMap, pipelineMap, selectedPipelines, sync_source);
      results.push(dealsResult);
      relevantDealIds = dealsResult.dealIds || [];
    }

    // Sync contacts (filter by deal associations if we have deals)
    if (sync_types.includes('contacts')) {
      console.log('Syncing contacts...');
      const contactsResult = await syncContacts(supabase, integration_id, accessToken, deltaSync, relevantDealIds, sync_source);
      results.push(contactsResult);
    }

    // Sync tickets (with optional service pipeline filter)
    if (sync_types.includes('tickets')) {
      console.log('Syncing tickets...', selectedTicketPipelines.length ? `Pipelines: ${selectedTicketPipelines.join(', ')}` : 'All ticket pipelines');
      const ticketsResult = await syncTickets(supabase, integration_id, accessToken, deltaSync, ownerMap, pipelineMap, selectedTicketPipelines, sync_source);
      results.push(ticketsResult);
    }

    // Sync HubSpot custom objects chosen by the user
    if (sync_types.includes('custom_objects') && selectedCustomObjects.length > 0) {
      console.log(`Syncing ${selectedCustomObjects.length} custom object type(s)...`);
      for (const obj of selectedCustomObjects) {
        try {
          const coResult = await syncCustomObjectRecords(
            supabase,
            integration_id,
            accessToken,
            obj.objectTypeId,
            obj.name,
            sync_source,
          );
          results.push(coResult);
        } catch (e) {
          console.error(`Custom object sync failed for ${obj.name}:`, e);
        }
      }
    }

    // Sync notes (deal-linked) — NON-BLOCKING.
    // Notes are enrichment data. If the OAuth token lacks the notes scope
    // (common on older integrations from before crm.objects.notes.read was
    // added) HubSpot returns 400 on batch/read. We do NOT want that to
    // abort the whole sync and roll back the deals/contacts/companies data
    // that was successfully written earlier in this run. The per-phase
    // sync log is still marked 'failed' inside syncNotes so the user can
    // see what happened in the timeline.
    if (sync_types.includes('notes') && relevantDealIds.length > 0) {
      console.log('Syncing notes...');
      try {
        const notesResult = await syncNotes(supabase, integration_id, accessToken, relevantDealIds, sync_source);
        results.push(notesResult);
      } catch (e) {
        console.error('Notes sync failed (non-blocking):', e);
        results.push({ type: 'notes', processed: 0, error: (e as Error).message });
      }
    }

    // Sync meetings (deal-linked) — NON-BLOCKING (same reasoning as notes).
    if (sync_types.includes('meetings') && relevantDealIds.length > 0) {
      console.log('Syncing meetings...');
      try {
        const meetingsResult = await syncMeetings(supabase, integration_id, accessToken, relevantDealIds, sync_source);
        results.push(meetingsResult);
      } catch (e) {
        console.error('Meetings sync failed (non-blocking):', e);
        results.push({ type: 'meetings', processed: 0, error: (e as Error).message });
      }
    }

    // Update last sync time
    await supabase
      .from('integrations')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('id', integration_id);

    // Auto-trigger knowledge sync
    console.log('Triggering HubSpot knowledge sync...');
    try {
      const { error: knowledgeSyncError } = await supabase.functions.invoke('hubspot-knowledge-sync', {
        body: { integration_id }
      });
      
      if (knowledgeSyncError) {
        console.error('HubSpot knowledge sync failed:', knowledgeSyncError);
      } else {
        console.log('HubSpot knowledge sync triggered successfully');
      }
    } catch (error) {
      console.error('Error triggering HubSpot knowledge sync:', error);
    }

    // Auto-trigger deal attribution for deals
    if (sync_types.includes('deals') && relevantDealIds.length > 0) {
      console.log('Triggering deal attribution...');
      try {
        const { error: attributionError } = await supabase.functions.invoke('hubspot-deal-attribution', {
          body: { integration_id, deal_ids: relevantDealIds }
        });
        
        if (attributionError) {
          console.error('Deal attribution failed:', attributionError);
        } else {
          console.log('Deal attribution triggered successfully');
        }
      } catch (error) {
        console.error('Error triggering deal attribution:', error);
      }
    }

    // sync_source is now written directly at INSERT time inside every sync
    // function (see syncPipelinesAndStages / syncContacts / syncDeals / etc.).
    // The previous time-windowed post-sync UPDATE has been removed because it
    // silently missed rows under clock skew, long runs and partial failures.

    return new Response(JSON.stringify({
      success: true,
      results,
      message: 'Sync completed successfully'
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Sync error:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

async function syncContacts(supabase: any, integrationId: string, accessToken: string, deltaSync = false, relevantDealIds: string[] = [], syncSource = 'manual') {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  // Create sync log — sync_source and started_at written at insert time
  const { data: syncLog } = await supabase
    .from('hubspot_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type: 'contacts',
      status: 'running',
      sync_source: syncSource,
      started_at: new Date().toISOString(),
    })
    .select()
    .single();

  try {
    let after = '';
    let totalProcessed = 0;
    let totalCreated = 0;
    let totalUpdated = 0;
    let batchCount = 0;
    const maxBatches = 200; // 200 × 100 = 20,000 records — sufficient for any real account

    do {
      const url = new URL('https://api.hubapi.com/crm/v3/objects/contacts');
      url.searchParams.set('limit', '100');
      url.searchParams.set('properties', 'email,firstname,lastname,company,jobtitle,phone,lifecyclestage,hs_lead_status,hubspot_owner_id,createdate,lastmodifieddate,utm_source,utm_medium,utm_campaign,utm_term,utm_content,first_page_seen,original_referrer,hs_analytics_first_url,hs_analytics_source,hs_analytics_source_data_1,hs_analytics_source_data_2');
      
      // For delta sync, only get records modified in the last hour
      if (deltaSync) {
        url.searchParams.set('filterGroups', JSON.stringify([{
          filters: [{
            propertyName: 'lastmodifieddate',
            operator: 'GTE',
            value: oneHourAgo
          }]
        }]));
      }
      
      if (after) url.searchParams.set('after', after);

      const response = await fetch(url.toString(), {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HubSpot API error: ${response.status} ${await response.text()}`);
      }

      const data = await response.json();
      const contacts: HubSpotContact[] = data.results || [];

      const contactRecords = contacts.map(contact => ({
        integration_id: integrationId,
        hubspot_id: contact.id,
        email: contact.properties.email || null,
        first_name: contact.properties.firstname || null,
        last_name: contact.properties.lastname || null,
        company: contact.properties.company || null,
        job_title: contact.properties.jobtitle || null,
        phone: contact.properties.phone || null,
        lifecycle_stage: contact.properties.lifecyclestage || null,
        lead_status: contact.properties.hs_lead_status || null,
        contact_owner: contact.properties.hubspot_owner_id || null,
        create_date: contact.properties.createdate ? new Date(contact.properties.createdate).toISOString() : null,
        last_modified_date: contact.properties.lastmodifieddate ? new Date(contact.properties.lastmodifieddate).toISOString() : null,
        utm_source: contact.properties.utm_source || contact.properties.hs_analytics_source || null,
        utm_medium: contact.properties.utm_medium || null,
        utm_campaign: contact.properties.utm_campaign || null,
        utm_term: contact.properties.utm_term || null,
        utm_content: contact.properties.utm_content || null,
        first_page_seen: contact.properties.first_page_seen || contact.properties.hs_analytics_first_url || null,
        original_referrer: contact.properties.original_referrer || null,
        properties: contact.properties,
      }));

      if (contactRecords.length > 0) {
        const { error: upsertErr } = await supabase
          .from('hubspot_contacts')
          .upsert(contactRecords, { onConflict: 'integration_id,hubspot_id' });
        if (upsertErr) console.error('Contacts upsert error:', upsertErr);
      }

      totalProcessed += contacts.length;
      totalCreated += contacts.length;

      after = data.paging?.next?.after || '';
      batchCount++;
      
      // Update progress
      await supabase
        .from('hubspot_sync_logs')
        .update({
          records_processed: totalProcessed,
          records_created: totalCreated,
          records_updated: totalUpdated
        })
        .eq('id', syncLog.id);

      console.log(`Processed batch ${batchCount}/${maxBatches} - ${totalProcessed} contacts`);

    } while (after && batchCount < maxBatches);

    // Mark as completed
    await supabase
      .from('hubspot_sync_logs')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        records_processed: totalProcessed,
        records_created: totalCreated,
        records_updated: totalUpdated
      })
      .eq('id', syncLog.id);

    return {
      type: 'contacts',
      processed: totalProcessed,
      created: totalCreated,
      updated: totalUpdated
    };

  } catch (error) {
    await supabase
      .from('hubspot_sync_logs')
      .update({
        status: 'failed',
        error_message: (error as Error).message,
        completed_at: new Date().toISOString()
      })
      .eq('id', syncLog.id);
    
    throw error;
  }
}

async function syncDeals(supabase: any, integrationId: string, accessToken: string, deltaSync = false, ownerMap: Map<string, string> = new Map(), pipelineMap: Record<string, { label: string; stages: Record<string, string> }> = {}, selectedPipelines: string[] = [], syncSource = 'manual') {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const twelveMonthsAgo = new Date(Date.now() - 12 * 30 * 24 * 60 * 60 * 1000).toISOString();

  // Fetch pipeline metadata for stage/pipeline labels
  const pipelineMeta: Record<string, { label: string; stages: Record<string, string> }> = {};
  try {
    const pRes = await fetch('https://api.hubapi.com/crm/v3/pipelines/deals', {
      headers: { 'Authorization': `Bearer ${accessToken}` },
    });
    if (pRes.ok) {
      const pData = await pRes.json();
      for (const p of (pData.results || [])) {
        const pid = p.pipelineId ?? p.id;
        const stageMap: Record<string, string> = {};
        for (const s of (p.stages || [])) {
          stageMap[s.stageId ?? s.id] = s.label;
        }
        pipelineMeta[pid] = { label: p.label, stages: stageMap };
      }
    }
  } catch (e) {
    console.warn('Failed to fetch pipeline metadata:', e);
  }
  
  // Create sync log — sync_source and started_at written at insert time
  const { data: syncLog } = await supabase
    .from('hubspot_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type: 'deals',
      status: 'running',
      sync_source: syncSource,
      started_at: new Date().toISOString(),
    })
    .select()
    .single();

  try {
    let after = '';
    let totalProcessed = 0;
    let totalCreated = 0;
    let totalUpdated = 0;
    let batchCount = 0;
    const maxBatches = 200; // 200 × 100 = 20,000 records — sufficient for any real account
    const dealIds: string[] = [];

    do {
      const url = new URL('https://api.hubapi.com/crm/v3/objects/deals');
      url.searchParams.set('limit', '100');
      url.searchParams.set('properties', 'dealname,dealstage,pipeline,amount,closedate,hubspot_owner_id,dealtype,hs_lead_source,createdate,lastmodifieddate,utm_source,utm_medium,utm_campaign,utm_term,utm_content,first_page_seen,original_referrer,hs_analytics_first_url,hs_analytics_source,hs_analytics_source_data_1,hs_analytics_source_data_2,hs_is_closed_lost,hs_is_closed_won,closed_lost_reason');
      url.searchParams.set('associations', 'companies');
      
      // Build filters based on sync type
      const pipelineFilter = selectedPipelines.length > 0
        ? { propertyName: 'pipeline', operator: 'IN', values: selectedPipelines }
        : null;

      if (deltaSync) {
        const deltaFilters: any[] = [{
          propertyName: 'lastmodifieddate',
          operator: 'GTE',
          value: oneHourAgo
        }];
        if (pipelineFilter) deltaFilters.push(pipelineFilter);
        url.searchParams.set('filterGroups', JSON.stringify([{ filters: deltaFilters }]));
      } else if (pipelineFilter) {
        // When specific pipelines are selected, fetch ALL deals in those pipelines
        // (no stage filter — custom pipelines have custom stages)
        url.searchParams.set('filterGroups', JSON.stringify([{ filters: [pipelineFilter] }]));
      }
      // When no pipeline filter and not delta, fetch all deals (no filterGroups)
      
      if (after) url.searchParams.set('after', after);

      const response = await fetch(url.toString(), {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HubSpot API error: ${response.status} ${await response.text()}`);
      }

      const data = await response.json();
      const deals: HubSpotDeal[] = data.results || [];

      // Batch-fetch company names for all deals in this page
      const companyIdSet = new Set<string>();
      for (const deal of deals) {
        if (deal.associations?.companies?.results?.[0]?.id) {
          companyIdSet.add(deal.associations.companies.results[0].id);
        }
      }
      const companyNameMap: Record<string, string> = {};
      if (companyIdSet.size > 0) {
        const companyIds = Array.from(companyIdSet);
        for (let i = 0; i < companyIds.length; i += 100) {
          const batch = companyIds.slice(i, i + 100);
          try {
            const batchRes = await fetch('https://api.hubapi.com/crm/v3/objects/companies/batch/read', {
              method: 'POST',
              headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ properties: ['name'], inputs: batch.map(id => ({ id })) }),
            });
            if (batchRes.ok) {
              const batchData = await batchRes.json();
              for (const c of (batchData.results || [])) {
                if (c.properties?.name) companyNameMap[c.id] = c.properties.name;
              }
            }
          } catch (e) {
            console.warn('Batch company fetch failed:', e);
          }
        }
      }

      // Build upsert records for the whole page
      const dealRecords = deals.map(deal => {
        const pipelineId = deal.properties.pipeline || '';
        const stageId = deal.properties.dealstage || '';
        const companyId = deal.associations?.companies?.results?.[0]?.id ?? null;
        const ownerId = deal.properties.hubspot_owner_id || null;
        return {
          integration_id: integrationId,
          hubspot_id: deal.id,
          deal_name: deal.properties.dealname || null,
          deal_stage: stageId || null,
          deal_stage_label: pipelineMap[pipelineId]?.stages?.[stageId] || pipelineMeta[pipelineId]?.stages?.[stageId] || null,
          pipeline: pipelineId || null,
          pipeline_label: pipelineMap[pipelineId]?.label || pipelineMeta[pipelineId]?.label || null,
          amount: deal.properties.amount ? parseFloat(deal.properties.amount) : null,
          close_date: deal.properties.closedate ? new Date(deal.properties.closedate).toISOString().split('T')[0] : null,
          deal_owner: ownerId,
          owner_name: ownerId ? (ownerMap.get(String(ownerId)) ?? null) : null,
          company_name: companyId ? (companyNameMap[companyId] || null) : null,
          company_hubspot_id: companyId,
          deal_type: deal.properties.dealtype || null,
          lead_source: deal.properties.hs_lead_source || null,
          create_date: deal.properties.createdate ? new Date(deal.properties.createdate).toISOString() : null,
          last_modified_date: deal.properties.lastmodifieddate ? new Date(deal.properties.lastmodifieddate).toISOString() : null,
          is_closed_lost: deal.properties.hs_is_closed_lost === 'true',
          is_closed_won: deal.properties.hs_is_closed_won === 'true',
          closed_lost_reason: deal.properties.closed_lost_reason || null,
          utm_source: deal.properties.utm_source || deal.properties.hs_analytics_source || null,
          utm_medium: deal.properties.utm_medium || null,
          utm_campaign: deal.properties.utm_campaign || null,
          utm_term: deal.properties.utm_term || null,
          utm_content: deal.properties.utm_content || null,
          first_page_seen: deal.properties.first_page_seen || deal.properties.hs_analytics_first_url || null,
          original_referrer: deal.properties.original_referrer || null,
          properties: deal.properties,
        };
      });

      if (dealRecords.length > 0) {
        const { data: upsertData, error: upsertErr } = await supabase
          .from('hubspot_deals')
          .upsert(dealRecords, { onConflict: 'integration_id,hubspot_id' })
          .select('id');
        if (upsertErr) {
          // Previously this was just console.error — the sync reported
          // "success" while silently writing zero deals when a schema
          // mismatch occurred. Throw instead so the failure surfaces in
          // the per-phase sync log and the client sees a real error.
          console.error('Deals upsert error:', upsertErr);
          throw new Error(`Deals upsert failed: ${upsertErr.message}`);
        }
        // Verify rows were actually written (catch silent RLS / policy drops)
        const upsertedCount = (upsertData ?? []).length;
        if (upsertedCount === 0 && dealRecords.length > 0) {
          console.error('Deals upsert returned 0 rows despite no error — likely RLS blocking writes', {
            attempted: dealRecords.length,
            returned: upsertedCount,
          });
          throw new Error(`Deals upsert silently wrote 0/${dealRecords.length} rows — check RLS policies on hubspot_deals`);
        }
        console.log(`Batch upsert: ${dealRecords.length} sent, ${upsertedCount} confirmed`);
      }

      for (const deal of deals) dealIds.push(deal.id);
      totalProcessed += deals.length;
      totalCreated += deals.length; // approximation (upsert doesn't distinguish)

      after = data.paging?.next?.after || '';
      batchCount++;
      
      // Update progress
      await supabase
        .from('hubspot_sync_logs')
        .update({
          records_processed: totalProcessed,
          records_created: totalCreated,
          records_updated: totalUpdated
        })
        .eq('id', syncLog.id);

      console.log(`Processed batch ${batchCount}/${maxBatches} - ${totalProcessed} deals`);

    } while (after && batchCount < maxBatches);

    // Mark as completed
    await supabase
      .from('hubspot_sync_logs')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        records_processed: totalProcessed,
        records_created: totalCreated,
        records_updated: totalUpdated
      })
      .eq('id', syncLog.id);

    return {
      type: 'deals',
      processed: totalProcessed,
      created: totalCreated,
      updated: totalUpdated,
      dealIds
    };

  } catch (error) {
    await supabase
      .from('hubspot_sync_logs')
      .update({
        status: 'failed',
        error_message: (error as Error).message,
        completed_at: new Date().toISOString()
      })
      .eq('id', syncLog.id);
    
    throw error;
  }
}

async function syncCompanies(supabase: any, integrationId: string, accessToken: string, deltaSync = false, ownerMap: Map<string, string> = new Map(), syncSource = 'manual') {
  // Create sync log — sync_source and started_at written at insert time
  const { data: syncLog } = await supabase
    .from('hubspot_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type: 'companies',
      status: 'running',
      sync_source: syncSource,
      started_at: new Date().toISOString(),
    })
    .select()
    .single();

  try {
    let after = '';
    let totalProcessed = 0;
    let totalCreated = 0;
    let totalUpdated = 0;
    let batchCount = 0;
    const maxBatches = 200; // 200 × 100 = 20,000 records — sufficient for any real account

    do {
      const url = new URL('https://api.hubapi.com/crm/v3/objects/companies');
      url.searchParams.set('limit', '100');
      url.searchParams.set('properties', 'name,domain,industry,city,state,country,numberofemployees,annualrevenue,website,phone,hubspot_owner_id,createdate,lastmodifieddate');
      if (after) url.searchParams.set('after', after);

      const response = await fetch(url.toString(), {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HubSpot API error: ${response.status} ${await response.text()}`);
      }

      const data = await response.json();
      const companies: HubSpotCompany[] = data.results || [];

      const companyRecords = companies.map(company => ({
        integration_id: integrationId,
        hubspot_id: company.id,
        name: company.properties.name || null,
        domain: company.properties.domain || null,
        industry: company.properties.industry || null,
        city: company.properties.city || null,
        state: company.properties.state || null,
        country: company.properties.country || null,
        number_of_employees: company.properties.numberofemployees ? parseInt(company.properties.numberofemployees) : null,
        annual_revenue: company.properties.annualrevenue ? parseFloat(company.properties.annualrevenue) : null,
        website: company.properties.website || null,
        phone: company.properties.phone || null,
        company_owner: company.properties.hubspot_owner_id || null,
        owner_name: company.properties.hubspot_owner_id ? (ownerMap.get(String(company.properties.hubspot_owner_id)) ?? null) : null,
        create_date: company.properties.createdate ? new Date(company.properties.createdate).toISOString() : null,
        last_modified_date: company.properties.lastmodifieddate ? new Date(company.properties.lastmodifieddate).toISOString() : null,
        properties: company.properties,
      }));

      if (companyRecords.length > 0) {
        const { error: upsertErr } = await supabase
          .from('hubspot_companies')
          .upsert(companyRecords, { onConflict: 'integration_id,hubspot_id' });
        if (upsertErr) console.error('Companies upsert error:', upsertErr);
      }

      totalProcessed += companies.length;
      totalCreated += companies.length;

      after = data.paging?.next?.after || '';
      batchCount++;
      
      // Update progress
      await supabase
        .from('hubspot_sync_logs')
        .update({
          records_processed: totalProcessed,
          records_created: totalCreated,
          records_updated: totalUpdated
        })
        .eq('id', syncLog.id);

      console.log(`Processed batch ${batchCount}/${maxBatches} - ${totalProcessed} companies`);

    } while (after && batchCount < maxBatches);

    // Mark as completed
    await supabase
      .from('hubspot_sync_logs')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        records_processed: totalProcessed,
        records_created: totalCreated,
        records_updated: totalUpdated
      })
      .eq('id', syncLog.id);

    return {
      type: 'companies',
      processed: totalProcessed,
      created: totalCreated,
      updated: totalUpdated
    };

  } catch (error) {
    await supabase
      .from('hubspot_sync_logs')
      .update({
        status: 'failed',
        error_message: (error as Error).message,
        completed_at: new Date().toISOString()
      })
      .eq('id', syncLog.id);

    throw error;
  }
}

// ── New sync functions ────────────────────────────────────────────────────────

async function syncPipelinesAndStages(
  supabase: any,
  integrationId: string,
  accessToken: string,
  syncSource = 'manual',
): Promise<{ pipelineMap: Record<string, { label: string; stages: Record<string, string> }>; processed: number }> {
  const pipelineMap: Record<string, { label: string; stages: Record<string, string> }> = {}

  // Create sync log — previously this phase wrote nothing to hubspot_sync_logs,
  // so the timeline had no "pipelines" row and the user saw the phase as missing.
  const { data: syncLog } = await supabase
    .from('hubspot_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type: 'pipelines',
      status: 'running',
      sync_source: syncSource,
      started_at: new Date().toISOString(),
    })
    .select()
    .single()

  let totalPipelines = 0
  let totalStages = 0

  try {
    for (const objectType of ['deals', 'tickets']) {
      try {
        const res = await fetch(`https://api.hubapi.com/crm/v3/pipelines/${objectType}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        })
        if (!res.ok) {
          console.warn(`Failed to fetch ${objectType} pipelines: ${res.status}`)
          continue
        }
        const data = await res.json()
        const pipelineRows: any[] = []
        const stageRows: any[] = []

        for (const p of (data.results ?? [])) {
          pipelineMap[p.id] = { label: p.label, stages: {} }
          pipelineRows.push({
            integration_id: integrationId,
            hubspot_id: p.id,
            label: p.label,
            object_type: objectType,
            display_order: p.displayOrder ?? null,
            updated_at: new Date().toISOString(),
          })
          for (const s of (p.stages ?? [])) {
            pipelineMap[p.id].stages[s.id] = s.label
            stageRows.push({
              integration_id: integrationId,
              pipeline_hubspot_id: p.id,
              hubspot_id: s.id,
              label: s.label,
              object_type: objectType,
              display_order: s.displayOrder ?? null,
              metadata: s.metadata ?? null,
            })
          }
        }

        if (pipelineRows.length) {
          await supabase.from('hubspot_pipelines').upsert(pipelineRows, {
            onConflict: 'integration_id,hubspot_id,object_type',
          })
          totalPipelines += pipelineRows.length
        }
        if (stageRows.length) {
          await supabase.from('hubspot_stages').upsert(stageRows, {
            onConflict: 'integration_id,hubspot_id,object_type',
          })
          totalStages += stageRows.length
        }
      } catch (e) {
        console.warn(`syncPipelinesAndStages error for ${objectType}:`, e)
      }
    }

    // Mark as completed — records_processed counts pipelines; stages reported via updated.
    if (syncLog?.id) {
      await supabase
        .from('hubspot_sync_logs')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          records_processed: totalPipelines,
          records_created: totalPipelines,
          records_updated: totalStages,
        })
        .eq('id', syncLog.id)
    }

    return { pipelineMap, processed: totalPipelines }
  } catch (error) {
    if (syncLog?.id) {
      await supabase
        .from('hubspot_sync_logs')
        .update({
          status: 'failed',
          error_message: (error as Error).message,
          completed_at: new Date().toISOString(),
        })
        .eq('id', syncLog.id)
    }
    throw error
  }
}

async function syncTickets(
  supabase: any,
  integrationId: string,
  accessToken: string,
  deltaSync = false,
  ownerMap: Map<string, string> = new Map(),
  pipelineMap: Record<string, { label: string; stages: Record<string, string> }> = {},
  selectedTicketPipelines: string[] = [],
  syncSource = 'manual',
) {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { data: syncLog } = await supabase
    .from('hubspot_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type: 'tickets',
      status: 'running',
      sync_source: syncSource,
      started_at: new Date().toISOString(),
    })
    .select()
    .single()

  try {
    let after = ''
    let totalProcessed = 0
    let batchCount = 0
    const maxBatches = 200 // 200 × 100 = 20,000 records — sufficient for any real account

    do {
      const searchBody: any = {
        limit: 100,
        properties: ['subject', 'content', 'hs_pipeline', 'hs_pipeline_stage', 'hs_ticket_priority', 'hs_ticket_category', 'hubspot_owner_id', 'createdate', 'closed_date', 'lastmodifieddate'],
        associations: ['companies'],
      }
      // Build filter groups — combine delta sync and selected ticket pipelines.
      // If ticket pipelines are selected, we emit one filter group per pipeline
      // (HubSpot treats filter groups as OR, filters within a group as AND).
      const baseFilters: any[] = []
      if (deltaSync) {
        baseFilters.push({ propertyName: 'lastmodifieddate', operator: 'GTE', value: oneHourAgo })
      }
      if (selectedTicketPipelines.length > 0) {
        searchBody.filterGroups = selectedTicketPipelines.map(pid => ({
          filters: [
            ...baseFilters,
            { propertyName: 'hs_pipeline', operator: 'EQ', value: pid },
          ],
        }))
      } else if (baseFilters.length > 0) {
        searchBody.filterGroups = [{ filters: baseFilters }]
      }
      if (after) searchBody.after = after

      const res = await fetch('https://api.hubapi.com/crm/v3/objects/tickets/search', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(searchBody),
      })
      if (!res.ok) throw new Error(`HubSpot tickets API error: ${res.status} ${await res.text()}`)
      const data = await res.json()

      const ticketRows = await Promise.all((data.results ?? []).map(async (t: any) => {
        const companyId = t.associations?.companies?.results?.[0]?.id ?? null
        let companyName: string | null = null
        if (companyId) {
          const { data: co } = await supabase
            .from('hubspot_companies')
            .select('name')
            .eq('integration_id', integrationId)
            .eq('hubspot_id', companyId)
            .maybeSingle()
          companyName = co?.name ?? null
        }
        const pipelineId = t.properties.hs_pipeline ?? null
        const stageId = t.properties.hs_pipeline_stage ?? null
        const ownerId = t.properties.hubspot_owner_id ?? null
        return {
          integration_id: integrationId,
          hubspot_id: t.id,
          subject: t.properties.subject ?? null,
          content: t.properties.content ?? null,
          pipeline: pipelineId,
          pipeline_stage: stageId,
          pipeline_label: pipelineId ? (pipelineMap[pipelineId]?.label ?? pipelineId) : null,
          pipeline_stage_label: pipelineId && stageId ? (pipelineMap[pipelineId]?.stages[stageId] ?? stageId) : stageId,
          priority: t.properties.hs_ticket_priority ?? null,
          category: t.properties.hs_ticket_category ?? null,
          ticket_owner: ownerId,
          owner_name: ownerId ? (ownerMap.get(String(ownerId)) ?? null) : null,
          company_hubspot_id: companyId,
          company_name: companyName,
          create_date: t.properties.createdate ? new Date(t.properties.createdate).toISOString() : null,
          closed_date: t.properties.closed_date ? new Date(t.properties.closed_date).toISOString() : null,
          last_modified_date: t.properties.lastmodifieddate ? new Date(t.properties.lastmodifieddate).toISOString() : null,
          properties: t.properties,
          updated_at: new Date().toISOString(),
        }
      }))

      if (ticketRows.length) {
        await supabase.from('hubspot_tickets').upsert(ticketRows, { onConflict: 'integration_id,hubspot_id' })
      }

      totalProcessed += ticketRows.length
      after = data.paging?.next?.after || ''
      batchCount++
    } while (after && batchCount < maxBatches)

    await supabase.from('hubspot_sync_logs').update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      records_processed: totalProcessed,
    }).eq('id', syncLog.id)

    return { type: 'tickets', processed: totalProcessed }
  } catch (error) {
    await supabase.from('hubspot_sync_logs').update({
      status: 'failed',
      error_message: (error as Error).message,
      completed_at: new Date().toISOString(),
    }).eq('id', syncLog.id)
    throw error
  }
}

async function syncNotes(
  supabase: any,
  integrationId: string,
  accessToken: string,
  dealIds: string[],
  syncSource = 'manual',
) {
  if (!dealIds.length) return { type: 'notes', processed: 0 }
  const { data: syncLog } = await supabase
    .from('hubspot_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type: 'notes',
      status: 'running',
      sync_source: syncSource,
      started_at: new Date().toISOString(),
    })
    .select()
    .single()

  try {
    // HubSpot batch/read endpoints have a hard limit of 100 inputs per call —
    // both the association fetch and the notes read must be chunked, or
    // portals with >100 deals (or >100 associated notes) fail with HTTP 400
    // "Notes batch read error: 400".
    const BATCH_SIZE = 100

    const dealToNotes = new Map<string, string[]>()
    const noteIds = new Set<string>()

    for (let i = 0; i < dealIds.length; i += BATCH_SIZE) {
      const chunk = dealIds.slice(i, i + BATCH_SIZE)
      const assocRes = await fetch('https://api.hubapi.com/crm/v4/associations/deals/notes/batch/read', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ inputs: chunk.map(id => ({ id })) }),
      })
      if (!assocRes.ok) {
        const bodyText = await assocRes.text().catch(() => '')
        console.error('Notes associations error', { status: assocRes.status, body: bodyText?.slice(0, 500) })
        throw new Error(`Notes associations error ${assocRes.status}: ${bodyText?.slice(0, 300) || 'no body'}`)
      }
      const assocData = await assocRes.json()
      for (const r of (assocData.results ?? [])) {
        const dealId = String(r.from.id)
        for (const t of (r.to ?? [])) {
          const noteId = String(t.toObjectId)
          noteIds.add(noteId)
          if (!dealToNotes.has(dealId)) dealToNotes.set(dealId, [])
          dealToNotes.get(dealId)!.push(noteId)
        }
      }
    }

    if (!noteIds.size) {
      await supabase.from('hubspot_sync_logs').update({ status: 'completed', completed_at: new Date().toISOString(), records_processed: 0 }).eq('id', syncLog.id)
      return { type: 'notes', processed: 0 }
    }

    const noteToDeal = new Map<string, string>()
    for (const [dealId, nIds] of dealToNotes) {
      for (const nId of nIds) noteToDeal.set(nId, dealId)
    }

    const allNoteIds = Array.from(noteIds)
    const noteRows: any[] = []

    for (let i = 0; i < allNoteIds.length; i += BATCH_SIZE) {
      const chunk = allNoteIds.slice(i, i + BATCH_SIZE)
      const notesRes = await fetch('https://api.hubapi.com/crm/v3/objects/notes/batch/read', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs: chunk.map(id => ({ id })),
          properties: ['hs_note_body', 'hubspot_owner_id', 'hs_timestamp'],
        }),
      })
      if (!notesRes.ok) {
        const bodyText = await notesRes.text().catch(() => '')
        console.error('Notes batch read error', { status: notesRes.status, body: bodyText?.slice(0, 500), chunkSize: chunk.length })
        throw new Error(`Notes batch read error ${notesRes.status}: ${bodyText?.slice(0, 300) || 'no body'}`)
      }
      const notesData = await notesRes.json()
      for (const n of (notesData.results ?? [])) {
        noteRows.push({
          integration_id: integrationId,
          hubspot_id: n.id,
          body: n.properties.hs_note_body ?? null,
          timestamp: n.properties.hs_timestamp ? new Date(n.properties.hs_timestamp).toISOString() : null,
          owner_id: n.properties.hubspot_owner_id ?? null,
          deal_hubspot_id: noteToDeal.get(String(n.id)) ?? null,
          properties: n.properties,
          updated_at: new Date().toISOString(),
        })
      }
    }

    if (noteRows.length) {
      await supabase.from('hubspot_notes').upsert(noteRows, { onConflict: 'integration_id,hubspot_id' })
    }

    await supabase.from('hubspot_sync_logs').update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      records_processed: noteRows.length,
    }).eq('id', syncLog.id)

    return { type: 'notes', processed: noteRows.length }
  } catch (error) {
    await supabase.from('hubspot_sync_logs').update({
      status: 'failed',
      error_message: (error as Error).message,
      completed_at: new Date().toISOString(),
    }).eq('id', syncLog.id)
    throw error
  }
}

async function syncMeetings(
  supabase: any,
  integrationId: string,
  accessToken: string,
  dealIds: string[],
  syncSource = 'manual',
) {
  if (!dealIds.length) return { type: 'meetings', processed: 0 }
  const { data: syncLog } = await supabase
    .from('hubspot_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type: 'meetings',
      status: 'running',
      sync_source: syncSource,
      started_at: new Date().toISOString(),
    })
    .select()
    .single()

  try {
    // HubSpot batch/read is capped at 100 inputs per request — chunk both the
    // deal→meeting association fetch and the meeting read, or portals with
    // >100 deals (or >100 associated meetings) fail with HTTP 400.
    const BATCH_SIZE = 100

    const dealToMeetings = new Map<string, string[]>()
    const meetingIds = new Set<string>()

    for (let i = 0; i < dealIds.length; i += BATCH_SIZE) {
      const chunk = dealIds.slice(i, i + BATCH_SIZE)
      const assocRes = await fetch('https://api.hubapi.com/crm/v4/associations/deals/meetings/batch/read', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ inputs: chunk.map(id => ({ id })) }),
      })
      if (!assocRes.ok) {
        const bodyText = await assocRes.text().catch(() => '')
        console.error('Meetings associations error', { status: assocRes.status, body: bodyText?.slice(0, 500) })
        throw new Error(`Meetings associations error ${assocRes.status}: ${bodyText?.slice(0, 300) || 'no body'}`)
      }
      const assocData = await assocRes.json()
      for (const r of (assocData.results ?? [])) {
        const dealId = String(r.from.id)
        for (const t of (r.to ?? [])) {
          const meetingId = String(t.toObjectId)
          meetingIds.add(meetingId)
          if (!dealToMeetings.has(dealId)) dealToMeetings.set(dealId, [])
          dealToMeetings.get(dealId)!.push(meetingId)
        }
      }
    }

    if (!meetingIds.size) {
      await supabase.from('hubspot_sync_logs').update({ status: 'completed', completed_at: new Date().toISOString(), records_processed: 0 }).eq('id', syncLog.id)
      return { type: 'meetings', processed: 0 }
    }

    const meetingToDeal = new Map<string, string>()
    for (const [dealId, mIds] of dealToMeetings) {
      for (const mId of mIds) meetingToDeal.set(mId, dealId)
    }

    const allMeetingIds = Array.from(meetingIds)
    const meetingRows: any[] = []

    for (let i = 0; i < allMeetingIds.length; i += BATCH_SIZE) {
      const chunk = allMeetingIds.slice(i, i + BATCH_SIZE)
      const meetingsRes = await fetch('https://api.hubapi.com/crm/v3/objects/meetings/batch/read', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs: chunk.map(id => ({ id })),
          properties: ['hs_meeting_title', 'hs_meeting_body', 'hs_internal_meeting_notes', 'hs_meeting_start_time', 'hs_meeting_end_time'],
        }),
      })
      if (!meetingsRes.ok) {
        const bodyText = await meetingsRes.text().catch(() => '')
        console.error('Meetings batch read error', { status: meetingsRes.status, body: bodyText?.slice(0, 500), chunkSize: chunk.length })
        throw new Error(`Meetings batch read error ${meetingsRes.status}: ${bodyText?.slice(0, 300) || 'no body'}`)
      }
      const meetingsData = await meetingsRes.json()
      for (const m of (meetingsData.results ?? [])) {
        meetingRows.push({
          integration_id: integrationId,
          hubspot_id: m.id,
          title: m.properties.hs_meeting_title ?? null,
          body: m.properties.hs_meeting_body ?? null,
          internal_notes: m.properties.hs_internal_meeting_notes ?? null,
          start_time: m.properties.hs_meeting_start_time ? new Date(m.properties.hs_meeting_start_time).toISOString() : null,
          end_time: m.properties.hs_meeting_end_time ? new Date(m.properties.hs_meeting_end_time).toISOString() : null,
          deal_hubspot_id: meetingToDeal.get(String(m.id)) ?? null,
          properties: m.properties,
          updated_at: new Date().toISOString(),
        })
      }
    }

    if (meetingRows.length) {
      await supabase.from('hubspot_meetings').upsert(meetingRows, { onConflict: 'integration_id,hubspot_id' })
    }

    await supabase.from('hubspot_sync_logs').update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      records_processed: meetingRows.length,
    }).eq('id', syncLog.id)

    return { type: 'meetings', processed: meetingRows.length }
  } catch (error) {
    await supabase.from('hubspot_sync_logs').update({
      status: 'failed',
      error_message: (error as Error).message,
      completed_at: new Date().toISOString(),
    }).eq('id', syncLog.id)
    throw error
  }
}