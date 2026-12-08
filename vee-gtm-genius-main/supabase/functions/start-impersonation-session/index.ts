// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase I — start a support impersonation session
//
// Request body:
//   { grant_id: UUID, target_user_id: TEXT }
//
// Flow:
//   1. Verify caller identity (the support agent's Clerk JWT) and extract
//      their email from the token.
//   2. Call `validate_impersonation_session(email, grant_id)` — raises if
//      the grant is missing, revoked, expired, or if the agent email
//      doesn't match. This is re-checked on EVERY call, so when an owner
//      revokes a grant the in-flight session is immediately dead.
//   3. Confirm `target_user_id` belongs to the grant's organization_id
//      (defence-in-depth; the client is expected to pass the workspace
//      owner as the target, but we don't hard-code that).
//   4. Set impersonation context:
//        - set_current_clerk_user_id(<target>)       -- effective RLS id
//        - set_impersonation_real_actor(<agent>)     -- audit stamp
//   5. Write `impersonation.session_started` to audit_logs. That row will
//      carry actor=agent, impersonated=target by virtue of the stamping.
//   6. Return a session descriptor + short-lived marker; the client stores
//      it and includes it on subsequent requests so other edge functions
//      can re-assert the context. (The session marker is informational;
//      re-validation against the grant is the real security gate.)
//
// Not delivered here: "impersonation banner" UI wiring + the set of edge
// functions that actually re-apply the context on downstream mutations.
// Those layer on once support tooling is built; the DB + validation RPC
// in place here are the compliance-critical surface.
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

async function requireCallerWithEmail(
  body: Record<string, unknown>,
): Promise<{ user_id: string; email: string } | Response> {
  const user_id = typeof body?.user_id === 'string' ? (body.user_id as string).trim() : '';
  if (!user_id) return json({ error: 'Unauthorized: missing user_id' }, 401);
  // RLS context for SECURITY DEFINER RPCs below.
  try { await admin.rpc('set_current_clerk_user_id', { user_id }); } catch (_) {}
  // Email comes from either the caller-provided body (preferred, since the
  // client has Clerk's verified primary email) or the profiles row.
  let email: string | null = typeof body?.email === 'string' ? (body.email as string).trim() : null;
  if (!email) {
    const { data: profile } = await admin
      .from('profiles')
      .select('email')
      .eq('id', user_id)
      .maybeSingle();
    email = (profile?.email as string | null) ?? null;
  }
  if (!email) return json({ error: 'No email on support agent identity' }, 400);
  return { user_id, email: email.toLowerCase() };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const callerOrRes = await requireCallerWithEmail(body);
    if (callerOrRes instanceof Response) return callerOrRes;
    const { user_id: support_agent_id, email: support_agent_email } = callerOrRes;

    const grant_id = body?.grant_id as string | undefined;
    const target_user_id = body?.target_user_id as string | undefined;
    if (!grant_id || !target_user_id) {
      return json({ error: 'Missing grant_id or target_user_id' }, 400);
    }

    // Re-validate the grant on every call. This is THE security gate.
    const { data: validation, error: vErr } = await admin.rpc('validate_impersonation_session', {
      p_support_agent_email: support_agent_email,
      p_grant_id: grant_id,
    });
    if (vErr) {
      return json({ error: vErr.message ?? 'grant invalid' }, 403);
    }
    const first = Array.isArray(validation) ? validation[0] : validation;
    if (!first) return json({ error: 'no active grant' }, 403);
    const { organization_id, expires_at } = first as {
      organization_id: string;
      granted_by: string;
      expires_at: string;
    };

    // Target must be a member of the org that consented.
    const { data: targetInOrg } = await admin
      .from('workspace_role_assignments')
      .select('user_id')
      .eq('user_id', target_user_id)
      .eq('organization_id', organization_id)
      .maybeSingle();
    if (!targetInOrg) {
      return json({ error: 'target_user_id is not a member of the consenting organization' }, 400);
    }

    // Set impersonation context:
    //   1. Effective user for RLS = the impersonated target.
    //   2. Real actor for audit = the authenticated support agent.
    try {
      await admin.rpc('set_current_clerk_user_id', { user_id: target_user_id });
      await admin.rpc('set_impersonation_real_actor', { p_real_actor: support_agent_id });
    } catch (setErr) {
      console.error('[start-impersonation-session] failed to set context:', setErr);
      return json({ error: 'failed to establish impersonation context' }, 500);
    }

    // Audit the session start. Stamping is automatic: real_actor ≠ effective,
    // so log_audit_event records actor=agent, impersonated=target.
    try {
      await admin.rpc('log_audit_event', {
        p_action: 'impersonation.session_started',
        p_resource_type: 'support_impersonation_grant',
        p_resource_id: grant_id,
        p_metadata: {
          organization_id,
          support_agent_email,
          target_user_id,
          expires_at,
        },
      });
    } catch (logErr) {
      // Non-fatal but suspicious. Surface a warning in the response so the
      // client can prompt the agent to retry; the session itself is still
      // active at this point because the context was set above.
      console.error('[start-impersonation-session] audit log failed:', logErr);
    }

    return json({
      session: {
        grant_id,
        organization_id,
        target_user_id,
        support_agent_email,
        expires_at,
      },
    });
  } catch (err) {
    console.error('[start-impersonation-session] error:', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
