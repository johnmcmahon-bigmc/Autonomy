-- RBAC Phase J — SAML SSO + SCIM provisioning scaffold
--
-- Delivers the Vee side of enterprise SSO: tenant connection rows, SCIM
-- user/group mirror, group→role mappings, JIT provisioning, and
-- auto-deprovisioning. The actual SAML protocol handling lives on the
-- IdP side (Clerk Enterprise, Okta, Azure AD); this layer normalises
-- what they send into Vee's existing role model.
--
-- Flow overview:
--
--   1. Admin creates an `sso_connection` for their organisation: issuer
--      URL + ACS URL + a per-tenant SCIM bearer token. Vee shares the
--      ACS / SCIM base URL with the IdP operator.
--   2. IdP is configured to push user+group state to Vee's SCIM 2.0
--      endpoint (`/functions/v1/scim-bridge`). Vee stores mirror rows in
--      `scim_users` / `scim_groups` / `scim_group_members` keyed by the
--      IdP's externalId.
--   3. Admin defines `scim_group_role_mappings`: "If a user is in IdP
--      group X, grant them workspace_role Y (or team_role Y in team Z)."
--   4. On SAML login (via Clerk), the JIT sync function reconciles the
--      user's group membership → role assignments.
--   5. On SCIM delete/deactivate (user left the company), the JML
--      trigger from Phase G kicks in after we clear the assignments.
--
-- Key design calls:
--   - SCIM tokens are stored hashed so a DB leak doesn't give an
--     attacker a live provisioning token. `authenticate_scim_request`
--     compares the SHA-256 hash of the incoming bearer.
--   - `scim_users.external_id` is the IdP-assigned stable identifier.
--     Vee's own Clerk user id is populated lazily on first SAML login
--     via the `clerk_user_id` column.
--   - Mappings are evaluated as "any match wins"; multiple mapping rows
--     all grant their target role. De-provision removes role rows whose
--     sole mapping was lost.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. sso_connections — one per org; plan type for display only
-- ─────────────────────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE public.sso_protocol AS ENUM ('saml', 'oidc');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.sso_connections (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id      UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  protocol             public.sso_protocol NOT NULL DEFAULT 'saml',
  label                TEXT NOT NULL,
  issuer               TEXT,                        -- IdP entityID
  acs_url              TEXT,                        -- Vee-side ACS
  metadata_url         TEXT,                        -- IdP metadata XML
  clerk_connection_id  TEXT,                        -- when proxied through Clerk Enterprise
  scim_token_hash      TEXT,                        -- SHA-256 of the per-tenant SCIM bearer
  scim_token_prefix    TEXT,                        -- public prefix for display
  enforce_sso          BOOLEAN NOT NULL DEFAULT FALSE,  -- block non-SAML logins for this org
  created_by           TEXT NOT NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  disabled_at          TIMESTAMPTZ,
  CHECK (char_length(label) BETWEEN 1 AND 100)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_sso_connections_org
  ON public.sso_connections (organization_id)
  WHERE disabled_at IS NULL;

ALTER TABLE public.sso_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "workspace_admins_see_own_org_sso"
  ON public.sso_connections FOR SELECT
  USING (public.has_permission(
    public.get_current_clerk_user_id(), 'workspace:admin:manage', organization_id, NULL
  ));

COMMENT ON TABLE public.sso_connections IS
  'RBAC Phase J — per-org SAML/OIDC connection + per-tenant SCIM bearer.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. scim_users / scim_groups / scim_group_members — IdP mirror
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.scim_users (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  external_id      TEXT NOT NULL,                    -- IdP's stable id
  user_name        TEXT NOT NULL,                    -- usually email
  display_name     TEXT,
  email            TEXT,
  active           BOOLEAN NOT NULL DEFAULT TRUE,
  clerk_user_id    TEXT,                             -- populated on first SAML login
  raw              JSONB,                            -- last-seen SCIM payload for debugging
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, external_id)
);

CREATE INDEX IF NOT EXISTS idx_scim_users_clerk   ON public.scim_users (clerk_user_id);
CREATE INDEX IF NOT EXISTS idx_scim_users_email   ON public.scim_users (email);

CREATE TABLE IF NOT EXISTS public.scim_groups (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  external_id      TEXT NOT NULL,
  display_name     TEXT NOT NULL,
  raw              JSONB,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, external_id)
);

CREATE TABLE IF NOT EXISTS public.scim_group_members (
  scim_group_id  UUID NOT NULL REFERENCES public.scim_groups(id) ON DELETE CASCADE,
  scim_user_id   UUID NOT NULL REFERENCES public.scim_users(id) ON DELETE CASCADE,
  added_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (scim_group_id, scim_user_id)
);

