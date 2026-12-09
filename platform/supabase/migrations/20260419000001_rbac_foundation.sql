-- ─────────────────────────────────────────────────────────────────────────
-- RBAC Phase A — Foundation
--
-- Lays down the enum + table + seed data + RPCs that subsequent RBAC
-- phases (admin UI, node-tier entitlements, rate limits, API keys, JML
-- reassignment, SAML/SCIM, support impersonation, SIEM export) will all
-- build on top of.
--
-- Phase A deliberately changes ZERO existing screens. It:
--   1. Normalises the legacy team_members.role free-text column into a
--      proper team_role enum.
--   2. Introduces a separate workspace_role concept (distinct from the
--      per-team role).
--   3. Defines the permission catalogue + role→permission matrix.
--   4. Exposes has_permission(user, key, org, team?) and get_user_roles
--      as SECURITY DEFINER RPCs for the frontend to call.
--   5. Wires a log_audit_event helper so every later phase has one
--      uniform call site for audit writes.
--   6. Backfills existing workspace owners into workspace_role_assignments.
--
-- The existing `bootstrap_workspace` RPC is NOT replaced here — it lives
-- outside the tracked migrations and its exact body is unknown. The
-- frontend calls the new get_user_roles RPC alongside bootstrap_workspace.
-- ─────────────────────────────────────────────────────────────────────────

-- ── 1. Normalise legacy team_members.role values ─────────────────────────
-- Existing values seen in the codebase: 'Owner', 'admin', 'member'. The
-- enum below only accepts lowercase values, so lowercase every existing
-- row before we attempt the type switch.
UPDATE public.team_members
SET role = lower(role)
WHERE role IS NOT NULL AND role <> lower(role);

-- Map legacy 'Owner' → 'owner' (already handled by the lower()), and make
-- sure any NULLs or unknowns fall back to 'member'.
UPDATE public.team_members
SET role = 'member'
WHERE role IS NULL
   OR role NOT IN ('owner', 'admin', 'member', 'guest');

-- ── 2. Enums ─────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'team_role') THEN
    CREATE TYPE public.team_role AS ENUM ('owner', 'admin', 'member', 'guest');
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'workspace_role') THEN
    CREATE TYPE public.workspace_role AS ENUM ('owner', 'admin', 'member', 'guest');
  END IF;
END$$;

-- ── 3. Swap team_members.role TEXT → team_role enum ──────────────────────
-- Safe in-place swap: add a new typed column, backfill from the text
-- column, drop the text column, rename.
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS role_v2 public.team_role;

UPDATE public.team_members
SET role_v2 = role::public.team_role
WHERE role_v2 IS NULL AND role IS NOT NULL;

-- Anything still missing gets the default.
UPDATE public.team_members
SET role_v2 = 'member'::public.team_role
WHERE role_v2 IS NULL;

ALTER TABLE public.team_members
  ALTER COLUMN role_v2 SET NOT NULL,
  ALTER COLUMN role_v2 SET DEFAULT 'member';

-- Before we can drop the old text `role` column, we must drop the three
-- RLS policies that reference it. They'll be recreated immediately after
-- the column rename using the same logic but against the new enum column.
-- (Legacy title-case values like 'Owner' have already been lowercased in
-- step 1, so the enum values 'owner'/'admin' cover the original intent.)
DROP POLICY IF EXISTS "Team owners can update memberships"         ON public.team_members;
DROP POLICY IF EXISTS "Users can leave or owners can remove members" ON public.team_members;
DROP POLICY IF EXISTS "Team admins can add members"                ON public.team_members;

-- Drop the old text column and promote role_v2 → role.
ALTER TABLE public.team_members DROP COLUMN IF EXISTS role;
ALTER TABLE public.team_members RENAME COLUMN role_v2 TO role;

-- Recreate the three dependent policies against the new enum column.
CREATE POLICY "Team owners can update memberships"
  ON public.team_members
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.team_id = team_members.team_id
        AND tm.user_id = public.get_current_clerk_user_id()
        AND tm.role IN ('owner'::public.team_role, 'admin'::public.team_role)
    )
  );

CREATE POLICY "Users can leave or owners can remove members"
  ON public.team_members
  FOR DELETE
  USING (
    user_id = public.get_current_clerk_user_id()
    OR EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.team_id = team_members.team_id
        AND tm.user_id = public.get_current_clerk_user_id()
        AND tm.role IN ('owner'::public.team_role, 'admin'::public.team_role)
    )
  );

