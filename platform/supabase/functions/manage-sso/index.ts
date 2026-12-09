// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase J — manage SSO / SCIM connection config
//
// Actions:
//
//   { action: 'get',                  organization_id }
//   { action: 'upsert',               organization_id, id?, label, protocol,
//                                     issuer?, acs_url?, metadata_url?,
//                                     clerk_connection_id?, enforce_sso? }
//   { action: 'rotateScimToken',      organization_id, id }
//   { action: 'listScimGroups',       organization_id }
//   { action: 'listMappings',         organization_id }
//   { action: 'upsertMapping',        organization_id, scim_group_id,
//                                     workspace_role? | (team_id + team_role) }
//   { action: 'deleteMapping',        id }
//   { action: 'jitApply',             organization_id, email }      // admin-only test hook
//
// Authorization lives in the SECURITY DEFINER RPCs — they raise on denial
// and we surface that as 403. The only thing minted on this edge
// boundary is the SCIM bearer (shown ONCE on upsert/rotate).
// ─────────────────────────────────────────────────────────────────────────
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function isForbidden(msg: string | undefined | null): boolean {
  return !!msg && /forbidden/i.test(msg);
}

async function requireCaller(body: Record<string, unknown>): Promise<string | Response> {
  const user_id = typeof body?.user_id === 'string' ? (body.user_id as string).trim() : '';
  if (!user_id) return json({ error: 'Unauthorized: missing user_id' }, 401);
  try { await admin.rpc('set_current_clerk_user_id', { user_id }); } catch (_) {}
  return user_id;
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function mintScimToken(): Promise<{ prefix: string; raw: string; hash: string }> {
  const randomHex = (bytes: number) => {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
  };
  const prefix = `vee_scim_${randomHex(4)}`;    // 8 hex chars
  const secret = randomHex(24);                   // 48 hex chars
  const raw = `${prefix}.${secret}`;
  const hash = await sha256Hex(raw);
  return { prefix, raw, hash };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    const callerOrRes = await requireCaller(body);
    if (typeof callerOrRes !== 'string') return callerOrRes;
    const caller = callerOrRes;

    const action = body?.action as string | undefined;
    if (!action) return json({ error: 'Missing action' }, 400);

    switch (action) {
      case 'get': {
        const organization_id = body?.organization_id as string | undefined;
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        const { data, error } = await admin.rpc('get_sso_connection', {
          p_user_id: caller,
          p_organization_id: organization_id,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        const row = Array.isArray(data) && data.length > 0 ? data[0] : null;
        return json({ connection: row });
      }

      case 'upsert': {
        const organization_id = body?.organization_id as string | undefined;
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        const id = (body?.id as string | undefined) ?? null;

        // Mint a SCIM bearer on FIRST create only (hash stored; raw
        // returned once). If updating, the caller keeps whatever token
        // is already in place unless they explicitly rotate.
        let raw_scim_token: string | null = null;
        let scim_token_hash: string | null = null;
        let scim_token_prefix: string | null = null;
        if (!id) {
          const minted = await mintScimToken();
          raw_scim_token   = minted.raw;
          scim_token_hash  = minted.hash;
          scim_token_prefix = minted.prefix;
        }

        const { data, error } = await admin.rpc('sso_upsert_connection', {
          p_user_id: caller,
          p_organization_id: organization_id,
          p_id: id,
          p_label: body?.label ?? null,
          p_protocol: body?.protocol ?? 'saml',
          p_issuer: body?.issuer ?? null,
          p_acs_url: body?.acs_url ?? null,
          p_metadata_url: body?.metadata_url ?? null,
          p_clerk_connection_id: body?.clerk_connection_id ?? null,
          p_enforce_sso: Boolean(body?.enforce_sso),
          p_scim_token_hash: scim_token_hash,
          p_scim_token_prefix: scim_token_prefix,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        const row = Array.isArray(data) ? data[0] : data;
        return json({
          id: row?.id ?? null,
          raw_scim_token,                // only present on create
        });
      }

      case 'rotateScimToken': {
        const organization_id = body?.organization_id as string | undefined;
        const id = body?.id as string | undefined;
        if (!organization_id || !id) return json({ error: 'Missing organization_id or id' }, 400);
        const minted = await mintScimToken();
        const { data, error } = await admin.rpc('sso_upsert_connection', {
          p_user_id: caller,
          p_organization_id: organization_id,
          p_id: id,
          p_label: null,
          p_protocol: 'saml',
          p_issuer: null,
          p_acs_url: null,
          p_metadata_url: null,
          p_clerk_connection_id: null,
          p_enforce_sso: Boolean(body?.enforce_sso),
          p_scim_token_hash: minted.hash,
          p_scim_token_prefix: minted.prefix,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        const row = Array.isArray(data) ? data[0] : data;
        return json({ id: row?.id ?? null, raw_scim_token: minted.raw });
      }

      case 'listScimGroups': {
        const organization_id = body?.organization_id as string | undefined;
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        const { data, error } = await admin.rpc('list_scim_groups', {
          p_user_id: caller,
          p_organization_id: organization_id,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ groups: data ?? [] });
      }

      case 'listMappings': {
        const organization_id = body?.organization_id as string | undefined;
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        const { data, error } = await admin.rpc('list_scim_group_role_mappings', {
          p_user_id: caller,
          p_organization_id: organization_id,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ mappings: data ?? [] });
      }

      case 'upsertMapping': {
        const organization_id = body?.organization_id as string | undefined;
        const scim_group_id   = body?.scim_group_id as string | undefined;
        const workspace_role  = (body?.workspace_role as string | undefined) ?? null;
        const team_id         = (body?.team_id as string | undefined) ?? null;
        const team_role       = (body?.team_role as string | undefined) ?? null;
        if (!organization_id || !scim_group_id) {
          return json({ error: 'Missing organization_id or scim_group_id' }, 400);
        }
        const { data, error } = await admin.rpc('upsert_scim_group_role_mapping', {
          p_user_id: caller,
          p_organization_id: organization_id,
          p_scim_group_id: scim_group_id,
          p_workspace_role: workspace_role,
          p_team_id: team_id,
          p_team_role: team_role,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ id: data });
      }

      case 'deleteMapping': {
        const id = body?.id as string | undefined;
        if (!id) return json({ error: 'Missing id' }, 400);
        const { data, error } = await admin.rpc('delete_scim_group_role_mapping', {
          p_user_id: caller,
          p_id: id,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ deleted: !!data });
      }

      case 'jitApply': {
        // Manual admin test: apply JIT role reconciliation for `email`
        // in this org using the current caller as the Clerk user id.
        // In real flow this is invoked from the SAML-login callback.
        const organization_id = body?.organization_id as string | undefined;
        const email = String(body?.email ?? '').trim().toLowerCase();
        if (!organization_id || !email) return json({ error: 'Missing organization_id or email' }, 400);
        const { data, error } = await admin.rpc('sso_jit_link_and_apply_roles', {
          p_clerk_user_id: caller,
          p_organization_id: organization_id,
          p_email: email,
        });
        if (error) return json({ error: error.message }, 500);
        const row = Array.isArray(data) ? data[0] : data;
        return json({ scim_user_id: row?.scim_user_id ?? null, roles_applied: row?.roles_applied ?? 0 });
      }

      default:
        return json({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (err) {
    console.error('[manage-sso] error:', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
