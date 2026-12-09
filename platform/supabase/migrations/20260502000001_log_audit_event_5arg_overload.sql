-- ─────────────────────────────────────────────────────────────────────────
-- log_audit_event — add explicit-actor 5-arg overload
--
-- Problem: Phase I rewrote `log_audit_event` to pull the actor from the
-- RLS session context (`get_current_clerk_user_id()`) so that
-- impersonation can stamp both real_actor and impersonated_user. Its
-- canonical signature is:
--
--     log_audit_event(action, resource_type, resource_id, metadata)        -- 4 args
--
-- That works for RPCs invoked via PostgREST with a Clerk context
-- established. It does NOT work for RPCs called via the Supabase
-- service-role client (e.g. `create_team`, `rename_team`, `delete_team`,
-- `update_member_profile`, `set_member_suspended`, `set_member_teams`) —
-- those callers have no session var set, so the 4-arg overload writes a
-- NULL actor. The authors of those RPCs compensated by passing the
-- caller's user id as an explicit FIRST argument, calling the function
-- with 5 args:
--
--     log_audit_event(p_user_id, action, resource_type, resource_id, metadata)
--
-- No 5-arg overload existed, so Postgres raised:
--
--     function public.log_audit_event(text, unknown, unknown, text, jsonb)
--     does not exist
--
-- visible in the UI as "Create failed" / "Rename failed" on the Teams
-- page and broke every member-admin action from the Members page.
--
-- Fix: add a 5-arg overload that accepts the actor explicitly. It still
-- consults `get_real_actor_user_id()` so impersonation stamping works
-- when the context is set, but if the context is empty it falls back to
-- the caller-supplied actor. This keeps both Phase A/D/E/F/G/H/J/K call
-- sites (4-arg, context-driven) and the service-role call sites (5-arg,
-- explicit-actor) working against the same helper.
-- ─────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_actor_user_id TEXT,
  p_action        TEXT,
  p_resource_type TEXT DEFAULT NULL,
  p_resource_id   TEXT DEFAULT NULL,
  p_metadata      JSONB DEFAULT '{}'::jsonb
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_effective     TEXT := public.get_current_clerk_user_id();
  v_real_actor    TEXT := public.get_real_actor_user_id();
  v_actor         TEXT;
  v_impersonated  TEXT;
  new_id          uuid;
BEGIN
  -- Priority order for the actor:
  --   1. If we're inside an impersonation session (real_actor ≠ effective),
  --      actor=real, impersonated=effective.
  --   2. Otherwise, if the session context has an effective user, use it.
  --   3. Otherwise fall back to the explicit `p_actor_user_id` argument.
  -- This preserves the Phase I impersonation stamping while allowing
  -- service-role callers with no RLS context to still record a proper
  -- actor.
  IF v_real_actor IS NOT NULL AND v_real_actor <> COALESCE(v_effective, '') THEN
    v_actor        := v_real_actor;
    v_impersonated := v_effective;
  ELSIF v_effective IS NOT NULL AND v_effective <> '' THEN
    v_actor        := v_effective;
    v_impersonated := NULL;
  ELSE
    v_actor        := NULLIF(trim(p_actor_user_id), '');
    v_impersonated := NULL;
  END IF;

  INSERT INTO public.audit_logs (
    actor_user_id, impersonated_user_id, action, resource_type, resource_id, metadata
  ) VALUES (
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

GRANT EXECUTE ON FUNCTION public.log_audit_event(text, text, text, text, jsonb)
  TO authenticated, service_role;
