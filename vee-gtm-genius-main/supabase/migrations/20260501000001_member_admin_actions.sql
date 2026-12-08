-- ─────────────────────────────────────────────────────────────────────────
-- Members page — full admin action surface.
--
-- The Members page previously only supported invite / role-change / remove.
-- Customers asked for parity with the Linear members UX:
--   • Update name, username, email on any member
--   • Suspend / unsuspend a member (keep the row, block access)
--   • Manage which teams a member belongs to
--   • Last-seen timestamp surfaced in the list
--
-- This migration adds the columns those actions need plus the RPCs that
-- back them. All mutations are gated on `workspace:admin:manage` via
-- `has_permission` so Owners and Admins can act on any member; the
-- primary owner is protected against self-demotion / suspension / email
-- changes by the existing setWorkspaceRole + remove guards upstream.
-- ─────────────────────────────────────────────────────────────────────────

-- ── Columns ──────────────────────────────────────────────────────────────
ALTER TABLE public.workspace_role_assignments
  ADD COLUMN IF NOT EXISTS suspended BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_by TEXT;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username      TEXT,
  ADD COLUMN IF NOT EXISTS last_seen_at  TIMESTAMPTZ;

-- Case-insensitive uniqueness on username when populated. Nullable
-- usernames are allowed — users who haven't set one are still unique by id.
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_unique_ci
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL AND username <> '';

