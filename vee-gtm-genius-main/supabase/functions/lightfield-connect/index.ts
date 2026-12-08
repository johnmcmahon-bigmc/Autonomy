/**
 * Lightfield Connect — API-key-based integration.
 *
 * POST  { product_id, api_key }
 *   -> Validates the key against /v1/accounts/definitions (low-cost call
 *      that requires accounts:read — which is core to the integration)
 *   -> Upserts an integration row + encrypted secret
 *   -> Returns { success: true, integration_id, account_count }
 *
 * Lightfield uses Bearer tokens, so refresh_token is null and the key
 * lives in integration_secrets.encrypted_access_token. Matches the
 * elevenlabs-connect pattern.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { encryptToken, lightfieldFetch } from '../_shared/lightfield.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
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
      return json({ error: 'product_id and api_key are required' }, 400);
    }

    // Strip whitespace, newlines, zero-width chars, quotes
    const trimmedKey = String(api_key).replace(/[\s​‌‍﻿"'`]/g, '');
    console.log(`[lightfield-connect] validating key ${trimmedKey.slice(0, 6)}…${trimmedKey.slice(-4)}`);

    // ── 1. Validate the API key against Lightfield ─────────────────────
    // /accounts/definitions returns the field schema for the accounts
    // object — small payload, requires accounts:read, and lets us cache
    // the schema as a side-effect of validation.
    const probe = await lightfieldFetch<{ data?: unknown[] }>(trimmedKey, '/accounts/definitions');

    if (!probe.ok) {
      const hint = probe.status === 401
        ? 'The Lightfield API key was rejected. Check Lightfield → Settings → API keys.'
        : probe.status === 403
        ? 'The Lightfield API key is missing the accounts:read scope. Re-issue it with the scopes listed on this page.'
        : `Lightfield API returned HTTP ${probe.status}.`;
      console.error('[lightfield-connect] validation failed', probe.status, probe.errorText);
      return json({ error: hint, http_status: probe.status }, 400);
    }

    // ── 2. Pull the workspace label from /members (best-effort) ────────
    let accountName = 'Lightfield workspace';
    const me = await lightfieldFetch<{ data?: Array<{ workspace_name?: string; organization?: string }> }>(
      trimmedKey,
      '/members?limit=1',
    );
    if (me.ok && me.data?.data?.[0]) {
      const m = me.data.data[0];
      accountName = m.workspace_name || m.organization || accountName;
    }

    // ── 3. Upsert integration row ───────────────────────────────────────
    const { data: integration, error: upsertErr } = await supabase
      .from('integrations')
      .upsert(
        {
          product_id,
          integration_type: 'lightfield',
          account_name:     accountName,
          connection_data:  {
            api_version: Deno.env.get('LIGHTFIELD_API_VERSION') || '2026-03-01',
            validated_at: new Date().toISOString(),
          },
          last_synced_at: null,
        },
        { onConflict: 'product_id,integration_type' },
      )
      .select('id')
      .single();

    if (upsertErr) throw upsertErr;
    const integrationId = integration.id;

    // ── 4. Store encrypted API key ──────────────────────────────────────
    const encryptedKey = await encryptToken(trimmedKey);
    const { error: secretErr } = await supabase.from('integration_secrets').upsert(
      {
        integration_id:           integrationId,
        encrypted_access_token:   encryptedKey,
        encrypted_refresh_token:  null,
        key_id:                   'v1',
      },
      { onConflict: 'integration_id' },
    );
    if (secretErr) {
      console.error('[lightfield-connect] secret upsert failed', secretErr);
      return json({ error: 'Connected to Lightfield but failed to store the API key securely. Please retry.' }, 500);
    }

    return json({
      success:        true,
      integration_id: integrationId,
      account_name:   accountName,
    });
  } catch (err) {
    console.error('[lightfield-connect] unexpected error', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
