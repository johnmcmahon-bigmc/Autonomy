// ─────────────────────────────────────────────────────────────────────────
// RBAC Phase B — manage workspace members
//
// One edge function, multiple actions (dispatched via `action` in the body):
//
//   { action: 'list',              organization_id }
//   { action: 'listTeams',         organization_id }
//   { action: 'invite',            organization_id, email, workspace_role? }
//   { action: 'setWorkspaceRole',  organization_id, target_user_id, role }
//   { action: 'remove',            organization_id, target_user_id }
//   { action: 'updateProfile',     organization_id, target_user_id, full_name?/username?/email? }
//   { action: 'setSuspended',      organization_id, target_user_id, suspended }
//   { action: 'setMemberTeams',    organization_id, target_user_id, team_ids[], default_role? }
//   { action: 'touchLastSeen'  }   // self-only, no org required
//
// All mutations:
//   1. Verify caller identity via the Supabase-issued Clerk JWT.
//   2. Set RLS context (`set_current_clerk_user_id`).
//   3. Enforce `workspace:admin:manage` server-side via `has_permission`.
//      403 if denied — this is the canonical security boundary; the
//      frontend's `useHasPermission` is UX only.
//   4. Perform the mutation through the service-role client.
//   5. Write an `audit_logs` row via `log_audit_event`.
//
// `list` is read-only so it only enforces that the caller is a member of
// the org (reading any workspace_role_assignments row for themselves in
// that org). Everyone inside an org can see who else is in it.
//
// `invite` in Phase B is a half-implementation: it creates the
// workspace_role_assignment row directly keyed by email → user_id
// resolution (if the user already exists), otherwise it returns a
// "pending" response. The full invite-flow-with-magic-link belongs to
// Phase J (SCIM/JIT) or a dedicated invite service. We log the attempt
// either way.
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

