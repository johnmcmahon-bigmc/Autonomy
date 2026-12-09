/**
 * Canny Connect — API-key-based integration (not OAuth).
 *
 * POST  { product_id, api_key }
 *   -> Validates the key against Canny boards/list
 *   -> Upserts an integration record + encrypted secret
 *   -> Kicks off initial sync
 *   -> Returns { success: true }
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ── Encryption helpers (match linear-oauth pattern) ────────────────────────
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
async function getCryptoKeyOptional(): Promise<CryptoKey | null> {
  const keyB64 = Deno.env.get('ENCRYPTION_KEY');
  if (!keyB64) return null;
  const raw = b64ToBytes(keyB64);
  return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function encryptToken(plain?: string | null): Promise<string | null> {
  if (!plain) return null;
  const key = await getCryptoKeyOptional();
  if (!key) return plain;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plain);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    const { product_id, api_key } = await req.json();
    if (!product_id || !api_key) {
      return new Response(JSON.stringify({ error: 'product_id and api_key are required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ── 1. Validate the API key by hitting Canny's boards/list ──────────
    const cannyRes = await fetch('https://canny.io/api/v1/boards/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: api_key }),
    });

    if (!cannyRes.ok) {
      const errText = await cannyRes.text();
      return new Response(JSON.stringify({ error: `Canny API rejected the key: ${errText}` }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const cannyData = await cannyRes.json();
    const boards = cannyData.boards ?? [];
    const boardCount = boards.length;
    // Use the first board's company name as account_name, or fallback
    const accountName = boards[0]?.name
      ? `Canny (${boardCount} board${boardCount !== 1 ? 's' : ''})`
      : 'Canny Workspace';

    // ── 2. Upsert integration record ──────────────────────────────────
    const { data: integration, error: upsertErr } = await supabase
      .from('integrations')
      .upsert(
        {
          product_id,
          integration_type: 'canny',
          account_name: accountName,
          connection_data: {
            board_count: boardCount,
            boards: boards.map((b: any) => ({ id: b.id, name: b.name, postCount: b.postCount })),
          },
          last_synced_at: null,
        },
        { onConflict: 'product_id,integration_type' },
      )
      .select('id')
      .single();

    if (upsertErr) throw upsertErr;
    const integrationId = integration.id;

    // ── 3. Store encrypted API key ────────────────────────────────────
    const encryptedKey = await encryptToken(api_key);
    await supabase.from('integration_secrets').upsert(
      {
        integration_id: integrationId,
        encrypted_access_token: encryptedKey,
        encrypted_refresh_token: null,
        key_id: 'v1',
      },
      { onConflict: 'integration_id' },
    );

    // ── 4. Kick off initial sync ─────────────────────────────────────
    await supabase.functions.invoke('canny-sync', {
      body: { integration_id: integrationId },
    });

    return new Response(JSON.stringify({ success: true, integration_id: integrationId }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err: any) {
    console.error('canny-connect error:', err);
    return new Response(JSON.stringify({ error: err.message ?? 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