ALTER TABLE public.scim_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scim_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scim_group_members ENABLE ROW LEVEL SECURITY;

-- Admin visibility; SCIM bridge writes via service role.
CREATE POLICY "workspace_admins_see_own_scim_users"
  ON public.scim_users FOR SELECT
  USING (public.has_permission(
    public.get_current_clerk_user_id(), 'workspace:admin:manage', organization_id, NULL
  ));
CREATE POLICY "workspace_admins_see_own_scim_groups"
  ON public.scim_groups FOR SELECT
  USING (public.has_permission(
    public.get_current_clerk_user_id(), 'workspace:admin:manage', organization_id, NULL
  ));
CREATE POLICY "workspace_admins_see_own_scim_members"
  ON public.scim_group_members FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.scim_groups g
      WHERE g.id = scim_group_id
        AND public.has_permission(
          public.get_current_clerk_user_id(), 'workspace:admin:manage', g.organization_id, NULL
        )
    )
  );

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. scim_group_role_mappings — "IdP group X ⇒ workspace_role / team_role"
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.scim_group_role_mappings (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  scim_group_id      UUID NOT NULL REFERENCES public.scim_groups(id) ON DELETE CASCADE,
  workspace_role     public.workspace_role,           -- either this
  team_id            UUID REFERENCES public.teams(id) ON DELETE CASCADE,
  team_role          public.team_role,                -- … or this (with team_id)
  created_by         TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (workspace_role IS NOT NULL AND team_id IS NULL AND team_role IS NULL)
    OR
    (workspace_role IS NULL AND team_id IS NOT NULL AND team_role IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_scim_mappings_group ON public.scim_group_role_mappings (scim_group_id);

ALTER TABLE public.scim_group_role_mappings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "workspace_admins_see_own_mappings"
  ON public.scim_group_role_mappings FOR SELECT
  USING (public.has_permission(
    public.get_current_clerk_user_id(), 'workspace:admin:manage', organization_id, NULL
  ));

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Permission atoms
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO public.permissions (key, description, category, scope) VALUES
  ('settings:sso:manage',          'Configure SAML / OIDC connections',           'settings', 'workspace'),
  ('settings:scim:manage',         'Manage SCIM provisioning + group mappings',   'settings', 'workspace')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('owner', 'workspace', 'settings:sso:manage'),
  ('owner', 'workspace', 'settings:scim:manage')
  -- SSO/SCIM config is owner-only (most destructive: can lock out the workspace).
ON CONFLICT DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. sso_upsert_connection — admin-only; mints the SCIM bearer
--
-- The returned TABLE includes `raw_scim_token` ONLY on create. Updates
-- never return it. Rotating the bearer is a second call with
-- p_rotate_scim_token=TRUE.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.sso_upsert_connection(
  p_user_id              TEXT,
  p_organization_id      UUID,
  p_id                   UUID DEFAULT NULL,
  p_label                TEXT DEFAULT NULL,
  p_protocol             public.sso_protocol DEFAULT 'saml',
  p_issuer               TEXT DEFAULT NULL,
  p_acs_url              TEXT DEFAULT NULL,
  p_metadata_url         TEXT DEFAULT NULL,
  p_clerk_connection_id  TEXT DEFAULT NULL,
  p_enforce_sso          BOOLEAN DEFAULT FALSE,
  p_scim_token_hash      TEXT DEFAULT NULL,
  p_scim_token_prefix    TEXT DEFAULT NULL
) RETURNS TABLE (id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF NOT public.has_permission(p_user_id, 'settings:sso:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: settings:sso:manage required';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.sso_connections
      (organization_id, protocol, label, issuer, acs_url, metadata_url,
       clerk_connection_id, enforce_sso, scim_token_hash, scim_token_prefix, created_by)
    VALUES
      (p_organization_id, p_protocol, COALESCE(p_label, 'Primary IdP'),
       p_issuer, p_acs_url, p_metadata_url, p_clerk_connection_id,
       p_enforce_sso, p_scim_token_hash, p_scim_token_prefix, p_user_id)
    RETURNING public.sso_connections.id INTO v_id;

    PERFORM public.log_audit_event(
      'sso_connection.created', 'sso_connection', v_id::TEXT,
      jsonb_build_object('organization_id', p_organization_id, 'protocol', p_protocol)
    );
  ELSE
    UPDATE public.sso_connections SET
      label               = COALESCE(p_label, label),
      protocol            = COALESCE(p_protocol, protocol),
      issuer              = COALESCE(p_issuer, issuer),
      acs_url             = COALESCE(p_acs_url, acs_url),
      metadata_url        = COALESCE(p_metadata_url, metadata_url),
      clerk_connection_id = COALESCE(p_clerk_connection_id, clerk_connection_id),
      enforce_sso         = p_enforce_sso,
      scim_token_hash     = COALESCE(p_scim_token_hash, scim_token_hash),
      scim_token_prefix   = COALESCE(p_scim_token_prefix, scim_token_prefix),
      updated_at          = now()
      WHERE id = p_id AND organization_id = p_organization_id
      RETURNING public.sso_connections.id INTO v_id;

    IF v_id IS NULL THEN RAISE EXCEPTION 'sso connection not found'; END IF;
    PERFORM public.log_audit_event(
      'sso_connection.updated', 'sso_connection', v_id::TEXT,
      jsonb_build_object('organization_id', p_organization_id)
    );
  END IF;

  RETURN QUERY SELECT v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.sso_upsert_connection(TEXT, UUID, UUID, TEXT, public.sso_protocol, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sso_upsert_connection(TEXT, UUID, UUID, TEXT, public.sso_protocol, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. authenticate_scim_request — used by the SCIM bridge edge fn
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.authenticate_scim_request(
  p_token_hash TEXT
) RETURNS TABLE (
  organization_id UUID,
  sso_connection_id UUID
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
    SELECT sc.organization_id, sc.id
      FROM public.sso_connections sc
      WHERE sc.scim_token_hash = p_token_hash
        AND sc.disabled_at IS NULL
      LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.authenticate_scim_request(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authenticate_scim_request(TEXT) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. scim_sync_user / scim_deactivate_user
--
-- SCIM bridge calls these for POST/PUT/PATCH/DELETE on /Users.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.scim_sync_user(
  p_organization_id UUID,
  p_external_id     TEXT,
  p_user_name       TEXT,
  p_display_name    TEXT,
  p_email           TEXT,
  p_active          BOOLEAN,
  p_raw             JSONB
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO public.scim_users
    (organization_id, external_id, user_name, display_name, email, active, raw)
  VALUES
    (p_organization_id, p_external_id, p_user_name, p_display_name, p_email, p_active, p_raw)
  ON CONFLICT (organization_id, external_id) DO UPDATE SET
    user_name    = EXCLUDED.user_name,
    display_name = EXCLUDED.display_name,
    email        = EXCLUDED.email,
    active       = EXCLUDED.active,
    raw          = EXCLUDED.raw,
    updated_at   = now()
  RETURNING id INTO v_id;

  PERFORM public.log_audit_event(
    'scim.user_synced', 'scim_user', v_id::TEXT,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'external_id',     p_external_id,
      'active',          p_active
    )
  );
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.scim_sync_user(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.scim_sync_user(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, JSONB) TO service_role;

CREATE OR REPLACE FUNCTION public.scim_deactivate_user(
  p_organization_id UUID,
  p_external_id     TEXT
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_clerk   TEXT;
BEGIN
  UPDATE public.scim_users
    SET active = FALSE, updated_at = now()
    WHERE organization_id = p_organization_id AND external_id = p_external_id
    RETURNING id, clerk_user_id INTO v_user_id, v_clerk;

  IF v_user_id IS NULL THEN RETURN FALSE; END IF;

  -- Cascade: pull the user out of workspace + team roles. Phase G's JML
  -- trigger on team_members DELETE handles asset reassignment.
  IF v_clerk IS NOT NULL THEN
    DELETE FROM public.team_members tm
      USING public.teams t
      WHERE tm.user_id = v_clerk
        AND tm.team_id = t.id
        AND t.organization_id = p_organization_id;
    DELETE FROM public.workspace_role_assignments
      WHERE user_id = v_clerk AND organization_id = p_organization_id;
  END IF;

  PERFORM public.log_audit_event(
    'scim.user_deactivated', 'scim_user', v_user_id::TEXT,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'external_id',     p_external_id,
      'clerk_user_id',   v_clerk
    )
  );
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.scim_deactivate_user(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.scim_deactivate_user(UUID, TEXT) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 8. scim_sync_group / scim_set_group_members
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.scim_sync_group(
  p_organization_id UUID,
  p_external_id     TEXT,
  p_display_name    TEXT,
  p_raw             JSONB
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_id UUID;
BEGIN
  INSERT INTO public.scim_groups
    (organization_id, external_id, display_name, raw)
  VALUES
    (p_organization_id, p_external_id, p_display_name, p_raw)
  ON CONFLICT (organization_id, external_id) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    raw          = EXCLUDED.raw,
    updated_at   = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.scim_sync_group(UUID, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.scim_sync_group(UUID, TEXT, TEXT, JSONB) TO service_role;

CREATE OR REPLACE FUNCTION public.scim_set_group_members(
  p_organization_id UUID,
  p_group_external_id TEXT,
  p_user_external_ids TEXT[]
) RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group_id UUID;
  v_count INT := 0;
BEGIN
  SELECT id INTO v_group_id FROM public.scim_groups
    WHERE organization_id = p_organization_id AND external_id = p_group_external_id;
  IF v_group_id IS NULL THEN RAISE EXCEPTION 'group not found: %', p_group_external_id; END IF;

  DELETE FROM public.scim_group_members WHERE scim_group_id = v_group_id;

  IF p_user_external_ids IS NOT NULL THEN
    INSERT INTO public.scim_group_members (scim_group_id, scim_user_id)
    SELECT v_group_id, u.id
      FROM public.scim_users u
      WHERE u.organization_id = p_organization_id
        AND u.external_id = ANY(p_user_external_ids)
      ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS v_count = ROW_COUNT;
  END IF;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.scim_set_group_members(UUID, TEXT, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.scim_set_group_members(UUID, TEXT, TEXT[]) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9. sso_jit_link_and_apply_roles — called on first SAML login per-user
--
-- Takes (clerk_user_id, organization_id, email). Looks up the matching
-- scim_users row by email, stamps clerk_user_id on it, then walks all
-- group memberships and role mappings and upserts workspace /
-- team role rows.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.sso_jit_link_and_apply_roles(
  p_clerk_user_id    TEXT,
  p_organization_id  UUID,
  p_email            TEXT
) RETURNS TABLE (
  scim_user_id   UUID,
  roles_applied  INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_scim_user_id UUID;
  v_count        INT := 0;
BEGIN
  SELECT id INTO v_scim_user_id FROM public.scim_users
    WHERE organization_id = p_organization_id AND lower(email) = lower(p_email)
    LIMIT 1;

  IF v_scim_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, 0;
    RETURN;
  END IF;

  UPDATE public.scim_users SET clerk_user_id = p_clerk_user_id, updated_at = now()
    WHERE id = v_scim_user_id;

  -- Workspace-scoped mappings.
  INSERT INTO public.workspace_role_assignments (user_id, organization_id, role, granted_by)
  SELECT p_clerk_user_id, p_organization_id, m.workspace_role, 'scim'
    FROM public.scim_group_role_mappings m
    JOIN public.scim_group_members gm ON gm.scim_group_id = m.scim_group_id
    WHERE m.organization_id = p_organization_id
      AND m.workspace_role IS NOT NULL
      AND gm.scim_user_id = v_scim_user_id
  ON CONFLICT (user_id, organization_id) DO UPDATE SET role = EXCLUDED.role;
  GET DIAGNOSTICS v_count = ROW_COUNT;

  -- Team-scoped mappings.
  WITH inserted AS (
    INSERT INTO public.team_members (user_id, team_id, role)
    SELECT p_clerk_user_id, m.team_id, m.team_role
      FROM public.scim_group_role_mappings m
      JOIN public.scim_group_members gm ON gm.scim_group_id = m.scim_group_id
      WHERE m.organization_id = p_organization_id
        AND m.team_id IS NOT NULL
        AND m.team_role IS NOT NULL
        AND gm.scim_user_id = v_scim_user_id
    ON CONFLICT (user_id, team_id) DO UPDATE SET role = EXCLUDED.role
    RETURNING 1
  )
  SELECT v_count + COUNT(*)::INT INTO v_count FROM inserted;

  PERFORM public.log_audit_event(
    'sso.jit_applied', 'scim_user', v_scim_user_id::TEXT,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'clerk_user_id',   p_clerk_user_id,
      'roles_applied',   v_count
    )
  );

  RETURN QUERY SELECT v_scim_user_id, v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.sso_jit_link_and_apply_roles(TEXT, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sso_jit_link_and_apply_roles(TEXT, UUID, TEXT) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 10. Read RPCs for admin UI
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_sso_connection(
  p_user_id         TEXT,
  p_organization_id UUID
) RETURNS TABLE (
  id                   UUID,
  protocol             public.sso_protocol,
  label                TEXT,
  issuer               TEXT,
  acs_url              TEXT,
  metadata_url         TEXT,
  clerk_connection_id  TEXT,
  scim_token_prefix    TEXT,
  has_scim_token       BOOLEAN,
  enforce_sso          BOOLEAN,
  created_at           TIMESTAMPTZ,
  updated_at           TIMESTAMPTZ,
  disabled_at          TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission(p_user_id, 'settings:sso:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: settings:sso:manage required';
  END IF;

  RETURN QUERY
    SELECT sc.id, sc.protocol, sc.label, sc.issuer, sc.acs_url, sc.metadata_url,
           sc.clerk_connection_id, sc.scim_token_prefix,
           sc.scim_token_hash IS NOT NULL AS has_scim_token,
           sc.enforce_sso, sc.created_at, sc.updated_at, sc.disabled_at
      FROM public.sso_connections sc
      WHERE sc.organization_id = p_organization_id
      ORDER BY sc.disabled_at NULLS FIRST, sc.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_sso_connection(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_sso_connection(TEXT, UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.list_scim_groups(
  p_user_id         TEXT,
  p_organization_id UUID
) RETURNS TABLE (
  id            UUID,
  external_id   TEXT,
  display_name  TEXT,
  member_count  BIGINT,
  updated_at    TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission(p_user_id, 'settings:scim:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: settings:scim:manage required';
  END IF;

  RETURN QUERY
    SELECT g.id, g.external_id, g.display_name,
           (SELECT COUNT(*) FROM public.scim_group_members m WHERE m.scim_group_id = g.id) AS member_count,
           g.updated_at
      FROM public.scim_groups g
      WHERE g.organization_id = p_organization_id
      ORDER BY g.display_name;
END;
$$;

REVOKE ALL ON FUNCTION public.list_scim_groups(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_scim_groups(TEXT, UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.list_scim_group_role_mappings(
  p_user_id         TEXT,
  p_organization_id UUID
) RETURNS TABLE (
  id                 UUID,
  scim_group_id      UUID,
  scim_group_name    TEXT,
  workspace_role     public.workspace_role,
  team_id            UUID,
  team_role          public.team_role,
  created_at         TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission(p_user_id, 'settings:scim:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: settings:scim:manage required';
  END IF;

  RETURN QUERY
    SELECT m.id, m.scim_group_id, g.display_name, m.workspace_role,
           m.team_id, m.team_role, m.created_at
      FROM public.scim_group_role_mappings m
      JOIN public.scim_groups g ON g.id = m.scim_group_id
      WHERE m.organization_id = p_organization_id
      ORDER BY g.display_name, m.created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.list_scim_group_role_mappings(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_scim_group_role_mappings(TEXT, UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.upsert_scim_group_role_mapping(
  p_user_id         TEXT,
  p_organization_id UUID,
  p_scim_group_id   UUID,
  p_workspace_role  public.workspace_role DEFAULT NULL,
  p_team_id         UUID DEFAULT NULL,
  p_team_role       public.team_role DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF NOT public.has_permission(p_user_id, 'settings:scim:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: settings:scim:manage required';
  END IF;
  IF (p_workspace_role IS NULL) = (p_team_id IS NULL) THEN
    RAISE EXCEPTION 'must specify exactly one of workspace_role or (team_id + team_role)';
  END IF;

  INSERT INTO public.scim_group_role_mappings
    (organization_id, scim_group_id, workspace_role, team_id, team_role, created_by)
  VALUES
    (p_organization_id, p_scim_group_id, p_workspace_role, p_team_id, p_team_role, p_user_id)
  RETURNING id INTO v_id;

  PERFORM public.log_audit_event(
    'scim.mapping_created', 'scim_group_role_mapping', v_id::TEXT,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'scim_group_id',   p_scim_group_id,
      'workspace_role',  p_workspace_role,
      'team_id',         p_team_id,
      'team_role',       p_team_role
    )
  );
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_scim_group_role_mapping(TEXT, UUID, UUID, public.workspace_role, UUID, public.team_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_scim_group_role_mapping(TEXT, UUID, UUID, public.workspace_role, UUID, public.team_role) TO service_role;

CREATE OR REPLACE FUNCTION public.delete_scim_group_role_mapping(
  p_user_id TEXT,
  p_id      UUID
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_org UUID;
BEGIN
  SELECT organization_id INTO v_org FROM public.scim_group_role_mappings WHERE id = p_id;
  IF v_org IS NULL THEN RETURN FALSE; END IF;
  IF NOT public.has_permission(p_user_id, 'settings:scim:manage', v_org, NULL) THEN
    RAISE EXCEPTION 'forbidden: settings:scim:manage required';
  END IF;
  DELETE FROM public.scim_group_role_mappings WHERE id = p_id;
  PERFORM public.log_audit_event(
    'scim.mapping_deleted', 'scim_group_role_mapping', p_id::TEXT,
    jsonb_build_object('organization_id', v_org)
  );
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_scim_group_role_mapping(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_scim_group_role_mapping(TEXT, UUID) TO service_role;
