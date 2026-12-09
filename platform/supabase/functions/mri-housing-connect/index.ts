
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

function bytesToB64(value: Uint8Array) {
  return btoa(String.fromCharCode(...value));
}

async function cryptoKey() {
  const encoded = Deno.env.get('ENCRYPTION_KEY');
  if (!encoded) throw new Error('Secure credential storage is not configured. Contact an administrator.');
  try {
    return await crypto.subtle.importKey('raw', b64ToBytes(encoded), 'AES-GCM', false, ['encrypt']);
  } catch {
    throw new Error('Secure credential storage is misconfigured. Contact an administrator.');
  }
}

async function encrypt(value: string) {
  const key = await cryptoKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(value),
  ));
  return `${bytesToB64(iv)}:${bytesToB64(cipher)}`;
}

function normaliseBaseUrl(value: string) {
  const url = new URL(value.trim());
  if (url.protocol !== 'https:') throw new Error('MRI Housing requires an HTTPS base API URL.');
  if (url.username || url.password || url.search || url.hash) {
    throw new Error('Enter only the MRI base API URL, without credentials, query parameters or fragments.');
  }
  const hostname = url.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') {
    throw new Error('Local addresses cannot be used for an MRI Housing connection.');
  }
  return url.toString().replace(/\/$/, '');
}

function normaliseAuthKey(value: string) {
  const key = value.trim().replace(/^bearer\s+/i, '').trim();
  if (!key) throw new Error('Authentication key is required.');
  return key;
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
  if (!membership?.length) throw new Error('You do not have access to configure this organisation.');
}

async function validateReachability(baseUrl: string, authKey: string, username: string, password: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`${baseUrl}/JOBS`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${authKey}`,
        User: username,
        Password: password,
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
    });
    await response.body?.cancel().catch(() => undefined);
    if (response.status === 401 || response.status === 403) {
      throw new Error('MRI Housing rejected the supplied credentials.');
    }
    if (response.status >= 500) {
      throw new Error(`MRI Housing could not validate the connection (HTTP ${response.status}).`);
    }
    return { http_status: response.status, validation: response.ok ? 'authenticated' : 'endpoint_reachable' };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('MRI Housing did not respond within the connection validation window.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

type ConnectRequest = {
  organization_id?: string;
  user_id?: string;
  connection_name?: string;
  environment?: 'test' | 'staging' | 'production';
  base_url?: string;
  auth_key?: string;
  username?: string;
  password?: string;
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const body = await req.json() as ConnectRequest;
    const organizationId = body.organization_id?.trim();
    const userId = body.user_id?.trim();
    const connectionName = body.connection_name?.trim();
    const environment = body.environment ?? 'production';
    const username = body.username?.trim();
    const password = body.password ?? '';
    if (!organizationId || !userId || !connectionName || !body.base_url || !body.auth_key || !username || !password) {
      return json({ error: 'Connection name, environment, base API URL, authentication key, username and password are required.' }, 400);
    }

    await assertMembership(organizationId, userId);
    const baseUrl = normaliseBaseUrl(body.base_url);
    const authKey = normaliseAuthKey(body.auth_key);
    const diagnostics = await validateReachability(baseUrl, authKey, username, password);
    const validatedAt = new Date().toISOString();

    const { data: existing } = await admin
      .from('public_sector_connector_connections')
      .select('id')
      .eq('organization_id', organizationId)
      .eq('connector_id', 'mri_housing')
      .eq('is_default', true)
      .maybeSingle();

    const connectionRecord = {
      organization_id: organizationId,
      connector_id: 'mri_housing',
      connection_name: connectionName,
      environment,
      connection_data: {
        base_url: baseUrl,
        adapter: 'accuserv_jobs_v1',
        validation: diagnostics.validation,
        validated_http_status: diagnostics.http_status,
      },
      status: 'connected',
      is_default: true,
      last_validated_at: validatedAt,
      last_error: null,
      connected_by: userId,
    };

    let connectionId: string;
    if (existing?.id) {
      const { data, error } = await admin
        .from('public_sector_connector_connections')
        .update(connectionRecord)
        .eq('id', existing.id)
        .select('id')
        .single();
      if (error) throw error;
      connectionId = data.id;
    } else {
      const { data, error } = await admin
        .from('public_sector_connector_connections')
        .insert(connectionRecord)
        .select('id')
        .single();
      if (error) throw error;
      connectionId = data.id;
    }

    const secretRows = await Promise.all([
      ['auth_key', authKey],
      ['username', username],
      ['password', password],
    ].map(async ([secretKey, value]) => ({
      connection_id: connectionId,
      secret_key: secretKey,
      encrypted_value: await encrypt(value),
      key_id: 'v1',
    })));

    const { error: secretError } = await admin
      .from('public_sector_connector_secret_values')
      .upsert(secretRows, { onConflict: 'connection_id,secret_key' });
    if (secretError) throw secretError;

    return json({
      success: true,
      connection_id: connectionId,
      connection_name: connectionName,
      environment,
      validated_at: validatedAt,
      validation: diagnostics.validation,
    });
  } catch (error) {
    console.error('[mri-housing-connect]', error);
    return json({ error: error instanceof Error ? error.message : 'MRI Housing connection failed.' }, 500);
  }
});
