-- RBAC Phase I — support impersonation with time-bound consent grants
--
-- Flow:
--   1. Workspace Owner (and ONLY the primary_owner_id, per the PRD
--      addendum) creates a consent grant for a named support-agent email
--      with an explicit expiry (max 24h) and reason.
--   2. Support agent authenticates with their own Clerk identity against
--      the `start-impersonation-session` edge function, which validates
--      the grant is live (not revoked, not expired, matches email) and
--      returns a session marker.
--   3. For the duration of the session, every mutation the support agent
--      makes runs under impersonation context. `log_audit_event` stamps
--      BOTH the real actor (support agent) AND the impersonated target
--      so the trail is immutable and clear.
--   4. The owner can revoke at any time. On revocation, any in-flight
--      session is effectively dead because session validity is re-checked
--      per-request against the grant row.
--
-- Data model:
--   - `support_impersonation_grants`: the consent record.
--   - `audit_logs.impersonated_user_id`: new column; NULL when no
--     impersonation is active.
--   - `set_impersonation_context(real_actor, impersonated_as)`: RPC edge
--     functions call at session start to set BOTH app.real_actor_user_id
--     AND app.current_user_id session vars. log_audit_event reads both
--     when building the audit row.
--
-- This migration DOES NOT modify the existing `set_current_clerk_user_id`
-- / `set_clerk_user_context` RPCs — those stay single-value and continue
-- to work for non-impersonation paths. `log_audit_event` gains a
-- backwards-compatible behavior: if real_actor is unset it falls back to
-- the current actor (today's behavior).

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. support_impersonation_grants
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.support_impersonation_grants (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id      UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  granted_by           TEXT NOT NULL,  -- Clerk user id of the workspace owner
  support_agent_email  TEXT NOT NULL,
  reason               TEXT NOT NULL,
  expires_at           TIMESTAMPTZ NOT NULL,
  revoked_at           TIMESTAMPTZ,
  revoked_by           TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at),
  CHECK (char_length(reason) >= 8 AND char_length(reason) <= 500)
);

