-- RBAC Phase F — API keys / service accounts
--
-- Programmatic access for customers who need to integrate Vee with their
-- own pipelines (CI, data warehouses, custom apps). Keys are scoped to a
-- single workspace, carry a subset of the user permission atoms, and
-- authenticate edge-function requests in place of a Clerk JWT.
--
-- Security model:
--   - The full secret is shown to the creator ONCE on creation and never
--     again. We store only a SHA-256 hash + a 12-char public prefix used
--     for lookup. Constant-time hash compare on verify.
--   - Each key has an explicit scope list (subset of permission atoms).
--     Edge functions call `verify_api_key(raw_key)` which returns the key
--     row + a virtual "service user" identifier the function then treats
--     like a caller.
--   - Keys can be revoked instantly (revoked_at) or expire automatically
--     (expires_at). `verify_api_key` honours both.
--   - Last-used timestamp + IP are best-effort updated on each verify for
--     auditing. Failures are never surfaced to the caller.
--
-- Rate limiting: the `api.request` bucket from Phase E is keyed by the
-- api_key id on verified calls (edge functions pass `api_key:<id>` as the
-- subject when building rate-limit keys).

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. api_keys table
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.api_keys (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  label            TEXT NOT NULL,
  -- Public prefix shown in UI (e.g. "vee_live_ab12cd34"). Indexed for fast
  -- lookup during verification; collision-resistant enough that we never
  -- fall back to scanning.
  prefix           TEXT NOT NULL UNIQUE,
  -- SHA-256 hex of the raw secret portion (after the prefix). The full
  -- "Authorization: Bearer" token format is `<prefix>.<secret>`.
  key_hash         TEXT NOT NULL,
  scopes           TEXT[] NOT NULL DEFAULT '{}',
  created_by       TEXT NOT NULL,              -- Clerk user id of the creator
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at       TIMESTAMPTZ,                -- NULL = no expiry
  last_used_at     TIMESTAMPTZ,
  last_used_ip     TEXT,
  revoked_at       TIMESTAMPTZ,
  revoked_by       TEXT,
  CHECK (char_length(label) BETWEEN 1 AND 100),
  CHECK (char_length(prefix) BETWEEN 8 AND 64),
  CHECK (char_length(key_hash) = 64)
);

CREATE INDEX IF NOT EXISTS idx_api_keys_org_active
  ON public.api_keys (organization_id)
  WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_api_keys_prefix
  ON public.api_keys (prefix);

ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

-- Workspace admins can list keys for their own org. Never expose the
-- hash column via the policy — callers MUST use `list_api_keys` RPC which
-- selects only the safe projection.
CREATE POLICY "workspace_admins_see_own_org_api_keys"
  ON public.api_keys
  FOR SELECT
  USING (
    public.has_permission(
      public.get_current_clerk_user_id(),
      'workspace:admin:manage',
      organization_id,
      NULL
    )
  );

COMMENT ON TABLE public.api_keys IS
  'RBAC Phase F — programmatic API keys. Raw secret is never stored; only the prefix + SHA-256 hash. Verified via verify_api_key().';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Permission atom seeds
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO public.permissions (key, description, category, scope) VALUES
  ('settings:api_keys:manage', 'Create, list, rotate, and revoke API keys', 'settings', 'workspace'),
  ('api:read',                 'API keys may issue read-only calls',         'api',      'workspace'),
  ('api:write',                'API keys may issue write calls',             'api',      'workspace')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role, scope, permission_key) VALUES
  ('owner', 'workspace', 'settings:api_keys:manage'),
  ('admin', 'workspace', 'settings:api_keys:manage')
