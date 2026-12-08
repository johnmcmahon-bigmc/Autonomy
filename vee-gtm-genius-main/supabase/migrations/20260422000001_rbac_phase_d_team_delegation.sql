-- RBAC Phase D — team-level delegated roles
--
-- Phase A introduced the team_role enum + team-scope column in
-- role_permissions, but never seeded any team-scope rows. Phase D fills
-- that gap: Team Owner / Team Admin can now manage their own team's
-- membership without needing workspace-level admin.
--
-- Permission atoms introduced:
--   team:members:manage — add/remove members and change their team role
--   team:members:invite — invite new users into the team
--   team:settings:manage — rename / archive team metadata
--
-- Matrix:
--   role=owner,  scope=team → all three
--   role=admin,  scope=team → members:manage + members:invite (not settings)
--   role=member, scope=team → none
--   role=guest,  scope=team → none

-- Register the new permission atoms.
INSERT INTO public.permissions (key, description, category, scope) VALUES
  ('team:members:manage',  'Add, remove, and change team-role of members on this team', 'team', 'team'),
  ('team:members:invite',  'Invite users to this team',                                  'team', 'team'),
  ('team:settings:manage', 'Rename / archive team metadata',                             'team', 'team')
ON CONFLICT (key) DO NOTHING;

-- Seed the team-scope matrix. Idempotent — Phase A seeds workspace-scope
-- via the same pattern so running this multiple times is safe.
INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('owner', 'team', 'team:members:manage'),
  ('owner', 'team', 'team:members:invite'),
  ('owner', 'team', 'team:settings:manage'),
  ('admin', 'team', 'team:members:manage'),
  ('admin', 'team', 'team:members:invite')
ON CONFLICT (role, scope, permission_key) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- Helper: list_team_members(p_user_id, p_team_id)
--
-- Read-only RPC that returns the members of a single team plus each
-- member's display info. Used by the Teams settings page.
-- Callers must have has_permission('team:members:manage', org, team) or
-- be a workspace admin.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.list_team_members(
  p_user_id TEXT,
  p_team_id UUID
) RETURNS TABLE (
  user_id       TEXT,
  role          public.team_role,
  display_name  TEXT,
  email         TEXT,
  avatar_url    TEXT,
  joined_at     TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id UUID;
  v_can_manage BOOLEAN;
  v_workspace_admin BOOLEAN;
BEGIN
  SELECT t.organization_id INTO v_org_id
    FROM public.teams t WHERE t.id = p_team_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'list_team_members: team % not found', p_team_id;
  END IF;

  -- Team-scoped manage permission OR workspace admin override.
  v_can_manage := public.has_permission(p_user_id, 'team:members:manage', v_org_id, p_team_id);
  v_workspace_admin := public.has_permission(p_user_id, 'workspace:admin:manage', v_org_id, NULL);

  IF NOT v_can_manage AND NOT v_workspace_admin THEN
    RAISE EXCEPTION 'list_team_members: forbidden (user % lacks team:members:manage on team %)',
      p_user_id, p_team_id;
  END IF;

  RETURN QUERY
    SELECT tm.user_id,
           tm.role,
           COALESCE(pr.full_name, pr.email, tm.user_id) AS display_name,
           pr.email,
           pr.avatar_url,
           tm.created_at AS joined_at
      FROM public.team_members tm
      LEFT JOIN public.profiles pr ON pr.id::text = tm.user_id
     WHERE tm.team_id = p_team_id
     ORDER BY
       CASE tm.role
         WHEN 'owner'  THEN 0
         WHEN 'admin'  THEN 1
         WHEN 'member' THEN 2
         WHEN 'guest'  THEN 3
       END,
       tm.created_at ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_team_members(TEXT, UUID)
  TO authenticated, service_role;

COMMENT ON FUNCTION public.list_team_members(TEXT, UUID) IS
  'RBAC Phase D — returns the members of a team; requires team:members:manage or workspace:admin:manage on the containing org.';