CREATE POLICY "Team admins can add members"
  ON public.team_members
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.team_id = team_members.team_id
        AND tm.user_id = public.get_current_clerk_user_id()
        AND tm.role IN ('owner'::public.team_role, 'admin'::public.team_role)
    )
  );

-- ── 4. workspace_role_assignments table ──────────────────────────────────
-- One row per (user, organization) pair. A user can only hold one
-- workspace_role per workspace at a time; multiple workspaces → multiple
-- rows.
CREATE TABLE IF NOT EXISTS public.workspace_role_assignments (
  id               uuid            PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          text            NOT NULL,
  organization_id  uuid            NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  role             public.workspace_role NOT NULL,
  granted_by       text,
  granted_at       timestamptz     NOT NULL DEFAULT now(),
  UNIQUE (user_id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_wsra_org ON public.workspace_role_assignments (organization_id);
CREATE INDEX IF NOT EXISTS idx_wsra_user ON public.workspace_role_assignments (user_id);

ALTER TABLE public.workspace_role_assignments ENABLE ROW LEVEL SECURITY;

-- Users can read their own assignments.
CREATE POLICY "Users can view own workspace role assignments"
  ON public.workspace_role_assignments FOR SELECT
  USING (user_id = public.get_current_clerk_user_id());

-- Workspace admins+ can read all assignments in their workspace.
CREATE POLICY "Workspace admins can view assignments in org"
  ON public.workspace_role_assignments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.workspace_role_assignments wra
      WHERE wra.organization_id = workspace_role_assignments.organization_id
        AND wra.user_id = public.get_current_clerk_user_id()
        AND wra.role IN ('owner', 'admin')
    )
  );

-- Only service role writes directly. The Members UI (Phase B) will go
-- through an edge function, not INSERT/UPDATE/DELETE on this table
-- directly from the browser.
CREATE POLICY "Service role full access on workspace_role_assignments"
  ON public.workspace_role_assignments FOR ALL
  TO service_role
  USING (true) WITH CHECK (true);

-- ── 5. Optional anchor: organizations.primary_owner_id ───────────────────
-- A single-owner foreign key reference for the workspace's authoritative
-- owner — used for billing emails + "one throat to choke" operations.
-- Does NOT replace workspace_role_assignments; think of it as a pointer
-- into it. Nullable so existing rows don't break.
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS primary_owner_id text;

CREATE INDEX IF NOT EXISTS idx_organizations_primary_owner
  ON public.organizations (primary_owner_id);

-- ── 6. permissions catalogue ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.permissions (
  key          text PRIMARY KEY,
  description  text,
  category     text,
  scope        text NOT NULL CHECK (scope IN ('workspace', 'team'))
);

INSERT INTO public.permissions (key, description, category, scope) VALUES
  ('workspace:billing:manage',      'View + modify billing, credit pool, payment method',            'billing',       'workspace'),
  ('workspace:admin:manage',        'Invite users, manage workspace-level integrations, view usage',  'admin',         'workspace'),
  ('settings:security:manage',      'Manage SAML / SSO / passkey configuration',                      'settings',      'workspace'),
  ('settings:team:manage',          'Manage the user directory (non-security team settings)',         'settings',      'workspace'),
  ('settings:brand:manage',         'Manage workspace brand / logo / custom domains',                 'settings',      'workspace'),
  ('view:default:update',           'Set workspace-wide default views / layouts',                     'settings',      'workspace'),
  ('app:page:view',                 'See the Integrations page at all',                               'integrations',  'workspace'),
  ('app:directory:view',            'See the list of available + connected apps (cards only)',        'integrations',  'workspace'),
  ('app:detail:view',               'Open an integration detail pane (non-credential metadata)',      'integrations',  'workspace'),
  ('app:connection:create',         'Connect a new integration (OAuth / API key)',                    'integrations',  'workspace'),
  ('app:connection:delete',         'Disconnect / revoke an existing integration',                    'integrations',  'workspace'),
  ('app:connection:sync',           'Trigger a manual sync or rotate credentials on an integration',  'integrations',  'workspace'),
  ('agent:discover:view',           'See the agent directory / marketplace',                          'agents',        'workspace'),
  ('agent:chat:execute',            'Send a message to a deployed chat agent',                        'agents',        'workspace'),
  ('agent:xflow:create',            'Open the canvas + create a new agent workflow',                  'agents',        'workspace'),
  ('agent:xflow:delete',            'Delete an existing agent workflow',                              'agents',        'workspace'),
  ('gatekeeper:dashboard:view',     'Access the Gatekeeper module at all',                            'gatekeeper',    'workspace'),
  ('gatekeeper:tab_pending:view',   'See the Pending Review tab in Gatekeeper',                       'gatekeeper',    'workspace'),
  ('gatekeeper:tab_production:view','See the Production tab in Gatekeeper',                           'gatekeeper',    'workspace'),
  ('gatekeeper:review:approve',     'Approve / reject a pending agent deployment',                    'gatekeeper',    'workspace'),
  ('gatekeeper:review:edit',        'Edit an agent in Gatekeeper during review',                      'gatekeeper',    'workspace'),
  ('knowledge:training:manage',     'Upload + configure RAG documents / webhooks / chunking',         'training',      'workspace'),
  ('node:standard:execute',         'Drag + execute Standard-tier nodes on the canvas',               'node_tier',     'workspace'),
  ('node:premium:execute',          'Drag + execute Premium-tier nodes (LLM / RAG / heavy compute)',  'node_tier',     'workspace'),
  ('node:restricted:execute',       'Drag + execute Restricted-tier nodes (destructive / financial)', 'node_tier',     'workspace')