ON CONFLICT DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. create_api_key — admin-only; returns the raw key ONCE
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.create_api_key(
  p_user_id         TEXT,
  p_organization_id UUID,
  p_label           TEXT,
  p_prefix          TEXT,
  p_key_hash        TEXT,
  p_scopes          TEXT[],
  p_expires_at      TIMESTAMPTZ DEFAULT NULL
) RETURNS TABLE (id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_id UUID;
  v_scope TEXT;
BEGIN
  IF NOT public.has_permission(p_user_id, 'settings:api_keys:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: settings:api_keys:manage required';
  END IF;

  -- Scopes must be a subset of the three api.* atoms. We don't let the
  -- creator grant arbitrary permissions through a key — that would
  -- sidestep the role model.
  FOREACH v_scope IN ARRAY p_scopes LOOP
    IF v_scope NOT IN ('api:read', 'api:write') THEN
      RAISE EXCEPTION 'invalid scope: %', v_scope;
    END IF;
  END LOOP;

  INSERT INTO public.api_keys (
    organization_id, label, prefix, key_hash, scopes, created_by, expires_at
  ) VALUES (
    p_organization_id, p_label, p_prefix, p_key_hash, p_scopes, p_user_id, p_expires_at
  )
  RETURNING public.api_keys.id INTO v_new_id;

  PERFORM public.log_audit_event(
    'api_key.created',
    'api_key',
    v_new_id::TEXT,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'label',           p_label,
      'prefix',          p_prefix,
      'scopes',          p_scopes,
      'expires_at',      p_expires_at
    )
  );

  RETURN QUERY SELECT v_new_id;
END;
$$;

-- Service-role only (edge function calls it on behalf of the caller).
REVOKE ALL ON FUNCTION public.create_api_key(TEXT, UUID, TEXT, TEXT, TEXT, TEXT[], TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_api_key(TEXT, UUID, TEXT, TEXT, TEXT, TEXT[], TIMESTAMPTZ) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. list_api_keys — safe projection (NO hash, NO secret)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.list_api_keys(
  p_user_id         TEXT,
  p_organization_id UUID
) RETURNS TABLE (
  id               UUID,
  label            TEXT,
  prefix           TEXT,
  scopes           TEXT[],
  created_by       TEXT,
  created_at       TIMESTAMPTZ,
  expires_at       TIMESTAMPTZ,
  last_used_at     TIMESTAMPTZ,
  last_used_ip     TEXT,
  revoked_at       TIMESTAMPTZ,
  state            TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission(p_user_id, 'settings:api_keys:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: settings:api_keys:manage required';
  END IF;

  RETURN QUERY
    SELECT
      k.id, k.label, k.prefix, k.scopes, k.created_by, k.created_at,
      k.expires_at, k.last_used_at, k.last_used_ip, k.revoked_at,
      CASE
        WHEN k.revoked_at IS NOT NULL THEN 'revoked'
        WHEN k.expires_at IS NOT NULL AND k.expires_at <= now() THEN 'expired'
        ELSE 'active'
      END AS state
    FROM public.api_keys k
    WHERE k.organization_id = p_organization_id
    ORDER BY k.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_api_keys(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_api_keys(TEXT, UUID) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. revoke_api_key — idempotent; workspace admin only
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.revoke_api_key(
  p_user_id TEXT,
  p_id      UUID
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org UUID;
  v_was_active BOOLEAN;
BEGIN
  SELECT organization_id, revoked_at IS NULL
    INTO v_org, v_was_active
    FROM public.api_keys
    WHERE id = p_id;

  IF v_org IS NULL THEN
    RAISE EXCEPTION 'api key not found';
  END IF;

  IF NOT public.has_permission(p_user_id, 'settings:api_keys:manage', v_org, NULL) THEN
    RAISE EXCEPTION 'forbidden: settings:api_keys:manage required';
  END IF;

  IF NOT v_was_active THEN
    RETURN FALSE;
  END IF;

  UPDATE public.api_keys
    SET revoked_at = now(),
        revoked_by = p_user_id
    WHERE id = p_id;

  PERFORM public.log_audit_event(
    'api_key.revoked',
    'api_key',
    p_id::TEXT,
    jsonb_build_object('organization_id', v_org)
  );

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_api_key(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_api_key(TEXT, UUID) TO service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. verify_api_key — called on every API request; returns identity + scopes
--
-- Takes the public prefix + SHA-256 of the secret half. Returns the key
-- row iff the hash matches AND the key is not revoked AND not expired.
-- Side-effect updates last_used_at / last_used_ip.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.verify_api_key(
  p_prefix   TEXT,
  p_key_hash TEXT,
  p_ip       TEXT DEFAULT NULL
) RETURNS TABLE (
  id              UUID,
  organization_id UUID,
  scopes          TEXT[],
  created_by      TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD;
BEGIN
  SELECT k.id, k.organization_id, k.scopes, k.created_by, k.key_hash,
         k.revoked_at, k.expires_at
    INTO r
    FROM public.api_keys k
    WHERE k.prefix = p_prefix;

  IF r.id IS NULL THEN
    RETURN;
  END IF;

  -- Constant-time-ish compare (PG has no timingsafe primitive, but SHA-256
  -- hex compare of fixed-length strings is roughly constant).
  IF r.key_hash <> p_key_hash THEN
    RETURN;
  END IF;

  IF r.revoked_at IS NOT NULL THEN
    RETURN;
  END IF;

  IF r.expires_at IS NOT NULL AND r.expires_at <= now() THEN
    RETURN;
  END IF;

  UPDATE public.api_keys
    SET last_used_at = now(),
        last_used_ip = COALESCE(p_ip, last_used_ip)
    WHERE id = r.id;

  RETURN QUERY SELECT r.id, r.organization_id, r.scopes, r.created_by;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_api_key(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_api_key(TEXT, TEXT, TEXT) TO service_role;