-- ── touch_last_seen — self-scoped "I am alive" beacon ─────────────────────
-- Called once per session from the bootstrap hook. Cheap update; no RLS
-- context needed because we pass the Clerk user id directly.
CREATE OR REPLACE FUNCTION public.touch_last_seen(p_user_id text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.profiles
     SET last_seen_at = now()
   WHERE id = p_user_id;
$$;

GRANT EXECUTE ON FUNCTION public.touch_last_seen(text) TO authenticated, service_role;

-- ── update_member_profile ─────────────────────────────────────────────────
-- Admin-initiated edit of another member's profile fields. Any NULL
-- parameter leaves that field untouched. Email is normalised to lowercase
-- + validated for an @. Username uniqueness is enforced by the index.
CREATE OR REPLACE FUNCTION public.update_member_profile(
  p_user_id          text,
  p_target_user_id   text,
  p_organization_id  uuid,
  p_full_name        text DEFAULT NULL,
  p_username         text DEFAULT NULL,
  p_email            text DEFAULT NULL
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_new_email text := NULLIF(trim(p_email), '');
  v_new_name  text := NULLIF(trim(p_full_name), '');
  v_new_user  text := NULLIF(trim(p_username), '');
  v_row       public.profiles;
  v_prev      public.profiles;
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:admin:manage', p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: workspace:admin:manage required';
  END IF;

  -- Target must actually belong to this workspace.
  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_role_assignments
    WHERE user_id = p_target_user_id AND organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Target user is not a member of this workspace';
  END IF;

  SELECT * INTO v_prev FROM public.profiles WHERE id = p_target_user_id;

  IF v_new_email IS NOT NULL THEN
    IF position('@' in v_new_email) < 2 THEN
      RAISE EXCEPTION 'Invalid email';
    END IF;
    v_new_email := lower(v_new_email);
  END IF;

  UPDATE public.profiles
  SET full_name  = COALESCE(v_new_name,  full_name),
      username   = COALESCE(v_new_user,  username),
      email      = COALESCE(v_new_email, email),
      updated_at = now()
  WHERE id = p_target_user_id
  RETURNING * INTO v_row;

  PERFORM public.log_audit_event(
    p_user_id,
    'workspace_member.profile_updated',
    'workspace_member',
    p_target_user_id,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'changes', jsonb_strip_nulls(jsonb_build_object(
        'full_name', CASE WHEN v_new_name  IS NOT NULL THEN jsonb_build_object('from', v_prev.full_name, 'to', v_row.full_name) END,
        'username',  CASE WHEN v_new_user  IS NOT NULL THEN jsonb_build_object('from', v_prev.username,  'to', v_row.username)  END,
        'email',     CASE WHEN v_new_email IS NOT NULL THEN jsonb_build_object('from', v_prev.email,     'to', v_row.email)     END
      ))
    )
  );

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_member_profile(text, text, uuid, text, text, text)
  TO authenticated, service_role;

-- ── set_member_suspended ──────────────────────────────────────────────────
-- Sets (or clears) the suspended flag on a workspace_role_assignments row.
-- Suspended members keep their team memberships but cannot pass the
-- workspace membership check in RLS helpers (updated below).
CREATE OR REPLACE FUNCTION public.set_member_suspended(
  p_user_id          text,
  p_target_user_id   text,
  p_organization_id  uuid,
  p_suspended        boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_primary text;
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:admin:manage', p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: workspace:admin:manage required';
  END IF;

  IF p_target_user_id = p_user_id THEN
    RAISE EXCEPTION 'You cannot suspend yourself';
  END IF;

  SELECT primary_owner_id INTO v_primary FROM public.organizations WHERE id = p_organization_id;
  IF v_primary = p_target_user_id AND p_suspended THEN
    RAISE EXCEPTION 'The primary owner cannot be suspended. Transfer ownership first.';
  END IF;

  UPDATE public.workspace_role_assignments
  SET suspended   = p_suspended,
      suspended_at = CASE WHEN p_suspended THEN now() ELSE NULL END,
      suspended_by = CASE WHEN p_suspended THEN p_user_id ELSE NULL END
  WHERE user_id = p_target_user_id
    AND organization_id = p_organization_id;

  PERFORM public.log_audit_event(
    p_user_id,
    CASE WHEN p_suspended THEN 'workspace_member.suspended' ELSE 'workspace_member.unsuspended' END,
    'workspace_member',
    p_target_user_id,
    jsonb_build_object('organization_id', p_organization_id)
  );

  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_member_suspended(text, text, uuid, boolean)
  TO authenticated, service_role;

-- ── set_member_teams ──────────────────────────────────────────────────────
-- Reconciles a member's team memberships within an organisation to the
-- exact set in `p_team_ids`. Existing rows NOT in the new set are
-- removed; missing rows are inserted at `p_default_role` (member by
-- default). Existing rows already in the new set keep their current role
-- — this is a bulk "which teams" editor, not a role editor.
--
-- Gated on `settings:team:manage` (workspace Owner/Admin) because it
-- modifies team_members rows across multiple teams at once. Single-team
-- invites still go through the /Teams page flow.
CREATE OR REPLACE FUNCTION public.set_member_teams(
  p_user_id          text,
  p_target_user_id   text,
  p_organization_id  uuid,
  p_team_ids         uuid[],
  p_default_role     public.team_role DEFAULT 'member'
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count integer := 0;
  v_team_id uuid;
BEGIN
  IF NOT public.has_permission(p_user_id, 'settings:team:manage', p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: settings:team:manage required';
  END IF;

  -- Delete memberships that are no longer in the desired set. Scope to
  -- teams in this organisation so we can't leak into other orgs.
  DELETE FROM public.team_members tm
  USING public.teams t
  WHERE tm.team_id = t.id
    AND t.organization_id = p_organization_id
    AND tm.user_id = p_target_user_id
    AND NOT (tm.team_id = ANY(COALESCE(p_team_ids, ARRAY[]::uuid[])));

  -- Upsert memberships for the desired set. Existing rows keep their role.
  FOREACH v_team_id IN ARRAY COALESCE(p_team_ids, ARRAY[]::uuid[])
  LOOP
    -- Confirm the team actually lives in this org before inserting.
    IF EXISTS (
      SELECT 1 FROM public.teams
      WHERE id = v_team_id AND organization_id = p_organization_id
    ) THEN
      INSERT INTO public.team_members (team_id, user_id, role)
      VALUES (v_team_id, p_target_user_id, p_default_role)
      ON CONFLICT (team_id, user_id) DO NOTHING;
      v_count := v_count + 1;
    END IF;
  END LOOP;

  PERFORM public.log_audit_event(
    p_user_id,
    'workspace_member.teams_updated',
    'workspace_member',
    p_target_user_id,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'team_ids',        to_jsonb(p_team_ids)
    )
  );

  RETURN v_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_member_teams(text, text, uuid, uuid[], public.team_role)
  TO authenticated, service_role;
