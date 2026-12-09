import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Pipedrive write-back edge function (v1.1).
//
// Supports a small set of high-value write operations that Vee agents call
// when they need to push changes back into Pipedrive (as opposed to reading):
//
//   * create_deal         POST   /deals
//   * update_deal         PUT    /deals/{id}
//   * update_deal_stage   PUT    /deals/{id}   (stage_id only — convenience alias)
//   * create_note         POST   /notes
//   * update_note         PUT    /notes/{id}
//   * create_activity     POST   /activities
//   * update_activity     PUT    /activities/{id}
//   * create_person       POST   /persons
//   * update_person       PUT    /persons/{id}
//   * create_organization POST   /organizations
//   * update_organization PUT    /organizations/{id}
//   * create_lead         POST   /leads
//   * update_lead         PATCH  /leads/{id}
//
// POST body:
//   {
//     integration_id: string;
//     operation: 'create_deal' | ... ;
//     payload: Record<string, any>;   // raw body for Pipedrive (merged with any id → URL)
//     pipedrive_id?: string | number; // required for update_* operations
//   }
//
// On success, the response contains { success: true, pipedrive: <parsed response> }.
// The caller is responsible for any subsequent local sync — we do NOT upsert
// the write result into pipedrive_* tables here, because Pipedrive will fire
// a webhook for the same change and the webhook receiver handles persistence.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// ── Encryption helpers (AES-GCM, shared key with the rest of pipedrive-*) ─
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
  } catch {
    return null;
  }
}

// ── Resolve the token + api_domain for an integration (auto-refresh) ─────
async function loadPipedriveCreds(supabase: any, integrationId: string) {
  const { data: integration, error: intErr } = await supabase
    .from('integrations')
    .select('*')
    .eq('id', integrationId)
    .eq('integration_type', 'pipedrive')
    .single();
  if (intErr || !integration) {
    throw new Error(`Integration not found: ${intErr?.message ?? 'unknown'}`);
  }

  const apiDomain: string | undefined = (integration.connection_data as any)?.api_domain;
  if (!apiDomain) {
    throw new Error('Missing Pipedrive api_domain — please reconnect');
  }

  const { data: secretRow } = await supabase
    .from('integration_secrets')
    .select('encrypted_access_token, encrypted_refresh_token')
    .eq('integration_id', integrationId)
    .maybeSingle();

  let accessToken = await decryptToken(secretRow?.encrypted_access_token);
  const refreshToken = await decryptToken(secretRow?.encrypted_refresh_token);

  if (!accessToken && !refreshToken) {
    throw new Error('No Pipedrive access token — please reconnect');
  }

  const expiresAt = integration.token_expires_at ? new Date(integration.token_expires_at).getTime() : 0;
  const needsRefresh = !accessToken || expiresAt - Date.now() < 60_000;
  if (needsRefresh && refreshToken) {
    const clientId = Deno.env.get('PIPEDRIVE_CLIENT_ID');
    const clientSecret = Deno.env.get('PIPEDRIVE_CLIENT_SECRET');
    if (clientId && clientSecret) {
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
          integration_id: integrationId,
          encrypted_access_token: await encryptToken(accessToken!),
          encrypted_refresh_token: await encryptToken(newRefresh),
          key_id: 'v1',
        }, { onConflict: 'integration_id' });
        await supabase.from('integrations').update({
          token_expires_at: new Date(Date.now() + (refreshData.expires_in ?? 3599) * 1000).toISOString(),
        }).eq('id', integrationId);
      } else {
        const txt = await refreshRes.text().catch(() => '');
        console.warn('Pipedrive token refresh failed:', txt);
      }
    }
  }

  if (!accessToken) {
    throw new Error('No Pipedrive access token — please reconnect');
  }

  return { apiDomain, accessToken, integration };
}

// ── Operation dispatch table ─────────────────────────────────────────────
// [method, path-builder]. Path-builder receives the body's pipedrive_id.
type OpDef = {
  method: 'POST' | 'PUT' | 'PATCH';
  path: (id?: string) => string;
  requiresId: boolean;
};

const OPERATIONS: Record<string, OpDef> = {
  create_deal:         { method: 'POST',  path: () => '/deals',              requiresId: false },
  update_deal:         { method: 'PUT',   path: (id) => `/deals/${id}`,      requiresId: true  },
  update_deal_stage:   { method: 'PUT',   path: (id) => `/deals/${id}`,      requiresId: true  },
  create_note:         { method: 'POST',  path: () => '/notes',              requiresId: false },
  update_note:         { method: 'PUT',   path: (id) => `/notes/${id}`,      requiresId: true  },
  create_activity:     { method: 'POST',  path: () => '/activities',         requiresId: false },
  update_activity:     { method: 'PUT',   path: (id) => `/activities/${id}`, requiresId: true  },
  create_person:       { method: 'POST',  path: () => '/persons',            requiresId: false },
  update_person:       { method: 'PUT',   path: (id) => `/persons/${id}`,    requiresId: true  },
  create_organization: { method: 'POST',  path: () => '/organizations',      requiresId: false },
  update_organization: { method: 'PUT',   path: (id) => `/organizations/${id}`, requiresId: true },
  create_lead:         { method: 'POST',  path: () => '/leads',              requiresId: false },
  update_lead:         { method: 'PATCH', path: (id) => `/leads/${id}`,      requiresId: true  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const body = await req.json().catch(() => null);
    if (!body) {
      throw new Error('Invalid JSON body');
    }

    const { integration_id, operation, payload, pipedrive_id } = body as {
      integration_id?: string;
      operation?: string;
      payload?: Record<string, any>;
      pipedrive_id?: string | number;
    };

    if (!integration_id) throw new Error('integration_id is required');
    if (!operation) throw new Error('operation is required');

    const op = OPERATIONS[operation];
    if (!op) {
      throw new Error(`Unknown operation: ${operation}. Supported: ${Object.keys(OPERATIONS).join(', ')}`);
    }
    if (op.requiresId && (pipedrive_id == null || pipedrive_id === '')) {
      throw new Error(`operation ${operation} requires pipedrive_id`);
    }

    const { apiDomain, accessToken } = await loadPipedriveCreds(supabase, integration_id);

    const url = `${apiDomain}/api/v1${op.path(String(pipedrive_id ?? ''))}`;
    const res = await fetch(url, {
      method: op.method,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload ?? {}),
    });

    const text = await res.text();
    let parsed: any = null;
    try { parsed = text ? JSON.parse(text) : null; } catch { /* non-JSON body */ }

    if (!res.ok) {
      return new Response(JSON.stringify({
        success: false,
        error: `Pipedrive ${op.method} ${op.path(String(pipedrive_id ?? ''))} returned ${res.status}`,
        pipedrive: parsed ?? text?.slice(0, 500),
      }), {
        status: res.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ success: true, pipedrive: parsed }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: any) {
    console.error('pipedrive-write error:', error);
    return new Response(JSON.stringify({ error: error?.message ?? 'Unexpected error' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
