// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase I — manage support impersonation grants
//
// One edge function, three actions (dispatched via `action` in the body):
//
//   { action: 'list',   organization_id }
//   { action: 'grant',  organization_id, support_agent_email, reason, duration_minutes }
//   { action: 'revoke', grant_id }
//
// Server-side enforcement:
//   - `grant`   → only the workspace primary owner (enforced inside
//                 `create_impersonation_grant` SECURITY DEFINER RPC).
//   - `list`    → `workspace:admin:manage` (inside `list_impersonation_grants`).
//   - `revoke`  → `workspace:admin:manage` (inside `revoke_impersonation_grant`).
//
// The RPCs raise when forbidden; we surface the raised message as a 403
// when it reads like a permission error, else 500. Every successful
// mutation writes to `audit_logs` via the RPCs themselves.
// ─────────────────────────────────────────────────────────────────────────
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { enforceRateLimit } from '../_shared/rate_limit.ts';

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
  return !!msg && /forbidden|only the workspace primary owner/i.test(msg);
}

async function requireCaller(body: Record<string, unknown>): Promise<string | Response> {
  const user_id = typeof body?.user_id === 'string' ? (body.user_id as string).trim() : '';
  if (!user_id) return json({ error: 'Unauthorized: missing user_id' }, 401);
  try { await admin.rpc('set_current_clerk_user_id', { user_id }); } catch (_) {}
  // Phase I: defensively clear any stale real-actor var from pooled conns.
  try { await admin.rpc('clear_impersonation_real_actor'); } catch (_) {}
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
        const { data, error } = await admin.rpc('list_impersonation_grants', {
          p_user_id: caller,
          p_organization_id: organization_id,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ grants: data ?? [] });
      }

      case 'grant': {
        // RBAC Phase E — strict cap on grant creation (5/user, refill 1/min).
        const limited = await enforceRateLimit(admin, { subject: caller, key: 'impersonation.grant' });
        if (limited) return limited;

        const organization_id = body?.organization_id as string | undefined;
        const support_agent_email = String(body?.support_agent_email ?? '').trim();
        const reason = String(body?.reason ?? '').trim();
        const duration_minutes = Number(body?.duration_minutes);

        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        if (!support_agent_email.includes('@')) return json({ error: 'Invalid support_agent_email' }, 400);
        if (reason.length < 8 || reason.length > 500) {
          return json({ error: 'Reason must be 8–500 characters' }, 400);
        }
        if (!Number.isFinite(duration_minutes) || duration_minutes <= 0 || duration_minutes > 1440) {
          return json({ error: 'duration_minutes must be between 1 and 1440 (24h max)' }, 400);
        }

        const { data, error } = await admin.rpc('create_impersonation_grant', {
          p_user_id: caller,
          p_organization_id: organization_id,
          p_support_agent_email: support_agent_email,
          p_reason: reason,
          p_duration_minutes: duration_minutes,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ granted: true, grant_id: data });
      }

      case 'revoke': {
        const grant_id = body?.grant_id as string | undefined;
        if (!grant_id) return json({ error: 'Missing grant_id' }, 400);
        const { data, error } = await admin.rpc('revoke_impersonation_grant', {
          p_user_id: caller,
          p_grant_id: grant_id,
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
    console.error('[manage-impersonation-grants] error:', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