CREATE INDEX IF NOT EXISTS idx_impersonation_grants_org
  ON public.support_impersonation_grants (organization_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_grants_active
  ON public.support_impersonation_grants (support_agent_email, expires_at)
  WHERE revoked_at IS NULL;

ALTER TABLE public.support_impersonation_grants ENABLE ROW LEVEL SECURITY;

-- Only workspace admins can see grants for their own org. Service-role
-- writes (from edge functions) bypass RLS.
CREATE POLICY "workspace_admins_see_their_org_grants"
  ON public.support_impersonation_grants
  FOR SELECT
  USING (
    public.has_permission(
      public.get_current_clerk_user_id(),
      'workspace:admin:manage',
      organization_id,
      NULL
    )
  );

COMMENT ON TABLE public.support_impersonation_grants IS
  'RBAC Phase I — time-bound consent grants for support impersonation. Owner-only writes via edge fn; SELECT policy limited to workspace admins.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. audit_logs.impersonated_user_id
-- ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS impersonated_user_id TEXT;

CREATE INDEX IF NOT EXISTS idx_audit_logs_impersonated
  ON public.audit_logs (impersonated_user_id)
  WHERE impersonated_user_id IS NOT NULL;

COMMENT ON COLUMN public.audit_logs.impersonated_user_id IS
  'RBAC Phase I — set when the action was taken under support impersonation. actor_user_id is the real support agent; this column is the customer being impersonated. NULL otherwise.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Context helpers
-- ─────────────────────────────────────────────────────────────────────────────

-- Sets BOTH session vars. real_actor_user_id = the authenticated user
-- (support agent). Meanwhile app.current_user_id (driven by existing
-- set_current_clerk_user_id) should already hold the IMPERSONATED target
-- so RLS sees the world through the customer's eyes.
--
-- Canonical call order in an edge fn that does impersonation:
--   1. set_current_clerk_user_id(<customer_id>)       -- effective user for RLS
--   2. set_impersonation_real_actor(<support_id>)     -- real actor for audit
CREATE OR REPLACE FUNCTION public.set_impersonation_real_actor(p_real_actor TEXT)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT set_config('app.real_actor_user_id', p_real_actor, true);
$$;

-- Clear the real-actor session var. Used when edge fns want to prove a
-- non-impersonation call even if the session var leaked from a previous
-- pooled connection use.
CREATE OR REPLACE FUNCTION public.clear_impersonation_real_actor()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT set_config('app.real_actor_user_id', '', true);
$$;

CREATE OR REPLACE FUNCTION public.get_real_actor_user_id()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.real_actor_user_id', true), '');
$$;

GRANT EXECUTE ON FUNCTION public.set_impersonation_real_actor(TEXT)
  TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.clear_impersonation_real_actor()
  TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_real_actor_user_id()
  TO authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. log_audit_event — stamp both actors when impersonating
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_action        text,
  p_resource_type text DEFAULT NULL,
  p_resource_id   text DEFAULT NULL,
  p_metadata      jsonb DEFAULT '{}'::jsonb
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_effective  TEXT := public.get_current_clerk_user_id();
  v_real_actor TEXT := public.get_real_actor_user_id();
  v_actor      TEXT;
  v_impersonated TEXT;
  new_id uuid;
BEGIN
  -- If the real actor differs from the effective user, we're in an
  -- impersonation session. Log both.
  IF v_real_actor IS NOT NULL AND v_real_actor <> v_effective THEN
    v_actor        := v_real_actor;
    v_impersonated := v_effective;
  ELSE
    v_actor        := v_effective;
    v_impersonated := NULL;
  END IF;

  INSERT INTO public.audit_logs (actor_user_id, impersonated_user_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_actor,
    v_impersonated,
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

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Grant-management RPCs
-- ─────────────────────────────────────────────────────────────────────────────

-- create_impersonation_grant: owner-only. Hard-capped at 24h.
CREATE OR REPLACE FUNCTION public.create_impersonation_grant(
  p_user_id              TEXT,
  p_organization_id      UUID,
  p_support_agent_email  TEXT,
  p_reason               TEXT,
  p_duration_minutes     INT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_primary_owner TEXT;
  v_expires_at TIMESTAMPTZ;
  v_new_id UUID;
BEGIN
  IF p_duration_minutes IS NULL OR p_duration_minutes <= 0 OR p_duration_minutes > 1440 THEN
    RAISE EXCEPTION 'duration_minutes must be between 1 and 1440 (24h max)';
  END IF;

  -- Only the primary owner may grant impersonation. Workspace-admin is
  -- NOT enough — this is the most sensitive consent in the platform.
  SELECT primary_owner_id INTO v_primary_owner
    FROM public.organizations WHERE id = p_organization_id;
  IF v_primary_owner IS NULL OR v_primary_owner <> p_user_id THEN
    RAISE EXCEPTION 'forbidden: only the workspace primary owner can grant support impersonation';
  END IF;

  v_expires_at := now() + (p_duration_minutes || ' minutes')::interval;

  INSERT INTO public.support_impersonation_grants
    (organization_id, granted_by, support_agent_email, reason, expires_at)
  VALUES
    (p_organization_id, p_user_id, lower(trim(p_support_agent_email)), p_reason, v_expires_at)
  RETURNING id INTO v_new_id;

  PERFORM public.log_audit_event(
    'impersonation.grant_created',
    'support_impersonation_grant',
    v_new_id::text,
    jsonb_build_object(
      'organization_id', p_organization_id,
      'support_agent_email', lower(trim(p_support_agent_email)),
      'reason', p_reason,
      'expires_at', v_expires_at
    )
  );

  RETURN v_new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_impersonation_grant(TEXT, UUID, TEXT, TEXT, INT)
  TO authenticated, service_role;

-- revoke_impersonation_grant: owner OR workspace admin.
CREATE OR REPLACE FUNCTION public.revoke_impersonation_grant(
  p_user_id TEXT,
  p_grant_id UUID
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org_id UUID;
  v_already_revoked BOOLEAN;
BEGIN
  SELECT organization_id, revoked_at IS NOT NULL
    INTO v_org_id, v_already_revoked
    FROM public.support_impersonation_grants
   WHERE id = p_grant_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'grant not found';
  END IF;
  IF v_already_revoked THEN
    RETURN TRUE;  -- idempotent
  END IF;

  IF NOT public.has_permission(p_user_id, 'workspace:admin:manage', v_org_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:admin:manage required to revoke';
  END IF;

  UPDATE public.support_impersonation_grants
     SET revoked_at = now(), revoked_by = p_user_id
   WHERE id = p_grant_id;

  PERFORM public.log_audit_event(
    'impersonation.grant_revoked',
    'support_impersonation_grant',
    p_grant_id::text,
    jsonb_build_object('organization_id', v_org_id)
  );

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.revoke_impersonation_grant(TEXT, UUID)
  TO authenticated, service_role;

-- list_impersonation_grants: returns grants for an org + "state" derived
-- from revoked_at / expires_at.
CREATE OR REPLACE FUNCTION public.list_impersonation_grants(
  p_user_id TEXT,
  p_organization_id UUID
) RETURNS TABLE (
  id                   UUID,
  support_agent_email  TEXT,
  reason               TEXT,
  granted_by           TEXT,
  created_at           TIMESTAMPTZ,
  expires_at           TIMESTAMPTZ,
  revoked_at           TIMESTAMPTZ,
  revoked_by           TEXT,
  state                TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_permission(p_user_id, 'workspace:admin:manage', p_organization_id, NULL) THEN
    RAISE EXCEPTION 'forbidden: workspace:admin:manage required to list grants';
  END IF;

  RETURN QUERY
    SELECT g.id,
           g.support_agent_email,
           g.reason,
           g.granted_by,
           g.created_at,
           g.expires_at,
           g.revoked_at,
           g.revoked_by,
           CASE
             WHEN g.revoked_at IS NOT NULL THEN 'revoked'
             WHEN g.expires_at <= now()    THEN 'expired'
             ELSE 'active'
           END AS state
      FROM public.support_impersonation_grants g
     WHERE g.organization_id = p_organization_id
     ORDER BY
       CASE
         WHEN g.revoked_at IS NULL AND g.expires_at > now() THEN 0
         ELSE 1
       END,
       g.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_impersonation_grants(TEXT, UUID)
  TO authenticated, service_role;

-- validate_impersonation_session: called by edge functions when a support
-- agent tries to start a session. Returns (organization_id, granted_by)
-- on success, raises on failure. Checks: grant exists, not revoked, not
-- expired, agent email matches.
CREATE OR REPLACE FUNCTION public.validate_impersonation_session(
  p_support_agent_email TEXT,
  p_grant_id            UUID
) RETURNS TABLE (
  organization_id UUID,
  granted_by      TEXT,
  expires_at      TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(trim(p_support_agent_email));
BEGIN
  RETURN QUERY
    SELECT g.organization_id, g.granted_by, g.expires_at
      FROM public.support_impersonation_grants g
     WHERE g.id = p_grant_id
       AND g.support_agent_email = v_email
       AND g.revoked_at IS NULL
       AND g.expires_at > now();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no active impersonation grant for agent % (grant_id=%)', v_email, p_grant_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.validate_impersonation_session(TEXT, UUID)
  TO authenticated, service_role;

COMMENT ON FUNCTION public.validate_impersonation_session(TEXT, UUID) IS
  'RBAC Phase I — checked per-request by the impersonation edge function. Immediate revocation works because revoked grants fail this check.';