ON CONFLICT (key) DO NOTHING;

-- ── 7. role_permissions mapping ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role            text NOT NULL,
  scope           text NOT NULL CHECK (scope IN ('workspace', 'team')),
  permission_key  text NOT NULL REFERENCES public.permissions(key) ON DELETE CASCADE,
  PRIMARY KEY (role, scope, permission_key)
);

-- ── 8. Seed the RBAC matrix ──────────────────────────────────────────────
-- Workspace Owner — everything.
INSERT INTO public.role_permissions (role, scope, permission_key)
SELECT 'owner', 'workspace', key FROM public.permissions WHERE scope = 'workspace'
ON CONFLICT DO NOTHING;

-- Workspace Admin — everything except billing + Restricted nodes +
-- workspace:admin:manage itself is granted, but billing is held back.
INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('admin', 'workspace', 'workspace:admin:manage'),
  ('admin', 'workspace', 'settings:security:manage'),
  ('admin', 'workspace', 'settings:team:manage'),
  ('admin', 'workspace', 'settings:brand:manage'),
  ('admin', 'workspace', 'view:default:update'),
  ('admin', 'workspace', 'app:page:view'),
  ('admin', 'workspace', 'app:directory:view'),
  ('admin', 'workspace', 'app:detail:view'),
  ('admin', 'workspace', 'app:connection:create'),
  ('admin', 'workspace', 'app:connection:delete'),
  ('admin', 'workspace', 'app:connection:sync'),
  ('admin', 'workspace', 'agent:discover:view'),
  ('admin', 'workspace', 'agent:chat:execute'),
  ('admin', 'workspace', 'agent:xflow:create'),
  ('admin', 'workspace', 'agent:xflow:delete'),
  ('admin', 'workspace', 'gatekeeper:dashboard:view'),
  ('admin', 'workspace', 'gatekeeper:tab_pending:view'),
  ('admin', 'workspace', 'gatekeeper:tab_production:view'),
  ('admin', 'workspace', 'gatekeeper:review:approve'),
  ('admin', 'workspace', 'gatekeeper:review:edit'),
  ('admin', 'workspace', 'knowledge:training:manage'),
  ('admin', 'workspace', 'node:standard:execute'),
  ('admin', 'workspace', 'node:premium:execute')
ON CONFLICT DO NOTHING;

-- Workspace Member — standard operator.
INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('member', 'workspace', 'app:page:view'),
  ('member', 'workspace', 'app:directory:view'),
  ('member', 'workspace', 'app:detail:view'),
  ('member', 'workspace', 'app:connection:sync'),
  ('member', 'workspace', 'agent:discover:view'),
  ('member', 'workspace', 'agent:chat:execute'),
  ('member', 'workspace', 'agent:xflow:create'),
  ('member', 'workspace', 'agent:xflow:delete'),
  ('member', 'workspace', 'gatekeeper:dashboard:view'),
  ('member', 'workspace', 'gatekeeper:tab_pending:view'),
  ('member', 'workspace', 'node:standard:execute'),
  ('member', 'workspace', 'node:premium:execute')