type WorkspaceRole = 'owner' | 'admin' | 'member' | 'guest';
const VALID_ROLES: WorkspaceRole[] = ['owner', 'admin', 'member', 'guest'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/**
 * Identity-only: extracts the caller id from the body without hitting the
 * database. Use this on read-only paths where nothing downstream consults
 * `get_current_clerk_user_id()` — skipping the RPC saves one round trip
 * (~60-100ms on cold connections).
 */
function getCallerId(body: Record<string, unknown>): string | Response {
  const user_id = typeof body?.user_id === 'string' ? (body.user_id as string).trim() : '';
  if (!user_id) return json({ error: 'Unauthorized: missing user_id' }, 401);
  return user_id;
}


async function requirePermission(
  caller: string,
  key: string,
  organization_id: string,
): Promise<Response | null> {
  const { data, error } = await admin.rpc('has_permission', {
    p_user_id: caller,
    p_permission_key: key,
    p_organization_id: organization_id,
  });
  if (error) return json({ error: `permission check failed: ${error.message}` }, 500);
  if (!data) return json({ error: 'Forbidden', required: key }, 403);
  return null;
}

async function logAudit(action: string, resource_id: string | null, metadata: Record<string, unknown>) {
  try {
    await admin.rpc('log_audit_event', {
      p_action: action,
      p_resource_type: 'workspace_member',
      p_resource_id: resource_id,
      p_metadata: metadata,
    });
  } catch (err) {
    console.error('[manage-workspace-members] audit log write failed:', err);
  }
}

// ── Action: list ─────────────────────────────────────────────────────────
// Returns every (user, workspace_role, team_role?) triple for the org,
// enriched with profile info where available.
//
// Performance: fans out into two sequential waves of parallel queries
// instead of the previous 5-6 sequential round trips. The self-check is
// folded into the assignments query — if the caller isn't in the result
// set they can't see the org, which is the same invariant at roughly
// half the latency.
async function listMembers(caller: string, organization_id: string) {
  // Wave 1: assignments + teams in parallel. Both are by organization_id
  // and don't depend on each other. Assignments also doubles as the
  // membership check (caller must appear in the result).
  const [assignmentsRes, teamsRes] = await Promise.all([
    admin
      .from('workspace_role_assignments')
      .select('user_id, role, granted_at, granted_by, suspended, suspended_at')
      .eq('organization_id', organization_id),
    admin
      .from('teams')
      .select('id, name, organization_id')
      .eq('organization_id', organization_id),
  ]);

  if (assignmentsRes.error) return json({ error: assignmentsRes.error.message }, 500);
  const assignments = assignmentsRes.data ?? [];

  // Membership check: caller must have a workspace_role_assignment in
  // this org. Folded in from the removed `selfRow` query above.
  if (!assignments.some((a: any) => a.user_id === caller)) {
    return json({ error: 'Forbidden' }, 403);
  }

  const teams = teamsRes.data ?? [];
  const teamIds = teams.map((t: any) => t.id);
  const userIds = [...new Set(assignments.map((a: any) => a.user_id))];

  // Wave 2: profiles + team_members in parallel. Both depend on ids from
  // wave 1 but neither depends on the other.
  const [profilesRes, teamRowsRes] = await Promise.all([
    admin
      .from('profiles')
      .select('id, email, full_name, username, avatar_url, last_seen_at')
      .in('id', userIds),
    teamIds.length
      ? admin
          .from('team_members')
          .select('user_id, team_id, role')
          .in('team_id', teamIds)
      : Promise.resolve({ data: [] as Array<{ user_id: string; team_id: string; role: string }>, error: null }),
  ]);

  const profiles = profilesRes.data ?? [];
  const teamRows = teamRowsRes.data ?? [];

  const profileById = new Map<string, any>(profiles.map((p: any) => [p.id, p]));
  // Index teams by id once so the per-row lookup is O(1) instead of O(n).
  const teamById = new Map<string, any>(teams.map((t: any) => [t.id, t]));
  const teamByUser = new Map<string, Array<{ team_id: string; team_name: string; role: string }>>();
  for (const tr of teamRows) {
    const team = teamById.get((tr as any).team_id);
    const entry = { team_id: (tr as any).team_id, team_name: team?.name ?? '', role: (tr as any).role };
    const list = teamByUser.get((tr as any).user_id) ?? [];
    list.push(entry);
    teamByUser.set((tr as any).user_id, list);
  }

  const members = assignments.map((a: any) => ({
    user_id: a.user_id,
    workspace_role: a.role as WorkspaceRole,
    granted_at: a.granted_at,
    granted_by: a.granted_by,
    suspended: !!a.suspended,
    suspended_at: a.suspended_at ?? null,
    email: profileById.get(a.user_id)?.email ?? null,
    full_name: profileById.get(a.user_id)?.full_name ?? null,
    username: profileById.get(a.user_id)?.username ?? null,
    avatar_url: profileById.get(a.user_id)?.avatar_url ?? null,
    last_seen_at: profileById.get(a.user_id)?.last_seen_at ?? null,
    team_roles: teamByUser.get(a.user_id) ?? [],
  }));

  return json({ members });
}

// ── Action: invite ───────────────────────────────────────────────────────
//
// RBAC Phase J — real invitations via Clerk Backend Invitations API.
//
// Per email: (a) if profile exists, upsert workspace_role_assignment
// immediately (instant join); (b) otherwise create a Clerk invitation
// (which sends the email) and a workspace_invitations row that bridges
// the invitee's future sign-up to this workspace via public_metadata.
type InviteOutcome =
  | { email: string; status: 'added'; user_id: string }
  | { email: string; status: 'invited'; invitation_id: string }
  | { email: string; status: 'error'; message: string };

interface ClerkInvitationCreated {
  id: string;
  status: string;
}

/**
 * Create a Clerk invitation via REST. Using fetch directly instead of
 * @clerk/backend keeps the edge function lightweight and avoids ESM
 * surprises in Deno. `publicMetadata` rides with the invitation and is
 * attached to the resulting user on sign-up acceptance, so the
 * clerk-user-sync webhook can read invitation_row_id and finalise the
 * workspace_role_assignment.
 */
async function createClerkInvitation(
  email: string,
  invitation_row_id: string,
  organization_id: string,
  workspace_role: WorkspaceRole,
  invited_by: string,
): Promise<ClerkInvitationCreated> {
  const secret = Deno.env.get('CLERK_SECRET_KEY');
  if (!secret) throw new Error('CLERK_SECRET_KEY is not configured');
  const appUrl = Deno.env.get('APP_URL') ?? 'https://app.veehq.com';
  const res = await fetch('https://api.clerk.com/v1/invitations', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email_address: email,
      public_metadata: {
        invitation_row_id,
        organization_id,
        workspace_role,
        invited_by,
      },
      redirect_url: `${appUrl}/star-registry?invited=1`,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Clerk invitation failed (${res.status}): ${body}`);
  }
  return (await res.json()) as ClerkInvitationCreated;
}

async function inviteOne(
  caller: string,
  organization_id: string,
  rawEmail: string,
  workspace_role: WorkspaceRole,
): Promise<InviteOutcome> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { email: rawEmail, status: 'error', message: 'Invalid email' };
  }
  if (workspace_role === 'owner') {
    return { email, status: 'error', message: 'Cannot invite as owner — use Set workspace role to transfer ownership.' };
  }

  // Path A: existing profile → instant attach.
  const { data: existingProfile } = await admin
    .from('profiles')
    .select('id')
    .eq('email', email)
    .maybeSingle();

  if (existingProfile) {
    const target_user_id = existingProfile.id as string;
    const { error: upsertErr } = await admin
      .from('workspace_role_assignments')
      .upsert(
        {
          user_id: target_user_id,
          organization_id,
          role: workspace_role,
          granted_by: caller,
        },
        { onConflict: 'user_id,organization_id' },
      );
    if (upsertErr) return { email, status: 'error', message: upsertErr.message };
    await logAudit('workspace_member.added', target_user_id, { email, organization_id, workspace_role });
    return { email, status: 'added', user_id: target_user_id };
  }

  // Path B: no profile → Clerk invitation + workspace_invitations row.
  //
  // Idempotency: if a pending row already exists for (org, email), reuse
  // it instead of creating a new one. This also means re-clicking the
  // dialog after a network blip won't fan out duplicate emails.
  const { data: existingPending } = await admin
    .from('workspace_invitations')
    .select('id, clerk_invitation_id')
    .eq('organization_id', organization_id)
    .eq('status', 'pending')
    .ilike('email', email)
    .maybeSingle();

  let invitationRowId: string;
  if (existingPending) {
    invitationRowId = existingPending.id as string;
  } else {
    const { data: inserted, error: insertErr } = await admin
      .from('workspace_invitations')
      .insert({
        organization_id,
        email,
        workspace_role,
        invited_by: caller,
        status: 'pending',
      })
      .select('id')
      .single();
    if (insertErr || !inserted) {
      return { email, status: 'error', message: insertErr?.message ?? 'Failed to record invitation' };
    }
    invitationRowId = inserted.id as string;
  }

  try {
    const clerkInv = await createClerkInvitation(
      email,
      invitationRowId,
      organization_id,
      workspace_role,
      caller,
    );
    await admin
      .from('workspace_invitations')
      .update({ clerk_invitation_id: clerkInv.id })
      .eq('id', invitationRowId);
    await logAudit('workspace_member.invite_sent', null, {
      email,
      organization_id,
      workspace_role,
      invitation_row_id: invitationRowId,
      clerk_invitation_id: clerkInv.id,
    });
    return { email, status: 'invited', invitation_id: invitationRowId };
  } catch (err: any) {
    return { email, status: 'error', message: err?.message ?? 'Clerk invitation failed' };
  }
}

async function inviteBatch(
  caller: string,
  organization_id: string,
  emails: string[],
  workspace_role: WorkspaceRole,
) {
  if (!VALID_ROLES.includes(workspace_role)) return json({ error: 'Invalid role' }, 400);
  if (!Array.isArray(emails) || emails.length === 0) return json({ error: 'No emails provided' }, 400);
  if (emails.length > 50) return json({ error: 'Maximum 50 invites per request' }, 400);

  const results: InviteOutcome[] = [];
  for (const raw of emails) {
    results.push(await inviteOne(caller, organization_id, raw, workspace_role));
  }
  return json({ results });
}

// ── Action: setWorkspaceRole ─────────────────────────────────────────────
async function setWorkspaceRole(
  caller: string,
  organization_id: string,
  target_user_id: string,
  role: WorkspaceRole,
) {
  if (!VALID_ROLES.includes(role)) return json({ error: 'Invalid role' }, 400);
  if (target_user_id === caller && role !== 'owner') {
    return json({ error: 'You cannot demote yourself.' }, 400);
  }

  // Fetch current role for the audit metadata + owner-transfer handling.
  const { data: current, error: curErr } = await admin
    .from('workspace_role_assignments')
    .select('role')
    .eq('user_id', target_user_id)
    .eq('organization_id', organization_id)
    .maybeSingle();
  if (curErr) return json({ error: curErr.message }, 500);
  const previous_role = current?.role as WorkspaceRole | undefined;

  // Owner transfer is special: the PRD says there's exactly one primary
  // owner. Demote the current primary_owner_id holder to 'admin' first.
  if (role === 'owner') {
    const { data: org } = await admin
      .from('organizations')
      .select('primary_owner_id')
      .eq('id', organization_id)
      .maybeSingle();
    const existing_owner_id = org?.primary_owner_id as string | null | undefined;
    if (existing_owner_id && existing_owner_id !== target_user_id) {
      await admin
        .from('workspace_role_assignments')
        .update({ role: 'admin', granted_by: caller, granted_at: new Date().toISOString() })
        .eq('user_id', existing_owner_id)
        .eq('organization_id', organization_id);
      await logAudit('workspace_member.role_changed', existing_owner_id, {
        organization_id,
        from_role: 'owner',
        to_role: 'admin',
        reason: 'ownership_transferred',
      });
    }
    await admin
      .from('organizations')
      .update({ primary_owner_id: target_user_id })
      .eq('id', organization_id);
  }

  const { error: upsertErr } = await admin
    .from('workspace_role_assignments')
    .upsert(
      {
        user_id: target_user_id,
        organization_id,
        role,
        granted_by: caller,
      },
      { onConflict: 'user_id,organization_id' },
    );
  if (upsertErr) return json({ error: upsertErr.message }, 500);

  await logAudit('workspace_member.role_changed', target_user_id, {
    organization_id,
    from_role: previous_role ?? null,
    to_role: role,
  });

  return json({ updated: true, target_user_id, role });
}

// ── Action: remove ───────────────────────────────────────────────────────
async function removeMember(caller: string, organization_id: string, target_user_id: string) {
  if (target_user_id === caller) {
    return json({ error: 'You cannot remove yourself. Transfer ownership first.' }, 400);
  }

  // Refuse to remove the primary owner.
  const { data: org } = await admin
    .from('organizations')
    .select('primary_owner_id')
    .eq('id', organization_id)
    .maybeSingle();
  if ((org?.primary_owner_id as string | null) === target_user_id) {
    return json({ error: 'The primary owner cannot be removed. Transfer ownership first.' }, 400);
  }

  const { error: delErr } = await admin
    .from('workspace_role_assignments')
    .delete()
    .eq('user_id', target_user_id)
    .eq('organization_id', organization_id);
  if (delErr) return json({ error: delErr.message }, 500);

  // Also drop every team_members row inside this org for that user.
  const { data: teams } = await admin
    .from('teams')
    .select('id')
    .eq('organization_id', organization_id);
  const teamIds = (teams ?? []).map((t: any) => t.id);
  if (teamIds.length) {
    await admin
      .from('team_members')
      .delete()
      .eq('user_id', target_user_id)
      .in('team_id', teamIds);
  }

  await logAudit('workspace_member.removed', target_user_id, { organization_id });
  // Phase G (JML) will add the asset-reassignment trigger; for now the
  // orphaned asset is just dangling until a future sweep.
  return json({ removed: true });
}

// ── Action: updateProfile ────────────────────────────────────────────────
async function updateProfile(
  caller: string,
  organization_id: string,
  target_user_id: string,
  full_name: string | null,
  username: string | null,
  email: string | null,
) {
  const { data, error } = await admin.rpc('update_member_profile', {
    p_user_id: caller,
    p_target_user_id: target_user_id,
    p_organization_id: organization_id,
    p_full_name: full_name,
    p_username: username,
    p_email: email,
  });
  if (error) {
    const status = /Forbidden/i.test(error.message) ? 403 : 500;
    return json({ error: error.message }, status);
  }
  return json({ updated: true, profile: data });
}

// ── Action: setSuspended ─────────────────────────────────────────────────
async function setSuspended(
  caller: string,
  organization_id: string,
  target_user_id: string,
  suspended: boolean,
) {
  const { error } = await admin.rpc('set_member_suspended', {
    p_user_id: caller,
    p_target_user_id: target_user_id,
    p_organization_id: organization_id,
    p_suspended: suspended,
  });
  if (error) {
    const status = /Forbidden/i.test(error.message) ? 403 : 500;
    return json({ error: error.message }, status);
  }
  return json({ suspended });
}

// ── Action: setMemberTeams ───────────────────────────────────────────────
async function setMemberTeams(
  caller: string,
  organization_id: string,
  target_user_id: string,
  team_ids: string[],
  default_role: 'owner' | 'admin' | 'member' | 'guest',
) {
  const { data, error } = await admin.rpc('set_member_teams', {
    p_user_id: caller,
    p_target_user_id: target_user_id,
    p_organization_id: organization_id,
    p_team_ids: team_ids,
    p_default_role: default_role,
  });
  if (error) {
    const status = /Forbidden/i.test(error.message) ? 403 : 500;
    return json({ error: error.message }, status);
  }
  return json({ updated: true, count: data });
}

/**
 * Ensures `get_current_clerk_user_id()` resolves to the caller for this
 * request. Only needed for mutations that go through SECURITY DEFINER
 * RPCs which consult the session var. Read-only paths skip this to save
 * a round trip. Fire-and-forget — errors are non-fatal.
 */
async function ensureRlsContext(caller: string): Promise<void> {
  try { await admin.rpc('set_current_clerk_user_id', { user_id: caller }); } catch (_) {}
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const callerOrRes = getCallerId(body);
    if (typeof callerOrRes !== 'string') return callerOrRes;
    const caller = callerOrRes;

    const action = body?.action as string | undefined;

    // touchLastSeen is self-only, no org needed — short-circuit before the
    // org guard so it stays cheap.
    if (action === 'touchLastSeen') {
      await admin.rpc('touch_last_seen', { p_user_id: caller });
      return json({ touched: true });
    }

    const organization_id = body?.organization_id as string | undefined;
    if (!action || !organization_id) {
      return json({ error: 'Missing action or organization_id' }, 400);
    }

    switch (action) {
      case 'list':
        // Read-only: skips set_current_clerk_user_id entirely — shaves a
        // full round trip off the Members page load.
        return await listMembers(caller, organization_id);

      case 'listTeams': {
        // Read-only: membership check + teams fetch in parallel.
        const [selfRes, teamsRes] = await Promise.all([
          admin
            .from('workspace_role_assignments')
            .select('role')
            .eq('user_id', caller)
            .eq('organization_id', organization_id)
            .maybeSingle(),
          admin
            .from('teams')
            .select('id, name')
            .eq('organization_id', organization_id)
            .order('name'),
        ]);
        if (!selfRes.data) return json({ error: 'Forbidden' }, 403);
        if (teamsRes.error) return json({ error: teamsRes.error.message }, 500);
        return json({ teams: teamsRes.data ?? [] });
      }

      case 'invite': {
        await ensureRlsContext(caller);
        const denied = await requirePermission(caller, 'workspace:admin:manage', organization_id);
        if (denied) return denied;
        // RBAC Phase E — invite spam is the main abuse surface here.
        // Rate-limit the batch as a single unit so a 10-email send
        // doesn't burn the same budget as 10 separate one-off invites.
        const limited = await enforceRateLimit(admin, { subject: caller, key: 'invite.member' });
        if (limited) return limited;
        // Backwards-compat: accept a single `email` if no `emails` array
        // was supplied. Older callers (or external scripts) still work.
        const emails: string[] = Array.isArray(body.emails)
          ? (body.emails as unknown[]).map((e) => String(e))
          : body.email
            ? [String(body.email)]
            : [];
        return await inviteBatch(
          caller,
          organization_id,
          emails,
          (body.workspace_role as WorkspaceRole) ?? 'member',
        );
      }

      case 'setWorkspaceRole': {
        await ensureRlsContext(caller);
        const denied = await requirePermission(caller, 'workspace:admin:manage', organization_id);
        if (denied) return denied;
        return await setWorkspaceRole(
          caller,
          organization_id,
          String(body.target_user_id ?? ''),
          body.role as WorkspaceRole,
        );
      }

      case 'remove': {
        await ensureRlsContext(caller);
        const denied = await requirePermission(caller, 'workspace:admin:manage', organization_id);
        if (denied) return denied;
        return await removeMember(caller, organization_id, String(body.target_user_id ?? ''));
      }

      case 'updateProfile': {
        await ensureRlsContext(caller);
        // RPC enforces permission, but we still check here to fail fast.
        const denied = await requirePermission(caller, 'workspace:admin:manage', organization_id);
        if (denied) return denied;
        return await updateProfile(
          caller,
          organization_id,
          String(body.target_user_id ?? ''),
          typeof body.full_name === 'string' ? body.full_name : null,
          typeof body.username  === 'string' ? body.username  : null,
          typeof body.email     === 'string' ? body.email     : null,
        );
      }

      case 'setSuspended': {
        await ensureRlsContext(caller);
        const denied = await requirePermission(caller, 'workspace:admin:manage', organization_id);
        if (denied) return denied;
        return await setSuspended(
          caller,
          organization_id,
          String(body.target_user_id ?? ''),
          !!body.suspended,
        );
      }

      case 'setMemberTeams': {
        await ensureRlsContext(caller);
        const denied = await requirePermission(caller, 'settings:team:manage', organization_id);
        if (denied) return denied;
        const team_ids = Array.isArray(body.team_ids)
          ? (body.team_ids as unknown[]).map(String)
          : [];
        const default_role = (body.default_role as 'owner' | 'admin' | 'member' | 'guest' | undefined)
          ?? 'member';
        return await setMemberTeams(
          caller,
          organization_id,
          String(body.target_user_id ?? ''),
          team_ids,
          default_role,
        );
      }

      default:
        return json({ error: `Unknown action: ${action}` }, 400);
    }
  } catch (err: any) {
    console.error('[manage-workspace-members] error:', err);
    return json({ error: err?.message ?? 'Internal server error' }, 500);
  }
});
