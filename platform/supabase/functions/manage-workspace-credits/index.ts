// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase H — manage workspace credits
//
// Actions:
//   { action: 'status',       organization_id }
//   { action: 'ledger',       organization_id, limit? }
//   { action: 'topup',        organization_id, amount_usd, note? }
//   { action: 'setThreshold', organization_id, threshold_usd }
//
// Authorization is enforced inside the SECURITY DEFINER RPCs (view/topup
// permissions; threshold requires workspace:admin:manage). The RPCs raise
// on denial; this function surfaces the raise as 403.
//
// Note: the actual debit path is a Postgres trigger on token_usage_logs
// — no edge-function wiring needed for the spend side.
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
      case 'status': {
        const organization_id = body?.organization_id as string | undefined;
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        const { data, error } = await admin.rpc('get_workspace_credits_status', {
          p_user_id: caller,
          p_organization_id: organization_id,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        const row = Array.isArray(data) ? data[0] : data;
        return json({ status: row ?? null });
      }

      case 'ledger': {
        const organization_id = body?.organization_id as string | undefined;
        const limit = Number(body?.limit ?? 25);
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        const { data, error } = await admin.rpc('list_workspace_credit_ledger', {
          p_user_id: caller,
          p_organization_id: organization_id,
          p_limit: Number.isFinite(limit) ? limit : 25,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ entries: data ?? [] });
      }

      case 'topup': {
        const organization_id = body?.organization_id as string | undefined;
        const amount_usd = Number(body?.amount_usd);
        const note = typeof body?.note === 'string' ? body.note : null;
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        if (!Number.isFinite(amount_usd) || amount_usd <= 0) {
          return json({ error: 'amount_usd must be positive' }, 400);
        }
        if (amount_usd > 100_000) {
          return json({ error: 'amount_usd exceeds per-topup cap of $100,000' }, 400);
        }
        const { data, error } = await admin.rpc('top_up_workspace_credits', {
          p_user_id: caller,
          p_organization_id: organization_id,
          p_amount_usd: amount_usd,
          p_note: note,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ credits: data ?? null });
      }

      case 'setThreshold': {
        const organization_id = body?.organization_id as string | undefined;
        const threshold_usd = Number(body?.threshold_usd);
        if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
        if (!Number.isFinite(threshold_usd) || threshold_usd < 0) {
          return json({ error: 'threshold_usd must be non-negative' }, 400);
        }
        const { data, error } = await admin.rpc('set_credits_low_threshold', {
          p_user_id: caller,
          p_organization_id: organization_id,
          p_threshold_usd: threshold_usd,
        });
        if (error) return json({ error: error.message }, isForbidden(error.message) ? 403 : 500);
        return json({ credits: data ?? null });
      }

      default:
        return json({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (err) {
    console.error('[manage-workspace-credits] error:', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
