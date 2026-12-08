// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase F — manage API keys
//
// Actions:
//
//   { action: 'list',   organization_id }
//   { action: 'create', organization_id, label, scopes[], expires_at? }
//   { action: 'revoke', id }
//
// `create` is the only action that ever returns the raw token — and only
// once, in the response body. The UI immediately surfaces it to the user
// with a "copy now, we'll never show it again" warning. The DB only ever
// stores the SHA-256 hash plus the public prefix.
//
// Enforcement:
//   - All actions require `settings:api_keys:manage`, enforced inside the
//     SECURITY DEFINER RPCs. The RPCs raise on permission failure; this
//     function surfaces the raise as a 403.
// ─────────────────────────────────────────────────────────────────────────
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { mintApiKeyMaterial } from '../_shared/api_keys.ts';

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
      case 'list': {
        const organization_id = body?.organization_id as string | undefined;
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        const { data, error } = await admin.rpc('list_api_keys', {
          p_user_id: caller,
          p_organization_id: organization_id,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ keys: data ?? [] });
      }

      case 'create': {
        const organization_id = body?.organization_id as string | undefined;
        const label = String(body?.label ?? '').trim();
        const scopes = Array.isArray(body?.scopes) ? body.scopes as string[] : [];
        const expires_at = (body?.expires_at as string | undefined) ?? null;

        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        if (!label) return json({ error: 'label required' }, 400);
        if (scopes.length === 0) return json({ error: 'at least one scope required' }, 400);
        for (const s of scopes) {
          if (s !== 'api:read' && s !== 'api:write') {
            return json({ error: `invalid scope: ${s}` }, 400);
          }
        }

        // Mint the prefix + secret here so the raw token never leaves the
        // edge boundary as anything other than the create response.
        const { prefix, key_hash, raw_token } = await mintApiKeyMaterial();

        const { data, error } = await admin.rpc('create_api_key', {
          p_user_id: caller,
          p_organization_id: organization_id,
          p_label: label,
          p_prefix: prefix,
          p_key_hash: key_hash,
          p_scopes: scopes,
          p_expires_at: expires_at,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);

        const row = Array.isArray(data) ? data[0] : data;
        return json({
          id: row?.id ?? null,
          prefix,
          raw_token,          // shown ONCE; UI must surface the copy-now warning
          label,
          scopes,
          expires_at,
        });
      }

      case 'revoke': {
        const id = body?.id as string | undefined;
        if (!id) return json({ error: 'Missing id' }, 400);
        const { data, error } = await admin.rpc('revoke_api_key', {
          p_user_id: caller,
          p_id: id,
        });
        if (error) {
          if (/not found/i.test(error.message)) return json({ error: error.message }, 404);
          return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        }
        return json({ revoked: !!data });
      }

      default:
        return json({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (err) {
    console.error('[manage-api-keys] error:', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
