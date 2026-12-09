// ─────────────────────────────────────────────────────────────────────
// RBAC Phase E — rate-limit helper shared across edge functions.
//
// Usage in an edge function:
//
//   import { enforceRateLimit } from '../_shared/rate_limit.ts';
//
//   const limited = await enforceRateLimit(admin, {
//     subject: callerUserId,          // or organization_id for workspace scope
//     key: 'invite.member',
//     cost: 1,
//   });
//   if (limited) return limited;       // 429 Response w/ Retry-After
//
// The helper delegates to the `consume_rate_limit` RPC. Policies live
// in the `rate_limit_policies` table and can be edited live without
// a redeploy.
//
// Failure mode: if the RPC itself errors (db down, migration not yet
// applied), we log + fail open (return null). Hard-failing on the
// limiter would turn a transient DB blip into a global outage for
// every edge function.
// ─────────────────────────────────────────────────────────────────────
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

export interface EnforceArgs {
  subject: string;
  key: string;
  cost?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  tokens_remaining: number;
  retry_after_seconds: number | null;
  capacity: number;
  refill_per_minute: number;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export async function checkRateLimit(
  admin: SupabaseClient,
  args: EnforceArgs,
): Promise<RateLimitResult | null> {
  const { data, error } = await admin.rpc('consume_rate_limit', {
    p_subject_id: args.subject,
    p_key: args.key,
    p_cost: args.cost ?? 1,
  });
  if (error) {
    console.error(`[rate_limit] consume_rate_limit(${args.key}) failed:`, error);
    return null;   // fail open
  }
  return data as RateLimitResult;
}

/**
 * One-shot enforcement. Returns a 429 Response if the request should
 * be rejected, or `null` if it may proceed.
 */
export async function enforceRateLimit(
  admin: SupabaseClient,
  args: EnforceArgs,
): Promise<Response | null> {
  const result = await checkRateLimit(admin, args);
  if (!result) return null;
  if (result.allowed) return null;

  const retry = result.retry_after_seconds ?? 60;
  return new Response(
    JSON.stringify({
      error: 'Rate limit exceeded',
      key: args.key,
      retry_after_seconds: retry,
      capacity: result.capacity,
      refill_per_minute: result.refill_per_minute,
    }),
    {
      status: 429,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
        'Retry-After': String(retry),
        'X-RateLimit-Limit': String(result.capacity),
        'X-RateLimit-Remaining': String(Math.max(0, Math.floor(result.tokens_remaining))),
      },
    },
  );
}
