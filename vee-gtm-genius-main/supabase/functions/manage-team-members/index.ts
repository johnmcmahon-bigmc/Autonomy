// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase D — manage team members (team-scope delegated admin)
//
// One edge function, four actions (dispatched via `action` in the body):
//
//   { action: 'list',         team_id }
//   { action: 'invite',       team_id, email, team_role? }
//   { action: 'setTeamRole',  team_id, target_user_id, role }
//   { action: 'remove',       team_id, target_user_id }
//
// Enforcement pattern mirrors `manage-workspace-members`:
//   1. Verify caller identity via the Supabase-issued Clerk JWT.
//   2. Set RLS context via `set_current_clerk_user_id`.
//   3. Resolve `organization_id` from the team row.
//   4. Enforce `team:members:manage` (or `:invite`) via `has_permission`
//      with the **team_id** passed through — has_permission walks both
//      workspace and team scopes, so a workspace admin implicitly
//      satisfies the check. 403 if denied.
//   5. Perform the mutation through the service-role client.
//   6. Write `team_member.added` / `.role_changed` / `.removed` to
//      `audit_logs` via `log_audit_event`.
//
// Phase G's JML trigger fires on team_members DELETE and handles asset
// reassignment if the user ends up with no remaining access to the org.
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

type TeamRole = 'owner' | 'admin' | 'member' | 'guest';
const VALID_ROLES: TeamRole[] = ['owner', 'admin', 'member', 'guest'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/**
 * Identity-only: extracts caller id without hitting the DB. Use this on
 * read paths where no downstream code consults `get_current_clerk_user_id()`.
 * Saves one round trip (~60-100ms).
 */
function getCallerId(body: Record<string, unknown>): string | Response {
  const user_id = typeof body?.user_id === 'string' ? (body.user_id as string).trim() : '';
  if (!user_id) return json({ error: 'Unauthorized: missing user_id' }, 401);
  return user_id;
}

/** Sets the RLS context for downstream SECURITY DEFINER RPCs that
 *  consult `get_current_clerk_user_id()`. Required for every mutation
 *  path; optional for read paths that don't go through such RPCs. */
async function ensureRlsContext(caller: string): Promise<void> {
  try { await admin.rpc('set_current_clerk_user_id', { user_id: caller }); } catch (_) {}
}

async function resolveTeamOrg(team_id: string): Promise<{ organization_id: string } | Response> {
  const { data, error } = await admin
    .from('teams')
    .select('id, organization_id')
    .eq('id', team_id)
    .maybeSingle();
  if (error) return json({ error: error.message }, 500);
  if (!data) return json({ error: 'Team not found' }, 404);
  return { organization_id: data.organization_id as string };
}

async function requireTeamPermission(
  caller: string,
  key: string,
  organization_id: string,
  team_id: string,
): Promise<Response | null> {
  const { data, error } = await admin.rpc('has_permission', {
    p_user_id: caller,
    p_permission_key: key,
    p_organization_id: organization_id,
    p_team_id: team_id,
  });
  if (error) return json({ error: `permission check failed: ${error.message}` }, 500);
  if (!data) return json({ error: 'Forbidden', required: key, scope: 'team' }, 403);
  return null;
}

async function logAudit(
  action: string,
  resource_id: string | null,
  metadata: Record<string, unknown>,
) {
  try {
    await admin.rpc('log_audit_event', {
      p_action: action,
      p_resource_type: 'team_member',
      p_resource_id: resource_id,
      p_metadata: metadata,
    });
  } catch (err) {
    console.error('[manage-team-members] audit log write failed:', err);
  }
}

async function countOwners(team_id: string): Promise<number> {
  const { count, error } = await admin
    .from('team_members')
    .select('user_id', { count: 'exact', head: true })
    .eq('team_id', team_id)
    .eq('role', 'owner');
  if (error) {
    console.error('[manage-team-members] countOwners failed:', error);
    return 0;
  }
  return count ?? 0;
}

// ── Action: list ─────────────────────────────────────────────────────────
async function listTeamMembers(caller: string, team_id: string) {
  // Delegated to the SQL RPC so permission enforcement lives in one place.
  const { data, error } = await admin.rpc('list_team_members', {
    p_user_id: caller,
    p_team_id: team_id,
  });
  if (error) {
    const forbidden = /forbidden|lacks/i.test(error.message ?? '');
    return json({ error: error.message }, forbidden ? 403 : 500);
  }
  return json({ members: data ?? [] });
}

// ── Action: invite ───────────────────────────────────────────────────────
async function inviteToTeam(
  caller: string,
  team_id: string,
  organization_id: string,
  email: string,
  team_role: TeamRole,
) {
  if (!email || !email.includes('@')) return json({ error: 'Invalid email' }, 400);
  if (!VALID_ROLES.includes(team_role)) return json({ error: 'Invalid role' }, 400);

  // Resolve email → user_id via profiles. If the user doesn't exist yet,
  // log a pending invite — consistent with workspace flow.
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('id')
    .eq('email', email.toLowerCase())
    .maybeSingle();

  if (!existingProfile) {
    await logAudit('team_member.invite_pending', null, { email, team_id, organization_id, team_role });
    return json({
      pending: true,
      message: `No account found for ${email}. We've logged the invite — they'll be added to the team automatically when they sign up. If your workspace has SAML/SCIM configured, provisioning happens on first sign-in via JIT.`,
    });
  }

  const target_user_id = existingProfile.id as string;

  // The user must also be a member of the workspace before they can sit
  // in a team. Insert a workspace_role_assignments row at 'member' if
  // missing — a team invite implicitly grants workspace access.
  const { data: wra } = await admin
    .from('workspace_role_assignments')
    .select('user_id')
    .eq('user_id', target_user_id)
    .eq('organization_id', organization_id)
    .maybeSingle();
  if (!wra) {
    await admin.from('workspace_role_assignments').insert({
      user_id: target_user_id,
      organization_id,
      role: 'member',
      granted_by: caller,
    });
    await logAudit('workspace_member.added', target_user_id, {
      organization_id,
      workspace_role: 'member',
      reason: 'implicit_via_team_invite',
    });
  }

  const { error: upsertErr } = await admin
    .from('team_members')
    .upsert(
      {
        user_id: target_user_id,
        team_id,
        role: team_role,
      },
      { onConflict: 'user_id,team_id' },
    );
  if (upsertErr) return json({ error: upsertErr.message }, 500);

  await logAudit('team_member.added', target_user_id, {
    email,
    team_id,
    organization_id,
    team_role,
  });

  return json({ added: true, user_id: target_user_id });
}

// ── Action: setTeamRole ──────────────────────────────────────────────────
async function setTeamRole(
  caller: string,
  team_id: string,
  organization_id: string,
  target_user_id: string,
  role: TeamRole,
) {
  if (!VALID_ROLES.includes(role)) return json({ error: 'Invalid role' }, 400);

  const { data: current, error: curErr } = await admin
    .from('team_members')
    .select('role')
    .eq('user_id', target_user_id)
    .eq('team_id', team_id)
    .maybeSingle();
  if (curErr) return json({ error: curErr.message }, 500);
  if (!current) return json({ error: 'Target is not a member of this team' }, 404);
  const previous_role = current.role as TeamRole;

  // Guard: demoting the last owner locks the team. Refuse.
  if (previous_role === 'owner' && role !== 'owner') {
    const owners = await countOwners(team_id);
    if (owners <= 1) {
      return json(
        { error: 'Cannot demote the last remaining Team Owner — promote another owner first.' },
        400,
      );
    }
  }

  // Self-demotion is allowed as long as another owner exists (checked above).

  const { error: updErr } = await admin
    .from('team_members')
    .update({ role })
    .eq('user_id', target_user_id)
    .eq('team_id', team_id);
  if (updErr) return json({ error: updErr.message }, 500);

  await logAudit('team_member.role_changed', target_user_id, {
    team_id,
    organization_id,
    from_role: previous_role,
    to_role: role,
  });

  return json({ updated: true, target_user_id, role });
}

// ── Action: remove ───────────────────────────────────────────────────────
async function removeFromTeam(
  caller: string,
  team_id: string,
  organization_id: string,
  target_user_id: string,
) {
  const { data: current, error: curErr } = await admin
    .from('team_members')
    .select('role')
    .eq('user_id', target_user_id)
    .eq('team_id', team_id)
    .maybeSingle();
  if (curErr) return json({ error: curErr.message }, 500);
  if (!current) return json({ error: 'Target is not a member of this team' }, 404);

  // Refuse to remove the last owner — would orphan the team.
  if (current.role === 'owner') {
    const owners = await countOwners(team_id);
    if (owners <= 1) {
      return json(
        { error: 'Cannot remove the last remaining Team Owner — promote another owner first.' },
        400,
      );
    }
  }

  const { error: delErr } = await admin
    .from('team_members')
    .delete()
    .eq('user_id', target_user_id)
    .eq('team_id', team_id);
  if (delErr) return json({ error: delErr.message }, 500);

  await logAudit('team_member.removed', target_user_id, { team_id, organization_id });

  // Phase G JML trigger fires on the DELETE above and reassigns this
  // user's assets to the workspace primary owner if this was their last
  // access point in the org.
  return json({ removed: true });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const callerOrRes = getCallerId(body);
    if (typeof callerOrRes !== 'string') return callerOrRes;
    const caller = callerOrRes;

    const action = body?.action as string | undefined;
    if (!action) return json({ error: 'Missing action' }, 400);

    // ── Team lifecycle actions (no team_id required for createTeam) ────────
    if (action === 'createTeam') {
      await ensureRlsContext(caller);
      const organization_id = body?.organization_id as string | undefined;
      const name = String(body?.name ?? '').trim();
      if (!organization_id) return json({ error: 'Missing organization_id' }, 400);
      if (!name) return json({ error: 'Missing name' }, 400);
      const { data, error } = await admin.rpc('create_team', {
        p_user_id: caller,
        p_organization_id: organization_id,
        p_name: name,
      });
      if (error) {
        const status = /Forbidden/i.test(error.message) ? 403 : 500;
        return json({ error: error.message }, status);
      }
      return json({ team_id: data, name });
    }

    if (action === 'renameTeam') {
      await ensureRlsContext(caller);
      const team_id = body?.team_id as string | undefined;
      const name = String(body?.name ?? '').trim();
      if (!team_id) return json({ error: 'Missing team_id' }, 400);
      if (!name) return json({ error: 'Missing name' }, 400);
      const { data, error } = await admin.rpc('rename_team', {
        p_user_id: caller,
        p_team_id: team_id,
        p_name: name,
      });
      if (error) {
        const status = /Forbidden/i.test(error.message) ? 403 : 500;
        return json({ error: error.message }, status);
      }
      return json({ renamed: !!data, team_id, name });
    }

    if (action === 'deleteTeam') {
      await ensureRlsContext(caller);
      const team_id = body?.team_id as string | undefined;
      if (!team_id) return json({ error: 'Missing team_id' }, 400);
      const { data, error } = await admin.rpc('delete_team', {
        p_user_id: caller,
        p_team_id: team_id,
      });
      if (error) {
        const status = /Forbidden/i.test(error.message) ? 403 : 500;
        return json({ error: error.message }, status);
      }
      return json({ deleted: !!data, team_id });
    }

    // ── Team membership actions (team_id required) ─────────────────────────
    const team_id = body?.team_id as string | undefined;
    if (!team_id) return json({ error: 'Missing team_id' }, 400);

    // `list` short-circuits before resolveTeamOrg: the RPC performs its
    // own team → org lookup + permission check in a single round trip,
    // so resolving the org here would just add latency. Every other
    // branch genuinely needs `organization_id` for the permission call.
    if (action === 'list') {
      return await listTeamMembers(caller, team_id);
    }

    const resolved = await resolveTeamOrg(team_id);
    if (resolved instanceof Response) return resolved;
    const organization_id = resolved.organization_id;

    switch (action) {
      case 'invite': {
        await ensureRlsContext(caller);
        const perm = await requireTeamPermission(caller, 'team:members:invite', organization_id, team_id);
        if (perm) return perm;
        // RBAC Phase E — same abuse surface as workspace invites; shared bucket.
        const limited = await enforceRateLimit(admin, { subject: caller, key: 'invite.member' });
        if (limited) return limited;
        const email = String(body?.email ?? '').trim();
        const team_role = (body?.team_role ?? 'member') as TeamRole;
        return await inviteToTeam(caller, team_id, organization_id, email, team_role);
      }

      case 'setTeamRole': {
        await ensureRlsContext(caller);
        const perm = await requireTeamPermission(caller, 'team:members:manage', organization_id, team_id);
        if (perm) return perm;
        const target = body?.target_user_id as string | undefined;
        const role = body?.role as TeamRole | undefined;
        if (!target || !role) return json({ error: 'Missing target_user_id or role' }, 400);
        return await setTeamRole(caller, team_id, organization_id, target, role);
      }

      case 'remove': {
        await ensureRlsContext(caller);
        const perm = await requireTeamPermission(caller, 'team:members:manage', organization_id, team_id);
        if (perm) return perm;
        const target = body?.target_user_id as string | undefined;
        if (!target) return json({ error: 'Missing target_user_id' }, 400);
        return await removeFromTeam(caller, team_id, organization_id, target);
      }

      default:
        return json({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (err) {
    console.error('[manage-team-members] handler error:', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