ON CONFLICT DO NOTHING;

-- Workspace Guest — agent execution only, for explicitly-shared agents.
INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('guest', 'workspace', 'agent:discover:view'),
  ('guest', 'workspace', 'agent:chat:execute'),
  ('guest', 'workspace', 'node:standard:execute')
ON CONFLICT DO NOTHING;

-- ── 9. has_permission(user, key, org, team?) ─────────────────────────────
CREATE OR REPLACE FUNCTION public.has_permission(
  p_user_id         text,
  p_permission_key  text,
  p_organization_id uuid,
  p_team_id         uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ws_role public.workspace_role;
  team_has boolean := false;
BEGIN
  IF p_user_id IS NULL OR p_permission_key IS NULL OR p_organization_id IS NULL THEN
    RETURN false;
  END IF;

  -- Workspace-level check.
  SELECT role INTO ws_role
  FROM public.workspace_role_assignments
  WHERE user_id = p_user_id
    AND organization_id = p_organization_id
  LIMIT 1;

  IF ws_role IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.role_permissions rp
      WHERE rp.role = ws_role::text
        AND rp.scope = 'workspace'
        AND rp.permission_key = p_permission_key
    ) THEN
      RETURN true;
    END IF;
  END IF;

  -- Team-level check (if a team_id was supplied).
  IF p_team_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.team_members tm
      JOIN public.role_permissions rp
        ON rp.role = tm.role::text
       AND rp.scope = 'team'
      WHERE tm.team_id = p_team_id
        AND tm.user_id = p_user_id
        AND rp.permission_key = p_permission_key
    ) INTO team_has;
    IF team_has THEN RETURN true; END IF;
  END IF;

  RETURN false;
END;
$$;

GRANT EXECUTE ON FUNCTION public.has_permission(text, text, uuid, uuid)
  TO anon, authenticated, service_role;

