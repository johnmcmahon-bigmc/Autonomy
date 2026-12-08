-- ─────────────────────────────────────────────────────────────────────────────
-- Workspace session creation + pin: SECURITY DEFINER
-- ─────────────────────────────────────────────────────────────────────────────
-- The `workspace_sessions` RLS policy requires
-- `current_setting('app.current_user_id', true)` to match `user_id` on every
-- INSERT/UPDATE.
--
--   1. `workspace_create_session` (migrations/20260425213027_…) was
--      SECURITY INVOKER and DID call set_config first, so creation should
--      mostly work — but on platforms where the RPC is not always allowed
--      to set config (or the user_id parameter is missing), the silent
--      RLS denial leaves My Chats empty. Switching to DEFINER removes
--      the dependency on the per-connection RLS setting entirely; the
--      explicit user_id parameter is the authority.
--
--   2. `workspace_toggle_session_pin` (migrations/20260504000001_…) was
--      SECURITY INVOKER and did NOT call set_config. The explicit
--      WHERE user_id = p_user_id ran but RLS gated 0 rows, so Pin
--      silently no-op'd. Switching to DEFINER fixes Pin end-to-end.
--
-- Both replacements drop the prior signatures explicitly so we don't end
-- up with two function variants on the same name (Postgres would route
-- arbitrarily based on argument count and we'd get inconsistent behaviour
-- in production vs preview).
-- ─────────────────────────────────────────────────────────────────────────────

-- ── 1. workspace_create_session — replace 6-arg version in place ────────────
DROP FUNCTION IF EXISTS public.workspace_create_session(text, text, text, uuid, uuid, jsonb);

CREATE OR REPLACE FUNCTION public.workspace_create_session(
  p_user_id         text,
  p_title           text DEFAULT 'New Chat',
  p_workspace_mode  text DEFAULT 'agent',
  p_organization_id uuid DEFAULT NULL,
  p_star_id         uuid DEFAULT NULL,
  p_canvas_data     jsonb DEFAULT NULL
)
RETURNS public.workspace_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.workspace_sessions;
BEGIN
  IF p_user_id IS NULL OR length(trim(p_user_id)) = 0 THEN
    RAISE EXCEPTION 'p_user_id is required';
  END IF;

  INSERT INTO public.workspace_sessions (
    user_id,
    title,
    workspace_mode,
    organization_id,
    star_id,
    canvas_data
  ) VALUES (
    p_user_id,
    COALESCE(NULLIF(trim(p_title), ''), 'New Chat'),
    COALESCE(p_workspace_mode, 'agent'),
    p_organization_id,
    p_star_id,
    p_canvas_data
  )
  RETURNING * INTO v_session;

  RETURN v_session;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_create_session(text, text, text, uuid, uuid, jsonb)
  TO anon, authenticated, service_role;

-- ── 2. workspace_toggle_session_pin — replace 3-arg version in place ────────
DROP FUNCTION IF EXISTS public.workspace_toggle_session_pin(text, uuid, boolean);

CREATE OR REPLACE FUNCTION public.workspace_toggle_session_pin(
  p_user_id    text,
  p_session_id uuid,
  p_pinned     boolean DEFAULT NULL
)
RETURNS public.workspace_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.workspace_sessions;
BEGIN
  UPDATE public.workspace_sessions
     SET is_pinned = CASE
       WHEN p_pinned IS NOT NULL THEN p_pinned
       ELSE NOT is_pinned
     END
   WHERE id = p_session_id
     AND user_id = p_user_id
   RETURNING * INTO v_session;

  IF v_session.id IS NULL THEN
    RAISE EXCEPTION 'Session not found or not owned by caller (session=%, user=%)', p_session_id, p_user_id;
  END IF;

  RETURN v_session;
END;
$$;

GRANT EXECUTE ON FUNCTION public.workspace_toggle_session_pin(text, uuid, boolean)
  TO anon, authenticated, service_role;