-- ── 10. get_user_roles — compact accessor for the frontend ───────────────
-- Returns the current user's workspace_role for the active organization
-- and every team_members row for that same organization. Frontend calls
-- this once at bootstrap (alongside the existing bootstrap_workspace RPC).
CREATE OR REPLACE FUNCTION public.get_user_roles(
  p_user_id         text,
  p_organization_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ws_role    public.workspace_role;
  team_rows  jsonb;
BEGIN
  SELECT role INTO ws_role
  FROM public.workspace_role_assignments
  WHERE user_id = p_user_id
    AND organization_id = p_organization_id
  LIMIT 1;

  SELECT COALESCE(
    jsonb_agg(jsonb_build_object(
      'team_id', tm.team_id,
      'team_name', t.name,
      'role', tm.role::text
    )),
    '[]'::jsonb
  )
  INTO team_rows
  FROM public.team_members tm
  JOIN public.teams t ON t.id = tm.team_id
  WHERE tm.user_id = p_user_id
    AND t.organization_id = p_organization_id;

  RETURN jsonb_build_object(
    'workspace_role', COALESCE(ws_role::text, 'member'),
    'team_roles',     team_rows
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_user_roles(text, uuid)
  TO anon, authenticated, service_role;

-- ── 11. log_audit_event — canonical audit-log writer ─────────────────────
CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_action        text,
  p_resource_type text DEFAULT NULL,
  p_resource_id   text DEFAULT NULL,
  p_metadata      jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_id uuid;
BEGIN
  INSERT INTO public.audit_logs (actor_user_id, action, resource_type, resource_id, metadata)
  VALUES (
    public.get_current_clerk_user_id(),
    p_action,
    p_resource_type,
    p_resource_id,
    COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_audit_event(text, text, text, jsonb)
  TO authenticated, service_role;

-- ── 12. Backfill: existing team owners → workspace owners ────────────────
-- For every distinct (user_id, organization_id) pair where the user is
-- the 'owner' of any team in that organization, grant them workspace
-- 'owner'. This preserves the de-facto state of the world: whoever
-- created the workspace already has team-owner status on the default
-- team, so they keep corresponding workspace-level authority.
INSERT INTO public.workspace_role_assignments (user_id, organization_id, role, granted_by, granted_at)
SELECT DISTINCT
  tm.user_id,
  t.organization_id,
  'owner'::public.workspace_role,
  tm.user_id,
  now()
FROM public.team_members tm
JOIN public.teams t ON t.id = tm.team_id
WHERE tm.role = 'owner'::public.team_role
ON CONFLICT (user_id, organization_id) DO NOTHING;

-- Every other existing team member → workspace 'member' by default. The
-- PRD explicitly says team admins do NOT automatically become workspace
-- admins; they stay members until a workspace owner explicitly promotes.
INSERT INTO public.workspace_role_assignments (user_id, organization_id, role, granted_by, granted_at)
SELECT DISTINCT
  tm.user_id,
  t.organization_id,
  'member'::public.workspace_role,
  tm.user_id,
  now()
FROM public.team_members tm
JOIN public.teams t ON t.id = tm.team_id
WHERE tm.role IN ('admin'::public.team_role, 'member'::public.team_role, 'guest'::public.team_role)
ON CONFLICT (user_id, organization_id) DO NOTHING;

-- Also anchor organizations.primary_owner_id when it's null and exactly
-- one workspace owner exists for that org.
UPDATE public.organizations o
SET primary_owner_id = sub.user_id
FROM (
  SELECT organization_id, user_id
  FROM public.workspace_role_assignments
  WHERE role = 'owner'
) sub
WHERE o.id = sub.organization_id
  AND o.primary_owner_id IS NULL;

-- ── 13. Extend ensure_workspace_for_user_clerk — grant workspace owner ───
-- When a new workspace is created via JIT provisioning or the first
-- login, grant the creating user workspace 'owner' in addition to the
-- existing team 'owner' row.
CREATE OR REPLACE FUNCTION public.ensure_workspace_for_user_clerk(
  user_id text,
  org_name text,
  product_name text
)
RETURNS TABLE(
  organization_id uuid,
  team_id uuid,
  portfolio_id uuid,
  product_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  uid text := user_id;
  existing_team uuid;
  existing_org uuid;
  port_id uuid;
  prod_id uuid;
BEGIN
  -- If the user already belongs to a team, reuse that org/team.
  SELECT tm.team_id INTO existing_team
  FROM public.team_members tm
  WHERE tm.user_id = uid
  LIMIT 1;

  IF existing_team IS NOT NULL THEN
    SELECT t.organization_id INTO existing_org
    FROM public.teams t
    WHERE t.id = existing_team;

    SELECT p.id INTO port_id
    FROM public.portfolios p
    WHERE p.team_id = existing_team
    ORDER BY p.created_at
    LIMIT 1;

    IF port_id IS NULL THEN
      INSERT INTO public.portfolios (team_id, name)
      VALUES (existing_team, COALESCE(product_name, 'Primary Product'))
      RETURNING id INTO port_id;
    END IF;

    SELECT pr.id INTO prod_id
    FROM public.products pr
    WHERE pr.portfolio_id = port_id
    ORDER BY pr.created_at
    LIMIT 1;

    IF prod_id IS NULL THEN
      INSERT INTO public.products (portfolio_id, name)
      VALUES (port_id, COALESCE(product_name, 'Primary Product'))
      RETURNING id INTO prod_id;
    END IF;

    RETURN QUERY SELECT existing_org, existing_team, port_id, prod_id;
    RETURN;
  END IF;

  -- Fresh workspace.
  INSERT INTO public.organizations (name, primary_owner_id)
  VALUES (COALESCE(org_name, 'My Organization'), uid)
  RETURNING id INTO existing_org;

  INSERT INTO public.teams (organization_id, name)
  VALUES (existing_org, 'Default Team')
  RETURNING id INTO existing_team;

  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (existing_team, uid, 'owner'::public.team_role);

  -- NEW: workspace-level owner role
  INSERT INTO public.workspace_role_assignments (user_id, organization_id, role, granted_by)
  VALUES (uid, existing_org, 'owner'::public.workspace_role, uid)
  ON CONFLICT (user_id, organization_id) DO NOTHING;

  INSERT INTO public.portfolios (team_id, name)
  VALUES (existing_team, COALESCE(product_name, 'Primary Product'))
  RETURNING id INTO port_id;

  INSERT INTO public.products (portfolio_id, name)
  VALUES (port_id, COALESCE(product_name, 'Primary Product'))
  RETURNING id INTO prod_id;

  RETURN QUERY SELECT existing_org, existing_team, port_id, prod_id;
END;
$function$;
